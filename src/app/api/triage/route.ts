import { NextResponse } from "next/server";
import type { IncidentEventType } from "@/lib/types";

interface TriageRequestBody {
  childName?: string;
  eventType: IncidentEventType;
  threatScore: number;
  bpm: number;
  hrvMs: number;
  gsrUs: number;
  zoneLabel: string;
  insideSafeZone: boolean;
  strapLocked: boolean;
  tamperIntact: boolean;
  reasonCodes?: string[];
}

function buildDeterministicSummary(body: TriageRequestBody): string {
  const strapNote = !body.tamperIntact
    ? "Strap tamper loop broken—supercapacitor emergency burst triggered."
    : body.strapLocked
      ? "Anti-tamper clasp remains electronically locked."
      : "Warning: anti-tamper clasp is currently unlocked.";

  const zonePhrase = body.insideSafeZone
    ? `inside ${body.zoneLabel}`
    : `outside Safe Zone (${body.zoneLabel})`;

  switch (body.eventType) {
    case "STRAP_TAMPER":
      return `Critical strap cut or forced removal detected ${zonePhrase} with Threat Score ${body.threatScore}/100. ${strapNote}`;
    case "OPTICAL_REMOVAL":
      return `Watch optical skin-contact lost ${zonePhrase} with Threat Score ${body.threatScore}/100. ${strapNote}`;
    case "SILENT_WRIST_SOS":
      return `Silent 3x wrist-twist SOS activated ${zonePhrase} (HR ${body.bpm} BPM, Threat ${body.threatScore}/100). ${strapNote}`;
    case "PRE_ALERT":
      return `Elevated autonomic stress anomaly (${body.bpm} BPM, HRV ${body.hrvMs} ms, GSR ${body.gsrUs} µS) detected ${zonePhrase}. ${strapNote}`;
    case "PANIC_BAD_TOUCH":
    default:
      return `Sudden autonomic panic signature detected ${zonePhrase} (${body.bpm} BPM, HRV ${body.hrvMs} ms, GSR ${body.gsrUs} µS). ${strapNote}`;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TriageRequestBody;

    const systemPrompt =
      "You are an emergency child-safety telemetry triage assistant. Convert the sensor spike packet into exactly 2 clear, calm, plain-English sentences for a parent. Never speculate beyond the metrics provided. Always mention location context and strap lock status.";

    const userPrompt = JSON.stringify({
      child: body.childName ?? "Child",
      eventType: body.eventType,
      threatScore: body.threatScore,
      bpm: body.bpm,
      hrvMs: body.hrvMs,
      gsrUs: body.gsrUs,
      zoneLabel: body.zoneLabel,
      insideSafeZone: body.insideSafeZone,
      strapLocked: body.strapLocked,
      tamperIntact: body.tamperIntact,
      reasonCodes: body.reasonCodes ?? [],
    });

    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.2,
            max_tokens: 140,
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          return NextResponse.json({ summary: content, provider: "groq" });
        }
      }
    }

    const openRouterKey = process.env.OPENROUTER_API_KEY;
    if (openRouterKey) {
      const res = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openRouterKey}`,
          },
          body: JSON.stringify({
            model: "meta-llama/llama-3.3-70b-instruct:free",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.2,
            max_tokens: 140,
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        if (content) {
          return NextResponse.json({
            summary: content,
            provider: "openrouter",
          });
        }
      }
    }

    return NextResponse.json({
      summary: buildDeterministicSummary(body),
      provider: "local-fallback",
    });
  } catch {
    return NextResponse.json(
      {
        summary:
          "Critical behavioral alert triggered on child wearable. Check live Safe-Zone map and verify strap lock status immediately.",
        provider: "local-fallback",
      },
      { status: 200 }
    );
  }
}
