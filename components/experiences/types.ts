import type { TrackedHand } from "@/lib/hand-types";
import type { InteractionConfig } from "@/lib/installation-state";

export type ExperienceProps = {
  hands: TrackedHand[];
  resetVersion: number;
  config: InteractionConfig;
};
