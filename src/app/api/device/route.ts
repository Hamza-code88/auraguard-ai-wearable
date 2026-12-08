import { NextResponse } from "next/server";
import { DEMO_DEVICE_CODE } from "@/lib/config";
import { getLocalDevice, updateLocalDevice } from "@/lib/localDb";
import type { DeviceState } from "@/lib/types";

export async function GET() {
  const device = await getLocalDevice(DEMO_DEVICE_CODE);
  return NextResponse.json({ device });
}

export async function PATCH(request: Request) {
  try {
    const patch = (await request.json()) as Partial<DeviceState>;
    const updated = await updateLocalDevice(DEMO_DEVICE_CODE, patch);
    return NextResponse.json({ device: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid device update payload" },
      { status: 400 }
    );
  }
}
