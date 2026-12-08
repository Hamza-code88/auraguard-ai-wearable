import { NextResponse } from "next/server";
import { getLocalSessionMotion, setLocalSessionMotion } from "@/lib/localDb";
import type { MotionBridgePacket } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  const packet = getLocalSessionMotion(sessionId);
  return NextResponse.json({ packet });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  try {
    const body = (await request.json()) as MotionBridgePacket;
    setLocalSessionMotion(sessionId, {
      ...body,
      sessionId,
      timestamp: Date.now(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid packet" }, { status: 400 });
  }
}
