"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";

declare global {
  interface Window {
    __nsweb?: {
      engine: unknown;
      trace: unknown;
      manifest: unknown;
      review: unknown;
    };
  }
}

export function AssistantSection() {
  const bootedRef = useRef(false);
  const [statusText, setStatusText] = useState(
    "Connecting the assistant… If this message stays, the assistant could not load. You can still use the 3D watch simulator directly."
  );

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;

    let cancelled = false;

    (async () => {
      try {
        const runtimeUrl = `${window.location.origin}/runtime/index.js`;
        const mod = (await import(
          /* webpackIgnore: true */ runtimeUrl
        )) as {
          boot: (
            selector: string,
            opts: Record<string, unknown>
          ) => Promise<{
            engine: unknown;
            trace: unknown;
            manifest: unknown;
            review?: unknown;
          }>;
        };

        const nsweb = await mod.boot("#agent-app", {
          originUrl: window.location.origin,
          sandboxWorkerUrl: "/runtime/sandbox-worker.js",
        });

        if (cancelled) return;
        window.__nsweb = {
          engine: nsweb.engine,
          trace: nsweb.trace,
          manifest: nsweb.manifest,
          review: nsweb.review ?? null,
        };
        setStatusText("");
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setStatusText(
          `Assistant unavailable (${msg}). You can still use the 3D watch simulator directly.`
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      id="assistant"
      aria-labelledby="assistant-heading"
      className="assistant border-t border-[#E5E7EB] bg-white py-10 sm:py-12"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#475569]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0EA5E9]" />
              <span>Open Agentic Web · Neuro SAN BYOK Network</span>
            </div>
            <h2
              id="assistant-heading"
              className="mt-2.5 text-[24px] font-semibold tracking-tight text-[#0F172A] sm:text-[28px]"
            >
              Ask AuraGuard Assistant
            </h2>
            <p className="mt-1.5 max-w-2xl text-[14px] leading-[1.55] text-[#475569]">
              Ask in natural language to inspect live simulated watch vitals,
              run deterministic threat triage on bounded scenarios, toggle the
              demo wrist clasp, or preview parent alerts.
            </p>
            <p className="assistant-note mt-1.5 max-w-2xl text-[12.5px] leading-[1.5] text-[#64748B]">
              Your messages and the simulated page data this assistant reads go
              to the LLM provider you choose in AI model settings below. Never
              enter real child data or private guardian details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/agent-manifest.json"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-[12px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <span>agent-manifest.json</span>
              <ExternalLink className="h-3 w-3 text-[#0EA5E9]" />
            </a>
            <a
              href="/auraguard.network.json"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-[12px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <span>auraguard.network.json</span>
              <ExternalLink className="h-3 w-3 text-[#0EA5E9]" />
            </a>
          </div>
        </div>

        {statusText && (
          <p
            id="assistant-status"
            role="status"
            className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 text-[13px] text-[#475569]"
          >
            {statusText}
          </p>
        )}
        {!statusText && (
          <p id="assistant-status" role="status" className="sr-only">
            Assistant connected.
          </p>
        )}

        <div
          id="agent-app"
          className="mt-5 rounded-2xl border border-[#E5E7EB] bg-white p-3 sm:p-4"
        >
          <div data-ns-slot="header" />
          <div className="assistant-panels">
            <div data-ns-slot="chat" />
            <div data-ns-slot="agents" />
          </div>
          <div data-ns-slot="settings" />
        </div>
      </div>
    </section>
  );
}
