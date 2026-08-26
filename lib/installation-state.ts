export const INSTALLATION_STORAGE_KEY = "hands-in-the-machine:installation:v1";

export const EXPERIENCES = [
  { id: "slides", label: "Threshold Slides", detail: "Pinch, pull, release" },
  { id: "physics", label: "Magnetic Wall", detail: "Grab, share, launch" },
  { id: "globe", label: "Orbit Atlas", detail: "Turn, zoom, explore" },
] as const;

export type ExperienceId = (typeof EXPERIENCES)[number]["id"];

export type InstallationState = {
  experience: ExperienceId;
  resetVersion: number;
  updatedAt: number;
};

export const DEFAULT_INSTALLATION_STATE: InstallationState = {
  experience: "slides",
  resetVersion: 0,
  updatedAt: 0,
};

export function parseInstallationState(raw: string | null): InstallationState {
  if (!raw) return DEFAULT_INSTALLATION_STATE;
  try {
    const value = JSON.parse(raw) as Partial<InstallationState>;
    const validExperience = EXPERIENCES.some(({ id }) => id === value.experience);
    return {
      experience: validExperience ? value.experience! : "slides",
      resetVersion:
        typeof value.resetVersion === "number" ? value.resetVersion : 0,
      updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : 0,
    };
  } catch {
    return DEFAULT_INSTALLATION_STATE;
  }
}

export function writeInstallationState(state: InstallationState) {
  localStorage.setItem(INSTALLATION_STORAGE_KEY, JSON.stringify(state));
}
