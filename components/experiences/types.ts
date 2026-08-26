import type { TrackedHand } from "@/lib/hand-types";

export type ExperienceProps = {
  hands: TrackedHand[];
  resetVersion: number;
};
