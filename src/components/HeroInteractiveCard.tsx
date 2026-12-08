"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  Droplets,
  Lock,
  MapPin,
  Move,
  Radio,
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  HERO_PREVIEW_STATES,
  type HeroPreviewState,
} from "@/lib/config";

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.38 };

export function HeroInteractiveCard() {
  const [selectedId, setSelectedId] =
    useState<HeroPreviewState["id"]>("normal");

  const active =
    HERO_PREVIEW_STATES.find((s) => s.id === selectedId) ??
    HERO_PREVIEW_STATES[0];

  const isCritical = active.tone === "critical";
  const accentColor = isCritical ? "#EF4444" : "#10B981";
  const gaugeRadius = 40;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset =
    gaugeCircumference - (active.threatScore / 100) * gaugeCircumference;

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-[0_20px_50px_-24px_rgba(17,24,39,0.12)] sm:p-6">
      {/* Top Bar: Digital Twin Status + Scenario Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <span className="text-[12px] font-medium tracking-[0.04em] text-[#6B7280] uppercase">
            Digital Twin Live Preview
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium ${
            isCritical
              ? "border-[#EF4444]/25 bg-[#EF4444]/8 text-[#EF4444]"
              : "border-[#10B981]/25 bg-[#10B981]/8 text-[#10B981]"
          }`}
        >
          {isCritical ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          {active.badge}
        </span>
      </div>

      {/* Tactile Segmented Scenario Control (Apple-style layoutId pill) */}
      <div
        role="tablist"
        aria-label="Test physiological state"
        className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-1"
      >
        {HERO_PREVIEW_STATES.map((item) => {
          const isSelected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(item.id)}
              className={`relative rounded-lg px-2.5 py-2 text-[12px] font-medium transition-transform duration-100 active:scale-[0.97] ${
                isSelected ? "text-[#111827]" : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="hero-scenario-pill"
                  transition={SPRING_FLUID}
                  className="absolute inset-0 rounded-lg border border-[#E5E7EB] bg-white shadow-xs"
                />
              )}
              <span className="relative z-10 block truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Readout: Threat Score Gauge + Key Telemetry Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
        {/* Circular Threat Score Gauge */}
        <div className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={gaugeRadius}
                fill="none"
                stroke="#E5E7EB"
                strokeWidth="7"
              />
              <motion.circle
                cx="50"
                cy="50"
                r={gaugeRadius}
                fill="none"
                stroke={accentColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={gaugeCircumference}
                animate={{ strokeDashoffset: gaugeOffset }}
                transition={SPRING_FLUID}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="tabular-nums text-[28px] leading-none font-semibold tracking-tight text-[#111827]">
                {active.threatScore}
              </span>
              <span className="mt-1 text-[10px] font-medium tracking-[0.06em] text-[#6B7280] uppercase">
                Threat
              </span>
            </div>
          </div>
        </div>

        {/* 2x2 Fixed-Dimension Sensor Readouts (zero layout shift) */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
              <Activity className="h-3.5 w-3.5 text-[#111827]" />
              <span>Heart Rate</span>
            </div>
            <p className="tabular-nums mt-1 text-[18px] font-semibold text-[#111827]">
              {active.bpm}{" "}
              <span className="text-[11px] font-normal text-[#6B7280]">BPM</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
              <Radio className="h-3.5 w-3.5 text-[#111827]" />
              <span>HRV Shock</span>
            </div>
            <p className="tabular-nums mt-1 text-[18px] font-semibold text-[#111827]">
              {active.hrvMs}{" "}
              <span className="text-[11px] font-normal text-[#6B7280]">ms</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
              <Droplets className="h-3.5 w-3.5 text-[#111827]" />
              <span>GSR Sweat</span>
            </div>
            <p className="tabular-nums mt-1 text-[18px] font-semibold text-[#111827]">
              {active.gsrUs}{" "}
              <span className="text-[11px] font-normal text-[#6B7280]">µS</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
              <Lock className="h-3.5 w-3.5 text-[#10B981]" />
              <span>Clasp Lock</span>
            </div>
            <p className="mt-1 text-[14px] font-semibold text-[#111827]">
              {active.strapLocked ? "Locked" : "Unlocked"}
            </p>
          </div>
        </div>
      </div>

      {/* Motion & Zone Strip */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 text-[12px]">
        <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[#4B5563]">
          <Move className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
          <span className="truncate">{active.imuState}</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[#4B5563]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" />
          <span className="truncate">{active.geoZone}</span>
        </div>
      </div>

      {/* Edge AI Interpretation Panel */}
      <div className="mt-3 min-h-[82px] rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <p className="text-[13px] font-semibold text-[#111827]">
              {active.verdict}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#6B7280]">
              {active.aiNote}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Action */}
      <div className="mt-4 flex items-center justify-between pt-1">
        <span className="text-[11px] text-[#6B7280]">
          Simulated telemetry • Local edge scoring
        </span>
        <Link
          href="/simulator"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111827] transition-transform duration-100 hover:underline active:scale-[0.98]"
        >
          <span>Open Full 3D Simulator</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
