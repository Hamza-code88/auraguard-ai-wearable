"use client";

import { useMemo } from "react";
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#111827]" />
            <h3 className="text-[16px] font-semibold text-[#111827]">
              Smartphone DeviceMotion Bridge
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
                ? "Phone Sensor Connected"
                : "Waiting for Smartphone Scan..."}
            </span>
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-[#6B7280]">
            Scan with your phone browser (same network or deployed URL). Shake
            the phone sharply to simulate a struggle, or twist your wrist 3× to
            trigger the Silent SOS.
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
