/**
 * Single source of truth for the project brand title.
 * Change APP_NAME here to rename the entire web app.
 */
export const APP_NAME = "AuraGuard";

export const DEMO_DEVICE_CODE = "AURAGUARD-SIM-01";

export const THEME_LIGHT = {
  background: "#FAFAFA",
  surface: "#FFFFFF",
  border: "#E5E7EB",
  inkPrimary: "#111827",
  inkSecondary: "#6B7280",
  safe: "#10B981",
  warning: "#F59E0B",
  critical: "#EF4444",
} as const;

export interface HeroPreviewState {
  id: "normal" | "running" | "panic";
  label: string;
  badge: string;
  threatScore: number;
  bpm: number;
  hrvMs: number;
  gsrUs: string;
  imuState: string;
  geoZone: string;
  strapLocked: boolean;
  tone: "safe" | "warning" | "critical";
  verdict: string;
  aiNote: string;
}

export const HERO_PREVIEW_STATES: HeroPreviewState[] = [
  {
    id: "normal",
    label: "Normal Walk",
    badge: "Safe • Baseline",
    threatScore: 14,
    bpm: 84,
    hrvMs: 64,
    gsrUs: "2.1",
    imuState: "Smooth Gait",
    geoZone: "Inside School Safe Zone",
    strapLocked: true,
    tone: "safe",
    verdict: "Normal Autonomic Baseline",
    aiNote:
      "Steady HRV and calm electrodermal conductance inside verified School Safe Zone. Zero cloud data transmitted.",
  },
  {
    id: "running",
    label: "Park Running",
    badge: "Safe • False Alarm Filtered",
    threatScore: 42,
    bpm: 138,
    hrvMs: 49,
    gsrUs: "5.4",
    imuState: "Rhythmic Stride (2.8 Hz)",
    geoZone: "Park Safe Zone",
    strapLocked: true,
    tone: "safe",
    verdict: "Active Play — Ignored by Edge AI",
    aiNote:
      "Elevated heart rate paired with gradual thermal sweat and periodic running cadence. Multi-sensor fusion suppresses false alert.",
  },
  {
    id: "panic",
    label: "Bad Touch / Panic",
    badge: "Critical • Escalated",
    threatScore: 92,
    bpm: 152,
    hrvMs: 17,
    gsrUs: "14.8",
    imuState: "Sudden Wrist Grab → Freeze",
    geoZone: "Outside Verified Zone",
    strapLocked: true,
    tone: "critical",
    verdict: "Autonomic Panic Signature Detected",
    aiNote:
      "Abrupt HRV plunge and sharp fear-sweat spike with wrist struggle outside Safe Zone. Strap locked; 10s audio & alert packet dispatched.",
  },
];

export interface DetectionTier {
  id: string;
  range: string;
  title: string;
  scenario: string;
  status: string;
  tone: "safe" | "warning" | "critical";
  ppg: string;
  gsr: string;
  imu: string;
  geo: string;
  action: string;
}

export const DETECTION_TIERS: DetectionTier[] = [
  {
    id: "baseline",
    range: "0 – 30",
    title: "Calm Baseline",
    scenario: "Normal Walk / Classroom",
    status: "Safe",
    tone: "safe",
    ppg: "Baseline HR (75–95 BPM), healthy HRV (> 55 ms)",
    gsr: "Flat baseline conductance (1.5–3.0 µS)",
    imu: "Smooth, low-G everyday wrist motion",
    geo: "Inside verified Home or School Safe Zone",
    action: "Local edge monitoring only. 0 bytes streamed to cloud.",
  },
  {
    id: "exercise",
    range: "31 – 55",
    title: "False-Alarm Suppression",
    scenario: "Park Running / Active Play",
    status: "Safe (AI Filtered)",
    tone: "safe",
    ppg: "Elevated HR (125–150 BPM), stable recovery HRV",
    gsr: "Gradual thermal sweat slope (low dGSR/dt)",
    imu: "Rhythmic, periodic running cadence (2–3.5 Hz)",
    geo: "Verified Playground / Park Safe Zone",
    action: "Explicitly ignored by Edge AI to prevent parent alert fatigue.",
  },
  {
    id: "elevated",
    range: "56 – 79",
    title: "Silent Pre-Alert",
    scenario: "Elevated Autonomic Anomaly",
    status: "Monitoring",
    tone: "warning",
    ppg: "Sudden HRV drop paired with unexpected BPM climb",
    gsr: "Abrupt sympathetic skin conductance surge",
    imu: "Agitated fidgeting or sudden stop",
    geo: "Unverified neighborhood or route deviation",
    action: "Arms local ring-buffer & prepares encrypted triage packet.",
  },
  {
    id: "critical",
    range: "80 – 100",
    title: "Critical Escalation",
    scenario: "Bad Touch / Panic / 3× Wrist SOS / Tamper",
    status: "Critical Alert",
    tone: "critical",
    ppg: "Acute HRV collapse (< 22 ms) + rapid HR spike",
    gsr: "Steep micro-sweat spike within 1–2 seconds",
    imu: "Sudden grab/jerk → tonic freeze, or 3× wrist twist",
    geo: "Outside Safe Zone or Strap Loop Break",
    action: "Triggers 10s MEMS clip, Parent Siren, Voice Rescue & immutable proof hash.",
  },
];

