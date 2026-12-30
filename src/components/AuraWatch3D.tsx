"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useAnimations,
  useGLTF,
} from "@react-three/drei";
import * as THREE from "three";
import { APP_NAME } from "@/lib/config";
import type { ThreatLevel } from "@/lib/types";

export interface AuraWatch3DProps {
  bpm: number;
  threatScore: number;
  threatLevel: ThreatLevel;
  strapLocked: boolean;
  tamperIntact: boolean;
  exploded: boolean;
  bandOpen: boolean;
  selectedPart?: string | null;
  onSelectPart?: (part: string | null) => void;
  compact?: boolean;
}

/** Shared live OLED CanvasTexture hook for the Blender 3D watch. */
function useWatchScreenTexture({
  bpm,
  threatScore,
  threatLevel,
  strapLocked,
  tamperIntact,
  flipY = true,
}: {
  bpm: number;
  threatScore: number;
  threatLevel: ThreatLevel;
  strapLocked: boolean;
  tamperIntact: boolean;
  flipY?: boolean;
}) {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 588;
    return c;
  }, []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.flipY = flipY;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [canvas, flipY]);

  useEffect(
    () => () => {
      texture.dispose();
    },
    [texture]
  );

  useEffect(() => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const isCritical = threatLevel === "CRITICAL" || !tamperIntact;
    const isPreAlert = threatLevel === "PRE_ALERT";

    // Deep navy-black glass with a soft blue/amber/red glow low on the face.
    ctx.fillStyle = "#05070D";
    ctx.fillRect(0, 0, 512, 588);
    const glow = ctx.createRadialGradient(256, 470, 30, 256, 470, 380);
    glow.addColorStop(
      0,
      isCritical
        ? "rgba(220,38,38,0.55)"
        : isPreAlert
          ? "rgba(217,119,6,0.45)"
          : "rgba(37,99,235,0.55)"
    );
    glow.addColorStop(1, "rgba(5,7,13,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 588);

    // Status bar: time left, LTE + battery right.
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "600 30px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("09:41", 34, 52);
    ctx.textAlign = "right";
    ctx.font = "600 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("LTE", 408, 50);
    ctx.strokeStyle = "rgba(248,250,252,0.85)";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(424, 30, 44, 22);
    ctx.fillStyle = "#22C55E";
    ctx.fillRect(427, 33, 32, 16);
    ctx.fillRect(470, 36, 5, 10);

    // Shield: teal -> blue gradient outline (or amber/red on alert), white check.
    const shieldGrad = ctx.createLinearGradient(176, 130, 336, 330);
    if (isCritical) {
      shieldGrad.addColorStop(0, "#F87171");
      shieldGrad.addColorStop(1, "#DC2626");
    } else if (isPreAlert) {
      shieldGrad.addColorStop(0, "#FBBF24");
      shieldGrad.addColorStop(1, "#D97706");
    } else {
      shieldGrad.addColorStop(0, "#14B8A6");
      shieldGrad.addColorStop(1, "#2563EB");
    }
    ctx.strokeStyle = shieldGrad;
    ctx.lineWidth = 13;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(256, 128);
    ctx.lineTo(338, 160);
    ctx.lineTo(330, 256);
    ctx.quadraticCurveTo(318, 312, 256, 340);
    ctx.quadraticCurveTo(194, 312, 182, 256);
    ctx.lineTo(174, 160);
    ctx.closePath();
    if (isCritical) {
      ctx.fillStyle = "rgba(239, 68, 68, 0.34)";
      ctx.fill();
    } else if (isPreAlert) {
      ctx.fillStyle = "rgba(245, 158, 11, 0.24)";
      ctx.fill();
    }
    ctx.stroke();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 15;
    ctx.beginPath();
    if (!tamperIntact) {
      // Tamper: exclamation mark, not a reassuring check.
      ctx.moveTo(256, 196);
      ctx.lineTo(256, 262);
      ctx.stroke();
      ctx.beginPath();
      ctx.fillStyle = "#FFFFFF";
      ctx.arc(256, 292, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(216, 236);
      ctx.lineTo(246, 266);
      ctx.lineTo(300, 202);
      ctx.stroke();
    }

    // Brand + state, as on the sheet ("AuraGuard / Safe").
    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 52px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(APP_NAME, 256, 424);

    const stateText = !tamperIntact
      ? "Tamper Alert"
      : isCritical
        ? "Critical"
        : isPreAlert
          ? "Check Child"
          : strapLocked
            ? "Locked"
            : "Unlocked";
    ctx.fillStyle = isCritical ? "#FCA5A5" : "#CBD5E1";
    ctx.font = "500 36px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(stateText, 256, 474);

    // Live vitals line, kept small so the face stays design-faithful.
    ctx.fillStyle = "rgba(226,232,240,0.75)";
    ctx.font = "600 25px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${bpm} BPM  ·  Threat ${threatScore}`, 256, 540);

    texture.needsUpdate = true;
  }, [canvas, texture, bpm, threatScore, threatLevel, strapLocked, tamperIntact]);

  return texture;
}

