export type ScenarioId =
  | "normal_walk"
  | "park_running"
  | "bad_touch_panic"
  | "silent_wrist_sos"
  | "strap_cut_tamper";

export type ThreatLevel = "SAFE" | "ACTIVE_PLAY" | "PRE_ALERT" | "CRITICAL";

export type IncidentEventType =
  | "PANIC_BAD_TOUCH"
  | "SILENT_WRIST_SOS"
  | "STRAP_TAMPER"
  | "OPTICAL_REMOVAL"
  | "PRE_ALERT";

export interface BiometricSample {
  timestamp: number;
  bpm: number;
  hrvMs: number;
  gsrUs: number;
  gsrSlopePerSec: number;
  imuAccelG: number;
  imuGyroDegPerSec: number;
  imuPeriodicityScore: number; // 0..1 (1 = rhythmic running/walking)
  imuJerkScore: number; // 0..1 (1 = sharp sudden grab/pull)
  imuFreezeScore: number; // 0..1 (1 = tonic immobility post-jerk)
  wristTwistCount: number; // rapid twist gestures in 3s window
  insideSafeZone: boolean;
  tamperLoopIntact: boolean;
  skinContactOptical: boolean;
}

export interface ModelInferenceInfo {
  modelName: string;
  confidencePct: number;
  validationAccuracyPct: number;
  totalSamples: number;
  probabilities: Record<ThreatLevel, number>;
}

export interface ThreatAssessment {
  threatScore: number; // 0..100
  threatLevel: ThreatLevel;
  falseAlarmSuppressed: boolean;
  audioBufferArmed: boolean;
  recordAudioClip: boolean;
  supercapActive: boolean;
  eventType: IncidentEventType | null;
  reasonCodes: string[];
  explanation: string;
  featureVector: number[]; // 8-element normalized neural input vector
  modelInference: ModelInferenceInfo;
}

export interface DeviceState {
  id: string;
  device_code: string;
  child_name: string;
  strap_locked: boolean;
  tamper_intact: boolean;
  skin_contact: boolean;
  supercap_active: boolean;
  battery_pct: number;
  threat_score: number;
  threat_level: ThreatLevel;
  bpm: number;
  hrv_ms: number;
  gsr_us: number;
  lat: number;
  lng: number;
  safe_zone_lat: number;
  safe_zone_lng: number;
  safe_zone_radius_m: number;
  safe_zone_name: string;
  active_scenario: ScenarioId;
  audio_buffer_armed: boolean;
  updated_at: string;
}

export interface IncidentAlert {
  id: string;
  device_id?: string;
  event_type: IncidentEventType;
  threat_score: number;
  lat: number;
  lng: number;
  zone_label: string;
  strap_locked_at_event: boolean;
  audio_clip_duration_s: number;
  audio_clip_sha256?: string | null;
  ai_summary: string;
  triage_provider: string;
  arweave_tx_id?: string | null;
  acknowledged: boolean;
  created_at: string;
}

export interface MotionBridgePacket {
  sessionId: string;
  accelG: number;
  gyroDegPerSec: number;
  twistDetected: boolean;
  shakeDetected: boolean;
  scenarioId?: ScenarioId;
  /** Live phone GPS (session only, never saved). */
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  /** True when the packet only carries location; must not drive motion/scenario. */
  locationOnly?: boolean;
  timestamp: number;
}
