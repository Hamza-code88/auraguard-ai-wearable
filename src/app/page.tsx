import { ArrowDown, Check, X } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { AuraGuardWordmark } from "@/components/AuraGuardLogo";
import { Navbar } from "@/components/Navbar";
import { HeroInteractiveCard } from "@/components/HeroInteractiveCard";
import { SimulatorWorkspace } from "@/components/SimulatorWorkspace";
import { AssistantSection } from "@/components/AssistantSection";
import { ArchitectureDeepDive } from "@/components/ArchitectureDeepDive";
import { PageBootLoader } from "@/components/PageBootLoader";

export default function HomePage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAFAFA] text-[#0F172A]">
      <PageBootLoader />
      <Navbar />

      <main>
        {/* 1. HERO SECTION */}
        <section className="mx-auto max-w-6xl px-6 pt-8 pb-10 sm:pt-12 sm:pb-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <h1 className="text-[38px] leading-[1.05] font-semibold tracking-[-0.035em] text-[#0F172A] sm:text-[52px]">
                A child-safety wearable concept that detects panic signals.
              </h1>

              <p className="mt-4 max-w-prose text-[16px] leading-[1.55] text-[#475569]">
                Explore a browser simulation of how{" "}
                <span className="font-semibold text-[#0F172A]">{APP_NAME}</span>{" "}
                and a parent app could respond to distress, active play, and
                strap tampering. Proposed hardware is designed to lock onto the
                wrist until a parent unlocks it.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#live-simulator"
                  className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-6 py-3 text-[14px] font-medium text-white shadow-[0_6px_20px_-6px_rgba(15,23,42,0.35)] hover:bg-[#1E293B]"
                >
                  <span>Try the safety demo</span>
                  <ArrowDown className="h-4 w-4" />
                </a>

                <a
                  href="#assistant"
                  className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-5 py-3 text-[14px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
                >
                  <span>Ask the AI assistant</span>
                </a>
              </div>

              <div className="mt-7 grid grid-cols-3 gap-3 border-t border-[#E5E7EB] pt-5 sm:gap-5">
                <div>
                  <p className="font-mono tabular-nums text-[16px] font-semibold tracking-tight whitespace-nowrap text-[#0F172A] sm:text-[20px]">
                    No SOS tap
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#64748B] sm:text-[12.5px]">
                    In this demo flow
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-[16px] font-semibold tracking-tight whitespace-nowrap text-[#0F172A] sm:text-[20px]">
                    4 checks
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#64748B] sm:text-[12.5px]">
                    Heart, sweat, motion, GPS
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-[16px] font-semibold tracking-tight whitespace-nowrap text-[#0F172A] sm:text-[20px]">
                    LTE-M SIM
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#64748B] sm:text-[12.5px]">
                    Proposed hardware design
                  </p>
                </div>
              </div>
            </div>

            <HeroInteractiveCard />
          </div>
        </section>

        {/* 2. ALL-IN-ONE LIVE 3D SIMULATOR & PARENT COMMAND CENTER */}
        <section
          id="live-simulator"
          className="border-t border-[#E5E7EB] bg-[#F4F6F8] py-8 sm:py-10"
        >
          <SimulatorWorkspace />
        </section>

        {/* 2B. OFFICIAL OPEN AGENTIC WEB ASSISTANT (NEURO SAN + BYOK) */}
        <AssistantSection />

        {/* 3. WHY SOS BUTTONS FAIL & COMPARISON */}
        <section
          id="crisis-gap"
          className="border-t border-[#E5E7EB] bg-white py-12 sm:py-14"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
              <div>
                <h2 className="text-[24px] leading-[1.22] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
                  Why a child may be unable to press SOS
                </h2>
                <p className="mt-3 text-[14px] leading-[1.6] text-[#475569]">
                  Built for ages 4 to 14 on commutes, playgrounds, and care
                  settings when a child cannot press a button.
                </p>

                <div className="mt-5 divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                  <div className="py-3.5">
                    <h3 className="text-[14.5px] font-semibold text-[#0F172A]">
                      1. Children may freeze in fear
                    </h3>
                    <p className="mt-1 text-[13px] text-[#475569]">
                      Shock can make it hard for a child to unlock a screen or
                      hold an SOS key.
                    </p>
                  </div>
                  <div className="py-3.5">
                    <h3 className="text-[14.5px] font-semibold text-[#0F172A]">
                      2. Stress signals are only a cue
                    </h3>
                    <p className="mt-1 text-[13px] text-[#475569]">
                      Proposed sensors track heart rate and palm sweat spikes —
                      these cannot identify abuse or which body part was touched.
                    </p>
                  </div>
                  <div className="py-3.5">
                    <h3 className="text-[14.5px] font-semibold text-[#0F172A]">
                      3. Normal buckles come off
                    </h3>
                    <p className="mt-1 text-[13px] text-[#475569]">
                      Open straps are removed easily; the proposed {APP_NAME}{" "}
                      clasp design adds parent-app locking and cut-wire sensing.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-[#E5E7EB] bg-[#FAFAFA] p-4 sm:p-5">
                <div className="flex items-center justify-between px-1 pb-3.5">
                  <h3 className="text-[14.5px] font-semibold tracking-tight text-[#0F172A]">
                    How {APP_NAME} compares
                  </h3>
                  <span className="text-[11.5px] font-medium text-[#64748B]">
                    Design goals vs. typical devices
                  </span>
                </div>

                {/* Desktop 4-column matrix with elevated AuraGuard spotlight column */}
                <div className="hidden sm:grid sm:grid-cols-[1.25fr_0.85fr_0.85fr_1.15fr] sm:items-stretch">
                  {/* Column headers */}
                  <div className="px-3 py-2.5 text-[11.5px] font-medium text-[#64748B]">
                    Capability
                  </div>
                  <div className="px-3 py-2.5 text-[11.5px] font-medium text-[#64748B]">
                    Kids GPS
                  </div>
                  <div className="px-3 py-2.5 text-[11.5px] font-medium text-[#64748B]">
                    Medical
                  </div>
                  <div className="flex items-center gap-1.5 rounded-t-2xl border border-b-0 border-[#E5E7EB] bg-white px-4 py-2.5 shadow-[0_-4px_20px_-14px_rgba(15,23,42,0.1)]">
                    <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                    <span className="text-[12px] font-semibold text-[#0F172A]">
                      {APP_NAME}
                    </span>
                  </div>

                  {[
                    {
                      feature: "Hands-free panic detection",
                      gps: "Button only",
                      gpsBad: true,
                      med: "Seizures only",
                      medBad: false,
                      aura: "Heart, sweat, motion",
                    },
                    {
                      feature: "Parent-locked wrist strap",
                      gps: "Open buckle",
                      gpsBad: true,
                      med: "No lock",
                      medBad: true,
                      aura: "App lock + cut wire",
                    },
                    {
                      feature: "Ignores playground running",
                      gps: "No filter",
                      gpsBad: true,
                      med: "Clinic tuned",
                      medBad: false,
                      aura: "Step rhythm filter",
                    },
                    {
                      feature: "Cost & access",
                      gps: "Retail GPS",
                      gpsBad: false,
                      med: "$250–$1,000+ Rx",
                      medBad: false,
                      aura: "Low-cost build plan",
                      last: true,
                    },
                  ].map((row) => (
                    <div key={row.feature} className="contents">
                      <div className="flex items-center border-t border-[#E5E7EB] px-3 py-3.5 text-[13px] font-medium text-[#0F172A]">
                        {row.feature}
                      </div>
                      <div className="flex items-center gap-1.5 border-t border-[#E5E7EB] px-3 py-3.5 text-[12.5px] text-[#64748B]">
                        {row.gpsBad && (
                          <X className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                        )}
                        <span>{row.gps}</span>
                      </div>
                      <div className="flex items-center gap-1.5 border-t border-[#E5E7EB] px-3 py-3.5 text-[12.5px] tabular-nums text-[#64748B]">
                        {row.medBad && (
                          <X className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                        )}
                        <span>{row.med}</span>
                      </div>
                      <div
                        className={`flex items-center gap-2 border-x border-t border-[#E5E7EB] bg-white px-4 py-3.5 text-[12.5px] font-semibold text-[#0F172A] ${
                          row.last
                            ? "rounded-b-2xl border-b shadow-[0_12px_28px_-20px_rgba(15,23,42,0.16)]"
                            : ""
                        }`}
                      >
                        <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5]">
                          <Check className="h-3 w-3 text-[#10B981]" />
                        </span>
                        <span>{row.aura}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Mobile stacked cards (zero horizontal scroll) */}
                <div className="space-y-2.5 sm:hidden">
                  {[
                    {
                      feature: "Hands-free panic detection",
                      aura: "Heart, sweat, motion",
                      others: "Kids GPS: Button only · Medical: Seizures only",
                    },
                    {
                      feature: "Parent-locked wrist strap",
                      aura: "App lock + cut wire",
                      others: "Kids GPS: Open buckle · Medical: No lock",
                    },
                    {
                      feature: "Ignores playground running",
                      aura: "Step rhythm filter",
                      others: "Kids GPS: No filter · Medical: Clinic tuned",
                    },
                    {
                      feature: "Cost & access",
                      aura: "Low-cost build plan",
                      others: "Kids GPS: Retail GPS · Medical: $250–$1,000+ Rx",
                    },
                  ].map((row) => (
                    <div
                      key={row.feature}
                      className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5"
                    >
                      <p className="text-[12.5px] font-medium text-[#64748B]">
                        {row.feature}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0F172A]">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                        <span>{row.aura}</span>
                      </p>
                      <p className="mt-1 text-[11.5px] text-[#64748B]">
                        {row.others}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. TABBED DEEP DIVE (DETECTION | CONNECTIVITY | HARDWARE) */}
        <ArchitectureDeepDive />

        {/* 6. PRIVACY, FAQ & FINAL CTA */}
        <section
          id="hybrid-ecosystem"
          className="border-t border-[#E5E7EB] bg-white py-12 sm:py-14"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.95fr_1.05fr]">
              {/* Privacy Guarantee + 3 Threshold Chips */}
              <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <div>
                  <h2 className="text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] text-[#0F172A]">
                    Proposed on-watch privacy design
                  </h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569]">
                    Planned hardware avoids constant audio recording or cloud
                    streaming and only wakes LTE-M on high scores. In this web
                    demo, the AI assistant sends your prompt and relevant
                    synthetic simulator data to the configured AI provider;
                    optional browser location stays local only.
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3.5">
                  <div>
                    <p className="font-mono text-[13px] font-semibold text-[#0F172A]">
                      On wrist
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                      Pulse &amp; sweat
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[13px] font-semibold text-[#0F172A]">
                      Score 56–79
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                      Mic ready, parent heads-up
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[13px] font-semibold text-[#0F172A]">
                      Score 80–100
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                      Alert + GPS + 10s audio
                    </p>
                  </div>
                </div>
              </div>

              {/* Compact Collapsible FAQ */}
              <div className="rounded-[20px] border border-[#E5E7EB] bg-[#FAFAFA] p-6">
                <h3 className="text-[16px] font-semibold tracking-tight text-[#0F172A]">
                  Common questions
                </h3>
                <div className="mt-3 divide-y divide-[#E5E7EB]">
                  {[
                    [
                      "Will running or playing trigger false alarms?",
                      "In the Park Running demo, risk stays 44/100 and no alert is generated. Real-world false-alarm performance is untested.",
                    ],
                    [
                      "Does the watch listen or stream audio all day?",
                      "Proposed hardware keeps pulse and sweat on-device; a 10s audio clip is planned only at Critical (80+). This web demo records no real audio.",
                    ],
                    [
                      "What happens if someone cuts the strap?",
                      "In the proposed hardware design, breaking the tamper wire switches to backup power and triggers a Critical alert. This demo only simulates the alert.",
                    ],
                    [
                      "Does it require a phone nearby?",
                      "Proposed hardware includes LTE-M eSIM and GPS for outdoor coverage without a paired phone, depending on carrier signal and battery.",
                    ],
                  ].map(([q, a]) => (
                    <details key={q} className="group py-2.5">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[13.5px] font-medium text-[#0F172A]">
                        <span>{q}</span>
                        <span className="text-[17px] leading-none text-[#64748B] transition-transform group-open:rotate-45">
                          +
                        </span>
                      </summary>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569]">
                        {a}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative mt-6 overflow-hidden rounded-[20px] border border-[#E5E7EB] bg-[#FAFAFA] p-6 sm:p-8">
              <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[60%] md:block">
                <img
                  src="/images/ready-to-test-watch.jpg"
                  alt="AuraGuard watch danger alert notification"
                  className="h-full w-full object-cover object-right"
                />
                <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#FAFAFA] to-transparent" />
              </div>

              <div className="relative z-10 max-w-md">
                <h3 className="text-[20px] font-semibold tracking-tight text-[#0F172A]">
                  Ready to test the full safety loop?
                </h3>
                <p className="mt-1.5 text-[13.5px] text-[#475569]">
                  Trigger Panic, Silent SOS, or Strap Cut in the 3D simulator.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a
                    href="#live-simulator"
                    className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#1E293B]"
                  >
                    <span>Try a simulated alert</span>
                  </a>
                  <a
                    href="#assistant"
                    className="tactile-btn inline-flex items-center rounded-full border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
                  >
                    <span>Ask AuraGuard Assistant</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-[13px] text-[#64748B] sm:flex-row sm:items-center">
          <AuraGuardWordmark heightClass="h-[26px]" textClassName="text-[17px]" />
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-5 text-[13px] font-medium text-[#475569]"
          >
            <a href="#live-simulator" className="hover:text-[#0F172A]">
              Simulator
            </a>
            <a href="#assistant" className="hover:text-[#0F172A]">
              Assistant
            </a>
            <a href="#hardware-arch" className="hover:text-[#0F172A]">
              Hardware
            </a>
          </nav>
          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <span className="font-semibold text-[#475569]">
              Developer Resources:
            </span>
            <a
              href="/agent-manifest.json"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#CBD5E1] underline-offset-2 hover:text-[#0F172A]"
            >
              agent-manifest.json
            </a>
            <a
              href="/auraguard.network.json"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#CBD5E1] underline-offset-2 hover:text-[#0F172A]"
            >
              auraguard.network.json
            </a>
            <a
              href="/.well-known/nsdeploy.json"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#CBD5E1] underline-offset-2 hover:text-[#0F172A]"
            >
              nsdeploy.json
            </a>
          </div>
          <p className="text-[12px] text-[#64748B]">
            © {new Date().getFullYear()} {APP_NAME}. Software simulator &amp;
            hardware plan.
          </p>
        </div>
      </footer>
    </div>
  );
}
