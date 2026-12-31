"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Activity, Check, Heart, Lock, ShieldAlert, Waves } from "lucide-react";

const AuraWatch3D = dynamic(
  () => import("@/components/AuraWatch3D").then((m) => m.AuraWatch3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[215px] w-full flex-col items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] sm:h-[270px]">
        <div className="flex flex-col items-center rounded-[26px] border border-[#CBD5E1] bg-white px-7 py-5 shadow-[0_12px_30px_-18px_rgba(15,23,42,0.2)]">
          <span className="h-8 w-8 animate-pulse rounded-full border-2 border-[#0EA5E9]/40 bg-[#EFF6FF]" />
          <span className="mt-2.5 text-[11.5px] font-semibold text-[#0F172A]">
            AuraGuard
          </span>
          <span className="mt-0.5 text-[10.5px] text-[#64748B]">
            Loading 3D watch…
          </span>
        </div>
      </div>
    ),
  }
);
import { getCanonicalScenarioSnapshot, SCENARIOS } from "@/lib/scenarios";
import {
  getSimulatorSyncState,
  subscribeSimulatorSyncState,
  updateSimulatorSyncState,
} from "@/lib/simulatorSync";
import type { ScenarioId } from "@/lib/types";

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.36 };
const HERO_SCENARIO_IDS: ScenarioId[] = [
  "normal_walk",
  "park_running",
  "bad_touch_panic",
];

