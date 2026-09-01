export const INSTALLATION_STORAGE_KEY = "hands-in-the-machine:installation:v1";

export const EXPERIENCES = [
  { id: "slides", label: "Threshold Slides", detail: "Two-finger swipe or fist pull" },
  { id: "physics", label: "Magnetic Wall", detail: "Pinch, share, launch" },
  { id: "globe", label: "Gesture Map", detail: "Pinch, pan, explore" },
  { id: "cipher", label: "Cipher Grid", detail: "Scan, pinch, decode" },
  { id: "training", label: "Tutorial", detail: "See, learn, practise" },
  { id: "aperture", label: "Aperture Lab", detail: "Select, shape, simulate" },
  { id: "deflector", label: "Demand Deflector", detail: "Track, intercept, repel" },
  { id: "pong", label: "Collective Pong", detail: "Vote together, move together" },
] as const;

export type ExperienceId = (typeof EXPERIENCES)[number]["id"];

export type InteractionConfig = {
  pinchMetricVersion: number;
  closedHandStrictness: number;
  openHandStickiness: number;
  closedHandStickiness: number;
  pinchContactDistance: number;
  pinchReleaseDistance: number;
  pinchStickiness: number;
  magneticContactPadding: number;
  minimumHandSize: number;
  maximumHandSize: number;
};

export const DEFAULT_INTERACTION_CONFIG: InteractionConfig = {
  pinchMetricVersion: 2,
  closedHandStrictness: 0.76,
  openHandStickiness: 0.72,
  closedHandStickiness: 0.76,
  pinchContactDistance: 0.34,
  pinchReleaseDistance: 0.52,
  pinchStickiness: 0.45,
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

const finiteRange = (value: unknown, fallback: number, minimum: number, maximum: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(minimum, Math.min(maximum, value))
    : fallback;

export function parseInstallationState(raw: string | null): InstallationState {
  if (!raw) return DEFAULT_INSTALLATION_STATE;
  try {
    const value = JSON.parse(raw) as Partial<InstallationState>;
    const legacyConfig = value.config as
      | (Partial<InteractionConfig> & { gestureStickiness?: number; pinchTolerance?: number })
      | undefined;
    const validExperience = EXPERIENCES.some(({ id }) => id === value.experience);
    return {
      experience: validExperience ? value.experience! : "slides",
      resetVersion:
        typeof value.resetVersion === "number" ? value.resetVersion : 0,
      updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : 0,
      config: {
        pinchMetricVersion: DEFAULT_INTERACTION_CONFIG.pinchMetricVersion,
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
        pinchStickiness: finiteUnit(
          value.config?.pinchMetricVersion === DEFAULT_INTERACTION_CONFIG.pinchMetricVersion
            ? value.config?.pinchStickiness
            : undefined,
          DEFAULT_INTERACTION_CONFIG.pinchStickiness,
        ),
        pinchContactDistance: finiteRange(
          value.config?.pinchMetricVersion === DEFAULT_INTERACTION_CONFIG.pinchMetricVersion
            ? legacyConfig?.pinchContactDistance
            : undefined,
          DEFAULT_INTERACTION_CONFIG.pinchContactDistance,
          0.12,
          0.7,
        ),
        pinchReleaseDistance: finiteRange(
          value.config?.pinchMetricVersion === DEFAULT_INTERACTION_CONFIG.pinchMetricVersion
            ? legacyConfig?.pinchReleaseDistance
            : undefined,
          DEFAULT_INTERACTION_CONFIG.pinchReleaseDistance,
          0.2,
          1,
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
