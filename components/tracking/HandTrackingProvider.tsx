"use client";

import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  HandGesture,
  HandTrackingValue,
  TrackedHand,
  TrackingStatus,
} from "@/lib/hand-types";
import { HAND_CONNECTIONS } from "@/lib/gesture-metrics";
import {
  DEFAULT_INTERACTION_CONFIG,
  INSTALLATION_STORAGE_KEY,
  parseInstallationState,
  type InteractionConfig,
} from "@/lib/installation-state";

const HandTrackingContext = createContext<HandTrackingValue | null>(null);

const distance = (a: NormalizedLandmark, b: NormalizedLandmark) =>
  Math.hypot(a.x - b.x, a.y - b.y);

function angle(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark) {
  const ab = [a.x - b.x, a.y - b.y, a.z - b.z];
  const cb = [c.x - b.x, c.y - b.y, c.z - b.z];
  const dot = ab[0] * cb[0] + ab[1] * cb[1] + ab[2] * cb[2];
  const lengths = Math.hypot(...ab) * Math.hypot(...cb);
  return Math.acos(Math.max(-1, Math.min(1, dot / Math.max(lengths, 0.0001))));
}

type GestureMemory = {
  gesture: HandGesture;
  pendingGesture: HandGesture | null;
  pendingSince: number;
};

function readGesture(
  points: NormalizedLandmark[],
  config: InteractionConfig,
  previous: GestureMemory | undefined,
  now: number,
): GestureMemory {
  const palm = Math.max(distance(points[5], points[17]), 0.05);
  const thumbIndexSpread = distance(points[4], points[8]) / palm;
  const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const;
  const bendThreshold = 2.5 - config.closedHandStrictness * 0.72;
  const bent = fingers.filter(([a, b, c]) => angle(points[a], points[b], points[c]) < bendThreshold).length;
  const requiredBentFingers = config.closedHandStrictness >= 0.55 ? 4 : 3;
  const extended = [8, 12, 16, 20].filter((tip) => distance(points[tip], points[0]) > palm * 1.65).length;
  // Joint angles alone can make a raised finger look bent when the hand is
  // angled toward the camera. A fist must also have no fingertip extending
  // beyond the palm, which prevents index-up poses from becoming grabs.
  const clearFist = bent >= requiredBentFingers && extended === 0;
  const clearOpen = extended === 4 && bent <= 1 && thumbIndexSpread > 0.48;
  const current = previous?.gesture ?? "neutral";
  const clearFistRelease = extended >= 3 && bent <= 1 && thumbIndexSpread > 0.34;

  // Exit bands are intentionally wider than entry bands. Once a state is
  // established, ambiguous intermediate frames keep that state instead of
  // flickering between open/closed/neutral.
  if (current === "fist" && !clearFistRelease) {
    return { gesture: "fist", pendingGesture: null, pendingSince: 0 };
  }
  if (current === "open" && !clearFist) {
    return { gesture: "open", pendingGesture: null, pendingSince: 0 };
  }

  const target: HandGesture = clearFist
    ? "fist"
    : clearOpen || (current === "fist" && clearFistRelease)
        ? "open"
        : "neutral";
  if (target === "neutral") {
    return previous
      ? { gesture: current, pendingGesture: null, pendingSince: 0 }
      : { gesture: "neutral", pendingGesture: null, pendingSince: 0 };
  }
  if (!previous || current === "neutral") {
    return { gesture: target, pendingGesture: null, pendingSince: 0 };
  }
  if (target === current) {
    return { gesture: current, pendingGesture: null, pendingSince: 0 };
  }

  const pendingSince = previous.pendingGesture === target
    ? previous.pendingSince
    : now;
  const sourceStickiness = current === "open"
    ? config.openHandStickiness
    : config.closedHandStickiness;
  const dwell = current === "fist"
    ? 40 + sourceStickiness * 105
    : 60 + sourceStickiness * 170;
  if (now - pendingSince >= dwell) {
    return { gesture: target, pendingGesture: null, pendingSince: 0 };
  }
  return { gesture: current, pendingGesture: target, pendingSince };
}

