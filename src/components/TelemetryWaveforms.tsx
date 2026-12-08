"use client";

import { useEffect, useRef } from "react";
import type { ThreatLevel } from "@/lib/types";

interface WaveformBufferPoint {
  ppg: number;
  gsr: number;
  imu: number;
}

interface TelemetryWaveformsProps {
  bpm: number;
  gsrUs: number;
  imuAccelG: number;
  threatLevel: ThreatLevel;
  history: WaveformBufferPoint[];
}

function drawChannel(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  values: number[],
  minVal: number,
  maxVal: number,
  strokeColor: string
) {
  ctx.clearRect(0, 0, width, height);

  // Faint horizontal baseline grid
  ctx.strokeStyle = "#F3F4F6";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 2; i++) {
    const y = (height / 3) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  if (values.length < 2) return;

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();

  const span = Math.max(0.001, maxVal - minVal);
  values.forEach((v, idx) => {
    const x = (idx / (values.length - 1)) * width;
    const norm = Math.max(0, Math.min(1, (v - minVal) / span));
    const y = height - 6 - norm * (height - 12);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

export function TelemetryWaveforms({
  bpm,
  gsrUs,
  imuAccelG,
  threatLevel,
  history,
}: TelemetryWaveformsProps) {
  const ppgRef = useRef<HTMLCanvasElement>(null);
  const gsrRef = useRef<HTMLCanvasElement>(null);
  const imuRef = useRef<HTMLCanvasElement>(null);

  const isCritical = threatLevel === "CRITICAL";
  const isPreAlert = threatLevel === "PRE_ALERT";
  const accent = isCritical ? "#EF4444" : isPreAlert ? "#F59E0B" : "#10B981";

  useEffect(() => {
    const ppgCanvas = ppgRef.current;
    const gsrCanvas = gsrRef.current;
    const imuCanvas = imuRef.current;
    if (!ppgCanvas || !gsrCanvas || !imuCanvas) return;

    const ppgCtx = ppgCanvas.getContext("2d");
    const gsrCtx = gsrCanvas.getContext("2d");
    const imuCtx = imuCanvas.getContext("2d");
    if (!ppgCtx || !gsrCtx || !imuCtx) return;

    drawChannel(
      ppgCtx,
      ppgCanvas.width,
      ppgCanvas.height,
      history.map((p) => p.ppg),
      -1.2,
      1.6,
      accent
    );
    drawChannel(
      gsrCtx,
      gsrCanvas.width,
      gsrCanvas.height,
      history.map((p) => p.gsr),
      0,
      18,
      isCritical ? "#EF4444" : "#111827"
    );
    drawChannel(
      imuCtx,
      imuCanvas.width,
      imuCanvas.height,
      history.map((p) => p.imu),
      0,
      4.8,
      isCritical ? "#EF4444" : "#4B5563"
    );
  }, [history, accent, isCritical]);

  return (
    <div className="space-y-2.5">
      {/* Channel 1: PPG / HRV */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[#6B7280]">
            PPG Optical Pulse &amp; HRV
          </span>
          <span className="tabular-nums font-semibold text-[#111827]">
            {bpm} BPM
          </span>
        </div>
        <canvas
          ref={ppgRef}
          width={480}
          height={54}
          className="mt-1.5 h-[54px] w-full"
        />
      </div>

      {/* Channel 2: GSR Conductance */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[#6B7280]">
            GSR Skin Conductance (Fear Sweat)
          </span>
          <span className="tabular-nums font-semibold text-[#111827]">
            {gsrUs.toFixed(2)} µS
          </span>
        </div>
        <canvas
          ref={gsrRef}
          width={480}
          height={54}
          className="mt-1.5 h-[54px] w-full"
        />
      </div>

      {/* Channel 3: 6-Axis IMU */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[#6B7280]">
            6-Axis IMU Motion Magnitude
          </span>
          <span className="tabular-nums font-semibold text-[#111827]">
            {imuAccelG.toFixed(2)} g
          </span>
        </div>
        <canvas
          ref={imuRef}
          width={480}
          height={54}
          className="mt-1.5 h-[54px] w-full"
        />
      </div>
    </div>
  );
}
