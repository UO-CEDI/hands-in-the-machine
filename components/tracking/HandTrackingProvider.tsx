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

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
] as const;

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

function readGesture(points: NormalizedLandmark[]): HandGesture {
  const palm = Math.max(distance(points[5], points[17]), 0.05);
  if (distance(points[4], points[8]) / palm < 0.44) return "pinch";
  const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const;
  const bent = fingers.filter(([a, b, c]) => angle(points[a], points[b], points[c]) < 2.25).length;
  if (bent >= 3) return "fist";
  const extended = [8, 12, 16, 20].filter((tip) => distance(points[tip], points[0]) > palm * 1.65).length;
  return extended >= 3 ? "open" : "neutral";
}

type TrackMemory = TrackedHand & { rawX: number; rawY: number };

export function HandTrackingProvider({ children }: { children: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);
  const tracksRef = useRef<TrackMemory[]>([]);
  const nextIdRef = useRef(1);
  const [hands, setHands] = useState<TrackedHand[]>([]);
  const [status, setStatus] = useState<TrackingStatus>("idle");
  const [message, setMessage] = useState("Camera permission is required");

  const drawOverlay = useCallback((result: HandLandmarkerResult) => {
    const canvas = overlayRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 720;
    context.clearRect(0, 0, canvas.width, canvas.height);
    result.landmarks.forEach((points, index) => {
      const hue = (index * 67 + 174) % 360;
      context.strokeStyle = `hsla(${hue}, 90%, 72%, .86)`;
      context.fillStyle = "rgba(255,255,255,.9)";
      context.lineWidth = 3;
      for (const [a, b] of CONNECTIONS) {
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
    const used = new Set<number>();
    const next: TrackMemory[] = result.landmarks.map((points, index) => {
      const rawX = 1 - points[9].x;
      const rawY = points[9].y;
      let match: TrackMemory | undefined;
      let best = 0.2;
      for (const candidate of previous) {
        if (used.has(candidate.id) || now - candidate.lastSeen > 550) continue;
        const candidateDistance = Math.hypot(candidate.rawX - rawX, candidate.rawY - rawY);
        if (candidateDistance < best) {
          best = candidateDistance;
          match = candidate;
        }
      }
      const id = match?.id ?? nextIdRef.current++;
      used.add(id);
      const elapsed = Math.max((now - (match?.lastSeen ?? now)) / 1000, 1 / 120);
      const x = match ? match.x + (rawX - match.x) * 0.48 : rawX;
      const y = match ? match.y + (rawY - match.y) * 0.48 : rawY;
      const instantVx = match ? (x - match.x) / elapsed : 0;
      const instantVy = match ? (y - match.y) / elapsed : 0;
      const velocityX = match ? match.velocityX * 0.62 + instantVx * 0.38 : 0;
      const velocityY = match ? match.velocityY * 0.62 + instantVy * 0.38 : 0;
      return {
        id,
        label: result.handedness[index]?.[0]?.categoryName ?? `Hand ${id}`,
        landmarks: points,
        rawX,
        rawY,
        x,
        y,
        velocityX,
        velocityY,
        speed: Math.hypot(velocityX, velocityY),
        gesture: readGesture(points),
        visible: true,
        lastSeen: now,
      };
    });
    // Preserve brief dropouts so experiences can release ownership gracefully.
    for (const old of previous) {
      if (!used.has(old.id) && now - old.lastSeen < 360) next.push({ ...old, visible: false });
    }
    tracksRef.current = next;
    setHands(next.map((track) => ({
      id: track.id,
      label: track.label,
      landmarks: track.landmarks,
      x: track.x,
      y: track.y,
      velocityX: track.velocityX,
      velocityY: track.velocityY,
      speed: track.speed,
      gesture: track.gesture,
      visible: track.visible,
      lastSeen: track.lastSeen,
    })));
  }, []);

  const startLoop = useCallback(() => {
    const loop = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      if (video && landmarker && video.readyState >= 2 && video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, performance.now());
          drawOverlay(result);
          updateTracks(result);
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
