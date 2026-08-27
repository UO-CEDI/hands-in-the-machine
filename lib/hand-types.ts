import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export type HandGesture = "open" | "fist" | "neutral";

export type TrackedHand = {
  id: number;
  label: string;
  landmarks: NormalizedLandmark[];
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  speed: number;
  gesture: HandGesture;
  pinching: boolean;
  pinchDistance: number;
  visible: boolean;
  lastSeen: number;
};

export type TrackingStatus = "idle" | "loading" | "ready" | "error";

export type HandTrackingValue = {
  hands: TrackedHand[];
  status: TrackingStatus;
  message: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayRef: React.RefObject<HTMLCanvasElement | null>;
  start: () => Promise<void>;
};
