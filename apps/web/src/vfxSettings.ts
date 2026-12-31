// Rendering preferences are intentionally independent of the engine's saved games.
export const vfxStorageKey = "vale.combat-effects.v1";

const balanced = {
  ally: 0.65,
  enemy: 1,
  particles: 0.75,
  bloom: 0.5,
  trails: 0.75,
  shake: 0.5,
  ultimate: true,
  numbers: true,
  adaptive: false,
};
export type EffectsPreferences = typeof balanced;
const presets = {
  Simple: {
    ...balanced,
    ally: 0.55,
    particles: 0.25,
    bloom: 0.2,
    trails: 0.3,
    shake: 0,
    ultimate: false,
  },
  Balanced: balanced,
  Vivid: { ...balanced, ally: 1, particles: 1, bloom: 1, trails: 1, shake: 0.8 },
};
export type Preset = keyof typeof presets | "Custom";

function restore(): { preset: Preset; custom: EffectsPreferences } {
  const custom = { ...balanced };
  try {
    const saved = JSON.parse(localStorage.getItem(vfxStorageKey) || "null");
    const preset = saved?.preset;
    if (
      typeof preset === "string" &&
      (preset === "Custom" || Object.hasOwn(presets, preset))
    ) {
      for (const key of Object.keys(balanced) as (keyof EffectsPreferences)[]) {
        const value = saved.custom?.[key];
        if (typeof balanced[key] === "number" && Number.isFinite(value)) {
          Object.assign(custom, { [key]: Math.min(1, Math.max(0, value)) });
        } else if (
          typeof balanced[key] === "boolean" &&
          typeof value === "boolean"
        ) {
          Object.assign(custom, { [key]: value });
        }
      }
      return { preset: preset as Preset, custom };
    }
  } catch {
    // Storage may be unavailable in a private WebView.
  }
  return { preset: "Balanced", custom };
}

const saved = restore();
export const vfxSettings = {
  ...(saved.preset === "Custom" ? saved.custom : presets[saved.preset]),
};
export function currentPreset() {
  return saved.preset;
}

// Retain object identity for the live renderer and the move guide.
export function changeEffects(
  change: Preset | Partial<EffectsPreferences>,
  reset = false,
) {
  if (reset) saved.custom = { ...balanced };
  if (typeof change === "string") {
    saved.preset = change;
    Object.assign(
      vfxSettings,
      change === "Custom" ? saved.custom : presets[change],
    );
  } else {
    Object.assign(vfxSettings, change);
    saved.preset = "Custom";
    saved.custom = { ...vfxSettings };
  }
  try {
    localStorage.setItem(vfxStorageKey, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}
