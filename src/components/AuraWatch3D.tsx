"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  Line,
  OrbitControls,
  RoundedBox,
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
  modelMode?: "blender" | "threejs";
}

/*
 * AuraGuard watch — rebuilt to the finalized design sheet.
 * Proportions from the dimension sheet (case 40x45x11mm, strap 20mm,
 * screen 34x39mm, sensor cluster Ø18mm) at 1 unit = 25mm.
 * Colors: strap sky blue #8AB8E8, case silver #D9DEE6, screen #05070D,
 * shield teal #14B8A6 -> blue #2563EB, LED green #22C55E.
 */

const STRAP_BLUE = "#82B2E3";
const STRAP_BLUE_DARK = "#6395CF";
const CASE_SILVER = "#CCD4E0";
const CASE_SILVER_DARK = "#B9C2D0";

/** Rounded-square (squircle) path centered on origin. */
function squirclePath(
  path: THREE.Shape | THREE.Path,
  w: number,
  h: number,
  r: number
) {
  const hw = w / 2;
  const hh = h / 2;
  path.moveTo(-hw + r, -hh);
  path.lineTo(hw - r, -hh);
  path.quadraticCurveTo(hw, -hh, hw, -hh + r);
  path.lineTo(hw, hh - r);
  path.quadraticCurveTo(hw, hh, hw - r, hh);
  path.lineTo(-hw + r, hh);
  path.quadraticCurveTo(-hw, hh, -hw, hh - r);
  path.lineTo(-hw, -hh + r);
  path.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return path;
}

function squircleShape(w: number, h: number, r: number): THREE.Shape {
  return squirclePath(new THREE.Shape(), w, h, r) as THREE.Shape;
}

