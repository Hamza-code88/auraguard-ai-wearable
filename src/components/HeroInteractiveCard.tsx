"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, Lock, MapPin, Move } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { getCanonicalScenarioSnapshot, SCENARIOS } from "@/lib/scenarios";
import {
  getSimulatorSyncState,
  subscribeSimulatorSyncState,
  updateSimulatorSyncState,
} from "@/lib/simulatorSync";
import type { ScenarioId } from "@/lib/types";

const AuraWatch3D = dynamic(
  () => import("@/components/AuraWatch3D").then((m) => m.AuraWatch3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] w-full items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] text-[12px] text-[#64748B]">
        Loading 3D watch...
      </div>
    ),
  }
);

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

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      setSelectedId(next.scenarioId);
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

  return (
    <div className="rounded-[24px] border border-[#E5E7EB] bg-white p-5 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.14)] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-semibold text-[#0F172A]">
          {APP_NAME} watch preview
        </span>
        <span
          className={`font-mono tabular-nums text-[12px] font-medium ${
            isCritical ? "text-[#EF4444]" : "text-[#10B981]"
          }`}
        >
          {scenario.badgeText}
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Simulate child activity state"
        className="mt-4 grid grid-cols-3 gap-1 rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-1"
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
              className={`tactile-btn relative rounded-[10px] px-2.5 py-2 text-[12px] font-medium ${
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
              <span className="relative z-10 block truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Real 3D Watch Render (same model as simulator) + Metrics */}
      <div className="mt-5 grid grid-cols-1 items-center gap-4 sm:grid-cols-[200px_1fr]">
        <AuraWatch3D
          bpm={sample.bpm}
          threatScore={assessment.threatScore}
          threatLevel={assessment.threatLevel}
          strapLocked={scenario.defaultStrapLocked}
          tamperIntact={scenario.defaultTamperIntact}
          exploded={false}
          bandOpen={false}
          compact
        />

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
            <span className="text-[11px] font-medium text-[#64748B]">
              Threat Score
            </span>
            <p
              className={`font-mono tabular-nums mt-1 text-[22px] leading-none font-semibold ${
                isCritical ? "text-[#EF4444]" : "text-[#0F172A]"
              }`}
            >
              {assessment.threatScore}
              <span className="text-[12px] font-normal text-[#64748B]">
                /100
              </span>
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
            <span className="text-[11px] font-medium text-[#64748B]">
              Heart Rate
            </span>
            <p className="font-mono tabular-nums mt-1 text-[22px] leading-none font-semibold text-[#0F172A]">
              {sample.bpm}
              <span className="ml-1 text-[11px] font-normal text-[#64748B]">
                bpm
              </span>
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
            <span className="text-[11px] font-medium text-[#64748B]">
              HRV (RMSSD) / Sweat
            </span>
            <p className="font-mono tabular-nums mt-1 text-[14px] leading-tight font-semibold text-[#0F172A]">
              {sample.hrvMs}ms / {sample.gsrUs}µS
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
            <span className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
              <Lock className="h-3 w-3 text-[#0EA5E9]" />
              <span>Wrist Clasp</span>
            </span>
            <p className="mt-1 text-[14px] leading-tight font-semibold text-[#0F172A]">
              {scenario.defaultStrapLocked ? "Locked" : "Tamper alert"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <Move className="h-3.5 w-3.5 text-[#64748B]" />
          {(sample.imuAccelG * 9.81).toFixed(1)} m/s²
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#0EA5E9]" />
          {scenario.coords.zoneLabel}
        </span>
      </div>

      <div className="mt-3 min-h-[84px] rounded-[16px] border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedId}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            <p className="text-[13px] font-semibold text-[#0F172A]">
              {scenario.verdict}
            </p>
            <p className="mt-1 max-w-prose text-[12.5px] leading-relaxed text-[#64748B]">
              {scenario.description}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center justify-between pt-1">
        <span className="text-[12px] text-[#64748B]">
          Checks run on the watch
        </span>
        <a
          href="#live-simulator"
          className="tactile-btn inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-semibold text-[#0F172A] hover:text-[#0EA5E9]"
        >
          <span>Open 3D Watch Below</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
