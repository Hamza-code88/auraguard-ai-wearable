"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  RoundedBox,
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

/** Smooth squircle path */
function createSquircleShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

/** Hollow squircle frame */
function createHollowSquircleShape(
  outerW: number,
  outerH: number,
  outerR: number,
  innerW: number,
  innerH: number,
  innerR: number
): THREE.Shape {
  const outer = createSquircleShape(outerW, outerH, outerR);
  const hole = new THREE.Path();
  const hw = innerW / 2;
  const hh = innerH / 2;
  hole.moveTo(-hw + innerR, -hh);
  hole.lineTo(hw - innerR, -hh);
  hole.quadraticCurveTo(hw, -hh, hw, -hh + innerR);
  hole.lineTo(hw, hh - innerR);
  hole.quadraticCurveTo(hw, hh, hw - innerR, hh);
  hole.lineTo(-hw + innerR, hh);
  hole.quadraticCurveTo(-hw, hh, -hw, hh - innerR);
  hole.lineTo(-hw, -hh + innerR);
  hole.quadraticCurveTo(-hw, -hh, -hw + innerR, -hh);
  outer.holes.push(hole);
  return outer;
}

/** Rounded-squircle UV-mapped ShapeGeometry for OLED display */
function createRoundedPlaneGeometry(
  w: number,
  h: number,
  r: number
): THREE.ShapeGeometry {
  const shape = createSquircleShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, 24);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x + w / 2) / w;
    uvs[i * 2 + 1] = (y + h / 2) / h;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/** Molded straight upper strap */
function createStraightTopStrapGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.54, 0.86);
  shape.bezierCurveTo(-0.46, 1.15, -0.37, 1.32, -0.37, 1.55);
  shape.lineTo(-0.37, 2.02);
  shape.bezierCurveTo(-0.37, 2.15, -0.45, 2.22, -0.45, 2.34);
  shape.bezierCurveTo(-0.45, 2.46, -0.39, 2.54, -0.39, 2.68);
  shape.bezierCurveTo(-0.39, 2.88, -0.22, 2.94, 0, 2.94);
  shape.bezierCurveTo(0.22, 2.94, 0.39, 2.88, 0.39, 2.68);
  shape.bezierCurveTo(0.39, 2.54, 0.45, 2.46, 0.45, 2.34);
  shape.bezierCurveTo(0.45, 2.22, 0.37, 2.15, 0.37, 2.02);
  shape.lineTo(0.37, 1.55);
  shape.bezierCurveTo(0.37, 1.32, 0.46, 1.15, 0.54, 0.86);
  shape.closePath();

  const slot = new THREE.Path();
  const sw = 0.25;
  const sh = 0.08;
  const cy = 2.34;
  slot.moveTo(-sw + 0.06, cy - sh);
  slot.lineTo(sw - 0.06, cy - sh);
  slot.quadraticCurveTo(sw, cy - sh, sw, cy);
  slot.quadraticCurveTo(sw, cy + sh, sw - 0.06, cy + sh);
  slot.lineTo(-sw + 0.06, cy + sh);
  slot.quadraticCurveTo(-sw, cy + sh, -sw, cy);
  slot.quadraticCurveTo(-sw, cy - sh, -sw + 0.06, cy - sh);
  shape.holes.push(slot);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -0.09);
  return geo;
}

/** Molded straight lower strap */
function createStraightBottomStrapGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.54, -0.86);
  shape.bezierCurveTo(-0.46, -1.15, -0.37, -1.32, -0.37, -1.55);
  shape.lineTo(-0.37, -2.62);
  shape.bezierCurveTo(-0.37, -2.84, -0.2, -2.92, 0, -2.92);
  shape.bezierCurveTo(0.2, -2.92, 0.37, -2.84, 0.37, -2.62);
  shape.lineTo(0.37, -1.55);
  shape.bezierCurveTo(0.37, -1.32, 0.46, -1.15, 0.54, -0.86);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -0.09);
  return geo;
}

/** Real molded 3D silicone strap arc extruded with rounded bevels */
function createMoldedStrapArcGeometry(
  isTop: boolean,
  innerR: number,
  outerR: number,
  width: number
): THREE.BufferGeometry {
  const centerZ = -1.12;
  const startAngle = isTop ? 0.78 : -0.78;
  const endAngle = isTop ? Math.PI + 0.22 : -Math.PI - 0.14;
  const steps = 44;

  // Build 2D crescent in XY (x = Z_watch, y = Y_watch), then rotateY(-PI/2) -> YZ plane
  const shape = new THREE.Shape();
  const lugZ = -0.04;
  const lugYOuter = isTop ? 1.02 : -1.02;
  const lugYInner = isTop ? 0.88 : -0.88;

  shape.moveTo(lugZ, lugYOuter);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = THREE.MathUtils.lerp(startAngle, endAngle, t);
    shape.lineTo(centerZ + outerR * Math.cos(a), outerR * Math.sin(a));
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const a = THREE.MathUtils.lerp(startAngle, endAngle, t);
    shape.lineTo(centerZ + innerR * Math.cos(a), innerR * Math.sin(a));
  }
  shape.lineTo(lugZ, lugYInner);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.032,
    bevelSegments: 6,
    curveSegments: 32,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** High-DPI rounded-squircle OLED display */
