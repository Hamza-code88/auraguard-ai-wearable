import { NextResponse } from "next/server";

export async function GET() {
  try {
    const res = await fetch("https://ipwho.is/", {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
      };
      if (
        data.success &&
        typeof data.latitude === "number" &&
        typeof data.longitude === "number"
      ) {
        return NextResponse.json({
          lat: Number(data.latitude.toFixed(5)),
          lng: Number(data.longitude.toFixed(5)),
          city: data.city || "Your Area",
        });
      }
    }
  } catch {
    // Try secondary provider
  }

  try {
    const res2 = await fetch("https://ipapi.co/json/", {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (res2.ok) {
      const data = (await res2.json()) as {
        latitude?: number;
        longitude?: number;
        city?: string;
      };
      if (
        typeof data.latitude === "number" &&
        typeof data.longitude === "number"
      ) {
        return NextResponse.json({
          lat: Number(data.latitude.toFixed(5)),
          lng: Number(data.longitude.toFixed(5)),
          city: data.city || "Your Area",
        });
      }
    }
  } catch {
    // Fallback cleanly
  }

  return NextResponse.json({ lat: null, lng: null, city: null });
}
