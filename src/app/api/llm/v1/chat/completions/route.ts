import { NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const GROQ_MODELS = [
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
] as const;

const GROQ_DEFAULT_MODEL = GROQ_MODELS[0];
const SUPPORTED_GROQ_MODELS = new Set<string>(GROQ_MODELS);

const RATE_LIMIT_CONFIG = {
  perVisitorPerMinute: 20,
  perVisitorPerHour: 120,
  globalPerMinute: 120,
  maxMessagesPerRequest: 24,
  maxInputCharsPerRequest: 28000,
  defaultCompletionTokens: 384,
  maxCompletionTokens: 768,
} as const;

interface ModelTpmState {
  remainingTokens: number;
  resetAtMs: number;
  cooldownUntilMs: number;
}

const modelQuotaState = new Map<string, ModelTpmState>();
const visitorMinuteHits = new Map<string, number[]>();
const visitorHourHits = new Map<string, number[]>();
let globalMinuteHits: number[] = [];

function parseDurationMs(header: string | null): number {
  if (!header) return 1500;
  let total = 0;
  const minMatch = header.match(/(\d+(?:\.\d+)?)m(?!s)/i);
  const secMatch = header.match(/(\d+(?:\.\d+)?)s/i);
  const msMatch = header.match(/(\d+(?:\.\d+)?)ms/i);
  if (minMatch) total += parseFloat(minMatch[1]) * 60_000;
  if (secMatch) total += parseFloat(secMatch[1]) * 1000;
  if (msMatch) total += parseFloat(msMatch[1]);
  return total > 0 ? total : 1500;
}

function recordModelHeaders(modelId: string, res: Response) {
  const now = Date.now();
  const remRaw = res.headers.get("x-ratelimit-remaining-tokens");
  const resetRaw = res.headers.get("x-ratelimit-reset-tokens");
  const retryRaw = res.headers.get("retry-after");
  const rem = remRaw !== null ? Number(remRaw) : NaN;
  const resetMs = parseDurationMs(resetRaw);
  const prev = modelQuotaState.get(modelId) ?? {
    remainingTokens: 8000,
    resetAtMs: now,
    cooldownUntilMs: 0,
  };
  modelQuotaState.set(modelId, {
    remainingTokens: Number.isFinite(rem)
      ? res.status === 429
        ? 0
        : rem
      : res.status === 429
        ? 0
        : prev.remainingTokens,
    resetAtMs: now + resetMs,
    cooldownUntilMs:
      res.status === 429
        ? now + Math.max(resetMs, (Number(retryRaw) || 2) * 1000)
        : prev.cooldownUntilMs,
  });
}

function effectiveRemainingTokens(modelId: string, now: number): number {
  const st = modelQuotaState.get(modelId);
  if (!st) return 8000;
  if (now < st.cooldownUntilMs) return -1;
  if (now >= st.resetAtMs) return 8000;
  return st.remainingTokens;
}

function selectOrderedModels(requested: unknown): string[] {
  const now = Date.now();
  const reqName = typeof requested === "string" ? requested.trim() : "";
  const scored = GROQ_MODELS.map((m) => ({
    id: m,
    score:
      effectiveRemainingTokens(m, now) +
      (m === reqName && effectiveRemainingTokens(m, now) >= 2200 ? 100 : 0),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.id);
}

function pruneTimestamps(list: number[], cutoff: number): number[] {
  let i = 0;
  while (i < list.length && list[i] <= cutoff) i++;
  return i > 0 ? list.slice(i) : list;
}

function getClientKey(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-visitor";
}

function checkAndRecordRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSec: number;
  scope: "global" | "visitor-minute" | "visitor-hour" | null;
  remainingMinute: number;
} {
  const now = Date.now();
  const oneMinAgo = now - 60_000;
  const oneHourAgo = now - 3_600_000;

  globalMinuteHits = pruneTimestamps(globalMinuteHits, oneMinAgo);
  if (globalMinuteHits.length >= RATE_LIMIT_CONFIG.globalPerMinute) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((globalMinuteHits[0] + 60_000 - now) / 1000)
    );
    return {
      allowed: false,
      retryAfterSec,
      scope: "global",
      remainingMinute: 0,
    };
  }

  const minList = pruneTimestamps(visitorMinuteHits.get(clientKey) ?? [], oneMinAgo);
  if (minList.length >= RATE_LIMIT_CONFIG.perVisitorPerMinute) {
    visitorMinuteHits.set(clientKey, minList);
    const retryAfterSec = Math.max(
      1,
      Math.ceil((minList[0] + 60_000 - now) / 1000)
    );
    return {
      allowed: false,
      retryAfterSec,
      scope: "visitor-minute",
      remainingMinute: 0,
    };
  }

  const hourList = pruneTimestamps(visitorHourHits.get(clientKey) ?? [], oneHourAgo);
  if (hourList.length >= RATE_LIMIT_CONFIG.perVisitorPerHour) {
    visitorHourHits.set(clientKey, hourList);
    const retryAfterSec = Math.max(
      1,
      Math.ceil((hourList[0] + 3_600_000 - now) / 1000)
    );
    return {
      allowed: false,
      retryAfterSec,
      scope: "visitor-hour",
      remainingMinute: RATE_LIMIT_CONFIG.perVisitorPerMinute - minList.length,
    };
  }

  globalMinuteHits.push(now);
  minList.push(now);
  hourList.push(now);
  visitorMinuteHits.set(clientKey, minList);
  visitorHourHits.set(clientKey, hourList);

  return {
    allowed: true,
    retryAfterSec: 0,
    scope: null,
    remainingMinute: RATE_LIMIT_CONFIG.perVisitorPerMinute - minList.length,
  };
}

