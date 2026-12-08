"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  BatteryCharging,
  Cpu,
  Eye,
  Hand,
  Lock,
  Mic,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { HARDWARE_BOM_SPEC } from "@/lib/config";

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.35 };

const ICON_MAP: Record<string, typeof Cpu> = {
  mcu: Cpu,
  ppg: Eye,
  gsr: Hand,
  imu: ShieldCheck,
  cellular: Radio,
  mic: Mic,
  clasp: Lock,
};

export function HardwareArchitectureSection() {
  const [activeId, setActiveId] = useState<string>(HARDWARE_BOM_SPEC[0].id);

  const selected =
    HARDWARE_BOM_SPEC.find((item) => item.id === activeId) ??
    HARDWARE_BOM_SPEC[0];

  const SelectedIcon = ICON_MAP[selected.id] ?? Cpu;

  return (
    <section
      id="hardware-arch"
      className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
              Target Reference Architecture (Digital Twin Prototype)
            </p>
            <h2 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#111827] sm:text-[40px]">
              Anti-tamper hardware blueprint built from off-the-shelf silicon.
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[#6B7280]">
              Designed around commercially available sensors, an app-locked
              solenoid wrist clasp, and a backup supercapacitor—modeled inside
              our interactive 3D Exploded Hardware View.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#6B7280]">
            <BatteryCharging className="h-3.5 w-3.5 text-[#10B981]" />
            <span>Phase 1 Software Twin • Bench Prototype in Phase 2</span>
          </div>
        </div>

        {/* Anti-Tamper Security Pillars */}
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
              <Lock className="h-4 w-4 text-[#111827]" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
              Parent-Locked Solenoid Clasp
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
              Electronically latched once fastened. Neither the child nor an
              aggressor can unbuckle the clasp without an authenticated parent
              command (includes concealed emergency safety pin).
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
              <BatteryCharging className="h-4 w-4 text-[#10B981]" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
              Conductive Strap Loop + Supercapacitor
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
              A continuous micro-wire runs through the silicone strap. Cutting
              the strap breaks continuity and fires a{" "}
              <span className="font-medium text-[#111827]">
                CRITICAL: STRAP TAMPERED
              </span>{" "}
              burst via a 3–5s backup supercapacitor.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
              <Hand className="h-4 w-4 text-[#111827]" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
              Optical Skin Check &amp; 3× Wrist SOS
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
              Backside optical PPG detects forced watch removal immediately,
              while a rapid 3× wrist-twist gesture lets an aware child trigger a
              silent distress alert.
            </p>
          </div>
        </div>

        {/* Interactive 7-Component BOM Explorer */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_1fr]">
          {/* Left: Component List */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {HARDWARE_BOM_SPEC.map((item, idx) => {
              const Icon = ICON_MAP[item.id] ?? Cpu;
              const isSelected = item.id === selected.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`relative flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition-transform duration-100 active:scale-[0.985] ${
                    isSelected
                      ? "border-[#111827] bg-white shadow-xs"
                      : "border-[#E5E7EB] bg-white/70 hover:bg-white"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="bom-active-indicator"
                      transition={SPRING_FLUID}
                      className="absolute inset-y-2 left-1 w-1 rounded-full bg-[#111827]"
                    />
                  )}
                  <div className="flex items-center gap-3 pl-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] text-[#111827]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.04em] text-[#6B7280] uppercase">
                        0{idx + 1} • {item.category}
                      </p>
                      <p className="text-[14px] font-semibold text-[#111827]">
                        {item.partName}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Detail Inspector */}
          <div className="flex flex-col justify-between rounded-3xl border border-[#E5E7EB] bg-white p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={selected.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA]">
                    <SelectedIcon className="h-5 w-5 text-[#111827]" />
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">
                      {selected.category}
                    </p>
                    <h3 className="text-[22px] font-semibold tracking-tight text-[#111827]">
                      {selected.partName}
                    </h3>
                  </div>
                </div>

                <div className="mt-6 space-y-5">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">
                      Primary Role
                    </p>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[#111827]">
                      {selected.role}
                    </p>
                  </div>

                  <div className="border-t border-[#E5E7EB] pt-4">
                    <p className="text-[11px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">
                      System Behavior
                    </p>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[#4B5563]">
                      {selected.engineeringDetail}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#10B981]/25 bg-[#10B981]/6 p-4">
                    <p className="text-[11px] font-semibold tracking-[0.06em] text-[#10B981] uppercase">
                      Privacy &amp; Safety Guarantee
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#111827]">
                      {selected.privacyOrSafetyNote}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <p className="mt-6 border-t border-[#E5E7EB] pt-4 text-[12px] text-[#6B7280]">
              Every component above is modeled in the{" "}
              <span className="font-medium text-[#111827]">
                Exploded Hardware View
              </span>{" "}
              inside the interactive 3D Simulator.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
