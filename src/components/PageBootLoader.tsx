"use client";

import { useEffect, useState } from "react";
import { Shield } from "lucide-react";

declare global {
  interface Window {
    __auraguardWatchReady?: boolean;
  }
}

const MAX_WAIT_MS = 4000;

export function PageBootLoader() {
  const [fading, setFading] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let done = false;
    let removeTimer: number | null = null;

    const dismiss = () => {
      if (done) return;
      done = true;
      setFading(true);
      removeTimer = window.setTimeout(() => {
        setHidden(true);
      }, 320);
    };

    if (window.__auraguardWatchReady) {
      dismiss();
      return () => {
        if (removeTimer !== null) window.clearTimeout(removeTimer);
      };
    }

    const handleReady = () => {
      // Allow one animation frame so the rendered 3D watch paints cleanly underneath
      window.requestAnimationFrame(dismiss);
    };

    window.addEventListener("auraguard:watch-ready", handleReady, { once: true });
    const maxTimer = window.setTimeout(dismiss, MAX_WAIT_MS);

    return () => {
      window.removeEventListener("auraguard:watch-ready", handleReady);
      window.clearTimeout(maxTimer);
      if (removeTimer !== null) window.clearTimeout(removeTimer);
    };
  }, []);

  if (hidden) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading AuraGuard"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAFAFA] transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Minimal animated smartwatch silhouette */}
      <div className="relative flex flex-col items-center">
        {/* Top strap */}
        <div className="h-6 w-12 rounded-t-xl border border-b-0 border-[#CBD5E1] bg-gradient-to-b from-[#BAE6FD]/60 to-[#E2E8F0]/80" />

        {/* Watch case */}
        <div className="relative flex h-24 w-24 items-center justify-center rounded-[26px] border-2 border-[#0F172A] bg-white shadow-[0_20px_45px_-20px_rgba(15,23,42,0.28)]">
          {/* Crown */}
          <span
            aria-hidden="true"
            className="absolute -right-[7px] top-7 h-5 w-[5px] rounded-r-sm bg-[#0F172A]"
          />

          {/* Spinning sky-blue sweep ring (respects reduced motion) */}
          <svg
            viewBox="0 0 64 64"
            className="h-14 w-14 animate-spin motion-reduce:animate-none"
            style={{ animationDuration: "1.4s" }}
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="4"
            />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="#0EA5E9"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="48 120"
            />
          </svg>

          <Shield
            aria-hidden="true"
            className="absolute h-6 w-6 text-[#0F172A]"
          />
        </div>

        {/* Bottom strap */}
        <div className="h-6 w-12 rounded-b-xl border border-t-0 border-[#CBD5E1] bg-gradient-to-t from-[#BAE6FD]/60 to-[#E2E8F0]/80" />
      </div>
    </div>
  );
}
