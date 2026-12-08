import { promises as fs } from "node:fs";
import path from "node:path";
import { DEMO_DEVICE_CODE } from "./config";
import type { DeviceState, IncidentAlert, MotionBridgePacket } from "./types";

interface LocalDatabaseSchema {
  devices: DeviceState[];
  incident_alerts: IncidentAlert[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "auraguard-db.json");

const DEFAULT_DEVICE: DeviceState = {
  id: "00000000-0000-4000-8000-000000000001",
  device_code: DEMO_DEVICE_CODE,
  child_name: "Ayaan (Age 8)",
  strap_locked: true,
  tamper_intact: true,
  skin_contact: true,
  supercap_active: false,
  battery_pct: 88,
  threat_score: 14,
  threat_level: "SAFE",
  bpm: 84,
  hrv_ms: 64,
  gsr_us: 2.1,
  lat: 24.8607,
  lng: 67.0011,
  safe_zone_lat: 24.8607,
  safe_zone_lng: 67.0011,
  safe_zone_radius_m: 180,
  safe_zone_name: "School Safe Zone",
  active_scenario: "normal_walk",
  audio_buffer_armed: false,
  updated_at: new Date().toISOString(),
};

// Ephemeral in-memory store for QR Smartphone Motion Bridge packets
const globalForMotion = globalThis as unknown as {
  __auraguardMotionMap?: Map<string, MotionBridgePacket>;
};
const motionMap =
  globalForMotion.__auraguardMotionMap ?? new Map<string, MotionBridgePacket>();
globalForMotion.__auraguardMotionMap = motionMap;

async function readDb(): Promise<LocalDatabaseSchema> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseSchema>;
    return {
      devices:
        Array.isArray(parsed.devices) && parsed.devices.length > 0
          ? parsed.devices
          : [{ ...DEFAULT_DEVICE, updated_at: new Date().toISOString() }],
      incident_alerts: Array.isArray(parsed.incident_alerts)
        ? parsed.incident_alerts
        : [],
    };
  } catch {
    const initial: LocalDatabaseSchema = {
      devices: [{ ...DEFAULT_DEVICE, updated_at: new Date().toISOString() }],
      incident_alerts: [],
    };
    await writeDb(initial);
    return initial;
  }
}

async function writeDb(data: LocalDatabaseSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpFile, DB_FILE);
}

export async function getLocalDevice(
  deviceCode: string = DEMO_DEVICE_CODE
): Promise<DeviceState> {
  const db = await readDb();
  const found = db.devices.find((d) => d.device_code === deviceCode);
  if (found) return found;

  const created: DeviceState = {
    ...DEFAULT_DEVICE,
    device_code: deviceCode,
    updated_at: new Date().toISOString(),
  };
  db.devices.push(created);
  await writeDb(db);
  return created;
}

export async function updateLocalDevice(
  deviceCode: string,
  patch: Partial<DeviceState>
): Promise<DeviceState> {
  const db = await readDb();
  const idx = db.devices.findIndex((d) => d.device_code === deviceCode);
  const current =
    idx >= 0
      ? db.devices[idx]
      : { ...DEFAULT_DEVICE, device_code: deviceCode };

  const updated: DeviceState = {
    ...current,
    ...patch,
    device_code: deviceCode,
    updated_at: new Date().toISOString(),
  };

  if (idx >= 0) {
    db.devices[idx] = updated;
  } else {
    db.devices.push(updated);
  }
  await writeDb(db);
  return updated;
}

export async function listLocalIncidents(
  limit: number = 20
): Promise<IncidentAlert[]> {
  const db = await readDb();
  return db.incident_alerts.slice(0, limit);
}

export async function insertLocalIncident(
  alert: IncidentAlert
): Promise<IncidentAlert> {
  const db = await readDb();
  db.incident_alerts = [alert, ...db.incident_alerts].slice(0, 50);
  await writeDb(db);
  return alert;
}

export async function clearLocalIncidents(): Promise<void> {
  const db = await readDb();
  db.incident_alerts = [];
  await writeDb(db);
}

export function setLocalSessionMotion(
  sessionId: string,
  packet: MotionBridgePacket
): void {
  motionMap.set(sessionId, packet);
}

export function getLocalSessionMotion(
  sessionId: string
): MotionBridgePacket | null {
  const pkt = motionMap.get(sessionId);
  if (!pkt) return null;
  if (Date.now() - pkt.timestamp > 4000) {
    motionMap.delete(sessionId);
    return null;
  }
  return pkt;
}