type PinchMemory = {
  pinching: boolean;
  pinchMetric: number;
  pendingPinch: boolean | null;
  pendingPinchSince: number;
};

function readPinch(
  points: NormalizedLandmark[],
  config: InteractionConfig,
  previous: PinchMemory | undefined,
  now: number,
): PinchMemory {
  // Use whichever palm axis is most visible. This avoids making a camera-facing
  // or rotated hand look artificially small through foreshortening.
  const palm = Math.max(
    distance(points[5], points[17]),
    distance(points[0], points[9]),
    0.035,
  );
  const rawPinchMetric = distance(points[4], points[8]) / palm;
  const previousMetric = previous && Number.isFinite(previous.pinchMetric)
    ? previous.pinchMetric
    : rawPinchMetric;
  const pinchMetric = previousMetric * 0.48 + rawPinchMetric * 0.52;
  const current = previous?.pinching ?? false;
  const contactThreshold = config.pinchContactDistance;
  const clearContact = pinchMetric <= contactThreshold;
  const plausibleContact = pinchMetric <= contactThreshold + 0.18;
  const clearSeparation = rawPinchMetric >= config.pinchReleaseDistance
    && pinchMetric >= config.pinchReleaseDistance - 0.1;

  // The dead band is intentional: inconclusive frames retain the last known
  // pinch state. Release requires positive evidence that the fingertips have
  // separated, not merely the absence of a confident contact measurement.
  if (current && !clearSeparation) {
    return { pinching: true, pinchMetric, pendingPinch: null, pendingPinchSince: 0 };
  }
  if (!current && !clearContact) {
    if (previous?.pendingPinch === true && plausibleContact) {
      return { pinching: false, pinchMetric, pendingPinch: true, pendingPinchSince: previous.pendingPinchSince };
    }
    return { pinching: false, pinchMetric, pendingPinch: null, pendingPinchSince: 0 };
  }

  const target = !current;
  const pendingSince = previous?.pendingPinch === target
    ? previous.pendingPinchSince
    : now;
  const dwell = target
    ? 130
    : 45 + config.pinchStickiness * 85;
  if (now - pendingSince >= dwell) {
    return { pinching: target, pinchMetric, pendingPinch: null, pendingPinchSince: 0 };
  }
  return { pinching: current, pinchMetric, pendingPinch: target, pendingPinchSince: pendingSince };
}

type TrackMemory = TrackedHand & {
  rawX: number;
  rawY: number;
  handSize: number;
  sizeAccepted: boolean;
  pendingGesture: HandGesture | null;
  pendingSince: number;
  pinchMetric: number;
  pendingPinch: boolean | null;
  pendingPinchSince: number;
};

type OverlayTrack = { id: number; accepted: boolean };

