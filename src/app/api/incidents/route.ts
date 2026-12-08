import { NextResponse } from "next/server";
import {
  clearLocalIncidents,
  insertLocalIncident,
  listLocalIncidents,
} from "@/lib/localDb";
import type { IncidentAlert } from "@/lib/types";

export async function GET() {
  const incidents = await listLocalIncidents(20);
  return NextResponse.json({ incidents });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as IncidentAlert;
    const saved = await insertLocalIncident({
      ...body,
      id:
        body.id ||
        `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: body.created_at || new Date().toISOString(),
    });
    return NextResponse.json({ incident: saved });
  } catch {
    return NextResponse.json(
      { error: "Invalid incident payload" },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  await clearLocalIncidents();
  return NextResponse.json({ ok: true });
}
