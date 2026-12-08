"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, Lock, MapPin, Move } from "lucide-react";
import {
  APP_NAME,
  HERO_PREVIEW_STATES,
  type HeroPreviewState,
} from "@/lib/config";

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.36 };

function LiveWatchDialSvg({
  threatScore,
  isCritical,
}: {
  threatScore: number;
  isCritical: boolean;
}) {
  const ringColor = isCritical ? "#EF4444" : "#8AC4F2";
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (Math.max(6, threatScore) / 100) * circ;

  return (
    <div className="relative flex flex-col items-center justify-center py-1">
      <div className="h-4 w-14 rounded-t-xl bg-[#9DD0F6] shadow-inner" />

      <div className="relative flex h-36 w-32 items-center justify-center rounded-[28px] border border-[#E2E8F0] bg-white p-2 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.16)]">
        <span className="absolute top-12 -right-[3px] h-7 w-[3px] rounded-r bg-[#CBD5E1]" />

        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[21px] bg-[#05070B]">
          <svg className="h-24 w-24" viewBox="0 0 100 100">
            <path
              d="M6 52 H24 L29 41 L34 60 L39 48 H61 L66 39 L71 61 L76 49 H94"
              fill="none"
              stroke={
                isCritical ? "rgba(239,68,68,0.45)" : "rgba(138,196,242,0.38)"
              }
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="50"
              cy="52"
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="5.5"
            />
            <motion.circle
              cx="50"
              cy="52"
              r={r}
              fill="none"
              stroke={ringColor}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={circ}
              transform="rotate(-90 50 52)"
              animate={{ strokeDashoffset: dashOffset }}
              transition={SPRING_FLUID}
            />
            <path
              d="M50 36 C46.5 32.5 42 34.5 44 38.5 C45.5 41.2 50 43.5 50 43.5 C50 43.5 54.5 41.2 56 38.5 C58 34.5 53.5 32.5 50 36 Z"
              fill="#EF4444"
            />
            <path
              d="M50 46 L59 49.5 L58.2 60 C56.5 66 50 69.5 50 69.5 C50 69.5 43.5 66 41.8 60 L41 49.5 Z"
              fill="none"
              stroke={ringColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M50 48.5 L56.5 51 L55.8 59.5 C54.8 63.5 50 66.5 50 66.5 Z"
              fill={ringColor}
            />
          </svg>
          <span className="font-mono text-[9px] font-medium tracking-wider text-[#94A3B8]">
            {APP_NAME.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="h-4 w-14 rounded-b-xl bg-[#9DD0F6] shadow-inner" />
    </div>
  );
}

export function HeroInteractiveCard() {
  const [selectedId, setSelectedId] =
    useState<HeroPreviewState["id"]>("normal");

  const active =
    HERO_PREVIEW_STATES.find((s) => s.id === selectedId) ??
    HERO_PREVIEW_STATES[0];

  const isCritical = active.tone === "critical";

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
          {active.badge}
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Simulate child activity state"
        className="mt-4 grid grid-cols-3 gap-1 rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-1"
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

      <div className="mt-5 grid grid-cols-1 items-center gap-5 sm:grid-cols-[152px_1fr]">
        <div className="flex items-center justify-center rounded-[16px] border border-[#E5E7EB] bg-[#FAFAFA] p-3">
          <LiveWatchDialSvg
            threatScore={active.threatScore}
            isCritical={isCritical}
          />
        </div>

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
              {active.threatScore}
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
              {active.bpm}
              <span className="ml-1 text-[11px] font-normal text-[#64748B]">
                bpm
              </span>
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
            <span className="text-[11px] font-medium text-[#64748B]">
              Beat gap / Sweat
            </span>
            <p className="font-mono tabular-nums mt-1 text-[15px] leading-tight font-semibold text-[#0F172A]">
              {active.hrvMs}ms / {active.gsrUs}µS
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
            <span className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
              <Lock className="h-3 w-3 text-[#0EA5E9]" />
              <span>Wrist Clasp</span>
            </span>
            <p className="mt-1 text-[15px] leading-tight font-semibold text-[#0F172A]">
              {active.strapLocked ? "Locked" : "Unlocked"}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <Move className="h-3.5 w-3.5 text-[#64748B]" />
          {active.imuState}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#0EA5E9]" />
          {active.geoZone}
        </span>
      </div>

      <div className="mt-3 min-h-[84px] rounded-[16px] border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            <p className="text-[13px] font-semibold text-[#0F172A]">
              {active.verdict}
            </p>
            <p className="mt-1 max-w-prose text-[12.5px] leading-relaxed text-[#64748B]">
              {active.aiNote}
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