function stripLiteralBreaks(text: string): string {
  return text.replace(/<br\s*\/?>/gi, "\n");
}

function createSseSanitizingStream(
  upstreamBody: ReadableStream<Uint8Array>
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstreamBody.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (line.startsWith("data: ") && line !== "data: [DONE]") {
              const jsonPart = line.slice(6).trim();
              try {
                const parsed = JSON.parse(jsonPart) as {
                  choices?: Array<{
                    delta?: { content?: string };
                    message?: { content?: string };
                  }>;
                };
                let changed = false;
                for (const c of parsed.choices ?? []) {
                  if (
                    typeof c.delta?.content === "string" &&
                    /<br\s*\/?>/i.test(c.delta.content)
                  ) {
                    c.delta.content = stripLiteralBreaks(c.delta.content);
                    changed = true;
                  }
                  if (
                    typeof c.message?.content === "string" &&
                    /<br\s*\/?>/i.test(c.message.content)
                  ) {
                    c.message.content = stripLiteralBreaks(c.message.content);
                    changed = true;
                  }
                }
                if (changed) {
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify(parsed)}\n`)
                  );
                  continue;
                }
              } catch {
                // Keep non-JSON/partial lines intact
              }
            }
            controller.enqueue(encoder.encode(`${line}\n`));
          }
        }
        if (buffer) {
          controller.enqueue(encoder.encode(buffer));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      } finally {
        reader.releaseLock();
      }
    },
  });
}

async function callGroqModel(
  groqKey: string,
  modelId: string,
  basePayload: Record<string, unknown>
): Promise<Response> {
  const modelPayload: Record<string, unknown> = {
    ...basePayload,
    model: SUPPORTED_GROQ_MODELS.has(modelId) ? modelId : GROQ_DEFAULT_MODEL,
  };
  if (modelId.startsWith("openai/gpt-oss-")) {
    modelPayload.reasoning_effort = "low";
  }
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqKey}`,
    },
    body: JSON.stringify(modelPayload),
    signal: AbortSignal.timeout(12_000),
  });
  recordModelHeaders(modelId, res);
  return res;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    return new NextResponse(
      "Default server Groq inference is unavailable because GROQ_API_KEY is not configured. Open Advanced Settings to enter your own BYOK API key, or keep using the 3D watch simulator.",
      {
        status: 503,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  }

  const clientKey = getClientKey(request);
  const limit = checkAndRecordRateLimit(clientKey);
  if (!limit.allowed) {
    const scopeLabel =
      limit.scope === "global"
        ? "Shared demo traffic limit reached."
        : limit.scope === "visitor-hour"
          ? "Hourly visitor request limit (120/hour) reached."
          : "Per-minute request limit (20/minute) reached.";
    return new NextResponse(
      `${scopeLabel} Please wait ${limit.retryAfterSec}s before retrying, or open Advanced Settings to use your own BYOK API key.`,
      {
        status: 429,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
          "Retry-After": String(limit.retryAfterSec),
          "X-RateLimit-Limit-Minute": String(
            RATE_LIMIT_CONFIG.perVisitorPerMinute
          ),
          "X-RateLimit-Remaining-Minute": "0",
        },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return new NextResponse("Invalid JSON request body.", {
      status: 400,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  if (rawMessages.length > RATE_LIMIT_CONFIG.maxMessagesPerRequest) {
    return new NextResponse(
      `Conversation exceeds the ${RATE_LIMIT_CONFIG.maxMessagesPerRequest}-message limit for default demo inference. Click New chat or use your own BYOK key in Advanced Settings.`,
      {
        status: 400,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  }

  const totalChars = JSON.stringify(rawMessages).length;
  if (totalChars > RATE_LIMIT_CONFIG.maxInputCharsPerRequest) {
    return new NextResponse(
      "Prompt size exceeds the demo token budget. Click New chat to reset context or enter a BYOK key in Advanced Settings.",
      {
        status: 400,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  }

  const stream = body.stream !== false;
  const requestedTokens = Number(body.max_tokens);
  const cappedMaxTokens =
    Number.isFinite(requestedTokens) && requestedTokens > 0
      ? Math.min(
          Math.floor(requestedTokens),
          RATE_LIMIT_CONFIG.maxCompletionTokens
        )
      : RATE_LIMIT_CONFIG.defaultCompletionTokens;

  const basePayload: Record<string, unknown> = {
    messages: rawMessages,
    stream,
    temperature: typeof body.temperature === "number" ? body.temperature : 0.2,
    max_tokens: cappedMaxTokens,
  };

  if (Array.isArray(body.tools) && body.tools.length > 0) {
    basePayload.tools = body.tools;
    basePayload.tool_choice = body.tool_choice ?? "auto";
  }

  const candidates = selectOrderedModels(body.model);
  const deadlineAt = Date.now() + 25_000;
  let lastStatus = 502;
  let lastRetryAfter = "5";

  try {
    for (let pass = 0; pass < 2; pass++) {
      for (const modelId of candidates) {
        if (Date.now() >= deadlineAt) {
          lastStatus = 504;
          break;
        }
        const upstream = await callGroqModel(groqKey, modelId, basePayload);
        if (upstream.status === 429) {
          lastStatus = 429;
          lastRetryAfter = upstream.headers.get("retry-after") || "4";
          continue;
        }
        if (upstream.status === 404) {
          lastStatus = 404;
          continue;
        }
        if (!upstream.ok) {
          return new NextResponse(
            `Default Groq inference returned HTTP ${upstream.status}. You can retry shortly or configure your own BYOK key in Advanced Settings.`,
            {
              status: upstream.status,
              headers: {
                ...CORS_HEADERS,
                "Content-Type": "text/plain; charset=utf-8",
              },
            }
          );
        }

        const rateHeaders = {
          "X-RateLimit-Limit-Minute": String(
            RATE_LIMIT_CONFIG.perVisitorPerMinute
          ),
          "X-RateLimit-Remaining-Minute": String(limit.remainingMinute),
          "X-RateLimit-Max-Tokens": String(
            RATE_LIMIT_CONFIG.maxCompletionTokens
          ),
        };

        if (stream && upstream.body) {
          return new NextResponse(createSseSanitizingStream(upstream.body), {
            status: 200,
            headers: {
              ...CORS_HEADERS,
              ...rateHeaders,
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              "X-Nsdeploy-LLM-Route": "publisher-funded-groq",
            },
          });
        }

        const jsonData = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        for (const c of jsonData.choices ?? []) {
          if (typeof c.message?.content === "string") {
            c.message.content = stripLiteralBreaks(c.message.content);
          }
        }
        return NextResponse.json(jsonData, {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            ...rateHeaders,
            "X-Nsdeploy-LLM-Route": "publisher-funded-groq",
          },
        });
      }

      // Brief backoff once if every Groq model hit short burst TPM reset (< 2.5s)
      if (pass === 0 && lastStatus === 429) {
        const waitMs = Math.min(Math.max(1200, Number(lastRetryAfter) * 1000), 2500);
        await new Promise((r) => setTimeout(r, waitMs));
      } else {
        break;
      }
    }

    if (lastStatus === 429) {
      return new NextResponse(
        `Groq free-tier token rate limit (HTTP 429) reached across default models. Please wait ${lastRetryAfter}s and retry, or configure your own BYOK key in Advanced Settings.`,
        {
          status: 429,
          headers: {
            ...CORS_HEADERS,
            "Content-Type": "text/plain; charset=utf-8",
            "Retry-After": lastRetryAfter,
          },
        }
      );
    }

    return new NextResponse(
      `Default Groq inference returned HTTP ${lastStatus}. Please retry or configure your own BYOK key in Advanced Settings.`,
      {
        status: lastStatus,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  } catch {
    return new NextResponse(
      "Could not reach default Groq inference service. Simulator remains active; you can retry or use Advanced Settings BYOK.",
      {
        status: 502,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
        },
      }
    );
  }
}