/** Screen face drawn on canvas, matching the design sheet shield UI. */
// `top` = projected screen height of the layer in the exploded stack
// (percent of panel height), so each label sits level with its layer.
const EXPLODED_LABELS_LEFT = [
  { num: "1", key: "display", label: "AMOLED Display Glass", sub: "34×39 mm · shield UI", top: 10 },
  { num: "3", key: "mcu", label: "Main PCB (ESP32-S3)", sub: "BT · LTE · GPS · MCU", top: 38 },
  { num: "5", key: "sensors", label: "Sensor Layer", sub: "PPG Ø18mm · GSR · LEDs", top: 60 },
];
const EXPLODED_LABELS_RIGHT = [
  { num: "2", key: "frame", label: "Silver Case Frame", sub: "40×45×11 mm · aluminum", top: 25 },
  { num: "4", key: "power", label: "Battery + Supercap", sub: "420 mAh · 0.5F burst", top: 50 },
  { num: "6", key: "clasp", label: "Case Back + Strap", sub: "sky-blue silicone · clasp", top: 69 },
];

function BlenderWatchAssembly({
  bpm,
  threatScore,
  threatLevel,
  exploded,
  bandOpen,
  strapLocked,
  tamperIntact,
  selectedPart = null,
  compact = false,
}: {
  bpm: number;
  threatScore: number;
  threatLevel: ThreatLevel;
  exploded: boolean;
  bandOpen: boolean;
  strapLocked: boolean;
  tamperIntact: boolean;
  selectedPart?: string | null;
  compact?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/models/auraguard-watch-full.glb");
  const { actions, mixer } = useAnimations(animations, groupRef);

  const clonedScene = useMemo(() => scene.clone(true), [scene]);
  const screenTexture = useWatchScreenTexture({
    bpm,
    threatScore,
    threatLevel,
    strapLocked,
    tamperIntact,
    flipY: false,
  });

  useEffect(() => {
    clonedScene.traverse((obj) => {
      if (!obj.userData.basePos) {
        obj.userData.basePos = obj.position.clone();
      }
      if (!obj.userData.baseRot) {
        obj.userData.baseRot = obj.rotation.clone();
      }
      if (
        "material" in obj &&
        obj.material &&
        !obj.userData.materialCloned
      ) {
        const mesh = obj as THREE.Mesh;
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map((m) => m.clone())
          : mesh.material.clone();
        obj.userData.materialCloned = true;
        // Remember each material's authored transparency so exploded
        // dimming can restore it exactly (e.g. ScreenGlass is a
        // near-transparent sapphire layer over the screen; forcing it
        // opaque blanks the display).
        const clonedMats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        obj.userData.origMats = clonedMats.map((m) => ({
          transparent: m.transparent,
          opacity: m.opacity,
          depthWrite: m.depthWrite,
        }));
      }
      if (obj.name === "Screen" && "material" in obj && obj.material) {
        const mesh = obj as THREE.Mesh;
        const baseMat = (Array.isArray(mesh.material)
          ? mesh.material[0]
          : mesh.material) as THREE.MeshStandardMaterial;
        const liveMat = baseMat.clone();
        liveMat.map = screenTexture;
        liveMat.emissiveMap = screenTexture;
        liveMat.emissive.set("#ffffff");
        liveMat.emissiveIntensity = 1.15;
        liveMat.roughness = 0.08;
        liveMat.needsUpdate = true;
        mesh.material = liveMat;
      }
    });
  }, [clonedScene, screenTexture]);

  useEffect(() => {
    Object.values(actions).forEach((action) => {
      if (!action) return;
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
      action.paused = true;
    });
  }, [actions]);

  useEffect(() => {
    clonedScene.traverse((obj) => {
      const n = obj.name || "";
      if (n.startsWith("StrapHole") || n.startsWith("OpenHoleCutter")) {
        obj.visible = false;
        return;
      }
      if (
        n === "Shield" ||
        n === "ShieldCheck" ||
        n === "RingBlue" ||
        n === "RingDark"
      ) {
        obj.visible = exploded;
        return;
      }
      const isOpenPart =
        n.startsWith("StrapOpen") ||
        n === "OpenKeeper" ||
        n === "OpenClaspPin";
      const isClosedStrapPart =
        n === "Strap" ||
        n === "StrapTop" ||
        n === "StrapBot" ||
        n === "Keeper" ||
        n === "KeeperInset" ||
        n === "SolenoidPin" ||
        n === "SolenoidCoil";

      const showOpen = bandOpen && !exploded;
      if (isOpenPart) obj.visible = showOpen;
      if (isClosedStrapPart) obj.visible = !showOpen;
    });
  }, [clonedScene, bandOpen, exploded]);

  useEffect(() => {
    const layerOf = (name: string): string => {
      if (/Screen|Shield|Ring/.test(name)) return "display";
      if (/Case|Crown|SideButton|LugCollar|MicDot/.test(name)) return "frame";
      if (/PCB|MCU|IMU|Mic_IC|Gold_Trace/.test(name)) return "mcu";
      if (/Battery|Supercap|PowerFlex|ChargeContact/.test(name)) return "power";
      if (/Sensor|BackPill/.test(name)) return "sensors";
      return "clasp";
    };
    clonedScene.traverse((obj) => {
      if (!("material" in obj) || !obj.material) return;
      const mats = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      const dim =
        exploded && selectedPart !== null && layerOf(obj.name || "") !== selectedPart;
      const origMats = obj.userData.origMats as
        | { transparent: boolean; opacity: number; depthWrite: boolean }[]
        | undefined;
      mats.forEach((m, i) => {
        const mat = m as THREE.MeshStandardMaterial;
        const orig = origMats?.[i];
        if (dim) {
          mat.transparent = true;
          mat.opacity = 0.18;
          mat.depthWrite = false;
        } else {
          // Restore authored values — never force opaque, or the
          // transparent ScreenGlass becomes a white slab over the UI.
          mat.transparent = orig?.transparent ?? false;
          mat.opacity = orig?.opacity ?? 1;
          mat.depthWrite = orig?.depthWrite ?? true;
        }
        mat.needsUpdate = true;
      });
    });
  }, [clonedScene, exploded, selectedPart]);

  useFrame((_, delta) => {
    const speed = Math.min(1, delta * 6);
    const firstAction = Object.values(actions).find(Boolean);
    if (firstAction) {
      const dur = firstAction.getClip().duration || 2.5;
      const targetTime = exploded
        ? dur * (29 / 59)
        : bandOpen
          ? dur * 0.995
          : 0;
      Object.values(actions).forEach((action) => {
        if (!action) return;
        action.time = THREE.MathUtils.lerp(action.time, targetTime, speed);
      });
      mixer.update(0);
    }

    // Animate Lock/Unlock clasp + Strap Cut tamper on Blender curved two-piece straps
    if (!exploded && !bandOpen) {
      clonedScene.traverse((obj) => {
        const n = obj.name || "";
        const basePos = obj.userData.basePos as THREE.Vector3 | undefined;
        const baseRot = obj.userData.baseRot as THREE.Euler | undefined;
        if (!basePos) return;

        if (
          n === "Keeper" ||
          n === "KeeperInset" ||
          n === "SolenoidPin" ||
          n === "SolenoidCoil"
        ) {
          const offsetY = !tamperIntact ? -1.45 : !strapLocked ? 0.95 : 0;
          const offsetZ = !tamperIntact ? 1.25 : !strapLocked ? -0.85 : 0;
          obj.position.y = THREE.MathUtils.lerp(
            obj.position.y,
            basePos.y + offsetY,
            speed
          );
          obj.position.z = THREE.MathUtils.lerp(
            obj.position.z,
            basePos.z + offsetZ,
            speed
          );
        }

        if (n === "StrapBot" || n === "Strap") {
          // Pivot around the bottom lug (0, -2.20, -0.14) so the strap swings open cleanly on Unlock & drops clearly on Strap Cut
          const theta = !tamperIntact ? -0.78 : !strapLocked ? -0.42 : 0;
          const dropY = !tamperIntact ? -0.55 : 0;
          const py = -2.20;
          const pz = -0.14;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const targetY = basePos.y + dropY + (py - (py * cosT - pz * sinT));
          const targetZ = basePos.z + (pz - (py * sinT + pz * cosT));
          obj.position.y = THREE.MathUtils.lerp(obj.position.y, targetY, speed);
          obj.position.z = THREE.MathUtils.lerp(obj.position.z, targetZ, speed);
          if (baseRot) {
            obj.rotation.x = THREE.MathUtils.lerp(
              obj.rotation.x,
              baseRot.x + theta,
              speed
            );
          }
        }

        if (
          (n === "SolenoidPin" ||
            n === "OpenClaspPin" ||
            n === "RingBlue" ||
            n === "Shield") &&
          "material" in obj &&
          obj.material
        ) {
          const mat = obj.material as THREE.MeshStandardMaterial;
          if ("color" in mat && mat.color) {
            if (!tamperIntact) {
              mat.color.set("#EF4444");
              if ("emissive" in mat) mat.emissive.set("#EF4444");
            } else if (!strapLocked && (n === "SolenoidPin" || n === "OpenClaspPin")) {
              mat.color.set("#F59E0B");
              if ("emissive" in mat) mat.emissive.set("#F59E0B");
            } else if (n === "SolenoidPin" || n === "OpenClaspPin") {
              mat.color.set("#D9DEE6");
              if ("emissive" in mat) mat.emissive.set("#000000");
            } else {
              mat.color.set("#14B8A6");
              if ("emissive" in mat) mat.emissive.set("#14B8A6");
            }
          }
        }
      });
    }
    // Smoothly turn watch toward clasp side on Unlock / Strap Cut, and back to 3/4 front on Lock
    if (groupRef.current) {
      const targetYaw = exploded
        ? -0.45
        : bandOpen
          ? -0.18
          : !compact && (!strapLocked || !tamperIntact)
            ? -1.78
            : -0.48;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetYaw,
        Math.min(1, delta * 4.5)
      );
    }
  });

  useEffect(() => {
    notifyWatchReady();
  }, [clonedScene]);

  const showOpenScale = bandOpen && !exploded;
  const targetScale = exploded
    ? 0.45
    : showOpenScale
      ? 0.27
      : compact
        ? 0.34
        : 0.42;

  return (
    <group
      ref={groupRef}
      scale={targetScale}
      position={exploded ? [0, 0.05, 0] : [0, 0, 0.25]}
    >
      <group
        rotation={
          exploded
            ? [Math.PI / 2 - 0.35, 0, 0]
            : showOpenScale
              ? [Math.PI / 2 - 0.06, 0, 0]
              : [Math.PI / 2, 0, 0]
        }
      >
        <primitive object={clonedScene} />
      </group>
    </group>
  );
}

