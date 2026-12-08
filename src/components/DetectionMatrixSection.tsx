"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  Droplets,
  MapPin,
  Move,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { DETECTION_TIERS } from "@/lib/config";

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.36 };

export function DetectionMatrixSection() {
  const [selectedTierId, setSelectedTierId] = useState<string>(
    DETECTION_TIERS[1].id
  );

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
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
            Autonomic Nervous System Fusion
          </p>
          <h2 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#111827] sm:text-[40px]">
            Zero manual SOS. Reads involuntary fear in milliseconds.
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-[#6B7280]">
            Even when a child freezes in panic or does not understand
            inappropriate touch, their sympathetic nervous system reacts
            immediately. Multi-sensor fusion separates active playground running
            from acute distress.
          </p>
        </div>

        {/* 4-Tier Selector Grid */}
        <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                onClick={() => setSelectedTierId(tier.id)}
                className={`relative rounded-2xl border p-4 text-left transition-transform duration-100 active:scale-[0.98] ${
                  isSelected
                    ? "border-[#111827] bg-[#FAFAFA]"
                    : "border-[#E5E7EB] bg-white hover:border-[#D1D5DB]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="detection-tier-ring"
                    transition={SPRING_FLUID}
                    className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-[#111827]"
                  />
                )}
                <div className="flex items-center justify-between">
                  <span className="tabular-nums text-[12px] font-semibold tracking-tight text-[#6B7280]">
                    Score {tier.range}
                  </span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                </div>
                <p className="mt-2 text-[15px] font-semibold text-[#111827]">
                  {tier.title}
                </p>
                <p className="mt-1 text-[13px] text-[#6B7280]">
                  {tier.scenario}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selected Tier Signal Breakdown (Fixed min-height to avoid layout shift) */}
        <div className="mt-6 rounded-3xl border border-[#E5E7EB] bg-[#FAFAFA] p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1 text-[12px] font-semibold"
                      style={{
                        borderColor: `${toneAccent}40`,
                        color: toneAccent,
                      }}
                    >
                      {active.tone === "critical" ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {active.status}
                    </span>
                    <span className="tabular-nums text-[13px] font-medium text-[#6B7280]">
                      Threat Range {active.range}
                    </span>
                  </div>
                  <h3 className="mt-2 text-[22px] font-semibold tracking-tight text-[#111827]">
                    {active.scenario}
                  </h3>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#111827]">
                  <Sparkles className="h-4 w-4 text-[#10B981]" />
                  <span>{active.action}</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#6B7280]">
                    <Activity className="h-4 w-4 text-[#111827]" />
                    <span>PPG HR / HRV</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#111827]">
                    {active.ppg}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#6B7280]">
                    <Droplets className="h-4 w-4 text-[#111827]" />
                    <span>GSR Micro-Sweat</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#111827]">
                    {active.gsr}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#6B7280]">
                    <Move className="h-4 w-4 text-[#111827]" />
                    <span>6-Axis IMU</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#111827]">
                    {active.imu}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[#6B7280]">
                    <MapPin className="h-4 w-4 text-[#111827]" />
                    <span>Geo-Fence Context</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#111827]">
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
