import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { TrackedHand } from "./hand-types";

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
] as const;

export const APERTURE_DISTANCE_MIN = 0.28;
export const APERTURE_DISTANCE_MAX = 1.3;

export function normalizeApertureDistance(distance: number) {
  return Math.max(0, Math.min(1,
    (distance - APERTURE_DISTANCE_MIN) / (APERTURE_DISTANCE_MAX - APERTURE_DISTANCE_MIN),
  ));
}

const landmarkDistance = (a: NormalizedLandmark, b: NormalizedLandmark) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function jointAngle(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark) {
  const ab = [a.x - b.x, a.y - b.y, a.z - b.z];
  const cb = [c.x - b.x, c.y - b.y, c.z - b.z];
  const dot = ab[0] * cb[0] + ab[1] * cb[1] + ab[2] * cb[2];
  const lengths = Math.hypot(...ab) * Math.hypot(...cb);
  return Math.acos(Math.max(-1, Math.min(1, dot / Math.max(lengths, 0.0001))));
}

export function measureTwoFingerPose(hand: TrackedHand) {
  const points = hand.landmarks;
  if (points.length < 21) return null;
  const palm = Math.max(landmarkDistance(points[5], points[17]), 0.04);
  const indexAngle = jointAngle(points[5], points[6], points[8]);
  const middleAngle = jointAngle(points[9], points[10], points[12]);
  const ringAngle = jointAngle(points[13], points[14], points[16]);
  const pinkyAngle = jointAngle(points[17], points[18], points[20]);
  const indexReach = landmarkDistance(points[8], points[0]) / palm;
  const middleReach = landmarkDistance(points[12], points[0]) / palm;
  const tipSpread = landmarkDistance(points[8], points[12]) / palm;
  return {
    point: {
      x: 1 - (points[8].x + points[12].x) / 2,
      y: (points[8].y + points[12].y) / 2,
    },
    clear: indexAngle > 2.5 && middleAngle > 2.5
      && ringAngle < 2.38 && pinkyAngle < 2.38
      && indexReach > 1.55 && middleReach > 1.55 && tipSpread < 1.3,
    tolerant: indexAngle > 2.25 && middleAngle > 2.25
      && ringAngle < 2.68 && pinkyAngle < 2.68
      && indexReach > 1.32 && middleReach > 1.32 && tipSpread < 1.7,
  };
}

export function measureOpenPalmPose(hand: TrackedHand) {
  const points = hand.landmarks;
  if (points.length < 21) return null;
  const palm = Math.max(landmarkDistance(points[5], points[17]), 0.04);
  const fingerAngles = [
    jointAngle(points[5], points[6], points[8]),
    jointAngle(points[9], points[10], points[12]),
    jointAngle(points[13], points[14], points[16]),
    jointAngle(points[17], points[18], points[20]),
  ];
  const fingerReaches = [8, 12, 16, 20].map((tip) => landmarkDistance(points[tip], points[0]) / palm);
  const thumbReach = landmarkDistance(points[4], points[0]) / palm;
  const thumbIndexSpread = landmarkDistance(points[4], points[8]) / palm;
  return {
    clear: fingerAngles.every((angle) => angle > 2.48)
      && fingerReaches.every((reach) => reach > 1.42)
      && thumbReach > 0.82 && thumbIndexSpread > 0.48,
    tolerant: fingerAngles.every((angle) => angle > 2.28)
      && fingerReaches.every((reach) => reach > 1.28)
      && thumbReach > 0.7 && thumbIndexSpread > 0.36,
  };
}