function WatchScreenFace({
  bpm,
  threatScore,
  threatLevel,
  strapLocked,
  tamperIntact,
}: {
  bpm: number;
  threatScore: number;
  threatLevel: ThreatLevel;
  strapLocked: boolean;
  tamperIntact: boolean;
}) {
  const screenGeo = useMemo(
    () => createRoundedPlaneGeometry(1.48, 1.74, 0.34),
    []
  );

  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 600;
    return c;
  }, []);

  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);

  useEffect(() => {
    return () => {
      screenGeo.dispose();
      texture.dispose();
    };
  }, [screenGeo, texture]);

  useEffect(() => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isCritical = threatLevel === "CRITICAL" || !tamperIntact;
    const isPreAlert = threatLevel === "PRE_ALERT";
    const ringColor = isCritical
      ? "#EF4444"
      : isPreAlert
        ? "#F59E0B"
        : "#8AB8E8";

    ctx.fillStyle = "#04060A";
    ctx.fillRect(0, 0, 512, 600);

    const grad = ctx.createRadialGradient(256, 286, 20, 256, 286, 220);
    grad.addColorStop(
      0,
      isCritical ? "rgba(239,68,68,0.22)" : "rgba(138,184,232,0.16)"
    );
    grad.addColorStop(1, "rgba(4,6,10,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 600);

    // ECG wave
    ctx.strokeStyle = isCritical
      ? "rgba(239,68,68,0.5)"
      : "rgba(138,184,232,0.42)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    const ecgY = 290;
    ctx.moveTo(22, ecgY);
    ctx.lineTo(95, ecgY);
    ctx.lineTo(112, ecgY - 38);
    ctx.lineTo(128, ecgY + 26);
    ctx.lineTo(144, ecgY - 14);
    ctx.lineTo(162, ecgY);
    ctx.lineTo(350, ecgY);
    ctx.lineTo(366, ecgY - 40);
    ctx.lineTo(382, ecgY + 28);
    ctx.lineTo(398, ecgY - 12);
    ctx.lineTo(415, ecgY);
    ctx.lineTo(490, ecgY);
    ctx.stroke();

    const cx = 256;
    const cy = 290;
    const radius = 152;

    ctx.lineWidth = 20;
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ringColor;
    ctx.lineCap = "round";
    const arcSpan = Math.max(0.32, threatScore / 100) * Math.PI * 1.65;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -Math.PI * 0.35, -Math.PI * 0.35 + arcSpan);
    ctx.stroke();

    // Heart
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    const hx = 256;
    const hy = 200;
    ctx.moveTo(hx, hy + 13);
    ctx.bezierCurveTo(hx - 22, hy - 2, hx - 17, hy - 23, hx, hy - 11);
    ctx.bezierCurveTo(hx + 17, hy - 23, hx + 22, hy - 2, hx, hy + 13);
    ctx.fill();

    // Shield (teal -> blue gradient or red on critical)
    const shieldGrad = ctx.createLinearGradient(210, 234, 302, 358);
    if (isCritical) {
      shieldGrad.addColorStop(0, "#EF4444");
      shieldGrad.addColorStop(1, "#DC2626");
    } else {
      shieldGrad.addColorStop(0, "#14B8A6");
      shieldGrad.addColorStop(1, "#2563EB");
    }
    ctx.strokeStyle = shieldGrad;
    ctx.lineWidth = 9;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(256, 234);
    ctx.lineTo(302, 251);
    ctx.lineTo(298, 306);
    ctx.quadraticCurveTo(288, 340, 256, 358);
    ctx.quadraticCurveTo(224, 340, 214, 306);
    ctx.lineTo(210, 251);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.moveTo(256, 248);
    ctx.lineTo(285, 259);
    ctx.lineTo(282, 300);
    ctx.quadraticCurveTo(276, 326, 256, 340);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(APP_NAME.toUpperCase(), 256, 74);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "600 25px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${bpm} BPM  ·  THREAT ${threatScore}`, 256, 510);

    const statusLine = !tamperIntact
      ? "TAMPER ALERT  ·  STRAP CUT"
      : `${strapLocked ? "CLASP LOCKED" : "CLASP OPEN"}  ·  ${
          isCritical ? "CRITICAL" : "SAFE"
        }`;

    ctx.fillStyle = isCritical ? "#EF4444" : "#8AB8E8";
    ctx.font = "600 18px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(statusLine, 256, 546);

    texture.needsUpdate = true;
  }, [canvas, texture, bpm, threatScore, threatLevel, strapLocked, tamperIntact]);

  return (
    <mesh geometry={screenGeo} position={[0, 0, 0.044]} renderOrder={2}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function LayerLabel({
  num,
  label,
  partKey,
  selectedPart,
  onSelectPart,
  position,
}: {
  num: string;
  label: string;
  partKey: string;
  selectedPart?: string | null;
  onSelectPart?: (part: string | null) => void;
  position: [number, number, number];
}) {
  const active = selectedPart === partKey;
  return (
    <Html position={position} center zIndexRange={[10, 0]}>
      <button
        type="button"
        onClick={() => onSelectPart?.(active ? null : partKey)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-xs transition-transform active:scale-95 ${
          active
            ? "border-[#0F172A] bg-[#0F172A] text-white"
            : "border-[#D1D5DB] bg-white/95 text-[#0F172A] hover:border-[#0F172A]"
        }`}
      >
        <span className="font-mono font-semibold">{num}</span>
        <span>{label}</span>
      </button>
    </Html>
  );
}

function WatchAssembly({
  bpm,
  threatScore,
  threatLevel,
  strapLocked,
  tamperIntact,
  exploded,
  bandOpen,
  selectedPart,
  onSelectPart,
}: AuraWatch3DProps) {
  const glassGroupRef = useRef<THREE.Group>(null);
  const oledGroupRef = useRef<THREE.Group>(null);
  const chassisGroupRef = useRef<THREE.Group>(null);
  const pcbGroupRef = useRef<THREE.Group>(null);
  const batteryGroupRef = useRef<THREE.Group>(null);
  const backplateGroupRef = useRef<THREE.Group>(null);
  const strapGroupRef = useRef<THREE.Group>(null);
  const topCutArmRef = useRef<THREE.Group>(null);
  const botCutArmRef = useRef<THREE.Group>(null);
  const lowerArmLockRef = useRef<THREE.Group>(null);
  const ppgCenterRef = useRef<THREE.MeshStandardMaterial>(null);

  const isCritical = threatLevel === "CRITICAL" || !tamperIntact;

  const {
    chassisGeo,
    screenBezelGeo,
    glassDomeGeo,
    backplateGeo,
    topClosedArmGeo,
    botClosedArmGeo,
    straightTopGeo,
    straightBotGeo,
  } = useMemo(() => {
    const hollowShape = createHollowSquircleShape(
      1.74,
      2.02,
      0.44,
      1.36,
      1.64,
      0.28
    );
    const chassis = new THREE.ExtrudeGeometry(hollowShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.13,
      bevelSize: 0.095,
      bevelSegments: 14,
    });
    chassis.center();

    const bezelShape = createSquircleShape(1.56, 1.84, 0.36);
    const bezel = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 4,
    });
    bezel.center();

    const glassShape = createSquircleShape(1.58, 1.86, 0.37);
    const glass = new THREE.ExtrudeGeometry(glassShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 8,
    });
    glass.center();

    const backShape = createSquircleShape(1.54, 1.82, 0.36);
    const back = new THREE.ExtrudeGeometry(backShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.045,
      bevelSegments: 10,
    });
    back.center();

    // Real molded 3D silicone strap arcs matching Side View R32mm loop
    const topClosedArm = createMoldedStrapArcGeometry(true, 1.25, 1.38, 0.76);
    const botClosedArm = createMoldedStrapArcGeometry(false, 1.13, 1.24, 0.74);

    const straightTop = createStraightTopStrapGeometry();
    const straightBot = createStraightBottomStrapGeometry();

    return {
      chassisGeo: chassis,
      screenBezelGeo: bezel,
      glassDomeGeo: glass,
      backplateGeo: back,
      topClosedArmGeo: topClosedArm,
      botClosedArmGeo: botClosedArm,
      straightTopGeo: straightTop,
      straightBotGeo: straightBot,
    };
  }, []);

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      screenBezelGeo.dispose();
      glassDomeGeo.dispose();
      backplateGeo.dispose();
      topClosedArmGeo.dispose();
      botClosedArmGeo.dispose();
      straightTopGeo.dispose();
      straightBotGeo.dispose();
    };
  }, [
    chassisGeo,
    screenBezelGeo,
    glassDomeGeo,
    backplateGeo,
    topClosedArmGeo,
    botClosedArmGeo,
    straightTopGeo,
    straightBotGeo,
  ]);

  useFrame((state, delta) => {
    const speed = Math.min(1, delta * 7.5);
    const t = state.clock.getElapsedTime();

    // Separate along Z-axis (watch normal) so tilted isometric view stacks cleanly vertically on screen
    const targetGlassX = 0;
    const targetGlassY = 0;
    const targetGlassZ = exploded ? 2.15 : 0.21;

    const targetOledX = 0;
    const targetOledY = 0;
    const targetOledZ = exploded ? 1.98 : 0.175;

    const targetChassisX = 0;
    const targetChassisY = 0;
    const targetChassisZ = exploded ? 1.15 : 0;

    const targetPcbX = 0;
    const targetPcbY = 0;
    const targetPcbZ = exploded ? 0.35 : 0.01;

    const targetBatX = 0;
    const targetBatY = 0;
    const targetBatZ = exploded ? -0.45 : -0.04;

    const targetBackX = 0;
    const targetBackY = 0;
    const targetBackZ = exploded ? -1.25 : -0.19;

    const targetStrapX = 0;
    const targetStrapY = 0;
    const targetStrapZ = exploded ? -2.05 : 0;

    if (glassGroupRef.current) {
      glassGroupRef.current.position.x = THREE.MathUtils.lerp(
        glassGroupRef.current.position.x,
        targetGlassX,
        speed
      );
      glassGroupRef.current.position.y = THREE.MathUtils.lerp(
        glassGroupRef.current.position.y,
        targetGlassY,
        speed
      );
      glassGroupRef.current.position.z = THREE.MathUtils.lerp(
        glassGroupRef.current.position.z,
        targetGlassZ,
        speed
      );
    }
    if (oledGroupRef.current) {
      oledGroupRef.current.position.x = THREE.MathUtils.lerp(
        oledGroupRef.current.position.x,
        targetOledX,
        speed
      );
      oledGroupRef.current.position.y = THREE.MathUtils.lerp(
        oledGroupRef.current.position.y,
        targetOledY,
        speed
      );
      oledGroupRef.current.position.z = THREE.MathUtils.lerp(
        oledGroupRef.current.position.z,
        targetOledZ,
        speed
      );
    }
    if (chassisGroupRef.current) {
      chassisGroupRef.current.position.x = THREE.MathUtils.lerp(
        chassisGroupRef.current.position.x,
        targetChassisX,
        speed
      );
      chassisGroupRef.current.position.y = THREE.MathUtils.lerp(
        chassisGroupRef.current.position.y,
        targetChassisY,
        speed
      );
      chassisGroupRef.current.position.z = THREE.MathUtils.lerp(
        chassisGroupRef.current.position.z,
        targetChassisZ,
        speed
      );
    }
    if (pcbGroupRef.current) {
      pcbGroupRef.current.position.x = THREE.MathUtils.lerp(
        pcbGroupRef.current.position.x,
        targetPcbX,
        speed
      );
      pcbGroupRef.current.position.y = THREE.MathUtils.lerp(
        pcbGroupRef.current.position.y,
        targetPcbY,
        speed
      );
      pcbGroupRef.current.position.z = THREE.MathUtils.lerp(
        pcbGroupRef.current.position.z,
        targetPcbZ,
        speed
      );
    }
    if (batteryGroupRef.current) {
      batteryGroupRef.current.position.x = THREE.MathUtils.lerp(
        batteryGroupRef.current.position.x,
        targetBatX,
        speed
      );
      batteryGroupRef.current.position.y = THREE.MathUtils.lerp(
        batteryGroupRef.current.position.y,
        targetBatY,
        speed
      );
      batteryGroupRef.current.position.z = THREE.MathUtils.lerp(
        batteryGroupRef.current.position.z,
        targetBatZ,
        speed
      );
    }
    if (backplateGroupRef.current) {
      backplateGroupRef.current.position.x = THREE.MathUtils.lerp(
        backplateGroupRef.current.position.x,
        targetBackX,
        speed
      );
      backplateGroupRef.current.position.y = THREE.MathUtils.lerp(
        backplateGroupRef.current.position.y,
        targetBackY,
        speed
      );
      backplateGroupRef.current.position.z = THREE.MathUtils.lerp(
        backplateGroupRef.current.position.z,
        targetBackZ,
        speed
      );
    }
    if (strapGroupRef.current) {
      strapGroupRef.current.position.x = THREE.MathUtils.lerp(
        strapGroupRef.current.position.x,
        targetStrapX,
        speed
      );
      strapGroupRef.current.position.y = THREE.MathUtils.lerp(
        strapGroupRef.current.position.y,
        targetStrapY,
        speed
      );
      strapGroupRef.current.position.z = THREE.MathUtils.lerp(
        strapGroupRef.current.position.z,
        targetStrapZ,
        speed
      );
    }

    // Strap Cut visual separation: bottom arm cleanly severs below bottom lug and swings out
    if (topCutArmRef.current) {
      topCutArmRef.current.rotation.x = THREE.MathUtils.lerp(
        topCutArmRef.current.rotation.x,
        0,
        speed
      );
      topCutArmRef.current.position.y = THREE.MathUtils.lerp(
        topCutArmRef.current.position.y,
        0,
        speed
      );
    }
    if (botCutArmRef.current) {
      const cutActive = !tamperIntact;
      const targetRotX = cutActive ? 0.24 : 0;
      const targetRotZ = cutActive ? -0.26 : 0;
      const targetPosX = cutActive ? -0.16 : 0;
      const targetPosY = cutActive ? -0.42 : 0;
      const targetPosZ = cutActive ? 0.24 : 0;
      botCutArmRef.current.rotation.x = THREE.MathUtils.lerp(
        botCutArmRef.current.rotation.x,
        targetRotX,
        speed
      );
      botCutArmRef.current.rotation.z = THREE.MathUtils.lerp(
        botCutArmRef.current.rotation.z,
        targetRotZ,
        speed
      );
      botCutArmRef.current.position.x = THREE.MathUtils.lerp(
        botCutArmRef.current.position.x,
        targetPosX,
        speed
      );
      botCutArmRef.current.position.y = THREE.MathUtils.lerp(
        botCutArmRef.current.position.y,
        targetPosY,
        speed
      );
      botCutArmRef.current.position.z = THREE.MathUtils.lerp(
        botCutArmRef.current.position.z,
        targetPosZ,
        speed
      );
    }

    if (lowerArmLockRef.current) {
      const targetOffsetZ = strapLocked ? 0 : 0.26;
      lowerArmLockRef.current.position.z = THREE.MathUtils.lerp(
        lowerArmLockRef.current.position.z,
        targetOffsetZ,
        speed
      );
    }

    if (ppgCenterRef.current) {
      const pulse = 0.65 + Math.sin(t * (bpm / 15)) * 0.35;
      ppgCenterRef.current.emissiveIntensity = isCritical
        ? 2.6 * pulse
        : 1.35 * pulse;
    }
  });

  const skyBlue = "#8AB8E8";
  const skyBlueDark = "#75A6DA";
  const silverCase = "#D9DEE6";
  const wireColor = tamperIntact ? "#2563EB" : "#EF4444";

  const showOpenBand = bandOpen && !exploded;

  return (
    <group
      rotation={
        exploded
          ? [-0.95, 0.22, 0.32]
          : bandOpen
            ? [0.02, -0.2, 0]
            : [0.08, -0.46, 0]
      }
      position={
        exploded ? [0, 0.1, 0] : bandOpen ? [0, 0, 0] : [0, 0, 0.55]
      }
      scale={exploded ? 0.52 : bandOpen ? 0.68 : 1}
    >
      {/* LAYER 1A: Curved Front Cover Glass */}
      <group ref={glassGroupRef} position={[0, 0, 0.21]}>
        <mesh geometry={glassDomeGeo} renderOrder={3}>
          <meshPhysicalMaterial
            color="#0B0F17"
            roughness={0.04}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.04}
            transparent
            depthWrite={false}
            opacity={exploded ? 0.35 : 0.12}
          />
        </mesh>
      </group>

      {/* LAYER 1B: Glossy Edge-to-Edge OLED Screen */}
      <group ref={oledGroupRef} position={[0, 0, 0.175]}>
        <mesh geometry={screenBezelGeo}>
          <meshStandardMaterial color="#05070B" roughness={0.14} />
        </mesh>
        <WatchScreenFace
          bpm={bpm}
          threatScore={threatScore}
          threatLevel={threatLevel}
          strapLocked={strapLocked}
          tamperIntact={tamperIntact}
        />
      </group>

      {/* LAYER 1C: Hollow Bead-Blasted Silver Aluminum Case + Crown + Side Button */}
      <group ref={chassisGroupRef}>
        <mesh geometry={chassisGeo}>
          <meshStandardMaterial
            color={silverCase}
            roughness={0.34}
            metalness={0.28}
          />
        </mesh>
        {/* Digital Crown (Ø5mm round dial on upper right) */}
        <mesh position={[0.95, 0.28, -0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.11, 0.09, 24]} />
          <meshStandardMaterial
            color="#E2E8F0"
            roughness={0.3}
            metalness={0.35}
          />
        </mesh>
        {/* Side Pill Button (8x3mm below crown) */}
        <RoundedBox
          args={[0.065, 0.34, 0.1]}
          radius={0.03}
          position={[0.93, -0.22, -0.02]}
        >
          <meshStandardMaterial
            color="#E2E8F0"
            roughness={0.3}
            metalness={0.35}
          />
        </RoundedBox>
        {false && exploded && (
          <LayerLabel
            num="1"
            label="Case + OLED"
            partKey="display"
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[-2.55, 0, 0]}
          />
        )}
      </group>

      {/* LAYER 2: Main Green PCB (ESP32-S3 + BMI270 + SPH0645 Mic) */}
      <group ref={pcbGroupRef} position={[0, 0, 0.01]}>
        <RoundedBox args={[1.18, 1.44, 0.065]} radius={0.05} smoothness={2}>
          <meshStandardMaterial
            color="#15803D"
            roughness={0.45}
            metalness={0.18}
          />
        </RoundedBox>
        {/* ESP32-S3 Shield */}
        <RoundedBox
          args={[0.56, 0.58, 0.075]}
          radius={0.02}
          position={[-0.18, 0.22, 0.055]}
        >
          <meshStandardMaterial
            color="#E2E8F0"
            metalness={0.8}
            roughness={0.22}
          />
        </RoundedBox>
        {/* BMI270 6-Axis IMU */}
        <mesh position={[0.32, 0.26, 0.055]}>
          <boxGeometry args={[0.2, 0.2, 0.05]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} />
        </mesh>
        {/* Knowles SPH0645 MEMS Mic */}
        <mesh position={[0.3, -0.24, 0.055]}>
          <boxGeometry args={[0.22, 0.16, 0.05]} />
          <meshStandardMaterial
            color="#D97706"
            metalness={0.75}
            roughness={0.25}
          />
        </mesh>
        {/* Gold PCB traces accent */}
        <mesh position={[-0.2, -0.35, 0.04]}>
          <boxGeometry args={[0.45, 0.06, 0.015]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.8} />
        </mesh>
        {false && exploded && (
          <LayerLabel
            num="2"
            label="Main PCB (ESP32-S3)"
            partKey="mcu"
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[-2.55, 0, 0]}
          />
        )}
      </group>

      {/* LAYER 3: Separate Battery + Supercapacitor Layer */}
      <group ref={batteryGroupRef} position={[0, 0, -0.04]}>
        <RoundedBox
          args={[0.92, 0.74, 0.11]}
          radius={0.035}
          position={[0, -0.1, 0]}
        >
          <meshStandardMaterial
            color="#334155"
            metalness={0.35}
            roughness={0.4}
          />
        </RoundedBox>
        {/* Backup Supercapacitor cylinder */}
        <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.095, 0.095, 0.76, 24]} />
          <meshStandardMaterial
            color="#0284C7"
            metalness={0.45}
            roughness={0.28}
          />
        </mesh>
        {/* Gold power terminal tabs */}
        <mesh position={[-0.3, 0.28, 0.05]}>
          <boxGeometry args={[0.12, 0.08, 0.02]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.85} />
        </mesh>
        {false && exploded && (
          <LayerLabel
            num="3"
            label="Battery + Supercap"
            partKey="power"
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[2.55, 0, 0]}
          />
        )}
      </group>

      {/* LAYER 4: Satin Silver Case Back + Optical PPG Array + Charging Contacts */}
      <group ref={backplateGroupRef} position={[0, 0, -0.19]}>
        <mesh geometry={backplateGeo}>
          <meshStandardMaterial
            color={silverCase}
            roughness={0.34}
            metalness={0.28}
          />
        </mesh>

        {/* Top-facing internal optical carrier & flex ribbon (only visible in Exploded View) */}
        {exploded && (
          <group>
            <RoundedBox
              args={[1.14, 1.38, 0.032]}
              radius={0.14}
              position={[0, 0, 0.014]}
            >
              <meshStandardMaterial
                color="#1E293B"
                roughness={0.26}
                metalness={0.35}
              />
            </RoundedBox>
            <mesh position={[0, 0.02, 0.036]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.32, 0.34, 0.024, 32]} />
              <meshStandardMaterial
                color="#0B0F17"
                roughness={0.14}
                metalness={0.22}
              />
            </mesh>
            <mesh position={[0, 0.02, 0.049]}>
              <torusGeometry args={[0.31, 0.022, 12, 36]} />
              <meshStandardMaterial
                color="#EAB308"
                metalness={0.88}
                roughness={0.2}
              />
            </mesh>
            <mesh position={[0, 0.02, 0.052]}>
              <sphereGeometry args={[0.048, 16, 16]} />
              <meshStandardMaterial
                color="#10B981"
                emissive={isCritical ? "#EF4444" : "#10B981"}
                emissiveIntensity={1.6}
              />
            </mesh>
            <mesh position={[0, 0.48, 0.035]}>
              <boxGeometry args={[0.28, 0.52, 0.018]} />
              <meshStandardMaterial
                color="#D97706"
                metalness={0.78}
                roughness={0.26}
              />
            </mesh>
            <RoundedBox
              args={[0.32, 0.1, 0.026]}
              radius={0.015}
              position={[0, 0.72, 0.045]}
            >
              <meshStandardMaterial
                color="#FBBF24"
                metalness={0.9}
                roughness={0.18}
              />
            </RoundedBox>
            <RoundedBox
              args={[0.14, 0.58, 0.028]}
              radius={0.03}
              position={[-0.44, -0.04, 0.036]}
            >
              <meshStandardMaterial
                color="#EAB308"
                metalness={0.88}
                roughness={0.2}
              />
            </RoundedBox>
            <RoundedBox
              args={[0.14, 0.58, 0.028]}
              radius={0.03}
              position={[0.44, -0.04, 0.036]}
            >
              <meshStandardMaterial
                color="#EAB308"
                metalness={0.88}
                roughness={0.2}
              />
            </RoundedBox>
          </group>
        )}

        {/* Rear circular Ø18mm glossy black optical sensor cluster flush on domed back */}
        <mesh position={[0, 0, -0.072]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.44, 0.036, 40]} />
          <meshStandardMaterial
            color="#0B0F17"
            roughness={0.14}
            metalness={0.2}
          />
        </mesh>

        <mesh position={[0, 0, -0.095]}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshStandardMaterial
            ref={ppgCenterRef}
            color="#10B981"
            emissive={isCritical ? "#EF4444" : "#22C55E"}
            emissiveIntensity={1.5}
          />
        </mesh>

        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i * Math.PI * 2) / 6;
          return (
            <mesh
              key={i}
              position={[
                Math.cos(angle) * 0.22,
                Math.sin(angle) * 0.22,
                -0.093,
              ]}
            >
              <sphereGeometry args={[0.03, 12, 12]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#22C55E"
                emissiveIntensity={0.55}
                roughness={0.25}
              />
            </mesh>
          );
        })}

        <RoundedBox
          args={[0.09, 0.09, 0.025]}
          radius={0.03}
          position={[0.52, 0.12, -0.078]}
        >
          <meshStandardMaterial
            color="#EAB308"
            metalness={0.85}
            roughness={0.2}
          />
        </RoundedBox>
        <RoundedBox
          args={[0.09, 0.09, 0.025]}
          radius={0.03}
          position={[0.52, -0.12, -0.078]}
        >
          <meshStandardMaterial
            color="#EAB308"
            metalness={0.85}
            roughness={0.2}
          />
        </RoundedBox>

        {false && exploded && (
          <LayerLabel
            num="4"
            label="PPG + GSR Sensors"
            partKey="sensors"
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[-2.55, 0, 0]}
          />
        )}
      </group>

      {/* LAYER 5: Sky Blue Silicone Straps (Closed Wrist Loop vs Open Band) */}
      <group ref={strapGroupRef}>
        {!showOpenBand ? (
          <group
            scale={exploded ? [1, 0.48, 0.9] : [1, 1, 1]}
            position={[0, 0, exploded ? 0.52 : 0]}
          >
            {/* Top arm (anchored to top lug) */}
            <group ref={topCutArmRef}>
              <mesh geometry={topClosedArmGeo}>
                <meshStandardMaterial
                  color={skyBlue}
                  roughness={0.78}
                  metalness={0}
                />
              </mesh>
              {/* Keeper loop sleeve over hidden clasp */}
              <RoundedBox
                args={[0.88, 0.26, 0.28]}
                radius={0.07}
                position={[0, 0.04, -2.41]}
              >
                <meshStandardMaterial
                  color={skyBlueDark}
                  roughness={0.76}
                  metalness={0}
                />
              </RoundedBox>
              {/* Severed upper lug stub with exposed red cut edge + broken tamper wires */}
              {!tamperIntact && (
                <group position={[0, -0.92, -0.03]}>
                  <mesh position={[0, 0.03, 0]}>
                    <boxGeometry args={[0.74, 0.08, 0.14]} />
                    <meshStandardMaterial color={skyBlue} roughness={0.62} />
                  </mesh>
                  <mesh position={[0, -0.025, 0]}>
                    <boxGeometry args={[0.76, 0.045, 0.15]} />
                    <meshStandardMaterial
                      color="#EF4444"
                      emissive="#EF4444"
                      emissiveIntensity={2.4}
                    />
                  </mesh>
                  <mesh position={[-0.14, -0.09, 0]}>
                    <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
                    <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2.2} />
                  </mesh>
                  <mesh position={[0.14, -0.09, 0]}>
                    <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
                    <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2.2} />
                  </mesh>
                </group>
              )}
            </group>

            {/* Bottom arm (drops down & separates with visible gap & red cut edge when cut or unlocked) */}
            <group ref={botCutArmRef}>
              <group ref={lowerArmLockRef}>
                <mesh geometry={botClosedArmGeo}>
                  <meshStandardMaterial
                    color={skyBlue}
                    roughness={0.78}
                    metalness={0}
                  />
                </mesh>
                {/* Concealed internal clasp status indicator inside keeper sleeve */}
                <RoundedBox
                  args={[0.38, 0.14, 0.03]}
                  radius={0.015}
                  position={[0, 0.04, -2.35]}
                >
                  <meshStandardMaterial
                    color={!tamperIntact ? "#EF4444" : strapLocked ? "#E2E8F0" : "#F59E0B"}
                    emissive={!tamperIntact ? "#EF4444" : "#000000"}
                    emissiveIntensity={!tamperIntact ? 1.5 : 0}
                    metalness={0.65}
                    roughness={0.25}
                  />
                </RoundedBox>
                {!tamperIntact && (
                  <group>
                    {/* Matching red cut cross-section & broken wires on severed strap end */}
                    <group position={[0, -0.89, -0.03]}>
                      <mesh>
                        <boxGeometry args={[0.74, 0.06, 0.15]} />
                        <meshStandardMaterial
                          color="#EF4444"
                          emissive="#EF4444"
                          emissiveIntensity={2.4}
                        />
                      </mesh>
                      <mesh position={[-0.14, 0.075, 0]}>
                        <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
                        <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2.2} />
                      </mesh>
                      <mesh position={[0.14, 0.075, 0]}>
                        <cylinderGeometry args={[0.02, 0.02, 0.14, 8]} />
                        <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2.2} />
                      </mesh>
                    </group>
                    <mesh position={[0, 0.32, -1.86]}>
                      <boxGeometry args={[0.72, 0.08, 0.13]} />
                      <meshStandardMaterial
                        color="#EF4444"
                        emissive="#EF4444"
                        emissiveIntensity={2.2}
                      />
                    </mesh>
                  </group>
                )}
              </group>
            </group>

            {!tamperIntact && null}
          </group>
        ) : (
          <group>
            <mesh geometry={straightTopGeo}>
              <meshStandardMaterial color={skyBlue} roughness={0.62} />
            </mesh>
            {/* Bottom strap shifts down cleanly with a visible red cut edge when severed */}
            <group position={[0, !tamperIntact ? -0.45 : 0, 0]}>
              <mesh geometry={straightBotGeo}>
                <meshStandardMaterial color={skyBlue} roughness={0.62} />
              </mesh>
              {!tamperIntact && (
                <group position={[0, -0.84, -0.04]}>
                  <mesh>
                    <boxGeometry args={[1.08, 0.09, 0.14]} />
                    <meshStandardMaterial
                      color="#EF4444"
                      emissive="#EF4444"
                      emissiveIntensity={2.2}
                    />
                  </mesh>
                  <mesh position={[-0.08, 0.1, 0]}>
                    <cylinderGeometry args={[0.02, 0.02, 0.18, 8]} />
                    <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2} />
                  </mesh>
                  <mesh position={[0.08, 0.1, 0]}>
                    <cylinderGeometry args={[0.02, 0.02, 0.18, 8]} />
                    <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2} />
                  </mesh>
                </group>
              )}
              <RoundedBox
                args={[0.48, 0.18, 0.035]}
                radius={0.04}
                position={[0, -2.68, -0.095]}
              >
                <meshStandardMaterial
                  color={!tamperIntact ? "#EF4444" : strapLocked ? "#E2E8F0" : "#F59E0B"}
                  metalness={0.78}
                  roughness={0.22}
                />
              </RoundedBox>
            </group>

            <RoundedBox
              args={[0.48, 0.18, 0.035]}
              radius={0.04}
              position={[0, 2.7, -0.095]}
            >
              <meshStandardMaterial
                color={!tamperIntact ? "#EF4444" : strapLocked ? "#E2E8F0" : "#F59E0B"}
                metalness={0.78}
                roughness={0.22}
              />
            </RoundedBox>

            {(exploded || !tamperIntact) && (
              <>
                {[-0.08, 0.08].map((xOff, idx) => (
                  <group key={idx}>
                    <mesh position={[xOff, 1.56, 0.015]}>
                      <cylinderGeometry args={[0.02, 0.02, 1.25, 12]} />
                      <meshStandardMaterial
                        color={wireColor}
                        emissive={wireColor}
                        emissiveIntensity={tamperIntact ? 0.6 : 2.2}
                      />
                    </mesh>
                    <mesh
                      position={[
                        xOff,
                        !tamperIntact ? -2.23 : -1.78,
                        0.015,
                      ]}
                    >
                      <cylinderGeometry args={[0.02, 0.02, 1.65, 12]} />
                      <meshStandardMaterial
                        color={wireColor}
                        emissive={wireColor}
                        emissiveIntensity={tamperIntact ? 0.6 : 2.2}
                      />
                    </mesh>
                  </group>
                ))}
              </>
            )}

          </group>
        )}

        {false && exploded && (
          <LayerLabel
            num="5"
            label="Strap + Clasp"
            partKey="clasp"
            selectedPart={selectedPart}
            onSelectPart={onSelectPart}
            position={[2.55, 0, -0.2]}
          />
        )}
      </group>
    </group>
  );
}

export function AuraWatch3D(props: AuraWatch3DProps) {
  const compact = Boolean(props.compact);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);

  useEffect(() => {
    controlsRef.current?.reset();
  }, [props.exploded]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] ${
        compact ? "h-[240px]" : "h-[430px]"
      }`}
    >
      <Canvas
        camera={{
          position: compact ? [0.18, 0.08, 4.55] : [0.2, 0.08, 6.4],
          fov: 38,
        }}
        dpr={[1, 2]}
      >
        <color attach="background" args={["#FAFAFA"]} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={["#FFFFFF", "#E2E8F0", 0.55]} />
        <directionalLight position={[4, 6, 6]} intensity={1.05} />
        <directionalLight position={[-5, 2, -4]} intensity={0.6} />
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#FFFFFF"
            position={[0, 4, 4]}
            scale={[10, 4, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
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
        <WatchAssembly {...props} />
        {!props.exploded && (
          <ContactShadows
            position={[0, -1.85, -0.3]}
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
          maxDistance={9.0}
          dampingFactor={0.08}
          enableDamping
        />
      </Canvas>

      {!compact && (
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white/90 px-3 py-1 text-[11px] font-medium text-[#6B7280] backdrop-blur-sm">
          <span>360° Drag to Inspect Front, Side &amp; Underside Sensors</span>
        </div>
      )}

      {!compact && props.exploded && (
        <>
          <div className="pointer-events-none absolute top-14 left-3 flex flex-col gap-10">
            {[
              { num: "1", key: "display", label: "AMOLED Display Glass", sub: "34×39 mm · shield UI" },
              { num: "3", key: "mcu", label: "Main PCB (ESP32-S3)", sub: "BT · LTE · GPS · MCU" },
              { num: "5", key: "sensors", label: "Sensor Layer", sub: "PPG Ø18mm · GSR · LEDs" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  props.onSelectPart?.(props.selectedPart === item.key ? null : item.key)
                }
                className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white/95 px-2.5 py-1.5 text-left shadow-xs backdrop-blur-sm hover:border-[#0F172A]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#CBD5E1] text-[10px] font-bold text-[#0F172A]">
                  {item.num}
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-[#0F172A]">{item.label}</p>
                  <p className="text-[9.5px] text-[#64748B]">{item.sub}</p>
                </div>
              </button>
            ))}
          </div>

          <div className="pointer-events-none absolute top-24 right-3 flex flex-col gap-10">
            {[
              { num: "2", key: "display", label: "Silver Case Frame", sub: "40×45×11 mm · aluminum" },
              { num: "4", key: "power", label: "Battery + Supercap", sub: "420 mAh · 0.5F burst" },
              { num: "6", key: "clasp", label: "Case Back + Strap", sub: "#8AB8E8 silicone · clasp" },
            ].map((item) => (
              <button
                key={item.num}
                type="button"
                onClick={() =>
                  props.onSelectPart?.(props.selectedPart === item.key ? null : item.key)
                }
                className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white/95 px-2.5 py-1.5 text-left shadow-xs backdrop-blur-sm hover:border-[#0F172A]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#CBD5E1] text-[10px] font-bold text-[#0F172A]">
                  {item.num}
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-[#0F172A]">{item.label}</p>
                  <p className="text-[9.5px] text-[#64748B]">{item.sub}</p>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {!compact && props.exploded && (
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white/95 px-3 py-2 text-[11px] backdrop-blur-sm">
          {[
            { num: "1", key: "display", label: "Case + OLED" },
            { num: "2", key: "mcu", label: "Main PCB" },
            { num: "3", key: "power", label: "Battery + Supercap" },
            { num: "4", key: "sensors", label: "PPG + GSR" },
            { num: "5", key: "clasp", label: "Strap + Clasp" },
          ].map((item) => {
            const active = props.selectedPart === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  props.onSelectPart?.(active ? null : item.key)
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium transition-colors ${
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
      )}
    </div>
  );
}
