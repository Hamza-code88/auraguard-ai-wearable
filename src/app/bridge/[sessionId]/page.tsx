"use client";

import { use, useEffect, useRef, useState } from "react";
import { Smartphone, Activity, ShieldAlert, CheckCircle2 } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { getCanonicalScenarioSnapshot } from "@/lib/scenarios";
import { getSupabaseClient } from "@/lib/supabase";
import type { MotionBridgePacket, ScenarioId } from "@/lib/types";

export default function PhoneMotionBridgePage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const [active, setActive] = useState(false);
  const [accelG, setAccelG] = useState(1.0);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [statusText, setStatusText] = useState(
    "Tap Enable Motion Sensors and shake your phone for Silent SOS, or trigger any scenario below."
  );
  const twistPeakTimesRef = useRef<number[]>([]);
  const channelRef = useRef<ReturnType<
    NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]
  > | null>(null);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const ch = client.channel(`motion-bridge:${sessionId}`);
    ch.subscribe();
    channelRef.current = ch;
    return () => {
      void client.removeChannel(ch);
    };
  }, [sessionId]);

  const sendPacket = (packet: MotionBridgePacket) => {
    if (channelRef.current) {
      void channelRef.current.send({
        type: "broadcast",
        event: "motion",
        payload: packet,
      });
    }
    void fetch(`/api/motion/${sessionId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(packet),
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
      setStatusText("Sending phone motion to the simulator...");

      let lastSent = 0;
      const onMotion = (e: DeviceMotionEvent) => {
        const now = Date.now();
        if (now - lastSent < 180) return;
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
        if (twistDetected || shakeDetected) {
          const sosSnap = getCanonicalScenarioSnapshot("silent_wrist_sos");
          setConfirmation(
            `Silent SOS sent · Threat ${sosSnap.assessment.threatScore}`
          );
          sendPacket({
            sessionId,
            accelG: gForce,
            gyroDegPerSec: gyro,
            twistDetected: true,
            shakeDetected,
            scenarioId: "silent_wrist_sos",
            timestamp: now,
          });
        } else {
          sendPacket({
            sessionId,
            accelG: gForce,
            gyroDegPerSec: gyro,
            twistDetected: false,
            shakeDetected: false,
            timestamp: now,
          });
        }
      };

      window.addEventListener("devicemotion", onMotion);
    } catch {
      setStatusText("DeviceMotion API unavailable on this device/browser.");
    }
  };

  const triggerScenario = (id: ScenarioId, shortLabel: string) => {
    const snap = getCanonicalScenarioSnapshot(id);
    const score = snap.assessment.threatScore;
    sendPacket({
      sessionId,
      accelG: snap.sample.imuAccelG,
      gyroDegPerSec: snap.sample.imuGyroDegPerSec,
      twistDetected: id === "silent_wrist_sos",
      shakeDetected: id === "bad_touch_panic" || id === "silent_wrist_sos",
      scenarioId: id,
      timestamp: Date.now(),
    });
    setAccelG(snap.sample.imuAccelG);
    setConfirmation(`${shortLabel} sent · Threat ${score}`);
    setStatusText(
      id === "park_running"
        ? "Park Running active (no alert dispatched)."
        : `${shortLabel} synced to desktop simulator.`
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAFA] p-5 text-[#111827]">
      <div className="w-full max-w-sm rounded-3xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex items-center gap-2 text-[12px] font-semibold tracking-wider text-[#6B7280] uppercase">
          <Smartphone className="h-4 w-4 text-[#0EA5E9]" />
          <span>{APP_NAME} Mobile Remote</span>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          Phone motion &amp; scenarios
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
          {statusText}
        </p>

        <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-center">
          <Activity className="mx-auto h-5 w-5 text-[#111827]" />
          <p className="tabular-nums mt-1.5 text-3xl font-bold">
            {accelG.toFixed(2)} g
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Session: {sessionId}
          </p>
        </div>

        {confirmation && (
          <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-[#10B981]/30 bg-[#ECFDF5] px-3 py-2 text-[12px] font-semibold text-[#065F46]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
            <span>{confirmation}</span>
          </div>
        )}

        <button
          type="button"
          onClick={enableSensors}
          disabled={active}
          className="mt-4 w-full rounded-full bg-[#111827] py-3.5 text-[14px] font-medium text-white transition-transform duration-100 active:scale-[0.97] disabled:opacity-50"
        >
          {active ? "Shake Phone for Silent SOS" : "Enable Motion Sensors"}
        </button>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={() => triggerScenario("bad_touch_panic", "Panic")}
            className="w-full rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/8 px-4 py-3 text-[13px] font-semibold text-[#EF4444] active:scale-[0.98]"
          >
            Bad Touch / Panic
          </button>

          <button
            type="button"
            onClick={() => triggerScenario("strap_cut_tamper", "Bracelet Cut")}
            className="w-full rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/8 px-4 py-3 text-[13px] font-semibold text-[#EF4444] active:scale-[0.98]"
          >
            Bracelet (Strap) Cut
          </button>

          <button
            type="button"
            onClick={() => triggerScenario("silent_wrist_sos", "Silent SOS")}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#EF4444]/35 bg-white px-4 py-3 text-[13px] font-semibold text-[#EF4444] active:scale-[0.98]"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Silent 3x Wrist SOS</span>
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => triggerScenario("park_running", "Park Running")}
              className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-3 text-[12px] font-semibold text-[#0F172A] active:scale-[0.98]"
            >
              Park Running
            </button>
            <button
              type="button"
              onClick={() => triggerScenario("normal_walk", "Normal / Reset")}
              className="rounded-2xl border border-[#E5E7EB] bg-white px-3 py-3 text-[12px] font-semibold text-[#0F172A] active:scale-[0.98]"
            >
              Normal / Reset
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
