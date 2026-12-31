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
  return NextResponse.json(
    {
      ok: false,
      incidents: [],
      error:
        "Shared incident history is disabled; simulated alerts are stored locally per browser session.",
    },
    { status: 403 }
  );
}

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      incident: null,
      error:
        "Shared incident writes are disabled; simulated alerts are kept locally per browser session.",
    },
    { status: 403 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      ok: false,
      error:
        "Shared incident deletes are disabled; clear simulated alerts locally per browser session.",
    },
    { status: 403 }
  );
}
