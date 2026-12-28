import { NextResponse } from "next/server";
import { DEMO_DEVICE_CODE } from "@/lib/config";
import type { IncidentAlert } from "@/lib/types";

interface SupabaseRestConfig {
  url: string;
  key: string;
}

function getSupabaseRestConfig(): SupabaseRestConfig | null {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ""
  ).trim();

  if (!url || !key) return null;
  return { url, key };
}

function makeHeaders(key: string, extra?: Record<string, string>) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function resolveDemoDeviceId(
  cfg: SupabaseRestConfig
): Promise<string | null> {
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/devices?select=id&device_code=eq.${encodeURIComponent(DEMO_DEVICE_CODE)}&limit=1`,
      {
        headers: makeHeaders(cfg.key),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ id?: string }>;
    return rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

export async function GET() {
  const cfg = getSupabaseRestConfig();
  if (!cfg) {
    return NextResponse.json({ incidents: [] });
  }

  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/incident_alerts?select=*&order=created_at.desc&limit=20`,
      {
        headers: makeHeaders(cfg.key),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return NextResponse.json({ incidents: [] });
    }
    const incidents = (await res.json()) as IncidentAlert[];
    return NextResponse.json({
      incidents: Array.isArray(incidents) ? incidents : [],
    });
  } catch {
    return NextResponse.json({ incidents: [] });
  }
}

export async function POST(request: Request) {
  let body: Partial<IncidentAlert>;
  try {
    body = (await request.json()) as Partial<IncidentAlert>;
  } catch {
    return NextResponse.json({ incident: null }, { status: 400 });
  }

  const cfg = getSupabaseRestConfig();
  if (!cfg) {
    return NextResponse.json({ incident: null });
  }

  try {
    const deviceId = await resolveDemoDeviceId(cfg);
    const payload = {
      ...(deviceId ? { device_id: deviceId } : {}),
      event_type: body.event_type ?? "PANIC_BAD_TOUCH",
      threat_score: Number(body.threat_score ?? 80),
      lat: Number(body.lat ?? 24.8607),
      lng: Number(body.lng ?? 67.0011),
      zone_label: String(body.zone_label ?? "Beaconhouse School Safe Zone"),
      strap_locked_at_event: Boolean(body.strap_locked_at_event ?? true),
      audio_clip_duration_s: Number(body.audio_clip_duration_s ?? 0),
      ai_summary: String(body.ai_summary ?? ""),
      triage_provider: String(body.triage_provider ?? "local-fallback"),
      acknowledged: Boolean(body.acknowledged ?? false),
    };

    const res = await fetch(`${cfg.url}/rest/v1/incident_alerts`, {
      method: "POST",
      headers: makeHeaders(cfg.key, { Prefer: "return=representation" }),
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return NextResponse.json({ incident: null });
    }

    const inserted = (await res.json()) as IncidentAlert[];
    return NextResponse.json({ incident: inserted[0] ?? null });
  } catch {
    return NextResponse.json({ incident: null });
  }
}

export async function DELETE() {
  const cfg = getSupabaseRestConfig();
  if (!cfg) {
    return NextResponse.json({ ok: true, scoped: "local-only" });
  }

  try {
    const deviceId = await resolveDemoDeviceId(cfg);
    if (!deviceId) {
      return NextResponse.json(
        { ok: false, error: "Demo device scope not found; refusing broad delete." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${cfg.url}/rest/v1/incident_alerts?device_id=eq.${encodeURIComponent(deviceId)}`,
      {
        method: "DELETE",
        headers: makeHeaders(cfg.key),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Failed to clear demo alerts (HTTP ${res.status}).` },
        { status: res.status }
      );
    }

    return NextResponse.json({ ok: true, scoped: DEMO_DEVICE_CODE });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach alert storage to clear demo alerts." },
      { status: 502 }
    );
  }
}