/** Extruded squircle slab, centered on origin, soft bevels. */
function squircleSlab(
  w: number,
  h: number,
  r: number,
  depth: number,
  bevel: number
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(squircleShape(w, h, r), {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

/** Hollow squircle frame (the silver case band). */
function caseFrameGeometry(): THREE.ExtrudeGeometry {
  const outer = squircleShape(1.6, 1.8, 0.36);
  outer.holes.push(squirclePath(new THREE.Path(), 1.32, 1.52, 0.26));
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.055,
    bevelSegments: 6,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

/** UV-mapped rounded plane for the OLED face. */
function screenPlaneGeometry(w: number, h: number, r: number) {
  const geo = new THREE.ShapeGeometry(squircleShape(w, h, r), 24);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + w / 2) / w;
    uvs[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Strap arm as an extruded ribbon along a teardrop curve in the YZ
 * plane — NOT a circular torus. The arms leave the case tangentially,
 * flatten near the lugs, curve around an oval wrist shape and overlap
 * at the clasp on the far side (free end outside, under the keeper),
 * matching the Side/Angle views of the design sheet. Cross-section is
 * a wide flat band with fully rounded edges, tapering in width and
 * thickness toward the free end.
 *
 * Points are [y, z]; case front is +z, loop extends to -z.
 * normalSign flips the outward normal (arms traverse the loop in
 * opposite rotational directions).
 */
const TOP_ARM_POINTS: [number, number][] = [
  [0.84, 0.04],
  [1.06, -0.14],
  [1.24, -0.48],
  [1.31, -0.9],
  [1.2, -1.34],
  [0.95, -1.68],
  [0.58, -1.88],
  [0.22, -1.95],
  [-0.1, -1.96],
];
const BOT_ARM_POINTS: [number, number][] = [
  [-0.84, 0.04],
  [-1.08, -0.16],
  [-1.26, -0.54],
  [-1.32, -0.96],
  [-1.18, -1.39],
  [-0.88, -1.72],
  [-0.48, -1.9],
  [-0.06, -2.04],
  [0.34, -2.08],
];

function armCurve(points: [number, number][]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    points.map(([y, z]) => new THREE.Vector3(0, y, z)),
    false,
    "centripetal",
    0.5
  );
}

/** Outward surface normal of an arm at curve parameter t. */
function armOutward(
  curve: THREE.CatmullRomCurve3,
  t: number,
  normalSign: number
): THREE.Vector3 {
  const tangent = curve.getTangentAt(t);
  return new THREE.Vector3(0, -tangent.z, tangent.y)
    .normalize()
    .multiplyScalar(normalSign);
}

function strapRibbonGeometry(
  points: [number, number][],
  normalSign: number,
  widthStart: number,
  widthEnd: number,
  thickStart: number,
  thickEnd: number,
  roundedTip: boolean
): THREE.BufferGeometry {
  const curve = armCurve(points);
  const segments = 96;
  const profilePts = 28;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const outward = armOutward(curve, t, normalSign);
    // Ease the taper so the lug end stays full and the free end narrows.
    const taper = Math.pow(t, 1.35);
    let width = THREE.MathUtils.lerp(widthStart, widthEnd, taper);
    const thick = THREE.MathUtils.lerp(thickStart, thickEnd, taper);
    if (roundedTip && t > 0.94) {
      // Round the free-end tip in plan view.
      const tipT = (t - 0.94) / 0.06;
      width *= Math.sqrt(Math.max(0.08, 1 - tipT * tipT * 0.92));
    }
    for (let j = 0; j < profilePts; j++) {
      const a = (j / profilePts) * Math.PI * 2;
      // Superellipse profile: flat faces, soft fully-rounded edges.
      const cu = Math.cos(a);
      const sv = Math.sin(a);
      const u =
        (width / 2) * Math.sign(cu) * Math.pow(Math.abs(cu), 0.55);
      const v =
        (thick / 2) * Math.sign(sv) * Math.pow(Math.abs(sv), 0.55);
      positions.push(
        u,
        center.y + outward.y * v,
        center.z + outward.z * v
      );
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < profilePts; j++) {
      const a = i * profilePts + j;
      const b = i * profilePts + ((j + 1) % profilePts);
      const c = a + profilePts;
      const d = b + profilePts;
      indices.push(a, c, b, b, c, d);
    }
  }
  // End caps (fans to the curve endpoints).
  const startCenter = curve.getPointAt(0);
  const endCenter = curve.getPointAt(1);
  const startIdx = positions.length / 3;
  positions.push(0, startCenter.y, startCenter.z);
  const endIdx = positions.length / 3;
  positions.push(0, endCenter.y, endCenter.z);
  const lastRing = segments * profilePts;
  for (let j = 0; j < profilePts; j++) {
    const next = (j + 1) % profilePts;
    indices.push(startIdx, next, j);
    indices.push(endIdx, lastRing + j, lastRing + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Open (straight) strap arm for the bandOpen presentation. */
function straightStrapGeometry(isTop: boolean): THREE.ExtrudeGeometry {
  const s = isTop ? 1 : -1;
  const shape = new THREE.Shape();
  shape.moveTo(-0.44, s * 0.8);
  shape.bezierCurveTo(-0.42, s * 1.05, -0.4, s * 1.2, -0.4, s * 1.45);
  shape.lineTo(-0.4, s * 2.45);
  shape.bezierCurveTo(-0.4, s * 2.68, -0.2, s * 2.78, 0, s * 2.78);
  shape.bezierCurveTo(0.2, s * 2.78, 0.4, s * 2.68, 0.4, s * 2.45);
  shape.lineTo(0.4, s * 1.45);
  shape.bezierCurveTo(0.4, s * 1.2, 0.42, s * 1.05, 0.44, s * 0.8);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.075);
  return geo;
}

interface StrapHolePoint {
  position: [number, number, number];
  quaternion: [number, number, number, number];
}

/**
 * Adjustment holes: recessed dark center with a slightly darker rim
 * disc behind it, so they read as real punched holes with a shadowed
 * edge rather than flat stickers.
 */
function StrapHoles({ points }: { points: StrapHolePoint[] }) {
  return (
    <group>
      {points.map((p, i) => (
        <group key={i} position={p.position} quaternion={p.quaternion}>
          <mesh>
            <circleGeometry args={[0.075, 24]} />
            <meshStandardMaterial color="#4A7396" roughness={0.95} side={2} />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <circleGeometry args={[0.058, 24]} />
            <meshStandardMaterial color="#1B324E" roughness={0.95} side={2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Holes near the free end of the lower arm, away from the case. */
function closedStrapHolePoints(): StrapHolePoint[] {
  const curve = armCurve(BOT_ARM_POINTS);
  const pts: StrapHolePoint[] = [];
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 5; i++) {
    const t = 0.58 + i * 0.08;
    const center = curve.getPointAt(t);
    const outward = armOutward(curve, t, -1);
    const thick = THREE.MathUtils.lerp(0.14, 0.095, Math.pow(t, 1.35));
    const pos = center
      .clone()
      .add(outward.clone().multiplyScalar(thick / 2 + 0.035));
    const q = new THREE.Quaternion().setFromUnitVectors(zAxis, outward);
    pts.push({
      position: [pos.x, pos.y, pos.z],
      quaternion: [q.x, q.y, q.z, q.w],
    });
  }
  return pts;
}

/** Shared live OLED CanvasTexture hook for both Three.js and Blender watches. */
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
  const screenGeo = useMemo(() => screenPlaneGeometry(1.34, 1.54, 0.26), []);
  const texture = useWatchScreenTexture({
    bpm,
    threatScore,
    threatLevel,
    strapLocked,
    tamperIntact,
  });

  useEffect(
    () => () => {
      screenGeo.dispose();
    },
    [screenGeo]
  );

  return (
    <mesh geometry={screenGeo} position={[0, 0, 0.055]} renderOrder={2}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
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
}: AuraWatch3DProps) {
  const displayRef = useRef<THREE.Group>(null);
  const frameRef = useRef<THREE.Group>(null);
  const pcbRef = useRef<THREE.Group>(null);
  const batteryRef = useRef<THREE.Group>(null);
  const sensorRef = useRef<THREE.Group>(null);
  const backRef = useRef<THREE.Group>(null);
  const strapRef = useRef<THREE.Group>(null);
  const botArmRef = useRef<THREE.Group>(null);
  const openBotRef = useRef<THREE.Group>(null);
  const ppgRef = useRef<THREE.MeshStandardMaterial>(null);

  const isCritical = threatLevel === "CRITICAL" || !tamperIntact;
  const showOpenBand = bandOpen && !exploded;

  const geos = useMemo(
    () => ({
      frame: caseFrameGeometry(),
      bezel: squircleSlab(1.44, 1.64, 0.3, 0.1, 0.035),
      glass: squircleSlab(1.46, 1.66, 0.31, 0.05, 0.02),
      back: squircleSlab(1.5, 1.7, 0.34, 0.16, 0.06),
      sensorPlate: squircleSlab(1.22, 1.42, 0.24, 0.07, 0.025),
      topArc: strapRibbonGeometry(TOP_ARM_POINTS, 1, 0.84, 0.72, 0.14, 0.105, false),
      botArc: strapRibbonGeometry(BOT_ARM_POINTS, -1, 0.84, 0.66, 0.14, 0.095, true),
      straightTop: straightStrapGeometry(true),
      straightBot: straightStrapGeometry(false),
    }),
    []
  );

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos]
  );

  const holePoints = useMemo(closedStrapHolePoints, []);

  useFrame((state, delta) => {
    const k = Math.min(1, delta * 6.5);
    const t = state.clock.getElapsedTime();
    // Exploded: 6 layers on ONE axis (watch normal), 1.6-unit spacing.
    // The group tilt (rotation.x = -0.95) projects that axis vertically,
    // so the stack reads top-to-bottom like Fig. 1 of the design sheet
    // with clear empty gaps between layers. Strap rides with layer 6.
    // Selected layer steps further out of the stack so the chip click
    // visibly isolates it.
    const sel = (key: string, dir: number) =>
      exploded && selectedPart === key ? dir * 0.55 : 0;
    const targets: [React.RefObject<THREE.Group | null>, number][] = [
      [displayRef, exploded ? 4.0 + sel("display", 1) : 0.17],
      [frameRef, exploded ? 2.4 + sel("frame", 1) : 0],
      [pcbRef, exploded ? 0.8 + sel("mcu", 1) : 0.02],
      [batteryRef, exploded ? -0.8 + sel("power", -1) : -0.05],
      [sensorRef, exploded ? -2.4 + sel("sensors", -1) : -0.12],
      [backRef, exploded ? -4.0 + sel("clasp", -1) : -0.17],
      [strapRef, exploded ? -4.0 + sel("clasp", -1) : 0],
    ];
    for (const [ref, z] of targets) {
      if (ref.current) {
        ref.current.position.z = THREE.MathUtils.lerp(
          ref.current.position.z,
          z,
          k
        );
      }
    }
    // In exploded mode the strap drops below the case back (layer 6)
    // so a sky-blue arc stays visible instead of hiding behind it.
    if (strapRef.current) {
      strapRef.current.position.y = THREE.MathUtils.lerp(
        strapRef.current.position.y,
        exploded ? -0.55 : 0,
        k
      );
    }
    // Counter-tilt the display in exploded mode so the shield face
    // turns toward the camera instead of reading as a dark slab.
    if (displayRef.current) {
      displayRef.current.rotation.x = THREE.MathUtils.lerp(
        displayRef.current.rotation.x,
        exploded ? 0.38 : 0,
        k
      );
    }

    // Strap cut: lower arm severs, drops and swings out with a gap.
    if (botArmRef.current) {
      const cut = !tamperIntact;
      botArmRef.current.rotation.x = THREE.MathUtils.lerp(
        botArmRef.current.rotation.x,
        cut ? 0.3 : 0,
        k
      );
      botArmRef.current.rotation.z = THREE.MathUtils.lerp(
        botArmRef.current.rotation.z,
        cut ? -0.22 : 0,
        k
      );
      botArmRef.current.position.y = THREE.MathUtils.lerp(
        botArmRef.current.position.y,
        cut ? -0.4 : 0,
        k
      );
      botArmRef.current.position.z = THREE.MathUtils.lerp(
        botArmRef.current.position.z,
        cut ? 0.3 : 0,
        k
      );
    }
    if (openBotRef.current) {
      openBotRef.current.position.y = THREE.MathUtils.lerp(
        openBotRef.current.position.y,
        !tamperIntact ? -0.5 : 0,
        k
      );
      openBotRef.current.rotation.z = THREE.MathUtils.lerp(
        openBotRef.current.rotation.z,
        !tamperIntact ? -0.1 : 0,
        k
      );
    }

    if (ppgRef.current) {
      const pulse = 0.7 + Math.sin(t * (bpm / 14)) * 0.3;
      ppgRef.current.emissiveIntensity = (isCritical ? 2.6 : 1.5) * pulse;
    }
  });

  const strapMat = (
    <meshPhysicalMaterial
      color={STRAP_BLUE}
      roughness={0.88}
      metalness={0}
      envMapIntensity={0.32}
      sheen={0.35}
      sheenRoughness={0.7}
      sheenColor="#BFDBFE"
    />
  );
  const silverMat = (
    <meshStandardMaterial
      color={CASE_SILVER}
      roughness={0.32}
      metalness={0.55}
      envMapIntensity={1.15}
    />
  );

  const cutEdge = (
    <group>
      <mesh>
        <boxGeometry args={[0.78, 0.07, 0.15]} />
        <meshStandardMaterial
          color="#F97316"
          emissive="#EF4444"
          emissiveIntensity={1.6}
          roughness={0.5}
        />
      </mesh>
      {[-0.15, 0.15].map((x) => (
        <mesh key={x} position={[x, 0.09, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.16, 8]} />
          <meshStandardMaterial
            color="#FCA5A5"
            emissive="#EF4444"
            emissiveIntensity={1.8}
          />
        </mesh>
      ))}
    </group>
  );

  // Leader lines from each exploded layer out to the HTML label panels.
  // Endpoint y is compensated for the group tilt (rotation.x -0.95,
  // rotation.y 0.2) so each line projects horizontally at its layer's
  // screen height and lands next to the matching label.
  const leaderZ = [4.0, 2.4, 0.8, -0.8, -2.4, -4.0];

  return (
    <group
      rotation={
        exploded
          ? [-0.95, 0.2, 0]
          : bandOpen
            ? [0.02, -0.18, 0]
            : [-0.22, -0.38, 0]
      }
      position={exploded ? [0, 0.35, 0] : [0, 0, 0.35]}
      scale={exploded ? 0.82 : bandOpen ? 0.66 : 1}
    >
      {exploded &&
        leaderZ.map((z, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          const endX = side * 2.05;
          const endY =
            Math.tan(0.95) * (z * (1 - Math.cos(0.2)) + endX * Math.sin(0.2));
          return (
            <Line
              key={i}
              points={[
                [side * 0.82, 0, z],
                [endX, endY, z],
              ]}
              color="#94A3B8"
              lineWidth={1}
              transparent
              opacity={0.7}
            />
          );
        })}

      {/* 1 — AMOLED display glass + shield UI */}
      <group ref={displayRef} position={[0, 0, 0.17]}>
        <mesh geometry={geos.bezel}>
          <meshStandardMaterial color="#05070D" roughness={0.18} metalness={0.1} />
        </mesh>
        <WatchScreenFace
          bpm={bpm}
          threatScore={threatScore}
          threatLevel={threatLevel}
          strapLocked={strapLocked}
          tamperIntact={tamperIntact}
        />
        <mesh geometry={geos.glass} position={[0, 0, 0.045]} renderOrder={3}>
          <meshPhysicalMaterial
            color="#0B0F17"
            roughness={0.05}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.06}
            transparent
            opacity={exploded ? 0.28 : 0.1}
            depthWrite={false}
            envMapIntensity={1.4}
          />
        </mesh>
      </group>

      {/* 2 — Silver case frame + crown + side button + lugs */}
      <group ref={frameRef}>
        <mesh geometry={geos.frame}>{silverMat}</mesh>
        {/* Crown, upper right */}
        <group position={[0.84, 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.105, 0.105, 0.1, 28]} />
            <meshStandardMaterial
              color={CASE_SILVER_DARK}
              roughness={0.35}
              metalness={0.6}
              envMapIntensity={1.1}
            />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.02, 28]} />
            <meshStandardMaterial
              color={CASE_SILVER}
              roughness={0.28}
              metalness={0.6}
            />
          </mesh>
        </group>
        {/* Side pill button below crown */}
        <RoundedBox args={[0.08, 0.34, 0.13]} radius={0.035} position={[0.815, -0.28, 0]}>
          <meshStandardMaterial
            color={CASE_SILVER_DARK}
            roughness={0.35}
            metalness={0.6}
            envMapIntensity={1.1}
          />
        </RoundedBox>
        {/* Hidden lugs where the strap meets the case */}
        {[0.93, -0.93].map((y) => (
          <RoundedBox key={y} args={[0.86, 0.2, 0.3]} radius={0.07} position={[0, y, -0.03]}>
            {silverMat}
          </RoundedBox>
        ))}
      </group>

      {/* 3 — Main PCB (ESP32-S3) */}
      <group ref={pcbRef} position={[0, 0, 0.02]}>
        <RoundedBox args={[1.24, 1.44, 0.06]} radius={0.06} smoothness={3}>
          <meshStandardMaterial color="#166534" roughness={0.5} metalness={0.15} />
        </RoundedBox>
        <RoundedBox args={[0.58, 0.6, 0.08]} radius={0.02} position={[-0.18, 0.24, 0.06]}>
          <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.22} />
        </RoundedBox>
        <mesh position={[0.34, 0.3, 0.055]}>
          <boxGeometry args={[0.22, 0.22, 0.05]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} />
        </mesh>
        <mesh position={[0.32, -0.28, 0.055]}>
          <boxGeometry args={[0.24, 0.17, 0.05]} />
          <meshStandardMaterial color="#B45309" metalness={0.7} roughness={0.3} />
        </mesh>
        {[-0.42, -0.18, 0.06].map((y) => (
          <mesh key={y} position={[-0.15, y, 0.035]}>
            <boxGeometry args={[0.7, 0.035, 0.012]} />
            <meshStandardMaterial color="#FBBF24" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* 4 — Battery + supercapacitor (dark, distinct from PCB) */}
      <group ref={batteryRef} position={[0, 0, -0.05]}>
        <RoundedBox args={[1.05, 0.92, 0.15]} radius={0.04} position={[0, -0.16, 0]}>
          <meshStandardMaterial color="#334155" metalness={0.35} roughness={0.42} />
        </RoundedBox>
        <mesh position={[0, -0.16, 0.08]}>
          <boxGeometry args={[0.7, 0.5, 0.012]} />
          <meshStandardMaterial color="#475569" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 0.82, 24]} />
          <meshStandardMaterial color="#0284C7" metalness={0.45} roughness={0.28} />
        </mesh>
        <mesh position={[-0.32, 0.3, 0.06]}>
          <boxGeometry args={[0.13, 0.09, 0.02]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>

      {/* 5 — Sensor layer (PPG + GSR, dark glossy, green LEDs) */}
      <group ref={sensorRef} position={[0, 0, -0.12]}>
        <mesh geometry={geos.sensorPlate}>
          <meshStandardMaterial color="#0F172A" roughness={0.32} metalness={0.2} envMapIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.36, 0.38, 0.05, 36]} />
          <meshStandardMaterial color="#05070D" roughness={0.12} metalness={0.2} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.085]}
            >
              <sphereGeometry args={[0.04, 14, 14]} />
              <meshStandardMaterial
                color="#22C55E"
                emissive={isCritical ? "#EF4444" : "#22C55E"}
                emissiveIntensity={1.4}
              />
            </mesh>
          );
        })}
        <mesh position={[0, 0, 0.085]}>
          <sphereGeometry args={[0.05, 16, 16]} />
          <meshStandardMaterial
            ref={ppgRef}
            color="#22C55E"
            emissive={isCritical ? "#EF4444" : "#22C55E"}
            emissiveIntensity={1.5}
          />
        </mesh>
      </group>

      {/* 6 — Domed silver case back + sensor cluster + charging contacts */}
      <group ref={backRef} position={[0, 0, -0.17]}>
        <mesh geometry={geos.back}>{silverMat}</mesh>
        <mesh position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.37, 0.39, 0.05, 40]} />
          <meshStandardMaterial color="#05070D" roughness={0.12} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, -0.12]}>
          <sphereGeometry args={[0.045, 16, 16]} />
          <meshStandardMaterial
            color="#22C55E"
            emissive={isCritical ? "#EF4444" : "#22C55E"}
            emissiveIntensity={1.6}
          />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.115]}
            >
              <sphereGeometry args={[0.035, 12, 12]} />
              <meshStandardMaterial
                color="#22C55E"
                emissive="#22C55E"
                emissiveIntensity={0.9}
              />
            </mesh>
          );
        })}
        {[0.14, -0.14].map((y) => (
          <RoundedBox
            key={y}
            args={[0.1, 0.1, 0.03]}
            radius={0.03}
            position={[0.55, y, -0.07]}
          >
            <meshStandardMaterial color="#EAB308" metalness={0.85} roughness={0.2} />
          </RoundedBox>
        ))}
        {/* Corner screws, as on the Back view */}
        {[
          [-0.62, 0.72],
          [0.62, 0.72],
          [-0.62, -0.72],
          [0.62, -0.72],
        ].map(([x, y]) => (
          <mesh key={`${x}-${y}`} position={[x, y, -0.075]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.025, 16]} />
            <meshStandardMaterial
              color={CASE_SILVER_DARK}
              metalness={0.7}
              roughness={0.3}
            />
          </mesh>
        ))}
      </group>

      {/* Strap assembly (separately modeled, behind the stack when exploded) */}
      <group ref={strapRef}>
        {!showOpenBand ? (
          <group scale={exploded ? [0.68, 0.68, 0.68] : [1, 1, 1]}>
            {/* Top arm */}
            <mesh geometry={geos.topArc}>{strapMat}</mesh>
            {/* Keeper loop sleeve around BOTH overlapping arms at the
                clasp, on the far side of the teardrop loop */}
            <RoundedBox
              args={[0.94, 0.38, 0.42]}
              radius={0.11}
              position={[0, 0.08, -2.01]}
              rotation={[0.05, 0, 0]}
            >
              <meshPhysicalMaterial
                color={STRAP_BLUE_DARK}
                roughness={0.85}
                metalness={0}
                envMapIntensity={0.32}
                sheen={0.3}
                sheenRoughness={0.7}
                sheenColor="#BFDBFE"
              />
            </RoundedBox>
            {/* Clasp pin glimpsed in the keeper slot */}
            <mesh position={[0, 0.08, -2.23]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.3, 16]} />
              <meshStandardMaterial
                color={
                  !tamperIntact ? "#EF4444" : strapLocked ? "#E2E8F0" : "#F59E0B"
                }
                emissive={!tamperIntact ? "#EF4444" : "#000000"}
                emissiveIntensity={!tamperIntact ? 1.4 : 0}
                metalness={0.8}
                roughness={0.22}
              />
            </mesh>
            {/* Severed stub at the lower lug when cut */}
            {!tamperIntact && (
              <group position={[0, -0.9, -0.02]}>{cutEdge}</group>
            )}

            {/* Bottom arm with adjustment holes; severs on strap cut */}
            <group ref={botArmRef}>
              <mesh geometry={geos.botArc}>{strapMat}</mesh>
              <StrapHoles points={holePoints} />
              {!tamperIntact && (
                <group position={[0, -0.86, -0.02]} rotation={[0, 0, Math.PI]}>
                  {cutEdge}
                </group>
              )}
            </group>
          </group>
        ) : (
          <group>
            {/* Open band: straight arms, keeper + clasp pin on top arm */}
            <mesh geometry={geos.straightTop}>{strapMat}</mesh>
            <RoundedBox args={[0.88, 0.26, 0.24]} radius={0.07} position={[0, 2.05, -0.02]}>
              <meshStandardMaterial
                color={STRAP_BLUE_DARK}
                roughness={0.82}
                metalness={0}
              />
            </RoundedBox>
            <mesh position={[0, 2.05, 0.1]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.045, 0.045, 0.3, 16]} />
              <meshStandardMaterial
                color={
                  !tamperIntact ? "#EF4444" : strapLocked ? "#E2E8F0" : "#F59E0B"
                }
                emissive={!tamperIntact ? "#EF4444" : "#000000"}
                emissiveIntensity={!tamperIntact ? 1.4 : 0}
                metalness={0.8}
                roughness={0.22}
              />
            </mesh>
            {!tamperIntact && (
              <group position={[0, -0.84, -0.02]}>{cutEdge}</group>
            )}

            <group ref={openBotRef}>
              <mesh geometry={geos.straightBot}>{strapMat}</mesh>
              <StrapHoles
                points={Array.from({ length: 8 }, (_, i) => ({
                  position: [0, -1.55 - i * 0.15, 0.052] as [
                    number,
                    number,
                    number,
                  ],
                  quaternion: [0, 0, 0, 1] as [number, number, number, number],
                }))}
              />
              {!tamperIntact && (
                <group position={[0, -0.82, -0.02]} rotation={[0, 0, Math.PI]}>
                  {cutEdge}
                </group>
              )}
            </group>
          </group>
        )}
      </group>
    </group>
  );
}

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
          const offsetY = !tamperIntact ? -0.9 : !strapLocked ? 0.65 : 0;
          const offsetZ = !tamperIntact ? 0.8 : !strapLocked ? -0.55 : 0;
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
          // Pivot around the bottom lug (0, -2.20, -0.14) so the strap NEVER detaches from the watch case
          const theta = !tamperIntact ? -0.24 : !strapLocked ? -0.10 : 0;
          const py = -2.20;
          const pz = -0.14;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const targetY = basePos.y + (py - (py * cosT - pz * sinT));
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

export function AuraWatch3D(props: AuraWatch3DProps) {
  const compact = Boolean(props.compact);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);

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

  return (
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
        {props.modelMode === "blender" ? (
          <Suspense fallback={<WatchAssembly {...props} />}>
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
        ) : (
          <WatchAssembly {...props} />
        )}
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
  );
}