export interface HardwareSpecItem {
  id: string;
  category: string;
  partName: string;
  role: string;
  engineeringDetail: string;
  privacyOrSafetyNote: string;
}

export const HARDWARE_BOM_SPEC: HardwareSpecItem[] = [
  {
    id: "mcu",
    category: "Edge AI Compute",
    partName: "Espressif ESP32-S3",
    role: "Dual-core Xtensa LX7 MCU with vector instructions for local TinyML inference.",
    engineeringDetail:
      "Runs multi-sensor feature extraction and autonomic threat scoring directly on-wrist with BLE 5 + Wi-Fi.",
    privacyOrSafetyNote:
      "Raw biometric streams never leave the MCU; only threshold-crossing alert packets transmit.",
  },
  {
    id: "ppg",
    category: "HR & HRV Shock",
    partName: "Analog Devices MAX30102",
    role: "Optical green/IR PPG array with backside proximity sensing.",
    engineeringDetail:
      "Captures inter-beat intervals to detect sudden parasympathetic HRV drops and abrupt heart-rate spikes.",
    privacyOrSafetyNote:
      "Optical skin-contact check immediately flags forced removal from the child's wrist.",
  },
  {
    id: "gsr",
    category: "Autonomic Stress",
    partName: "GSR Module + Gold Ag/AgCl Pads",
    role: "Measures electrodermal micro-sweat conductance on the inner wrist.",
    engineeringDetail:
      "Differentiates sharp emotional fear conductance spikes (high dGSR/dt) from slow thermal sweat during play.",
    privacyOrSafetyNote:
      "Hypoallergenic gold-plated contact pads designed for continuous pediatric skin wear.",
  },
  {
    id: "imu",
    category: "Struggle & Gesture",
    partName: "Bosch BMI270 / MPU6050",
    role: "6-Axis Accelerometer + Gyroscope for kinematic classification.",
    engineeringDetail:
      "Separates periodic playground running from sudden wrist grabs, forced pulling, tonic freeze, or 3× silent wrist-twist SOS.",
    privacyOrSafetyNote:
      "Ultra-low-power wake-on-motion keeps standby battery lean.",
  },
  {
    id: "cellular",
    category: "Telemetry & GNSS",
    partName: "Quectel BG95-M3 / SIM7080G",
    role: "LTE-M / NB-IoT cellular modem with integrated GNSS positioning.",
    engineeringDetail:
      "Evaluates Safe-Zone geofence boundaries and transmits encrypted critical incident packets.",
    privacyOrSafetyNote:
      "Event-driven burst transmission minimizes RF duty cycle and extends battery life.",
  },
  {
    id: "mic",
    category: "Triggered Audio",
    partName: "Knowles SPH0645 I2S MEMS Mic",
    role: "Hardware-gated ambient microphone (OFF by default).",
    engineeringDetail:
      "Records a single 10–15 second contextual audio clip only when Threat Score crosses ≥ 80.",
    privacyOrSafetyNote:
      "Zero continuous eavesdropping; SHA-256 clip hash anchors tamper-proof incident evidence.",
  },
  {
    id: "clasp",
    category: "Anti-Tamper Lock",
    partName: "Latching Solenoid + Conductive Loop + Supercap",
    role: "App-locked wrist clasp with continuous strap continuity wire.",
    engineeringDetail:
      "Only authenticated parent commands unlock the clasp (plus a concealed safety pin release). Cutting the strap breaks the loop.",
    privacyOrSafetyNote:
      "Onboard backup supercapacitor delivers 3–5s emergency burst power even if the LiPo battery is ripped out.",
  },
];
