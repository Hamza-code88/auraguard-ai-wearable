"use client";

import { use, useEffect, useRef, useState } from "react";
import { Smartphone, Activity, ShieldAlert } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type { MotionBridgePacket } from "@/lib/types";

export default function PhoneMotionBridgePage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const [active, setActive] = useState(false);
  const [accelG, setAccelG] = useState(1.0);
  const [statusText, setStatusText] = useState(
    "Tap Enable Motion Sensors to link your phone to the 3D Watch Twin."
  );
  const channelRef = useRef<ReturnType<
    NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]
  > | null>(null);
  const twistPeakTimesRef = useRef<number[]>([]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !isSupabaseConfigured()) {
      setStatusText("Supabase environment is not configured.");
      return;
    }

    const ch = client.channel(`motion-bridge:${sessionId}`);
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        setStatusText("Bridge channel ready. Enable motion sensors below.");
      }
    });
    channelRef.current = ch;

    return () => {
      void client.removeChannel(ch);
    };
  }, [sessionId]);

  const sendPacket = (packet: MotionBridgePacket) => {
    if (!channelRef.current) return;
    void channelRef.current.send({
      type: "broadcast",
      event: "motion",
      payload: packet,
    });
  };

  const enableSensors = async () => {
    try {
      const dm = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (typeof dm?.requestPermission === "function") {
        const res = await dm.requestPermission();
        if (res !== "granted") {
          setStatusText("Motion permission denied by browser.");
          return;
        }
      }

      setActive(true);
      setStatusText("Live streaming IMU motion to simulator...");

      let lastSent = 0;
      const onMotion = (e: DeviceMotionEvent) => {
        const now = Date.now();
        if (now - lastSent < 120) return;
        lastSent = now;

        const ax = e.accelerationIncludingGravity?.x ?? 0;
        const ay = e.accelerationIncludingGravity?.y ?? 0;
        const az = e.accelerationIncludingGravity?.z ?? 9.81;
        const gForce = Math.sqrt(ax * ax + ay * ay + az * az) / 9.81;

        const rotAlpha = Math.abs(e.rotationRate?.alpha ?? 0);
        const rotBeta = Math.abs(e.rotationRate?.beta ?? 0);
        const gyro = Math.max(rotAlpha, rotBeta);

        if (gyro > 240) {
          twistPeakTimesRef.current = [
            ...twistPeakTimesRef.current.filter((t) => now - t < 2800),
            now,
          ];
        }

        const twistDetected = twistPeakTimesRef.current.length >= 3;
        const shakeDetected = gForce > 2.3;

        setAccelG(Number(gForce.toFixed(2)));
        sendPacket({
          sessionId,
          accelG: gForce,
          gyroDegPerSec: gyro,
          twistDetected,
          shakeDetected,
          timestamp: now,
        });
      };

      window.addEventListener("devicemotion", onMotion);
    } catch {
      setStatusText("DeviceMotion API unavailable on this device/browser.");
    }
  };

  const triggerManualTest = (type: "shake" | "twist") => {
    sendPacket({
      sessionId,
      accelG: type === "shake" ? 3.5 : 2.1,
      gyroDegPerSec: type === "twist" ? 450 : 310,
      twistDetected: type === "twist",
      shakeDetected: type === "shake",
      timestamp: Date.now(),
    });
    setStatusText(
      type === "twist"
        ? "Sent Silent 3× Wrist-Twist SOS impulse!"
        : "Sent Struggle / Shake impulse!"
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAFA] p-6 text-[#111827]">
      <div className="w-full max-w-sm rounded-3xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex items-center gap-2 text-[12px] font-semibold tracking-wider text-[#6B7280] uppercase">
          <Smartphone className="h-4 w-4 text-[#10B981]" />
          <span>{APP_NAME} Motion Bridge</span>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          Phone IMU Sensor Link
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
          {statusText}
        </p>

        <div className="mt-5 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-center">
          <Activity className="mx-auto h-5 w-5 text-[#111827]" />
          <p className="tabular-nums mt-2 text-3xl font-bold">
            {accelG.toFixed(2)} g
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Session: {sessionId}
          </p>
        </div>

        <button
          type="button"
          onClick={enableSensors}
          disabled={active}
          className="mt-5 w-full rounded-full bg-[#111827] py-3 text-[14px] font-medium text-white transition-transform duration-100 active:scale-[0.97] disabled:opacity-50"
        >
          {active ? "Motion Streaming Active" : "Enable Motion Sensors"}
        </button>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => triggerManualTest("shake")}
            className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-[12px] font-medium text-[#111827] active:scale-[0.97]"
          >
            Test Struggle Shake
          </button>
          <button
            type="button"
            onClick={() => triggerManualTest("twist")}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/5 px-3 py-2.5 text-[12px] font-medium text-[#EF4444] active:scale-[0.97]"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Test 3× SOS</span>
          </button>
        </div>
      </div>
    </main>
  );
}
