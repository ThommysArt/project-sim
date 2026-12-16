export interface WorldSettings {
  // Player movement multiplier; 1.5 is the tuned default.
  speed: number;
  minorIssues: 0 | 1 | 2 | 4;
}

const settingsKey = "aspen.world";
export const defaultWorldSettings: WorldSettings = {
  speed: 1.5,
  minorIssues: 0,
};

export function loadWorldSettings(): WorldSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(settingsKey) ?? "null");
    const speed = Number(stored?.speed);
    const count = stored?.minorIssues;
    return {
      speed: Number.isFinite(speed)
        ? Math.min(4, Math.max(0.25, speed))
        : defaultWorldSettings.speed,
      minorIssues: count === 1 || count === 2 || count === 4 ? count : 0,
    };
  } catch {
    // Storage can be unavailable or contain invalid JSON.
  }
  return defaultWorldSettings;
}

export function saveWorldSettings(settings: WorldSettings) {
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  } catch {
    // The settings still apply for the current session.
  }
}
