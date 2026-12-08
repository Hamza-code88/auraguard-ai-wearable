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
    badge: "Safe",
    threatScore: 14,
    bpm: 84,
    hrvMs: 64,
    gsrUs: "2.1",
    imuState: "Steady walk",
    geoZone: "Inside School Safe Zone",
    strapLocked: true,
    tone: "safe",
    verdict: "Calm, everyday activity",
    aiNote:
      "Heart beat timing and skin sweat stay steady inside the School Safe Zone. Nothing leaves the watch.",
  },
  {
    id: "running",
    label: "Park Running",
    badge: "Safe (Play ignored)",
    threatScore: 42,
    bpm: 138,
    hrvMs: 49,
    gsrUs: "5.4",
    imuState: "Steady running rhythm",
    geoZone: "Park Safe Zone",
    strapLocked: true,
    tone: "safe",
    verdict: "Active play, so no alert fires",
    aiNote:
      "Heart rate is high and sweat rises slowly, matching a steady running pace. The watch ignores this to prevent false alarms.",
  },
  {
    id: "panic",
    label: "Bad Touch / Panic",
    badge: "Danger alert",
    threatScore: 92,
    bpm: 152,
    hrvMs: 17,
    gsrUs: "14.8",
    imuState: "Sharp pull, then freeze",
    geoZone: "Outside Safe Zone",
    strapLocked: true,
    tone: "critical",
    verdict: "Sudden panic signs spotted",
    aiNote:
      "Beat spacing drops fast and cold sweat spikes during a wrist pull outside the Safe Zone. The clasp stays locked and an alert goes to the parent.",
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
    range: "0-30",
    title: "Calm",
    scenario: "Normal walk or classroom",
    status: "Safe",
    tone: "safe",
    ppg: "Normal heart rate (75-95 BPM) and steady beat spacing (over 55 ms).",
    gsr: "Low, steady skin sweat (1.5-3.0 µS).",
    imu: "Gentle, everyday wrist movement.",
    geo: "Inside the Home or School Safe Zone.",
    action: "Watch keeps checking locally and sends nothing to the cloud.",
  },
  {
    id: "exercise",
    range: "31-55",
    title: "Active Play",
    scenario: "Park running or sports",
    status: "Safe (ignored)",
    tone: "safe",
    ppg: "Fast heart rate (125-150 BPM) with healthy recovery spacing.",
    gsr: "Heat sweat rises slowly over minutes.",
    imu: "Even, repeated running steps (2-3.5 steps per second).",
    geo: "Inside a Park or School Safe Zone.",
    action: "Watch ignores the spike so parents do not get false alarms.",
  },
  {
    id: "elevated",
    range: "56-79",
    title: "Watch Closely",
    scenario: "Unusual stress spike",
    status: "Pre-alert",
    tone: "warning",
    ppg: "Beat spacing drops suddenly while heart rate climbs.",
    gsr: "Skin sweat jumps faster than normal.",
    imu: "Restless movement or an abrupt stop.",
    geo: "Outside known routes or safe zones.",
    action: "Watch arms the audio buffer and prepares an alert summary.",
  },
  {
    id: "critical",
    range: "80-100",
    title: "Danger Alert",
    scenario: "Panic, 3x wrist twist SOS, or cut strap",
    status: "Danger alert",
    tone: "critical",
    ppg: "Beat spacing collapses (under 22 ms) and heart rate jumps.",
    gsr: "Sharp cold-sweat spike within 1-2 seconds.",
    imu: "Hard wrist grab then freeze, or 3 quick wrist twists.",
    geo: "Outside Safe Zone or strap wire broken.",
    action: "Sounds the parent alarm, records a 10-second audio clip, and logs the alert.",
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
    category: "Main chip",
    partName: "Espressif ESP32-S3",
    role: "Runs the threat score model directly inside the watch.",
    engineeringDetail:
      "Reads all sensors on the wrist and checks for danger without needing a cloud server first.",
    privacyOrSafetyNote:
      "Raw heart rate and sweat stay on this chip. Only danger alerts leave the watch.",
  },
  {
    id: "ppg",
    category: "Heart sensor",
    partName: "Analog Devices MAX30102",
    role: "Optical light sensor that measures pulse and beat-to-beat timing.",
    engineeringDetail:
      "Spots sudden heart-rate jumps and tight beat spacing caused by acute fear.",
    privacyOrSafetyNote:
      "Also checks skin contact on the back of the watch so forced removal triggers an alert.",
  },
  {
    id: "gsr",
    category: "Sweat sensor",
    partName: "GSR Module + Gold Ag/AgCl Pads",
    role: "Measures tiny skin sweat changes on the inner wrist.",
    engineeringDetail:
      "Tells apart sudden fear sweat (which spikes in seconds) from slow heat sweat during play.",
    privacyOrSafetyNote:
      "Uses skin-safe gold-plated contacts made for all-day wear on a child's wrist.",
  },
  {
    id: "imu",
    category: "Motion sensor",
    partName: "Bosch BMI270 / MPU6050",
    role: "Tracks wrist movement, pulls, freezes, and twist gestures.",
    engineeringDetail:
      "Distinguishes steady running from a sudden grab, a freeze in place, or a 3x wrist-twist SOS.",
    privacyOrSafetyNote:
      "Wakes up on motion so the watch saves battery while standing still.",
  },
  {
    id: "cellular",
    category: "GPS & radio",
    partName: "Quectel BG95-M3 / SIM7080G",
    role: "Low-power cellular modem and GPS chip.",
    engineeringDetail:
      "Checks whether the child is inside a Safe Zone and sends emergency packets when needed.",
    privacyOrSafetyNote:
      "Radio stays quiet during normal days to save battery and cut constant tracking.",
  },
  {
    id: "mic",
    category: "Triggered mic",
    partName: "Knowles SPH0645 I2S MEMS Mic",
    role: "Microphone that stays off by default.",
    engineeringDetail:
      "Records one 10-second to 15-second clip only when the threat score hits 80 or higher.",
    privacyOrSafetyNote:
      "Never listens continuously during school or at home.",
  },
  {
    id: "clasp",
    category: "Wrist lock",
    partName: "Latching Solenoid + Strap Wire + Supercapacitor",
    role: "Electronic clasp with a thin wire running inside the silicone strap.",
    engineeringDetail:
      "Only a parent command unlocks the clasp, with a hidden emergency pin release. Cutting the strap breaks the wire circuit.",
    privacyOrSafetyNote:
      "A backup supercapacitor holds enough power for a 3-5 second alert burst if someone pulls the battery.",
  },
];
