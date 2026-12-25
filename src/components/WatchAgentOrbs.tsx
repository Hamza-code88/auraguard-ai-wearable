"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Bell, ShieldAlert, Target } from "lucide-react";
import type { ScenarioId, ThreatLevel } from "@/lib/types";

interface WatchAgentOrbsProps {
  scenarioId: ScenarioId;
  threatScore: number;
  threatLevel: ThreatLevel;
  confidencePct: number;
  falseAlarmSuppressed: boolean;
  bpm: number;
  gsrUs: number;
  tamperIntact: boolean;
  insideSafeZone: boolean;
  lat: number;
  lng: number;
  triggerCount: number;
}

export function WatchAgentOrbs({
  scenarioId,
  threatScore,
  threatLevel,
  confidencePct,
  falseAlarmSuppressed,
  bpm,
  gsrUs,
  tamperIntact,
  insideSafeZone,
  lat,
  lng,
  triggerCount,
}: WatchAgentOrbsProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [litCount, setLitCount] = useState<number>(0);
  const timerIdsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    timerIdsRef.current.forEach(clearTimeout);
    timerIdsRef.current = [];

    if (triggerCount === 0) {
      setActiveIndex(null);
      setLitCount(0);
      return;
    }

    setLitCount(1);
    setActiveIndex(0);

    const t1 = setTimeout(() => {
      setLitCount(2);
      setActiveIndex(1);
    }, 320);
    const t2 = setTimeout(() => {
      setLitCount(3);
      setActiveIndex(2);
    }, 680);
    const t3 = setTimeout(() => {
      setLitCount(4);
      setActiveIndex(3);
    }, 1040);
    const t4 = setTimeout(() => {
      setActiveIndex(null);
    }, 1450);

    timerIdsRef.current = [t1, t2, t3, t4];
    return () => {
      timerIdsRef.current.forEach(clearTimeout);
      timerIdsRef.current = [];
    };
  }, [triggerCount, scenarioId]);

  const isCritical = threatLevel === "CRITICAL" || !tamperIntact;
  const hasRun = triggerCount > 0;

  const zoneShort = insideSafeZone
    ? scenarioId === "park_running"
      ? "Park Zone"
      : "School Zone"
    : "Unverified";

  const sensorStatus = !hasRun
    ? "Sensing live"
    : !tamperIntact
      ? `Cut · ${bpm} bpm`
      : isCritical
        ? `Spike · ${bpm} bpm`
        : falseAlarmSuppressed
          ? `Running · ${bpm} bpm`
          : `${bpm} bpm · ${gsrUs.toFixed(1)} µS`;

  const triageStatus = !hasRun
    ? "Risk scoring"
    : isCritical
      ? `Score ${threatScore} · ${confidencePct}% conf`
      : falseAlarmSuppressed
        ? `Score ${threatScore} · ${confidencePct}% Play`
        : `Score ${threatScore} · ${confidencePct}% Safe`;

  const parentStatus = !hasRun
    ? "Family summary"
    : isCritical
      ? "Danger alert sent"
      : falseAlarmSuppressed
        ? "No false alarm"
        : "No alert needed";

  const rescueStatus = !hasRun
    ? "GPS and dispatch"
    : isCritical
      ? `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`
      : `Standby · ${zoneShort}`;

  const orbs = [
    {
      name: "WatchSensorAgent",
      status: sensorStatus,
      gradient: "radial-gradient(circle at 32% 28%, #60A5FA, #2563EB 65%, #1D4ED8)",
      ring: "rgba(59, 130, 246, 0.22)",
      glow: "rgba(37, 99, 235, 0.45)",
      icon: Activity,
    },
    {
      name: "ThreatTriageAgent",
      status: triageStatus,
      gradient: isCritical
        ? "radial-gradient(circle at 32% 28%, #FCA5A5, #EF4444 65%, #DC2626)"
        : "radial-gradient(circle at 32% 28%, #FCD34D, #F59E0B 65%, #D97706)",
      ring: isCritical
        ? "rgba(239, 68, 68, 0.26)"
        : "rgba(245, 158, 11, 0.22)",
      glow: isCritical
        ? "rgba(239, 68, 68, 0.52)"
        : "rgba(245, 158, 11, 0.45)",
      icon: ShieldAlert,
    },
    {
      name: "ParentAlertAgent",
      status: parentStatus,
      gradient: isCritical
        ? "radial-gradient(circle at 32% 28%, #FCA5A5, #EF4444 65%, #DC2626)"
        : "radial-gradient(circle at 32% 28%, #C4B5FD, #8B5CF6 65%, #6D28D9)",
      ring: isCritical
        ? "rgba(239, 68, 68, 0.26)"
        : "rgba(139, 92, 246, 0.22)",
      glow: isCritical
        ? "rgba(239, 68, 68, 0.52)"
        : "rgba(124, 58, 237, 0.45)",
      icon: Bell,
    },
    {
      name: "RescueDispatchAgent",
      status: rescueStatus,
      gradient: "radial-gradient(circle at 32% 28%, #6EE7B7, #10B981 65%, #059669)",
      ring: "rgba(16, 185, 129, 0.22)",
      glow: "rgba(16, 185, 129, 0.45)",
      icon: Target,
    },
  ];

  return (
    <div className="relative">
      {/* Desktop: Full-height luminous vertical orb pipeline */}
      <div className="relative hidden flex-col justify-between gap-6 py-3 md:flex">
        {/* Soft glowing vertical spine connecting orb centers */}
        <div
          className="pointer-events-none absolute top-9 bottom-9 left-[24px] w-[3px] -translate-x-1/2 overflow-hidden rounded-full bg-[#E2E8F0]"
          aria-hidden="true"
        >
          {/* Base soft gradient tint */}
          <div
            className="h-full w-full opacity-35"
            style={{
              background:
                "linear-gradient(to bottom, #3B82F6, #F59E0B, #8B5CF6, #10B981)",
            }}
          />
          {/* Active animated flow fill */}
          <div
            className="absolute top-0 left-0 w-full rounded-full transition-all duration-300"
            style={{
              height:
                litCount === 0
                  ? "0%"
                  : litCount === 1
                    ? "16%"
                    : litCount === 2
                      ? "50%"
                      : litCount === 3
                        ? "84%"
                        : "100%",
              background: isCritical
                ? "linear-gradient(to bottom, #2563EB, #EF4444, #10B981)"
                : "linear-gradient(to bottom, #2563EB, #F59E0B, #7C3AED, #10B981)",
              boxShadow: "0 0 10px rgba(59,130,246,0.5)",
            }}
          />
          {activeIndex !== null && (
            <div
              className="absolute left-0 h-10 w-full animate-pulse rounded-full bg-white/90 blur-[1px] transition-all duration-300"
              style={{ top: `${activeIndex * 28}%` }}
            />
          )}
        </div>

        {orbs.map((orb, idx) => {
          const Icon = orb.icon;
          const isLit = !hasRun ? true : idx < litCount;
          const isCurrent = activeIndex === idx;

          return (
            <div
              key={orb.name}
              className={`relative flex items-center gap-3.5 transition-all duration-300 ${
                !hasRun ? "opacity-55" : isLit ? "opacity-100" : "opacity-40"
              }`}
            >
              {/* Luminous Orb with outer halo ring */}
              <span
                className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-300 ${
                  isCurrent ? "scale-110" : "scale-100"
                }`}
                style={{
                  background: orb.gradient,
                  boxShadow:
                    isCurrent || (hasRun && isLit && isCritical && (idx === 1 || idx === 2))
                      ? `0 0 0 6px ${orb.ring}, 0 0 24px ${orb.glow}`
                      : `0 0 0 5px ${orb.ring}, 0 6px 16px -4px ${orb.glow}`,
                }}
              >
                <Icon className="h-5 w-5 drop-shadow-xs" strokeWidth={2.2} />
              </span>

              {/* Agent Name + Live Status */}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold tracking-tight text-[#0F172A]">
                  {orb.name}
                </p>
                <p
                  className={`truncate text-[11.5px] font-medium ${
                    hasRun && isCritical && (idx === 1 || idx === 2)
                      ? "text-[#EF4444]"
                      : "text-[#64748B]"
                  }`}
                >
                  {orb.status}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile: Ultra-compact 4-orb horizontal flow row below the 3D watch */}
      <div className="grid grid-cols-4 gap-1.5 pt-1 md:hidden">
        {orbs.map((orb, idx) => {
          const Icon = orb.icon;
          const isLit = !hasRun ? true : idx < litCount;
          const isCurrent = activeIndex === idx;
          const shortLabel =
            idx === 0
              ? "Sensor"
              : idx === 1
                ? "Triage"
                : idx === 2
                  ? "Alert"
                  : "Dispatch";

          return (
            <div
              key={orb.name}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-xl bg-[#FAFAFA] px-1 py-1.5 text-center transition-all duration-300 ${
                !hasRun ? "opacity-60" : isLit ? "opacity-100" : "opacity-45"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-300 ${
                  isCurrent ? "scale-110" : "scale-100"
                }`}
                style={{
                  background: orb.gradient,
                  boxShadow: isLit
                    ? `0 0 0 3px ${orb.ring}, 0 4px 10px -2px ${orb.glow}`
                    : `0 0 0 2px ${orb.ring}`,
                }}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <span className="w-full truncate text-[10px] font-semibold text-[#0F172A]">
                {shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
