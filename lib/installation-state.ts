export const INSTALLATION_STORAGE_KEY = "hands-in-the-machine:installation:v1";

export const EXPERIENCES = [
  { id: "slides", label: "Threshold Slides", detail: "Two-finger swipe or fist pull" },
  { id: "physics", label: "Magnetic Wall", detail: "Grab, share, launch" },
  { id: "globe", label: "Gesture Map", detail: "Pan, zoom, explore" },
  { id: "cipher", label: "Cipher Grid", detail: "Scan, close fist, decode" },
] as const;

export type ExperienceId = (typeof EXPERIENCES)[number]["id"];

export type InteractionConfig = {
  closedHandStrictness: number;
  openHandStickiness: number;
  closedHandStickiness: number;
  magneticContactPadding: number;
  minimumHandSize: number;
  maximumHandSize: number;
};

export const DEFAULT_INTERACTION_CONFIG: InteractionConfig = {
  closedHandStrictness: 0.76,
  openHandStickiness: 0.72,
  closedHandStickiness: 0.76,
  magneticContactPadding: 0,
  minimumHandSize: 0,
  maximumHandSize: 0,
};

export type InstallationState = {
  experience: ExperienceId;
  resetVersion: number;
  updatedAt: number;
  config: InteractionConfig;
};

export const DEFAULT_INSTALLATION_STATE: InstallationState = {
  experience: "slides",
  resetVersion: 0,
  updatedAt: 0,
  config: DEFAULT_INTERACTION_CONFIG,
};

const finiteUnit = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;

export function parseInstallationState(raw: string | null): InstallationState {
  if (!raw) return DEFAULT_INSTALLATION_STATE;
  try {
    const value = JSON.parse(raw) as Partial<InstallationState>;
    const legacyConfig = value.config as
      | (Partial<InteractionConfig> & { gestureStickiness?: number })
      | undefined;
    const validExperience = EXPERIENCES.some(({ id }) => id === value.experience);
    return {
      experience: validExperience ? value.experience! : "slides",
      resetVersion:
        typeof value.resetVersion === "number" ? value.resetVersion : 0,
      updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : 0,
      config: {
        closedHandStrictness: finiteUnit(
          value.config?.closedHandStrictness,
          DEFAULT_INTERACTION_CONFIG.closedHandStrictness,
        ),
        openHandStickiness: finiteUnit(
          legacyConfig?.openHandStickiness ?? legacyConfig?.gestureStickiness,
          DEFAULT_INTERACTION_CONFIG.openHandStickiness,
        ),
        closedHandStickiness: finiteUnit(
          legacyConfig?.closedHandStickiness ?? legacyConfig?.gestureStickiness,
          DEFAULT_INTERACTION_CONFIG.closedHandStickiness,
        ),
        magneticContactPadding: finiteUnit(
          value.config?.magneticContactPadding,
          DEFAULT_INTERACTION_CONFIG.magneticContactPadding,
        ),
        minimumHandSize: finiteUnit(
          value.config?.minimumHandSize,
          DEFAULT_INTERACTION_CONFIG.minimumHandSize,
        ),
        maximumHandSize: finiteUnit(
          value.config?.maximumHandSize,
          DEFAULT_INTERACTION_CONFIG.maximumHandSize,
        ),
      },
    };
  } catch {
    return DEFAULT_INSTALLATION_STATE;
  }
}

export function writeInstallationState(state: InstallationState) {
  localStorage.setItem(INSTALLATION_STORAGE_KEY, JSON.stringify(state));
}