export function HeroInteractiveCard() {
  const [selectedId, setSelectedId] = useState<ScenarioId>(
    () => getSimulatorSyncState().scenarioId
  );
  const [strapLocked, setStrapLocked] = useState<boolean>(
    () => getSimulatorSyncState().strapLocked
  );

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      setSelectedId(next.scenarioId);
      setStrapLocked(next.strapLocked);
    });
  }, []);

  const handleSelectHeroScenario = (id: ScenarioId) => {
    const meta = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
    setSelectedId(meta.id);
    updateSimulatorSyncState({
      scenarioId: meta.id,
      insideSafeZone: meta.defaultInsideSafeZone,
      strapLocked: meta.defaultStrapLocked,
    });
  };

  // Single source of truth shared with SimulatorWorkspace
  const snapshot = useMemo(
    () => getCanonicalScenarioSnapshot(selectedId),
    [selectedId]
  );

  const { scenario, sample, assessment } = snapshot;
  const isCritical = assessment.threatLevel === "CRITICAL";
  const isPlay = assessment.falseAlarmSuppressed;
  const badgeColor = isCritical
    ? "bg-[#FEF2F2] text-[#B91C1C] border-[#EF4444]/25"
    : isPlay
      ? "bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]/25"
      : "bg-[#ECFDF5] text-[#047857] border-[#10B981]/25";
  const barColor = isCritical
    ? "#EF4444"
    : isPlay
      ? "#F59E0B"
      : "#10B981";

  return (
    <div className="rounded-[26px] border border-[#E5E7EB] bg-white p-5 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.14)] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Simulate child activity state"
          className="flex flex-1 flex-wrap gap-1 rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-1 sm:grid sm:grid-cols-3"
        >
          {HERO_SCENARIO_IDS.map((id) => {
            const item = getCanonicalScenarioSnapshot(id).scenario;
            const isSelected = id === selectedId;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectHeroScenario(id)}
                className={`tactile-btn relative flex-1 rounded-[10px] px-2 py-1.5 text-[11px] font-medium whitespace-nowrap sm:text-[11.5px] ${
                  isSelected
                    ? "text-[#0F172A]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="hero-scenario-pill"
                    transition={SPRING_FLUID}
                    className="absolute inset-0 rounded-[10px] border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
                  />
                )}
                <span className="relative z-10 block">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${badgeColor}`}
        >
          {isCritical ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          <span>{isCritical ? "Danger" : isPlay ? "Play" : "Safe"}</span>
        </span>
      </div>

      {!HERO_SCENARIO_IDS.includes(selectedId) && (
        <p className="mt-3 rounded-[10px] border border-[#EF4444]/25 bg-[#FEF2F2] px-3 py-1.5 text-[11.5px] font-medium text-[#B91C1C]">
          Active scenario: {scenario.label} (running in the simulator below)
        </p>
      )}

      {/* Main 2-column split: Live Interactive 3D Watch on left + 4 stacked metric cards on right */}
      <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-[1.15fr_0.85fr]">
        <AuraWatch3D
          compact
          bpm={sample.bpm}
          threatScore={assessment.threatScore}
          threatLevel={assessment.threatLevel}
          strapLocked={strapLocked}
          tamperIntact={scenario.id !== "strap_cut_tamper"}
          exploded={false}
          bandOpen={false}
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
          {/* 1. Threat Score */}
          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <span className="text-[11px] font-medium text-[#64748B]">
              Threat Score
            </span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-[22px] leading-none font-bold text-[#0F172A]">
                {assessment.threatScore}
              </span>
              <span
                className="text-[11.5px] font-semibold"
                style={{ color: barColor }}
              >
                {isCritical ? "Danger" : isPlay ? "Play" : "Safe"}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(8, assessment.threatScore)}%`,
                  backgroundColor: barColor,
                }}
              />
            </div>
          </div>

          {/* 2. Heart Rate */}
          <div className="flex items-center justify-between rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#EF4444]">
                <Heart className="h-3.5 w-3.5 fill-current" />
              </span>
              <div>
                <p className="text-[10.5px] font-medium text-[#64748B]">
                  Heart Rate
                </p>
                <p className="font-mono tabular-nums text-[15px] leading-tight font-bold text-[#0F172A]">
                  {sample.bpm}{" "}
                  <span className="text-[11px] font-normal text-[#64748B]">
                    bpm
                  </span>
                </p>
              </div>
            </div>
            <Activity className="h-5 w-7 text-[#EF4444]/80" />
          </div>

          {/* 3. HRV (RMSSD) */}
          <div className="flex items-center justify-between rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0EA5E9]">
                <Waves className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-[10.5px] font-medium text-[#64748B]">
                  HRV (RMSSD)
                </p>
                <p className="font-mono tabular-nums text-[15px] leading-tight font-bold text-[#0F172A]">
                  {sample.hrvMs}{" "}
                  <span className="text-[11px] font-normal text-[#64748B]">
                    ms
                  </span>
                </p>
              </div>
            </div>
            <span className="text-right">
              <span className="block text-[9.5px] font-medium text-[#64748B]">
                Sweat
              </span>
              <span className="font-mono text-[11px] text-[#64748B]">
                {sample.gsrUs} µS
              </span>
            </span>
          </div>

          {/* 4. Wrist Clasp */}
          <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#475569]">
              <Lock className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[10.5px] font-medium text-[#64748B]">
                Wrist Clasp
              </p>
              <p className="flex items-center gap-1.5 text-[13px] leading-tight font-bold text-[#0F172A]">
                <span>
                  {scenario.id === "strap_cut_tamper"
                    ? "Tamper"
                    : strapLocked
                      ? "Locked"
                      : "Unlocked"}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    scenario.id === "strap_cut_tamper"
                      ? "bg-[#EF4444]"
                      : strapLocked
                        ? "bg-[#10B981]"
                        : "bg-[#F59E0B]"
                  }`}
                />
              </p>
              <p className="text-[10px] text-[#64748B]">
                {scenario.id === "strap_cut_tamper"
                  ? "Simulated strap-cut alert ready"
                  : strapLocked
                    ? "Simulated clasp locked"
                    : "Unlocked (demo)"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom feature strip inside Hero card */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 border-t border-[#F1F5F9] pt-3 text-[11.5px] font-medium text-[#64748B]">
        <span>Simulated distress signals</span>
        <span>·</span>
        <span>Proposed hardware concept</span>
      </div>
    </div>
  );
}