function canCreateWebGLContext(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

function notifyWatchReady() {
  if (typeof window === "undefined") return;
  (window as Window & { __auraguardWatchReady?: boolean }).__auraguardWatchReady = true;
  window.dispatchEvent(new Event("auraguard:watch-ready"));
}

function Watch2DFallback(props: AuraWatch3DProps) {
  useEffect(() => {
    notifyWatchReady();
  }, []);
  const compact = Boolean(props.compact);
  const isCritical = props.threatLevel === "CRITICAL";
  const isWarn =
    props.threatLevel === "PRE_ALERT" || props.threatLevel === "ACTIVE_PLAY";
  const accentBorder = isCritical
    ? "border-[#FCA5A5] bg-[#FEF2F2]"
    : isWarn
      ? "border-[#FCD34D] bg-[#FFFBEB]"
      : "border-[#A7F3D0] bg-[#ECFDF5]";
  const accentText = isCritical
    ? "text-[#B91C1C]"
    : isWarn
      ? "text-[#92400E]"
      : "text-[#047857]";
  const strapText = !props.tamperIntact
    ? "Cut / Tamper"
    : props.strapLocked
      ? "Locked"
      : "Unlocked";

  return (
    <div
      role="region"
      aria-label="AuraGuard watch simulator fallback view"
      className={`flex w-full flex-col items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-4 ${
        compact ? "h-[215px] sm:h-[270px]" : "h-[310px] sm:h-[380px]"
      }`}
    >
      <div
        className={`flex w-full max-w-[230px] flex-col items-center rounded-[28px] border-2 bg-white p-4 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.22)] ${
          isCritical ? "border-[#EF4444]" : isWarn ? "border-[#F59E0B]" : "border-[#0F172A]"
        }`}
      >
        <div className="flex w-full items-center justify-between text-[10px] font-semibold text-[#64748B]">
          <span>{APP_NAME}</span>
          <span>SIM</span>
        </div>
        <div className={`mt-2.5 w-full rounded-2xl border px-3 py-2.5 text-center ${accentBorder}`}>
          <p className={`font-mono text-[22px] leading-none font-bold tabular-nums ${accentText}`}>
            {props.threatScore}
            <span className="text-[11px] font-medium text-[#64748B]">/100</span>
          </p>
          <p className={`mt-1 text-[10.5px] font-semibold uppercase tracking-wide ${accentText}`}>
            {props.threatLevel.replace("_", " ")}
          </p>
        </div>
        <div className="mt-2.5 grid w-full grid-cols-2 gap-1.5 text-[10.5px]">
          <div className="rounded-lg bg-[#F8FAFC] px-2 py-1 text-center">
            <span className="block text-[9.5px] text-[#64748B]">Pulse</span>
            <span className="font-mono font-semibold text-[#0F172A]">{props.bpm} BPM</span>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] px-2 py-1 text-center">
            <span className="block text-[9.5px] text-[#64748B]">Strap</span>
            <span className={`font-semibold ${!props.tamperIntact ? "text-[#B91C1C]" : "text-[#0F172A]"}`}>
              {strapText}
            </span>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[11.5px] font-medium text-[#475569]">
        3D preview unavailable. The simulator still works.
      </p>
    </div>
  );
}

class Watch3DErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function AuraWatch3D(props: AuraWatch3DProps) {
  const compact = Boolean(props.compact);
  const [webglFailed, setWebglFailed] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);

  useEffect(() => {
    if (!canCreateWebGLContext()) {
      setWebglFailed(true);
    }
  }, []);

  // Camera resets to the framed front view on explode/assemble toggle.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cam = controls.object as THREE.PerspectiveCamera;
    if (props.exploded) {
      // Pulled well back so the full separated stack fits the panel
      // with margin above layer 1 and below the strap arc trailing
      // under layer 6; target sits at the stack's visual center.
      cam.position.set(0.35, 0, 8.6);
      controls.target.set(0, -0.1, 0);
    } else if (props.bandOpen) {
      cam.position.set(0.2, 0.08, 7.6);
      controls.target.set(0, -0.15, 0);
    } else if (compact) {
      cam.position.set(0.18, 0.08, 4.55);
      controls.target.set(0, 0, 0);
    } else {
      cam.position.set(0.2, 0.08, 6.2);
      controls.target.set(0, 0, 0);
    }
    controls.update();
  }, [props.exploded, props.bandOpen, compact]);

  const labelButton = (
    item: (typeof EXPLODED_LABELS_LEFT)[number],
    side: "left" | "right"
  ) => (
    <button
      key={item.num}
      type="button"
      style={{
        top: `calc(${item.top}% - 21px)`,
        [side]: "0.75rem",
      } as React.CSSProperties}
      onClick={() =>
        props.onSelectPart?.(
          props.selectedPart === item.key ? null : item.key
        )
      }
      className={`pointer-events-auto absolute flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left shadow-xs backdrop-blur-sm ${
        props.selectedPart === item.key
          ? "border-[#0F172A] bg-[#0F172A]"
          : "border-[#E5E7EB] bg-white/95 hover:border-[#0F172A]"
      }`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
          props.selectedPart === item.key
            ? "border-white/40 text-white"
            : "border-[#CBD5E1] text-[#0F172A]"
        }`}
      >
        {item.num}
      </span>
      <span>
        <span
          className={`block text-[11px] font-semibold ${
            props.selectedPart === item.key ? "text-white" : "text-[#0F172A]"
          }`}
        >
          {item.label}
        </span>
        <span
          className={`block text-[9.5px] ${
            props.selectedPart === item.key ? "text-white/70" : "text-[#64748B]"
          }`}
        >
          {item.sub}
        </span>
      </span>
    </button>
  );

  if (webglFailed) {
    return <Watch2DFallback {...props} />;
  }

  return (
    <Watch3DErrorBoundary fallback={<Watch2DFallback {...props} />}>
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] ${
        compact ? "h-[215px] sm:h-[270px]" : "h-[310px] sm:h-[380px]"
      }`}
    >
      <Canvas
        camera={{
          position: compact ? [0.18, 0.08, 4.55] : [0.2, 0.08, 6.2],
          fov: 38,
        }}
        dpr={[1, 2]}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            "webglcontextlost",
            (event) => {
              event.preventDefault();
              setWebglFailed(true);
            },
            { once: true }
          );
        }}
      >
        <color attach="background" args={["#FAFAFA"]} />
        <ambientLight intensity={0.7} />
        <hemisphereLight args={["#FFFFFF", "#E2E8F0", 0.5]} />
        <directionalLight position={[4, 6, 6]} intensity={1.1} />
        <directionalLight position={[-5, 2, -4]} intensity={0.55} />
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#FFFFFF"
            position={[0, 4, 4]}
            scale={[10, 4, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            color="#E0F2FE"
            position={[-5, 2, 2]}
            scale={[6, 6, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.2}
            color="#F8FAFC"
            position={[5, -1, 3]}
            scale={[6, 6, 1]}
            target={[0, 0, 0]}
          />
        </Environment>
        <Suspense fallback={null}>
          <BlenderWatchAssembly
            bpm={props.bpm}
            threatScore={props.threatScore}
            threatLevel={props.threatLevel}
            exploded={props.exploded}
            bandOpen={props.bandOpen}
            strapLocked={props.strapLocked}
            tamperIntact={props.tamperIntact}
            selectedPart={props.selectedPart ?? null}
            compact={compact}
          />
        </Suspense>
        {!props.exploded && (
          <ContactShadows
            position={[0, -1.8, -0.3]}
            opacity={0.22}
            scale={7}
            blur={2.4}
            far={3.5}
          />
        )}
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          enableZoom={!compact}
          minDistance={3.2}
          maxDistance={14}
          dampingFactor={0.08}
          enableDamping
        />
      </Canvas>

      {!compact && !props.exploded && (
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white/90 px-3 py-1 text-[11px] font-medium text-[#6B7280] backdrop-blur-sm">
          <span className="sm:hidden">360° Drag Watch</span>
          <span className="hidden sm:inline">360° Drag to Inspect Front, Side &amp; Underside Sensors</span>
        </div>
      )}

      {!compact && props.exploded && (
        <>
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {[...EXPLODED_LABELS_LEFT.map((i) => ({ ...i, side: "left" as const })),
              ...EXPLODED_LABELS_RIGHT.map((i) => ({ ...i, side: "right" as const }))].map(
              (item) => (
                <line
                  key={item.num}
                  x1={item.side === "left" ? 26 : 74}
                  y1={item.top}
                  x2={item.side === "left" ? 42 : 58}
                  y2={item.top}
                  stroke={props.selectedPart === item.key ? "#0F172A" : "#94A3B8"}
                  strokeWidth={props.selectedPart === item.key ? 0.45 : 0.25}
                  strokeDasharray="1.2 0.8"
                  opacity={props.selectedPart && props.selectedPart !== item.key ? 0.35 : 0.9}
                />
              )
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0">
            {EXPLODED_LABELS_LEFT.map((item) => labelButton(item, "left"))}
            {EXPLODED_LABELS_RIGHT.map((item) => labelButton(item, "right"))}
          </div>
          <div className="absolute inset-x-3 bottom-3 flex flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white/95 px-2 py-1.5 text-[10px] backdrop-blur-sm">
            {[
              { num: "1", key: "display", label: "Display" },
              { num: "2", key: "frame", label: "Frame" },
              { num: "3", key: "mcu", label: "PCB" },
              { num: "4", key: "power", label: "Battery" },
              { num: "5", key: "sensors", label: "Sensors" },
              { num: "6", key: "clasp", label: "Back + Strap" },
            ].map((item) => {
              const active = props.selectedPart === item.key;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() =>
                    props.onSelectPart?.(active ? null : item.key)
                  }
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-medium transition-colors ${
                    active
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111827] hover:border-[#D1D5DB]"
                  }`}
                >
                  <span className="font-semibold">{item.num}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
    </Watch3DErrorBoundary>
  );
}

useGLTF.preload("/models/auraguard-watch-full.glb");
