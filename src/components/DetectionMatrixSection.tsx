"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Activity, Droplets, MapPin, Move } from "lucide-react";
import { DETECTION_TIERS } from "@/lib/config";
import { subscribeSimulatorSyncState } from "@/lib/simulatorSync";
import type { ScenarioId } from "@/lib/types";

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.34 };

function mapScenarioToTierId(scenarioId: ScenarioId): string {
  if (scenarioId === "normal_walk") return DETECTION_TIERS[0].id;
  if (scenarioId === "park_running") return DETECTION_TIERS[1].id;
  return DETECTION_TIERS[3].id;
}

export function DetectionMatrixSection() {
  const [selectedTierId, setSelectedTierId] = useState<string>(
    DETECTION_TIERS[0].id
  );

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      setSelectedTierId(mapScenarioToTierId(next.scenarioId));
    });
  }, []);

  const active =
    DETECTION_TIERS.find((tier) => tier.id === selectedTierId) ??
    DETECTION_TIERS[0];

  const toneAccent =
    active.tone === "critical"
      ? "#EF4444"
      : active.tone === "warning"
        ? "#F59E0B"
        : "#10B981";

  return (
    <section
      id="biological-ai"
      className="border-t border-[#E5E7EB] bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
            The watch ignores running and catches sudden fear
          </h2>
          <p className="mt-4 max-w-prose text-[16px] leading-[1.6] text-[#475569]">
            A scared child may freeze or stay quiet. The watch checks heart
            rate, sweat speed, wrist movement, and location together so active
            play does not cause false alarms.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Autonomic threat tiers"
          className="mt-10 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {DETECTION_TIERS.map((tier) => {
            const isSelected = tier.id === active.id;
            const dotColor =
              tier.tone === "critical"
                ? "#EF4444"
                : tier.tone === "warning"
                  ? "#F59E0B"
                  : "#10B981";

            return (
              <button
                key={tier.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedTierId(tier.id)}
                className={`tactile-btn relative rounded-[16px] border p-4 text-left ${
                  isSelected
                    ? "border-[#0F172A] bg-[#FAFAFA]"
                    : "border-[#E5E7EB] bg-white hover:border-[#CBD5E1]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="detection-tier-ring"
                    transition={SPRING_FLUID}
                    className="pointer-events-none absolute inset-0 rounded-[16px] ring-1 ring-[#0F172A]"
                  />
                )}
                <div className="flex items-center justify-between">
                  <span className="font-mono tabular-nums text-[12px] font-medium text-[#64748B]">
                    Score {tier.range}
                  </span>
                </div>
                <p className="mt-2 text-[15px] font-semibold text-[#0F172A]">
                  {tier.title}
                </p>
                <p className="mt-0.5 text-[13px] text-[#64748B]">
                  {tier.scenario}
                </p>
                <span
                  className="mt-3 block h-[3px] w-full rounded-full"
                  style={{ backgroundColor: dotColor }}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-5 rounded-[24px] border border-[#E5E7EB] bg-[#FAFAFA] p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[13px] font-semibold"
                      style={{ color: toneAccent }}
                    >
                      {active.status}
                    </span>
                    <span className="font-mono tabular-nums text-[12px] text-[#64748B]">
                      (Score {active.range})
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-[22px] font-semibold tracking-tight text-[#0F172A]">
                    {active.scenario}
                  </h3>
                </div>

                <p className="rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#0F172A]">
                  {active.action}
                </p>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
                    <Activity
                      className="h-4 w-4 text-[#0EA5E9]"
                      strokeWidth={1.75}
                    />
                    <span>Heart rate &amp; HRV (RMSSD)</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#0F172A]">
                    {active.ppg}
                  </p>
                </div>

                <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
                    <Droplets
                      className="h-4 w-4 text-[#0EA5E9]"
                      strokeWidth={1.75}
                    />
                    <span>Skin sweat</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#0F172A]">
                    {active.gsr}
                  </p>
                </div>

                <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
                    <Move
                      className="h-4 w-4 text-[#0EA5E9]"
                      strokeWidth={1.75}
                    />
                    <span>Wrist motion</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#0F172A]">
                    {active.imu}
                  </p>
                </div>

                <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
                    <MapPin
                      className="h-4 w-4 text-[#0EA5E9]"
                      strokeWidth={1.75}
                    />
                    <span>Location zone</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#0F172A]">
                    {active.geo}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
