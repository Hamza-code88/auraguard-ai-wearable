"use client";

import Link from "next/link";
import { ShieldCheck, ArrowUpRight } from "lucide-react";
import { APP_NAME } from "@/lib/config";

export function Navbar() {
  return (
    <header className="frosted-nav sticky top-0 z-50 border-b border-[#E5E7EB]/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-[#111827] transition-transform duration-100 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white shadow-xs">
            <ShieldCheck className="h-4 w-4 text-[#10B981]" strokeWidth={2} />
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.015em]">
            {APP_NAME}
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-[13px] font-medium text-[#6B7280] md:flex"
        >
          <a
            href="#crisis-gap"
            className="transition-colors hover:text-[#111827]"
          >
            Problem &amp; Gap
          </a>
          <a
            href="#biological-ai"
            className="transition-colors hover:text-[#111827]"
          >
            Biological AI
          </a>
          <a
            href="#hardware-arch"
            className="transition-colors hover:text-[#111827]"
          >
            Hardware Architecture
          </a>
          <a
            href="#hybrid-ecosystem"
            className="transition-colors hover:text-[#111827]"
          >
            Hybrid Ecosystem
          </a>
        </nav>

        <Link
          href="/simulator"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] px-4 py-2 text-[13px] font-medium text-white shadow-xs transition-transform duration-100 hover:bg-[#1F2937] active:scale-[0.97]"
        >
          <span>Launch Simulator</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </header>
  );
}
