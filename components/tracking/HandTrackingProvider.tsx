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

const spatialDistance = (a: NormalizedLandmark, b: NormalizedLandmark) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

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
  clearFist?: boolean;
};

function readGesture(
  points: NormalizedLandmark[],
  config: InteractionConfig,
  previous: GestureMemory | undefined,
  now: number,
): GestureMemory {
  const palm = Math.max(
    spatialDistance(points[5], points[17]),
    spatialDistance(points[0], points[9]),
    0.05,
  );
  const thumbIndexSpread = distance(points[4], points[8]) / palm;
  const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const;
  const bendThreshold = 2.5 - config.closedHandStrictness * 0.45;
  const curlReachThreshold = 0.88 + (1 - config.closedHandStrictness) * 0.28;
  const fingerShapes = fingers.map(([base, middle, tip]) => {
    const bend = angle(points[base], points[middle], points[tip]);
    const reach = spatialDistance(points[base], points[tip]) / palm;
    const tipToWrist = spatialDistance(points[tip], points[0]);
    const jointToWrist = spatialDistance(points[middle], points[0]);
    const foldsBackTowardPalm = tipToWrist < jointToWrist * 1.08;
    return {
      curled: bend < bendThreshold
        || foldsBackTowardPalm
        || (bend < 2.62 && reach < curlReachThreshold),
      extended: bend > 2.5 && reach > 1.04 && !foldsBackTowardPalm,
    };
  });
  const bent = fingerShapes.filter(({ curled }) => curled).length;
  const requiredBentFingers = config.closedHandStrictness >= 0.9 ? 4 : 3;
  const extended = fingerShapes.filter(({ extended: isExtended }) => isExtended).length;
  // Combine bend and fingertip reach in 3D. This recognizes a naturally
  // tucked fist without asking the thumb to point away, while a raised index
  // still fails the fist test even when perspective shortens it on camera.
  const clearFist = bent >= requiredBentFingers && extended === 0;
  const clearOpen = extended === 4 && bent <= 1 && thumbIndexSpread > 0.48;
  const current = previous?.gesture ?? "neutral";
  const clearFistRelease = extended >= 1 || bent <= 2;
  const memory = (
    gesture: HandGesture,
    pendingGesture: HandGesture | null = null,
    pendingSince = 0,
  ): GestureMemory => ({ gesture, pendingGesture, pendingSince, clearFist });

  // Exit bands are intentionally wider than entry bands. Once a state is
  // established, ambiguous intermediate frames keep that state instead of
  // flickering between open/closed/neutral.
  if (current === "fist" && !clearFistRelease) {
    return memory("fist");
  }
  if (current === "open" && !clearFist) {
    return memory("open");
  }

  const target: HandGesture = clearFist
    ? "fist"
    : clearOpen || (current === "fist" && clearFistRelease)
        ? "open"
        : "neutral";
  if (target === "neutral") {
    if (!previous || current === "neutral") return memory("neutral");
    const pendingSince = previous.pendingGesture === "neutral" ? previous.pendingSince : now;
    const releaseDwell = 40 + config.closedHandStickiness * 70;
    return now - pendingSince >= releaseDwell
      ? memory("neutral")
      : memory(current, "neutral", pendingSince);
  }
  if (!previous || current === "neutral") {
    return memory(target);
  }
  if (target === current) {
    return memory(current);
  }

  const pendingSince = previous.pendingGesture === target
    ? previous.pendingSince
    : now;
  const sourceStickiness = current === "open"
    ? config.openHandStickiness
    : config.closedHandStickiness;
  const dwell = current === "fist"
    ? 40 + sourceStickiness * 105
    : 45 + sourceStickiness * 95;
  if (now - pendingSince >= dwell) {
    return memory(target);
  }
  return memory(current, target, pendingSince);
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
  gesture: HandGesture,
  clearFist: boolean,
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
  const plausibleContact = pinchMetric <= contactThreshold + 0.1;
  const clearSeparation = rawPinchMetric >= config.pinchReleaseDistance
    || pinchMetric >= config.pinchReleaseDistance;

  // A closed fist often places the MediaPipe thumb and index landmarks near
  // each other even though the fingertips are not intentionally touching.
  // Fist is the stronger whole-hand classification and must not be overridden
  // by the independent pinch channel.
  if (clearFist || gesture === "fist") {
    return { pinching: false, pinchMetric, pendingPinch: null, pendingPinchSince: 0 };
  }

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
    : 35 + config.pinchStickiness * 65;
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
      const pinch = readPinch(
        points,
        configRef.current,
        match,
        now,
        gesture.gesture,
        gesture.clearFist === true,
      );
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
