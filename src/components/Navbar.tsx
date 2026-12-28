"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Play } from "lucide-react";
import { AuraGuardWordmark } from "@/components/AuraGuardLogo";

export function Navbar() {
  const pathname = usePathname();
  const isStandaloneSim = pathname === "/simulator";

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E7EB] bg-[#FAFAFA]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="tactile-btn inline-flex items-center rounded-xl py-1 text-[#0F172A]"
        >
          <AuraGuardWordmark heightClass="h-[32px]" textClassName="text-[21px]" />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-[13px] font-medium text-[#64748B] md:flex"
        >
          <a
            href="/#live-simulator"
            className="rounded-md px-1 py-0.5 transition-colors duration-140 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0EA5E9]"
          >
            Live Simulator
          </a>
          <a
            href="/#assistant"
            className="rounded-md px-1 py-0.5 transition-colors duration-140 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0EA5E9]"
          >
            AI Assistant
          </a>
          <a
            href="/#crisis-gap"
            className="rounded-md px-1 py-0.5 transition-colors duration-140 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0EA5E9]"
          >
            Why It Works
          </a>
          <a
            href="/#connectivity"
            className="rounded-md px-1 py-0.5 transition-colors duration-140 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0EA5E9]"
          >
            Connectivity
          </a>
          <a
            href="/#hardware-arch"
            className="rounded-md px-1 py-0.5 transition-colors duration-140 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0EA5E9]"
          >
            Hardware
          </a>
        </nav>

        <a
          href={isStandaloneSim ? "/" : "#live-simulator"}
          className="tactile-btn inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0F172A] px-3 py-2 text-[12px] font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[#1E293B] sm:gap-2 sm:px-4 sm:text-[13px]"
        >
          {isStandaloneSim ? (
            <>
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>Full Page</span>
            </>
          ) : (
            <>
              <span className="sm:hidden">Live Demo</span>
              <span className="hidden sm:inline">Launch Live Demo</span>
              <Play className="h-3 w-3 shrink-0 fill-current text-white/90" />
            </>
          )}
        </a>
      </div>
    </header>
  );
}
