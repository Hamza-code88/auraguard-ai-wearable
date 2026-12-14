import {
  ArrowDown,
  Check,
  Cpu,
  Database,
  Lock,
  Network,
  PhoneCall,
  X,
} from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { AuraGuardWordmark } from "@/components/AuraGuardLogo";
import { Navbar } from "@/components/Navbar";
import { HeroInteractiveCard } from "@/components/HeroInteractiveCard";
import { SimulatorWorkspace } from "@/components/SimulatorWorkspace";
import { ConnectivityArchitectureSection } from "@/components/ConnectivityArchitectureSection";
import { DetectionMatrixSection } from "@/components/DetectionMatrixSection";
import { HardwareArchitectureSection } from "@/components/HardwareArchitectureSection";
import { AgentNetworkSection } from "@/components/AgentNetworkSection";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0F172A]">
      <Navbar />

      <main>
        {/* 1. HERO SECTION */}
        <section className="mx-auto max-w-6xl px-6 pt-12 pb-16 sm:pt-20 sm:pb-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <h1 className="text-[42px] leading-[1.04] font-semibold tracking-[-0.035em] text-[#0F172A] sm:text-[54px]">
                The watch that calls for help when a child freezes.
              </h1>

              <p className="mt-6 max-w-prose text-[17px] leading-[1.6] text-[#475569]">
                Kids&apos; watches rely on SOS buttons, which fail when a child
                is too scared to move or too young to understand danger.{" "}
                <span className="font-semibold text-[#0F172A]">{APP_NAME}</span>{" "}
                reads heart rate, sudden sweat, and sharp wrist pulls right on
                the watch, and locks onto the wrist until a parent unlocks it.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#live-simulator"
                  className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-6 py-3.5 text-[14px] font-medium text-white shadow-[0_6px_20px_-6px_rgba(15,23,42,0.35)] hover:bg-[#1E293B]"
                >
                  <span>Test Panic &amp; 3D Watch Live</span>
                  <ArrowDown className="h-4 w-4" />
                </a>

                <a
                  href="#connectivity"
                  className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-5 py-3.5 text-[14px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
                >
                  <span>How it connects outdoors</span>
                </a>
              </div>

              <p className="mt-3 text-[12px] text-[#64748B]">
                Interactive · No signup required
              </p>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-[#E5E7EB] pt-6">
                <div>
                  <p className="font-mono tabular-nums text-[22px] font-semibold tracking-tight text-[#0F172A]">
                    0 taps
                  </p>
                  <p className="mt-1 text-[13px] text-[#64748B]">
                    Manual SOS needed
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-[22px] font-semibold tracking-tight text-[#0F172A]">
                    4 checks
                  </p>
                  <p className="mt-1 text-[13px] text-[#64748B]">
                    Heart, sweat, motion, GPS
                  </p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-[22px] font-semibold tracking-tight text-[#0F172A]">
                    LTE-M SIM
                  </p>
                  <p className="mt-1 text-[13px] text-[#64748B]">
                    Works without Wi-Fi
                  </p>
                </div>
              </div>

              <p className="mt-5 text-[12.5px] text-[#64748B]">
                Live demo: tiny MLP threat scoring, 3D tamper twin, persistent
                alert log, and 4-agent browser pipeline.
              </p>
            </div>

            <HeroInteractiveCard />
          </div>
        </section>

        {/* 2. ALL-IN-ONE LIVE 3D SIMULATOR & PARENT COMMAND CENTER */}
        <section
          id="live-simulator"
          className="border-t border-[#E5E7EB] bg-[#F4F6F8] py-8 sm:py-12"
        >
          <SimulatorWorkspace />
        </section>

        {/* 3. OPEN AGENTIC WEB (4 CALLABLE BROWSER AGENTS) */}
        <AgentNetworkSection />

        {/* 4. WHY SOS BUTTONS FAIL & COMPARISON */}
        <section
          id="crisis-gap"
          className="border-t border-[#E5E7EB] bg-white py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div>
                <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[36px]">
                  Why SOS buttons fail kids in danger
                </h2>
                <p className="mt-4 max-w-prose text-[15px] leading-[1.6] text-[#475569]">
                  Designed for children aged 4 to 14 on school commutes, at
                  playgrounds, and in care settings where a child cannot press a
                  button for help.
                </p>

                <div className="mt-8 divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                  <div className="py-5">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[13px] font-medium text-[#64748B]">
                        1.
                      </span>
                      <h3 className="text-[16px] font-semibold text-[#0F172A]">
                        Children often freeze in fear
                      </h3>
                    </div>
                    <p className="mt-1.5 pl-6 text-[14px] leading-relaxed text-[#475569]">
                      Shock makes it hard to move. A scared child cannot unlock
                      a watch screen or hold down an SOS key.
                    </p>
                  </div>

                  <div className="py-5">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[13px] font-medium text-[#64748B]">
                        2.
                      </span>
                      <h3 className="text-[16px] font-semibold text-[#0F172A]">
                        Young kids miss warning signs
                      </h3>
                    </div>
                    <p className="mt-1.5 pl-6 text-[14px] leading-relaxed text-[#475569]">
                      A small child may not know that a touch is wrong, even
                      when their heart races and their palms begin to sweat.
                    </p>
                  </div>

                  <div className="py-5">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[13px] font-medium text-[#64748B]">
                        3.
                      </span>
                      <h3 className="text-[16px] font-semibold text-[#0F172A]">
                        Straps come off too easily
                      </h3>
                    </div>
                    <p className="mt-1.5 pl-6 text-[14px] leading-relaxed text-[#475569]">
                      Someone can unbuckle and throw away a normal watch in
                      seconds. Once the watch leaves the wrist, tracking stops.
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-[24px] border border-[#E5E7EB] bg-white shadow-[0_12px_36px_-24px_rgba(15,23,42,0.12)]">
                <div className="border-b border-[#E5E7EB] bg-[#FAFAFA] px-6 py-4">
                  <h3 className="text-[15px] font-semibold text-[#0F172A]">
                    How {APP_NAME} compares
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">
                    Kids GPS watches vs. medical wearables vs. {APP_NAME}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#64748B]">
                        <th className="px-5 py-3.5">Feature</th>
                        <th className="px-4 py-3.5">Kids GPS</th>
                        <th className="px-4 py-3.5">Medical watch</th>
                        <th className="bg-[#F0F9FF] px-5 py-3.5 font-semibold text-[#0F172A]">
                          {APP_NAME}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      <tr>
                        <td className="px-5 py-4 font-medium text-[#0F172A]">
                          Spots panic without a button
                        </td>
                        <td className="px-4 py-4 text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <X className="h-3.5 w-3.5 text-[#EF4444]" /> No
                          </span>
                        </td>
                        <td className="px-4 py-4 text-[#64748B]">
                          Seizures only
                        </td>
                        <td className="bg-[#F0F9FF] px-5 py-4 font-medium text-[#0F172A]">
                          <span className="inline-flex items-center gap-1.5">
                            <Check className="h-4 w-4 text-[#10B981]" /> Heart,
                            sweat, motion
                          </span>
                        </td>
                      </tr>

                      <tr>
                        <td className="px-5 py-4 font-medium text-[#0F172A]">
                          Locks strap to wrist
                        </td>
                        <td className="px-4 py-4 text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <X className="h-3.5 w-3.5 text-[#EF4444]" /> Open
                            buckle
                          </span>
                        </td>
                        <td className="px-4 py-4 text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <X className="h-3.5 w-3.5 text-[#EF4444]" /> No
                          </span>
                        </td>
                        <td className="bg-[#F0F9FF] px-5 py-4 font-medium text-[#0F172A]">
                          <span className="inline-flex items-center gap-1.5">
                            <Check className="h-4 w-4 text-[#10B981]" /> App
                            lock + cut wire
                          </span>
                        </td>
                      </tr>

                      <tr>
                        <td className="px-5 py-4 font-medium text-[#0F172A]">
                          Ignores playground running
                        </td>
                        <td className="px-4 py-4 text-[#64748B]">No</td>
                        <td className="px-4 py-4 text-[#64748B]">
                          Clinic tuned
                        </td>
                        <td className="bg-[#F0F9FF] px-5 py-4 font-medium text-[#0F172A]">
                          <span className="inline-flex items-center gap-1.5">
                            <Check className="h-4 w-4 text-[#10B981]" /> Step
                            rhythm filter
                          </span>
                        </td>
                      </tr>

                      <tr>
                        <td className="px-5 py-4 font-medium text-[#0F172A]">
                          Cost and access
                        </td>
                        <td className="px-4 py-4 text-[#64748B]">
                          Retail GPS watch
                        </td>
                        <td className="px-4 py-4 font-mono text-[12px] text-[#64748B]">
                          $250-$1,000+ Rx
                        </td>
                        <td className="bg-[#F0F9FF] px-5 py-4 font-medium text-[#0F172A]">
                          Low-cost build plan
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. HOW THE WATCH CONNECTS OUTDOORS & INDOORS */}
        <ConnectivityArchitectureSection />

        {/* 5. HOW THE WATCH SPOTS DANGER */}
        <DetectionMatrixSection />

        {/* 7. HARDWARE PLAN */}
        <HardwareArchitectureSection />

        {/* 8. WHAT STAYS ON THE WATCH */}
        <section
          id="hybrid-ecosystem"
          className="border-t border-[#E5E7EB] bg-white py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
                  The watch keeps raw body data on the wrist
                </h2>
                <p className="mt-4 max-w-prose text-[16px] leading-[1.6] text-[#475569]">
                  A safety watch should not listen to a child all day or upload
                  every heartbeat. The trained model scores sensors locally and
                  sends an alert only when danger appears.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-[20px] border border-[#E5E7EB] bg-[#FAFAFA] p-4">
                <div>
                  <p className="font-mono text-[14px] font-semibold text-[#0F172A]">
                    On wrist
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">
                    Raw pulse &amp; sweat
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[14px] font-semibold text-[#0F172A]">
                    Score 56+
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">
                    Alert leaves watch
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[14px] font-semibold text-[#0F172A]">
                    Score 80+
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#64748B]">
                    10s audio clip only
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-10 divide-y divide-[#E5E7EB] overflow-hidden rounded-[24px] border border-[#E5E7EB] bg-[#FAFAFA] md:grid md:grid-cols-4 md:divide-x md:divide-y-0">
              <div className="p-6">
                <Cpu className="h-5 w-5 text-[#0EA5E9]" strokeWidth={1.75} />
                <h3 className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                  1. Checks run on the watch
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569]">
                  The trained neural classifier reads pulse, sweat, and motion
                  locally. Raw readings do not stream to external servers.
                </p>
              </div>

              <div className="p-6">
                <Network
                  className="h-5 w-5 text-[#0EA5E9]"
                  strokeWidth={1.75}
                />
                <h3 className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                  2. Alerts fire on spikes
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569]">
                  If the threat score hits 56 or higher, or someone cuts the
                  strap, the LTE-M modem wakes and sends GPS plus lock status.
                </p>
              </div>

              <div className="p-6">
                <PhoneCall
                  className="h-5 w-5 text-[#0EA5E9]"
                  strokeWidth={1.75}
                />
                <h3 className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                  3. Two-line parent summary
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569]">
                  The parent panel turns the sensor spike into two plain
                  sentences and lets the guardian lock or unlock the clasp.
                </p>
              </div>

              <div className="p-6">
                <Database
                  className="h-5 w-5 text-[#10B981]"
                  strokeWidth={1.75}
                />
                <h3 className="mt-4 text-[15px] font-semibold text-[#0F172A]">
                  4. Next planned add-ons
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569]">
                  Upcoming steps add automated helper alerts, a parent voice
                  call line, and tamper-proof alert records.
                </p>
              </div>
            </div>

            {/* Quick FAQ for Parents & Judges */}
            <div className="mt-10 rounded-[24px] border border-[#E5E7EB] bg-[#FAFAFA] p-6 sm:p-8">
              <h3 className="text-[18px] font-semibold tracking-tight text-[#0F172A]">
                Common questions
              </h3>
              <div className="mt-4 divide-y divide-[#E5E7EB]">
                {[
                  [
                    "Will running or playing trigger false alarms?",
                    "No. The on-device model separates steady rhythmic running from sudden freeze/panic spikes and suppresses alerts during normal active play.",
                  ],
                  [
                    "Does the watch listen or stream audio all day?",
                    "No. Raw pulse, sweat, and motion stay on the wrist. A 10-second audio clip is only armed when the threat score reaches Critical (80+).",
                  ],
                  [
                    "What happens if someone cuts the strap?",
                    "Cutting the strap breaks the internal tamper wire, immediately switching to backup supercapacitor power to fire a Critical alert with GPS.",
                  ],
                  [
                    "Does it require a phone nearby?",
                    "No. Built-in LTE-M eSIM and GPS work independently outdoors on school commutes without needing a paired phone.",
                  ],
                ].map(([q, a]) => (
                  <details key={q} className="group py-3.5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-medium text-[#0F172A]">
                      <span>{q}</span>
                      <span className="text-[18px] leading-none text-[#64748B] transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="mt-2 max-w-prose text-[13.5px] leading-relaxed text-[#475569]">
                      {a}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            <div className="relative mt-8 overflow-hidden rounded-[24px] border border-[#E5E7EB] bg-[#FAFAFA] p-6 sm:p-10">
              <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[64%] md:block">
                <img
                  src="/images/ready-to-test-watch.jpg"
                  alt="AuraGuard watch danger alert notification"
                  className="h-full w-full object-cover object-right"
                />
                <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#FAFAFA] to-transparent" />
              </div>

              <div className="relative z-10 max-w-md">
                <h3 className="text-[20px] font-semibold tracking-tight text-[#0F172A] sm:text-[22px]">
                  Ready to test the full safety loop?
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#475569]">
                  Trigger Panic, Silent SOS, or Strap Cut in the 3D simulator
                  and inspect the 4-agent response.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <a
                    href="#live-simulator"
                    className="tactile-btn inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-5 py-2.5 text-[13.5px] font-medium text-white hover:bg-[#1E293B]"
                  >
                    <span>Run a Live Threat Scenario</span>
                  </a>
                  <a
                    href="/agent-network.json"
                    target="_blank"
                    rel="noreferrer"
                    className="tactile-btn inline-flex items-center rounded-full border border-[#E5E7EB] bg-white px-4 py-2.5 text-[13.5px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
                  >
                    <span>Inspect agent-network.json</span>
                  </a>
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-2xl border border-[#E5E7EB] md:hidden">
                <img
                  src="/images/ready-to-test-watch.jpg"
                  alt="AuraGuard watch danger alert notification"
                  className="h-44 w-full object-cover object-right"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-[13px] text-[#64748B] sm:flex-row sm:items-center">
          <AuraGuardWordmark heightClass="h-[26px]" textClassName="text-[17px]" />
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-5 text-[13px] font-medium text-[#475569]"
          >
            <a href="#live-simulator" className="hover:text-[#0F172A]">
              Simulator
            </a>
            <a href="#agent-network" className="hover:text-[#0F172A]">
              Agents
            </a>
            <a href="#hardware-arch" className="hover:text-[#0F172A]">
              Hardware
            </a>
          </nav>
          <p className="text-[12px] text-[#64748B]">
            © {new Date().getFullYear()} {APP_NAME}. Software simulator &amp;
            hardware plan.
          </p>
        </div>
      </footer>
    </div>
  );
}
