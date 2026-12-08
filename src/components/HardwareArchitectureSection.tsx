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

const SPRING_FLUID = { type: "spring" as const, bounce: 0, duration: 0.34 };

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
        <div className="max-w-2xl">
          <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
            A locked strap and standard sensors keep the watch on the wrist
          </h2>
          <p className="mt-4 max-w-prose text-[16px] leading-[1.6] text-[#475569]">
            Our hardware plan uses off-the-shelf chips, an electronic wrist
            clasp, a wire inside the strap, and a backup capacitor.
          </p>
        </div>

        <div className="mt-10 divide-y divide-[#E5E7EB] overflow-hidden rounded-[20px] border border-[#E5E7EB] bg-white md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-6">
            <div className="flex items-center gap-2.5 text-[14px] font-semibold text-[#0F172A]">
              <Lock className="h-4 w-4 text-[#0EA5E9]" strokeWidth={1.75} />
              <span>Parent-locked clasp</span>
            </div>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[#475569]">
              Once snapped shut, the clasp stays locked until the parent unlocks
              it from their panel. A hidden pin lets adults release it in an
              emergency.
            </p>
          </div>

          <div className="p-6">
            <div className="flex items-center gap-2.5 text-[14px] font-semibold text-[#0F172A]">
              <BatteryCharging
                className="h-4 w-4 text-[#10B981]"
                strokeWidth={1.75}
              />
              <span>Strap wire and backup power</span>
            </div>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[#475569]">
              Cutting the silicone band breaks a thin wire inside it. A backup
              supercapacitor gives 3 to 5 seconds of power to send an alert even
              if someone pulls the battery.
            </p>
          </div>

          <div className="p-6">
            <div className="flex items-center gap-2.5 text-[14px] font-semibold text-[#0F172A]">
              <Hand className="h-4 w-4 text-[#0EA5E9]" strokeWidth={1.75} />
              <span>Skin check and 3x twist SOS</span>
            </div>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[#475569]">
              The back sensor checks that the watch stays against skin. If a
              child wants to call for help quietly, three quick wrist twists
              send a silent alert.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_1fr]">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {HARDWARE_BOM_SPEC.map((item) => {
              const Icon = ICON_MAP[item.id] ?? Cpu;
              const isSelected = item.id === selected.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`tactile-btn relative flex items-center gap-3 rounded-[16px] border px-4 py-3 text-left ${
                    isSelected
                      ? "border-[#0F172A] bg-white shadow-[0_2px_8px_rgba(15,23,42,0.05)]"
                      : "border-[#E5E7EB] bg-white/70 hover:border-[#CBD5E1] hover:bg-white"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="bom-active-indicator"
                      transition={SPRING_FLUID}
                      className="absolute inset-y-2.5 left-1 w-1 rounded-full bg-[#0EA5E9]"
                    />
                  )}
                  <span className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-[#FAFAFA] text-[#0F172A]">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#64748B]">
                      {item.category}
                    </p>
                    <p className="truncate text-[14px] font-semibold text-[#0F172A]">
                      {item.partName}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between rounded-[24px] border border-[#E5E7EB] bg-white p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={selected.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16 }}
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-[#E5E7EB] bg-[#FAFAFA]">
                    <SelectedIcon
                      className="h-5 w-5 text-[#0EA5E9]"
                      strokeWidth={1.75}
                    />
                  </span>
                  <div>
                    <p className="text-[12px] font-medium text-[#64748B]">
                      {selected.category}
                    </p>
                    <h3 className="text-[21px] font-semibold tracking-tight text-[#0F172A]">
                      {selected.partName}
                    </h3>
                  </div>
                </div>

                <div className="mt-6 space-y-5">
                  <div>
                    <p className="text-[12px] font-medium text-[#64748B]">
                      What it does
                    </p>
                    <p className="mt-1 max-w-prose text-[15px] leading-relaxed text-[#0F172A]">
                      {selected.role}
                    </p>
                  </div>

                  <div className="border-t border-[#E5E7EB] pt-4">
                    <p className="text-[12px] font-medium text-[#64748B]">
                      How it works
                    </p>
                    <p className="mt-1 max-w-prose text-[14px] leading-relaxed text-[#475569]">
                      {selected.engineeringDetail}
                    </p>
                  </div>

                  <div className="rounded-[16px] border border-[#0EA5E9]/20 bg-[#F0F9FF] p-4">
                    <p className="text-[12px] font-semibold text-[#0284C7]">
                      Safety and privacy detail
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#0F172A]">
                      {selected.privacyOrSafetyNote}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <p className="mt-6 border-t border-[#E5E7EB] pt-4 text-[12px] text-[#64748B]">
              Inspect this component inside the interactive{" "}
              <span className="font-medium text-[#0F172A]">
                Exploded Hardware View
              </span>{" "}
              in the 3D simulator.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
