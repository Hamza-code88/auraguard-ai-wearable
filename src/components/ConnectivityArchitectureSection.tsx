import { BatteryCharging, Radio, Wifi } from "lucide-react";

export function ConnectivityArchitectureSection() {
  return (
    <section
      id="connectivity"
      className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
          <div>
            <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
              How the watch reaches parents without Wi-Fi
            </h2>
            <p className="mt-4 max-w-prose text-[16px] leading-[1.6] text-[#475569]">
              Children walk on streets, in parks, and inside school vans where
              no Wi-Fi exists. The watch carries its own cellular SIM and
              switches between three links to stay reachable while saving
              battery.
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] overflow-hidden rounded-[24px] border border-[#E5E7EB] bg-white">
            <div className="flex items-start gap-4 p-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F0F9FF]">
                <Radio className="h-5 w-5 text-[#0EA5E9]" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16px] font-semibold text-[#0F172A]">
                    Built-in LTE-M eSIM and GPS
                  </h3>
                  <span className="font-mono text-[12px] font-medium text-[#0284C7]">
                    Primary outdoors
                  </span>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#475569]">
                  A low-power cellular chip inside the watch connects directly
                  to mobile towers anywhere outdoors. It stays in deep sleep
                  during normal hours and wakes in 1 to 2 seconds only when an
                  alert fires.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA]">
                <Wifi className="h-5 w-5 text-[#0F172A]" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16px] font-semibold text-[#0F172A]">
                    Saved Wi-Fi and Bluetooth
                  </h3>
                  <span className="font-mono text-[12px] font-medium text-[#64748B]">
                    Indoor backup
                  </span>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#475569]">
                  Inside classrooms, basements, or homes where cell bars drop,
                  the main chip falls back to saved Wi-Fi or syncs over
                  Bluetooth when a parent&apos;s phone is nearby.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#ECFDF5]">
                <BatteryCharging
                  className="h-5 w-5 text-[#10B981]"
                  strokeWidth={1.75}
                />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16px] font-semibold text-[#0F172A]">
                    Backup supercapacitor burst
                  </h3>
                  <span className="font-mono text-[12px] font-medium text-[#10B981]">
                    If strap is cut
                  </span>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#475569]">
                  If someone cuts the band or pulls out the main battery, an
                  onboard supercapacitor holds 3 to 5 seconds of reserve power
                  so the modem can send the final GPS location and cut alert.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
