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
    ? "The strap wire was cut, so backup power fired an emergency burst."
    : body.strapLocked
      ? "The wrist clasp is still locked."
      : "Warning: the wrist clasp is unlocked.";

  const zonePhrase = body.insideSafeZone
    ? `inside ${body.zoneLabel}`
    : `outside the Safe Zone at ${body.zoneLabel.replace(/\s*\([^)]*\)$/, "")}`;

  switch (body.eventType) {
    case "STRAP_TAMPER":
      return `Someone cut or forced open the strap ${zonePhrase}, raising the threat score to ${body.threatScore}/100. ${strapNote}`;
    case "OPTICAL_REMOVAL":
      return `The watch lost skin contact ${zonePhrase}, raising the threat score to ${body.threatScore}/100. ${strapNote}`;
    case "SILENT_WRIST_SOS":
      return `The child twisted their wrist three times for a silent SOS ${zonePhrase} (heart rate ${body.bpm} BPM, score ${body.threatScore}/100). ${strapNote}`;
    case "PRE_ALERT":
      return `Heart rate jumped to ${body.bpm} BPM with rising sweat (${body.gsrUs} µS) ${zonePhrase}. ${strapNote}`;
    case "PANIC_BAD_TOUCH":
    default:
      return `Heart rate jumped to ${body.bpm} BPM with sudden fear sweat (${body.gsrUs} µS) and wrist struggle ${zonePhrase}. ${strapNote}`;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TriageRequestBody;

    const systemPrompt =
      "You are writing a simulated child-safety demo summary (NOT a real alert). Start with 'In this simulated scenario,' and write exactly 2 calm, plain-English sentences describing the provided synthetic metrics, location context, and strap lock status. Never claim real SMS, real emergency dispatch, or real child tracking.";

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
            model: "qwen/qwen3.8-27b",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.2,
            max_tokens: 140,
          }),
          signal: AbortSignal.timeout(4500),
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
