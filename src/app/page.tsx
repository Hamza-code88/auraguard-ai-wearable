import Link from "next/link";
import {
  ArrowRight,
  Check,
  Cpu,
  Database,
  Lock,
  Network,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { Navbar } from "@/components/Navbar";
import { HeroInteractiveCard } from "@/components/HeroInteractiveCard";
import { DetectionMatrixSection } from "@/components/DetectionMatrixSection";
import { HardwareArchitectureSection } from "@/components/HardwareArchitectureSection";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111827]">
      <Navbar />

      <main>
        {/* 1. HERO SECTION */}
        <section className="mx-auto max-w-6xl px-6 pt-14 pb-20 sm:pt-20 sm:pb-28">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#4B5563]">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                <span>
                  Autonomous Behavioral Safety • Interactive Digital Twin
                </span>
              </div>

              <h1 className="mt-6 text-[40px] leading-[1.04] font-semibold tracking-[-0.03em] text-[#111827] sm:text-[54px]">
                Protection that senses danger when a child freezes.
              </h1>

              <p className="mt-5 max-w-xl text-[17px] leading-[1.6] text-[#4B5563]">
                Existing kids&apos; watches rely on manual SOS buttons that fail
                under fear, coercion, or tonic immobility.{" "}
                <span className="font-medium text-[#111827]">{APP_NAME}</span>{" "}
                fuses involuntary HRV shock, electrodermal fear sweat, and
                6-axis struggle kinematics locally on-device—paired with an
                app-locked anti-tamper wrist clasp.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/simulator"
                  className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-3.5 text-[14px] font-medium text-white shadow-sm transition-transform duration-100 hover:bg-[#1F2937] active:scale-[0.97]"
                >
                  <span>Launch Live Simulator</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <a
                  href="#hardware-arch"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-6 py-3.5 text-[14px] font-medium text-[#111827] transition-transform duration-100 hover:border-[#D1D5DB] active:scale-[0.97]"
                >
                  <span>Explore Hardware</span>
                </a>
              </div>

              {/* Crisp Metric Strip */}
              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[#E5E7EB] pt-6">
                <div>
                  <p className="tabular-nums text-[22px] font-semibold tracking-tight text-[#111827]">
                    0 taps
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#6B7280]">
                    Manual SOS required
                  </p>
                </div>
                <div>
                  <p className="tabular-nums text-[22px] font-semibold tracking-tight text-[#111827]">
                    4 signals
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#6B7280]">
                    PPG, GSR, IMU &amp; Geo
                  </p>
                </div>
                <div>
                  <p className="tabular-nums text-[22px] font-semibold tracking-tight text-[#111827]">
                    0 bytes
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#6B7280]">
                    Raw biometrics streamed
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Interactive Apple-grade Digital Twin Preview */}
            <HeroInteractiveCard />
          </div>
        </section>

        {/* 2. REAL-WORLD CRISIS & MARKET GAP */}
        <section
          id="crisis-gap"
          className="border-t border-[#E5E7EB] bg-white py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                Why Current Solutions Fail
              </p>
              <h2 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#111827] sm:text-[40px]">
                Passive GPS and manual buttons fail during real fear.
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-[#6B7280]">
                Designed for children aged 4–14 across school commutes,
                playgrounds, and non-verbal care environments where pressing an
                SOS button is unrealistic.
              </p>
            </div>

            {/* 3 Failure Modes */}
            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <span className="tabular-nums text-[12px] font-semibold text-[#EF4444]">
                  01 • TONIC IMMOBILITY
                </span>
                <h3 className="mt-2 text-[17px] font-semibold text-[#111827]">
                  Children freeze under shock
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
                  In sudden fear or coercion, the nervous system triggers
                  immobility—a panicked child cannot unlock a screen or hold an
                  SOS key.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <span className="tabular-nums text-[12px] font-semibold text-[#EF4444]">
                  02 • UNRECOGNIZED THREAT
                </span>
                <h3 className="mt-2 text-[17px] font-semibold text-[#111827]">
                  Young kids cannot report &ldquo;bad touch&rdquo;
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
                  Young or non-verbal children often do not consciously
                  understand inappropriate contact, yet their sympathetic
                  nervous system spikes immediately.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <span className="tabular-nums text-[12px] font-semibold text-[#EF4444]">
                  03 • FORCED REMOVAL
                </span>
                <h3 className="mt-2 text-[17px] font-semibold text-[#111827]">
                  Standard straps are easily discarded
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
                  Ordinary watches can be unbuckled and thrown away in seconds.
                  Without an electronic lock and conductive loop, tracking ends
                  when the watch leaves the wrist.
                </p>
              </div>
            </div>

            {/* Market & Tech Gap Comparison Table */}
            <div className="mt-10 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white">
              <div className="border-b border-[#E5E7EB] bg-[#FAFAFA] px-6 py-4">
                <h3 className="text-[15px] font-semibold text-[#111827]">
                  Market &amp; Technology Gap Comparison
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[12px] font-semibold tracking-[0.04em] text-[#6B7280] uppercase">
                      <th className="px-6 py-4">Capability</th>
                      <th className="px-6 py-4">Consumer Kids Watches</th>
                      <th className="px-6 py-4">
                        Clinical Wearables (e.g. Embrace2)
                      </th>
                      <th className="bg-[#10B981]/5 px-6 py-4 text-[#111827]">
                        {APP_NAME} Architecture
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    <tr>
                      <td className="px-6 py-4 font-medium text-[#111827]">
                        Autonomic Threat Detection (PPG + GSR + IMU)
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <X className="h-4 w-4 text-[#EF4444]" /> 0% (Manual
                          SOS)
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-4 w-4 text-[#10B981]" /> Clinical
                          epilepsy focus
                        </span>
                      </td>
                      <td className="bg-[#10B981]/5 px-6 py-4 font-medium text-[#111827]">
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-4 w-4 text-[#10B981]" /> Child
                          panic &amp; struggle fusion
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 font-medium text-[#111827]">
                        Parent-Locked Anti-Tamper Clasp &amp; Loop
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <X className="h-4 w-4 text-[#EF4444]" /> Standard
                          buckle
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <X className="h-4 w-4 text-[#EF4444]" /> None
                        </span>
                      </td>
                      <td className="bg-[#10B981]/5 px-6 py-4 font-medium text-[#111827]">
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-4 w-4 text-[#10B981]" /> Solenoid
                          lock + supercap loop
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 font-medium text-[#111827]">
                        Play vs. Panic False-Alarm Suppression
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">N/A</td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        Prescription / clinical tuning
                      </td>
                      <td className="bg-[#10B981]/5 px-6 py-4 font-medium text-[#111827]">
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-4 w-4 text-[#10B981]" /> Local
                          Edge-AI cadence filter
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 font-medium text-[#111827]">
                        Accessibility &amp; Target Positioning
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        Mass consumer (GPS only)
                      </td>
                      <td className="px-6 py-4 text-[#6B7280]">
                        $250–$1,000+ Rx device
                      </td>
                      <td className="bg-[#10B981]/5 px-6 py-4 font-medium text-[#111827]">
                        Target low-cost consumer architecture
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* 3. BIOLOGICAL DETECTION & FALSE-ALARM MATRIX */}
        <DetectionMatrixSection />

        {/* 4. HARDWARE ARCHITECTURE & BOM EXPLORER */}
        <HardwareArchitectureSection />

        {/* 5. PRIVACY-FIRST HYBRID AI & OPEN ECOSYSTEM */}
        <section
          id="hybrid-ecosystem"
          className="border-t border-[#E5E7EB] bg-white py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                Privacy is the Architecture, Not a Setting
              </p>
              <h2 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#111827] sm:text-[40px]">
                One local Edge-AI core. Zero continuous surveillance.
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-[#6B7280]">
                A child-safety wearable must never become a cloud surveillance
                microphone. Continuous raw biometrics stay on the device; only
                verified incident packets escalate across the parent ecosystem.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <Cpu className="h-5 w-5 text-[#111827]" />
                <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
                  1. Local Edge Inference
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
                  <code className="rounded bg-white px-1.5 py-0.5 text-[12px] text-[#111827]">
                    threatEngine.ts
                  </code>{" "}
                  evaluates PPG, GSR slope, and IMU rhythms locally. Raw streams
                  are never uploaded.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <Network className="h-5 w-5 text-[#111827]" />
                <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
                  2. Open Agentic Network
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
                  Four discoverable web agents (Sensor, Triage, Parent Alert,
                  and Rescue Dispatch) coordinate autonomous escalation via an
                  open network manifest.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <PhoneCall className="h-5 w-5 text-[#111827]" />
                <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
                  3. Parent Triage &amp; Voice Line
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
                  On Critical alerts, LLM triage converts multi-sensor spikes
                  into a plain 2-sentence brief alongside real-time strap
                  lock/unlock sync and voice rescue escalation.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <Database className="h-5 w-5 text-[#111827]" />
                <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
                  4. Federated &amp; Verifiable Proof
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">
                  Off-device model updates aggregate without raw biometrics,
                  while Critical incident hashes anchor immutable proof so
                  records cannot be altered.
                </p>
              </div>
            </div>

            {/* Bottom Launch Banner */}
            <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#E5E7EB] bg-[#FAFAFA] p-8 sm:flex-row sm:items-center sm:p-10">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#10B981]">
                  <Sparkles className="h-4 w-4" />
                  <span>ZERO-HARDWARE INTERACTIVE DEMO</span>
                </div>
                <h3 className="mt-2 text-[24px] font-semibold tracking-tight text-[#111827] sm:text-[28px]">
                  Test all 5 autonomic scenarios in the 3D Digital Twin.
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
                  Rotate the 3D smartwatch, toggle the Exploded Hardware View,
                  verify how Park Running suppresses false alarms, and test
                  remote strap locking in real time.
                </p>
              </div>

              <Link
                href="/simulator"
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#111827] px-6 py-3.5 text-[14px] font-medium text-white shadow-sm transition-transform duration-100 hover:bg-[#1F2937] active:scale-[0.97]"
              >
                <span>Open Live Simulator</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-[13px] text-[#6B7280] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-[#111827]">
            <ShieldCheck className="h-4 w-4 text-[#10B981]" />
            <span className="font-semibold">{APP_NAME}</span>
            <span className="text-[#6B7280]">
              • Autonomous Child Safety Digital Twin
            </span>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-[#6B7280]">
            <Lock className="h-3.5 w-3.5" />
            <span>
              Interactive Software Digital Twin &amp; Reference Architecture
              (Bench Hardware Prototype: Phase 2).
            </span>
          </p>
        </div>
      </footer>
    </div>
  );
}
