// Registers AuraGuard simulator operations with the official neuro-san-web runtime.
// Loaded by public/agent-manifest.json via "actions.module".
// Zero business rules are duplicated here: all deterministic sensor/triage/preview
// logic and UI state live in src/lib/auraguardBridge.ts and SimulatorWorkspace.tsx.

const SCENARIO_ENUM = [
  "normal_walk",
  "park_running",
  "bad_touch_panic",
  "silent_wrist_sos",
  "strap_cut_tamper",
];

function getBridge() {
  return globalThis.__auraguardBridge ?? null;
}

function getDeterministic() {
  return globalThis.__auraguardDeterministic ?? null;
}

class AuraGuardSiteActions {
  static registerActions(actions) {
    actions.register(AuraGuardSiteActions.getWatchStateAction());
    actions.register(AuraGuardSiteActions.analyzeDemoScenarioAction());
    actions.register(AuraGuardSiteActions.selectDemoScenarioAction());
    actions.register(AuraGuardSiteActions.setDemoStrapLockAction());
    actions.register(AuraGuardSiteActions.buildParentAlertPreviewAction());
    actions.register(AuraGuardSiteActions.buildRescuePackagePreviewAction());
  }

  static getWatchStateAction() {
    return {
      name: "get_watch_state",
      description:
        "Read the current simulated AuraGuard watch and parent phone UI state (active scenario, threat score, severity, heart rate, sweat, safe-zone status, wrist clasp lock state, and alert log count). Read-only; leaves the page unchanged and does not control any physical watch.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => {
        const bridge = getBridge();
        if (!bridge) {
          return {
            ok: false,
            reason:
              "Simulator UI bridge is not mounted yet on this page. Use website_analyze_demo_scenario for deterministic scenario analysis.",
          };
        }
        return bridge.getWatchState();
      },
    };
  }

  static analyzeDemoScenarioAction() {
    return {
      name: "analyze_demo_scenario",
      description:
        "Run AuraGuard's deterministic synthetic sensor and neural threat-triage engine for one bounded demo scenario without modifying UI state. Always returns simulated: true, scenario, severity, score, reason, falseAlarmSuppressed, vitals, and synthetic zoneLabel. Never exposes real child locations or guardian contacts.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["scenario"],
        properties: {
          scenario: {
            type: "string",
            enum: SCENARIO_ENUM,
            description: "Bounded synthetic demo scenario ID.",
          },
          inside_safe_zone: {
            type: "boolean",
            description:
              "Optional override for whether the simulated watch is inside the School/Park Safe Zone.",
          },
        },
      },
      execute: (args) => {
        const det = getDeterministic();
        if (!det) {
          return {
            ok: false,
            reason: "Deterministic AuraGuard engine is not initialized.",
          };
        }
        return det.analyzeDemoScenario(args ?? {});
      },
    };
  }

  static selectDemoScenarioAction() {
    return {
      name: "select_demo_scenario",
      description:
        "Switch the live 3D watch simulator and Parent Phone UI to one of the five bounded synthetic demo scenarios and run the 4-agent pipeline. Reversible in the UI. Returns the updated simulated score and severity.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["scenario"],
        properties: {
          scenario: {
            type: "string",
            enum: SCENARIO_ENUM,
            description: "Bounded synthetic demo scenario ID to load in the simulator.",
          },
          inside_safe_zone: {
            type: "boolean",
            description: "Optional safe-zone override for the simulation.",
          },
        },
      },
      execute: (args) => {
        const bridge = getBridge();
        if (!bridge) {
          return {
            ok: false,
            reason: "Simulator UI bridge is not mounted yet on this page.",
          };
        }
        return bridge.selectDemoScenario(args ?? {});
      },
    };
  }

  static setDemoStrapLockAction() {
    return {
      name: "set_demo_strap_lock",
      description:
        "Lock or unlock the simulated wrist clasp in the 3D watch and Parent Phone demo UI without clearing the alert log. Reversible; does not control any physical wearable hardware.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["locked"],
        properties: {
          locked: {
            type: "boolean",
            description: "true to lock the simulated clasp, false to unlock it.",
          },
        },
      },
      execute: (args) => {
        const bridge = getBridge();
        if (!bridge) {
          return {
            ok: false,
            reason: "Simulator UI bridge is not mounted yet on this page.",
          };
        }
        return bridge.setDemoStrapLock(args ?? {});
      },
    };
  }

  static buildParentAlertPreviewAction() {
    return {
      name: "build_parent_alert_preview",
      description:
        "Generate a synthetic plain-English parent alert preview for a bounded demo scenario. Read-only preview; never sends real SMS, push notifications, or guardian messages.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["scenario"],
        properties: {
          scenario: {
            type: "string",
            enum: SCENARIO_ENUM,
            description: "Bounded synthetic demo scenario ID.",
          },
          inside_safe_zone: {
            type: "boolean",
            description: "Optional safe-zone override.",
          },
          strap_locked: {
            type: "boolean",
            description: "Optional simulated clasp lock state for the preview.",
          },
        },
      },
      execute: async (args) => {
        const det = getDeterministic();
        if (!det) {
          return {
            ok: false,
            reason: "Deterministic AuraGuard engine is not initialized.",
          };
        }
        return det.buildParentAlertPreview(args ?? {});
      },
    };
  }

  static buildRescuePackagePreviewAction() {
    return {
      name: "build_rescue_package_preview",
      description:
        "Generate a synthetic rescue-handoff JSON preview package for a bounded demo scenario when threat level is Critical (80+). Read-only preview; never contacts 911 or real emergency services.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["scenario"],
        properties: {
          scenario: {
            type: "string",
            enum: SCENARIO_ENUM,
            description: "Bounded synthetic demo scenario ID.",
          },
          inside_safe_zone: {
            type: "boolean",
            description: "Optional safe-zone override.",
          },
          strap_locked: {
            type: "boolean",
            description: "Optional simulated clasp lock state.",
          },
        },
      },
      execute: (args) => {
        const det = getDeterministic();
        if (!det) {
          return {
            ok: false,
            reason: "Deterministic AuraGuard engine is not initialized.",
          };
        }
        return det.buildRescuePackagePreview(args ?? {});
      },
    };
  }
}

export const registerActions = AuraGuardSiteActions.registerActions;
