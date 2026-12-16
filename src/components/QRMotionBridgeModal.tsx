"use client";

import { useEffect, useMemo } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Smartphone, X } from "lucide-react";

interface QRMotionBridgeModalProps {
  open: boolean;
  sessionId: string;
  phoneConnected: boolean;
  onClose: () => void;
}

export function QRMotionBridgeModal({
  open,
  sessionId,
  phoneConnected,
  onClose,
}: QRMotionBridgeModalProps) {
  const bridgeUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/bridge/${sessionId}`;
  }, [sessionId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#111827]" />
            <h3 className="text-[16px] font-semibold text-[#111827]">
              Link phone motion sensors
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#E5E7EB] p-1.5 text-[#6B7280] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center text-center">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
            {bridgeUrl ? <QRCodeSVG value={bridgeUrl} size={184} /> : null}
          </div>

          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1 text-[12px] font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                phoneConnected ? "bg-[#10B981]" : "bg-[#9CA3AF]"
              }`}
            />
            <span className="text-[#111827]">
              {phoneConnected
                ? "Phone motion active"
                : "Scan QR code with your phone"}
            </span>
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-[#6B7280]">
            Open this link on any phone. Shake the phone hard to trigger a
            silent SOS, or tap any scenario button to control the simulator.
          </p>

          {bridgeUrl && (
            <p className="mt-3 max-w-full truncate rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-[11px] text-[#6B7280]">
              {bridgeUrl}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
