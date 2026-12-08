"use client";

import { useEffect, useRef } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import type { ThreatLevel } from "@/lib/types";

interface ThreatGaugeProps {
  score: number;
  level: ThreatLevel;
  falseAlarmSuppressed: boolean;
  sirenMuted: boolean;
  onToggleMute: () => void;
}

export function ThreatGauge({
  score,
  level,
  falseAlarmSuppressed,
  sirenMuted,
  onToggleMute,
}: ThreatGaugeProps) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sirenTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isCritical = level === "CRITICAL";
  const isPreAlert = level === "PRE_ALERT";
  const ringColor = isCritical
    ? "#EF4444"
    : isPreAlert
      ? "#F59E0B"
      : "#10B981";

  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  // Web Audio dual-tone emergency siren when CRITICAL and unmuted
  useEffect(() => {
    if (!isCritical || sirenMuted) {
      if (sirenTimerRef.current) {
        clearInterval(sirenTimerRef.current);
        sirenTimerRef.current = null;
      }
      return;
    }

    const playBeep = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(660, ctx.currentTime + 0.25);

        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      } catch {
        // Browser autoplay policy may block until user interacts
      }
    };

    playBeep();
    sirenTimerRef.current = setInterval(playBeep, 900);

    return () => {
      if (sirenTimerRef.current) {
        clearInterval(sirenTimerRef.current);
        sirenTimerRef.current = null;
      }
    };
  }, [isCritical, sirenMuted]);

  const statusText = isCritical
    ? "CRITICAL ESCALATION"
    : isPreAlert
      ? "SILENT PRE-ALERT"
      : falseAlarmSuppressed
        ? "ACTIVE PLAY (IGNORED)"
        : "SAFE BASELINE";

  return (
    <div
      className={`rounded-2xl border p-5 transition-colors ${
        isCritical
          ? "border-[#EF4444]/40 bg-[#EF4444]/5"
          : "border-[#E5E7EB] bg-white"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
            Edge-AI Threat Index
          </p>
          <p
            className="mt-1 text-[13px] font-semibold"
            style={{ color: ringColor }}
          >
            {statusText}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827] transition-transform duration-100 active:scale-[0.97]"
        >
          {sirenMuted ? (
            <>
              <VolumeX className="h-3.5 w-3.5 text-[#6B7280]" />
              <span>Siren Muted</span>
            </>
          ) : (
            <>
              <Volume2
                className={`h-3.5 w-3.5 ${isCritical ? "text-[#EF4444]" : "text-[#10B981]"}`}
              />
              <span>{isCritical ? "Siren Active" : "Siren Ready"}</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-4 flex items-center gap-5">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="8"
            />
            <motion.circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              animate={{ strokeDashoffset: offset }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular-nums text-[30px] leading-none font-bold text-[#111827]">
              {score}
            </span>
            <span className="mt-1 text-[10px] font-medium text-[#6B7280] uppercase">
              / 100
            </span>
          </div>
        </div>

        <div className="space-y-1.5 text-[12px] text-[#4B5563]">
          <p>
            <span className="font-semibold text-[#111827]">0–30:</span> Calm
            baseline
          </p>
          <p>
            <span className="font-semibold text-[#111827]">31–55:</span>{" "}
            Rhythmic play (false-alarm suppressed)
          </p>
          <p>
            <span className="font-semibold text-[#111827]">56–79:</span>{" "}
            Silent pre-alert (audio buffer armed)
          </p>
          <p>
            <span className="font-semibold text-[#EF4444]">80–100:</span>{" "}
            Critical escalation + 10s MEMS clip
          </p>
        </div>
      </div>
    </div>
  );
}
