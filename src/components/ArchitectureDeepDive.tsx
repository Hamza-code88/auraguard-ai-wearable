"use client";

import { useEffect, useState } from "react";
import { Cpu, Radio, ShieldAlert } from "lucide-react";
import { DetectionMatrixSection } from "@/components/DetectionMatrixSection";
import { ConnectivityArchitectureSection } from "@/components/ConnectivityArchitectureSection";
import { HardwareArchitectureSection } from "@/components/HardwareArchitectureSection";

type ArchTab = "detection" | "connectivity" | "hardware";

const TABS: {
  id: ArchTab;
  label: string;
  anchor: string;
  icon: typeof ShieldAlert;
}[] = [
  {
    id: "detection",
    label: "Threat Detection",
    anchor: "detection-matrix",
    icon: ShieldAlert,
  },
  {
    id: "connectivity",
    label: "Connectivity",
    anchor: "connectivity",
    icon: Radio,
  },
  {
    id: "hardware",
    label: "Hardware Plan",
    anchor: "hardware-arch",
    icon: Cpu,
  },
];

export function ArchitectureDeepDive() {
  const [activeTab, setActiveTab] = useState<ArchTab>("detection");

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === "#connectivity") setActiveTab("connectivity");
      else if (hash === "#hardware-arch") setActiveTab("hardware");
      else if (hash === "#detection-matrix") setActiveTab("detection");
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  return (
    <section
      id="architecture"
      className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-12 sm:py-14"
    >
      {/* Render fallback anchor spans ONLY for tabs not currently mounted so IDs remain unique */}
      {activeTab !== "detection" && <span id="detection-matrix" className="sr-only" />}
      {activeTab !== "connectivity" && <span id="connectivity" className="sr-only" />}
      {activeTab !== "hardware" && <span id="hardware-arch" className="sr-only" />}

      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[26px] leading-[1.15] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
              How AuraGuard works under the hood
            </h2>
            <p className="mt-1.5 text-[14px] text-[#64748B]">
              Switch between on-watch AI detection, outdoor/indoor connectivity, and hardware specs.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Architecture details"
            className="grid w-full grid-cols-3 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white p-1 sm:inline-flex sm:w-fit"
            onKeyDown={(e) => {
              const idx = TABS.findIndex((t) => t.id === activeTab);
              if (e.key === "ArrowRight") {
                e.preventDefault();
                setActiveTab(TABS[(idx + 1) % TABS.length].id);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
              }
            }}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`arch-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="arch-tabpanel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3.5 sm:text-[12.5px] ${
                    selected
                      ? "bg-[#0F172A] text-white"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        id="arch-tabpanel"
        role="tabpanel"
        aria-labelledby={`arch-tab-${activeTab}`}
        className="mt-6 [&>section]:border-t-0 [&>section]:bg-transparent [&>section]:py-0"
      >
        {activeTab === "detection" && <DetectionMatrixSection />}
        {activeTab === "connectivity" && <ConnectivityArchitectureSection />}
        {activeTab === "hardware" && <HardwareArchitectureSection />}
      </div>
    </section>
  );
}