export function HandTrackingProvider({ children }: { children: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);
  const tracksRef = useRef<TrackMemory[]>([]);
  const configRef = useRef<InteractionConfig>(DEFAULT_INTERACTION_CONFIG);
  const nextIdRef = useRef(1);
  const [hands, setHands] = useState<TrackedHand[]>([]);
  const [status, setStatus] = useState<TrackingStatus>("idle");
  const [message, setMessage] = useState("Camera permission is required");

  const drawOverlay = useCallback((result: HandLandmarkerResult, overlayTracks: OverlayTrack[]) => {
    const canvas = overlayRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 720;
    context.clearRect(0, 0, canvas.width, canvas.height);
    result.landmarks.forEach((points, index) => {
      const overlayTrack = overlayTracks[index];
      if (overlayTrack && !overlayTrack.accepted) return;
      const hue = ((overlayTrack?.id ?? index) * 67 + 174) % 360;
      context.strokeStyle = `hsla(${hue}, 90%, 72%, .86)`;
      context.fillStyle = "rgba(255,255,255,.9)";
      context.lineWidth = 3;
      for (const [a, b] of HAND_CONNECTIONS) {
        context.beginPath();
        context.moveTo((1 - points[a].x) * canvas.width, points[a].y * canvas.height);
        context.lineTo((1 - points[b].x) * canvas.width, points[b].y * canvas.height);
        context.stroke();
      }
      for (const point of points) {
        context.beginPath();
        context.arc((1 - point.x) * canvas.width, point.y * canvas.height, 4, 0, Math.PI * 2);
        context.fill();
      }
    });
  }, []);

  const updateTracks = useCallback((result: HandLandmarkerResult) => {
    const now = performance.now();
    const previous = tracksRef.current;
    const detections = result.landmarks.map((points, index) => ({
      rawX: 1 - points[9].x,
      rawY: points[9].y,
      handSize: distance(points[5], points[17]),
      label: result.handedness[index]?.[0]?.categoryName ?? "Unknown",
    }));
    const matches = new Map<number, TrackMemory>();
    const usedTracks = new Set<number>();
    const candidates: { detection: number; track: TrackMemory; cost: number }[] = [];

    for (const [detection, hand] of detections.entries()) {
      for (const track of previous) {
        const age = (now - track.lastSeen) / 1000;
        if (age > 0.85) continue;
        const predictionTime = Math.min(age, 0.32);
        const predictedX = track.rawX + track.velocityX * predictionTime;
        const predictedY = track.rawY + track.velocityY * predictionTime;
        const spatialDistance = Math.hypot(predictedX - hand.rawX, predictedY - hand.rawY);
        const recoveryRadius = 0.16 + Math.min(age * 0.48, 0.25);
        if (spatialDistance > recoveryRadius) continue;
        const handednessPenalty = track.label !== "Unknown" && hand.label !== "Unknown" && track.label !== hand.label ? 0.045 : 0;
        candidates.push({ detection, track, cost: spatialDistance + handednessPenalty });
      }
    }
    candidates.sort((a, b) => a.cost - b.cost);
    for (const candidate of candidates) {
      if (matches.has(candidate.detection) || usedTracks.has(candidate.track.id)) continue;
      matches.set(candidate.detection, candidate.track);
      usedTracks.add(candidate.track.id);
    }

    const next: TrackMemory[] = result.landmarks.map((points, index) => {
      const { rawX, rawY, handSize } = detections[index];
      const match = matches.get(index);
      const id = match?.id ?? nextIdRef.current++;
      const elapsed = Math.max((now - (match?.lastSeen ?? now)) / 1000, 1 / 120);
      const x = match ? match.x + (rawX - match.x) * 0.48 : rawX;
      const y = match ? match.y + (rawY - match.y) * 0.48 : rawY;
      const instantVx = match ? (x - match.x) / elapsed : 0;
      const instantVy = match ? (y - match.y) / elapsed : 0;
      const velocityX = match ? match.velocityX * 0.62 + instantVx * 0.38 : 0;
      const velocityY = match ? match.velocityY * 0.62 + instantVy * 0.38 : 0;
      const gesture = readGesture(points, configRef.current, match, now);
      const pinch = readPinch(points, configRef.current, match, now);
      const minimumHandSize = configRef.current.minimumHandSize;
      const maximumHandSize = configRef.current.maximumHandSize;
      const passesMinimum = minimumHandSize <= 0
        || handSize >= minimumHandSize * (match?.sizeAccepted ? 0.82 : 1);
      const passesMaximum = maximumHandSize <= 0
        || handSize <= maximumHandSize * (match?.sizeAccepted ? 1.18 : 1);
      const sizeAccepted = passesMinimum && passesMaximum;
      return {
        id,
        label: result.handedness[index]?.[0]?.categoryName ?? `Hand ${id}`,
        landmarks: points,
        rawX,
        rawY,
        handSize,
        sizeAccepted,
        x,
        y,
        velocityX,
        velocityY,
        speed: Math.hypot(velocityX, velocityY),
        gesture: gesture.gesture,
        pinching: pinch.pinching,
        pinchDistance: pinch.pinchMetric,
        pinchMetric: pinch.pinchMetric,
        pendingGesture: gesture.pendingGesture,
        pendingSince: gesture.pendingSince,
        pendingPinch: pinch.pendingPinch,
        pendingPinchSince: pinch.pendingPinchSince,
        visible: true,
        lastSeen: now,
      };
    });
    // Preserve brief dropouts so experiences can release ownership gracefully.
    for (const old of previous) {
      if (!usedTracks.has(old.id) && now - old.lastSeen < 850) next.push({ ...old, visible: false });
    }
    tracksRef.current = next;
    setHands(next.filter((track) => track.sizeAccepted).map((track) => ({
      id: track.id,
      label: track.label,
      landmarks: track.landmarks,
      x: track.x,
      y: track.y,
      velocityX: track.velocityX,
      velocityY: track.velocityY,
      speed: track.speed,
      gesture: track.gesture,
      pinching: track.pinching,
      pinchDistance: track.pinchDistance,
      visible: track.visible,
      lastSeen: track.lastSeen,
    })));
    return next.slice(0, result.landmarks.length).map((track) => ({
      id: track.id,
      accepted: track.sizeAccepted,
    }));
  }, []);

  useEffect(() => {
    configRef.current = parseInstallationState(
      localStorage.getItem(INSTALLATION_STORAGE_KEY),
    ).config;
    const receiveConfig = (event: StorageEvent) => {
      if (event.key === INSTALLATION_STORAGE_KEY) {
        configRef.current = parseInstallationState(event.newValue).config;
      }
    };
    window.addEventListener("storage", receiveConfig);
    return () => window.removeEventListener("storage", receiveConfig);
  }, []);

  const startLoop = useCallback(() => {
    const loop = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      if (video && landmarker && video.readyState >= 2 && video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, performance.now());
          const overlayTracks = updateTracks(result);
          drawOverlay(result, overlayTracks);
        } catch (error) {
          console.error(error);
        }
      }
      frameRef.current = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(loop);
  }, [drawOverlay, updateTracks]);

  const start = useCallback(async () => {
    if (streamRef.current || status === "loading") return;
    setStatus("loading");
    setMessage("Loading local hand model…");
    try {
      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const options = {
        baseOptions: {
          modelAssetPath: "/mediapipe/models/hand_landmarker.task",
        },
        runningMode: "VIDEO",
        numHands: 6,
        minHandDetectionConfidence: 0.52,
        minHandPresenceConfidence: 0.48,
        minTrackingConfidence: 0.48,
      } as const;
      try {
        landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          ...options,
          baseOptions: { ...options.baseOptions, delegate: "GPU" },
        });
      } catch {
        // Firefox/driver combinations without a compatible GPU delegate still
        // get a complete, if slower, CPU tracking path.
        landmarkerRef.current = await HandLandmarker.createFromOptions(vision, options);
      }
      setMessage("Waiting for camera…");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus("ready");
      setMessage("Live · up to six hands");
      startLoop();
    } catch (error) {
      console.error(error);
      setStatus("error");
      setMessage("Tracker unavailable · check camera and local model files");
    }
  }, [startLoop, status]);

  useEffect(() => () => {
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    landmarkerRef.current?.close();
  }, []);

  const value = useMemo<HandTrackingValue>(() => ({ hands, status, message, videoRef, overlayRef, start }), [hands, status, message, start]);
  return <HandTrackingContext.Provider value={value}>{children}</HandTrackingContext.Provider>;
}

export function useHandTracking() {
  const value = useContext(HandTrackingContext);
  if (!value) throw new Error("useHandTracking must be used inside HandTrackingProvider");
  return value;
}
