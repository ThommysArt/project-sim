export interface WorldSettings {
  // Player movement multiplier; 1.5 is the tuned default.
  speed: number;
}

const settingsKey = "aspen.world";
export const defaultWorldSettings: WorldSettings = { speed: 1.5 };

export function loadWorldSettings(): WorldSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(settingsKey) ?? "null");
    const speed = Number(stored?.speed);
    if (Number.isFinite(speed))
      return { speed: Math.min(4, Math.max(0.25, speed)) };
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
