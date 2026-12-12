import { SCENARIOS } from "./scenarios";
import type { ScenarioId } from "./types";

export interface SimulatorSyncState {
  scenarioId: ScenarioId;
  insideSafeZone: boolean;
  strapLocked: boolean;
}

const defaultMeta =
  SCENARIOS.find((s) => s.id === "normal_walk") ?? SCENARIOS[0];

let currentState: SimulatorSyncState = {
  scenarioId: defaultMeta.id,
  insideSafeZone: defaultMeta.defaultInsideSafeZone,
  strapLocked: defaultMeta.defaultStrapLocked,
};

type Listener = (state: SimulatorSyncState) => void;
const listeners = new Set<Listener>();

export function getSimulatorSyncState(): SimulatorSyncState {
  return currentState;
}

export function updateSimulatorSyncState(next: SimulatorSyncState): void {
  if (
    currentState.scenarioId === next.scenarioId &&
    currentState.insideSafeZone === next.insideSafeZone &&
    currentState.strapLocked === next.strapLocked
  ) {
    return;
  }
  currentState = next;
  listeners.forEach((listener) => listener(currentState));
}

export function subscribeSimulatorSyncState(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
