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
      ? "Simulated alert ready"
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
      gradient: "linear-gradient(135deg, #2563EB, #1D4ED8)",
      ring: "rgba(37, 99, 235, 0.16)",
      glow: "rgba(37, 99, 235, 0.28)",
      icon: Activity,
    },
    {
      name: "ThreatTriageAgent",
      status: triageStatus,
      gradient: isCritical
        ? "linear-gradient(135deg, #EF4444, #B91C1C)"
        : "linear-gradient(135deg, #F59E0B, #B45309)",
      ring: isCritical
        ? "rgba(239, 68, 68, 0.18)"
        : "rgba(245, 158, 11, 0.18)",
      glow: isCritical
        ? "rgba(239, 68, 68, 0.34)"
        : "rgba(217, 119, 6, 0.28)",
      icon: ShieldAlert,
    },
    {
      name: "ParentAlertAgent",
      status: parentStatus,
      gradient: isCritical
        ? "linear-gradient(135deg, #EF4444, #B91C1C)"
        : "linear-gradient(135deg, #7C3AED, #5B21B6)",
      ring: isCritical
        ? "rgba(239, 68, 68, 0.18)"
        : "rgba(124, 58, 237, 0.16)",
      glow: isCritical
        ? "rgba(239, 68, 68, 0.34)"
        : "rgba(109, 40, 217, 0.28)",
      icon: Bell,
    },
    {
      name: "RescueDispatchAgent",
      status: rescueStatus,
      gradient: "linear-gradient(135deg, #10B981, #047857)",
      ring: "rgba(16, 185, 129, 0.16)",
      glow: "rgba(5, 150, 105, 0.28)",
      icon: Target,
    },
  ];

  return (
    <div className="relative">
      {/* Desktop: Full-height luminous vertical orb pipeline */}
      <div className="relative hidden flex-col justify-between gap-6 py-3 md:flex">
        {/* Clean vertical spine connecting orb centers */}
        <div
          className="pointer-events-none absolute top-9 bottom-9 left-[24px] w-[2.5px] -translate-x-1/2 overflow-hidden rounded-full bg-[#E2E8F0]"
          aria-hidden="true"
        >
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
                ? "linear-gradient(to bottom, #2563EB, #EF4444, #059669)"
                : "linear-gradient(to bottom, #2563EB, #D97706, #6D28D9, #059669)",
            }}
          />
        </div>

        {orbs.map((orb, idx) => {
          const Icon = orb.icon;
          const isLit = !hasRun ? true : idx < litCount;
          const isCurrent = activeIndex === idx;

          return (
            <div
              key={orb.name}
              className={`relative flex items-center gap-3.5 transition-all duration-300 ${
                !hasRun ? "opacity-100" : isLit ? "opacity-100" : "opacity-55"
              }`}
            >
              {/* Solid high-contrast orb with crisp icon */}
              <span
                className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white text-white transition-transform duration-300 ${
                  isCurrent ? "scale-110" : "scale-100"
                }`}
                style={{
                  background: orb.gradient,
                  boxShadow:
                    isCurrent || (hasRun && isLit && isCritical && (idx === 1 || idx === 2))
                      ? `0 0 0 4px ${orb.ring}, 0 8px 18px -4px ${orb.glow}`
                      : `0 0 0 3px ${orb.ring}, 0 4px 10px -2px ${orb.glow}`,
                }}
              >
                <Icon className="h-5 w-5 text-white" strokeWidth={2.4} />
              </span>

              {/* Crisp dark Agent Name + readable Status */}
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold tracking-tight text-[#0F172A]">
                  {orb.name}
                </p>
                <p
                  className={`truncate text-[12px] font-medium ${
                    hasRun && isCritical && (idx === 1 || idx === 2)
                      ? "text-[#DC2626]"
                      : "text-[#475569]"
                  }`}
                >
                  {orb.status}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile: Clean high-contrast 4-orb horizontal flow row */}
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
              className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-1 py-1.5 text-center transition-all duration-300 ${
                !hasRun ? "opacity-100" : isLit ? "opacity-100" : "opacity-55"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white text-white transition-transform duration-300 ${
                  isCurrent ? "scale-110" : "scale-100"
                }`}
                style={{
                  background: orb.gradient,
                  boxShadow: `0 0 0 2px ${orb.ring}`,
                }}
              >
                <Icon className="h-3.5 w-3.5 text-white" strokeWidth={2.4} />
              </span>
              <span className="w-full truncate text-[10.5px] font-semibold text-[#0F172A]">
                {shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
