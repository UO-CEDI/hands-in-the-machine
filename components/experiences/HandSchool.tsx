"use client";
/* eslint-disable react-hooks/set-state-in-effect -- tracker frames drive tutorial progress */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { HAND_CONNECTIONS, measureOpenPalmPose, measureTwoFingerPose, normalizeApertureDistance } from "@/lib/gesture-metrics";
import type { TrackedHand } from "@/lib/hand-types";
import { useHandTracking } from "../tracking/HandTrackingProvider";
import type { ExperienceProps } from "./types";

type LessonId = "presence" | "open" | "fist" | "pinch" | "two-finger" | "aperture";
type PoseId = "open" | "fist" | "pinch" | "two-finger" | "aperture-wide" | "aperture-half" | "aperture-close" | "lower";
type AperturePhase = "middle" | "wide" | "close";

const LESSONS: { id: LessonId; label: string; instruction: string; repetitions: number }[] = [
  { id: "presence", label: "ENTER", instruction: "Hold up one hand.", repetitions: 1 },
  { id: "open", label: "OPEN", instruction: "Open your hand.", repetitions: 1 },
  { id: "fist", label: "GRAB", instruction: "Make a fist.", repetitions: 2 },
  { id: "pinch", label: "PINCH", instruction: "Touch thumb to index.", repetitions: 3 },
  { id: "two-finger", label: "SWIPE", instruction: "Raise two fingers.", repetitions: 2 },
  { id: "aperture", label: "RANGE", instruction: "Move thumb and index halfway together.", repetitions: 1 },
];

const PRAISE = ["GREAT WORK", "NICE", "EXACTLY", "YOU GOT IT", "WELL DONE", "PERFECT"] as const;
const GESTURE_IMAGES: Record<PoseId, string> = {
  open: "/tutorial-hands/open.png",
  fist: "/tutorial-hands/fist.png",
  pinch: "/tutorial-hands/pinch-open.png",
  "two-finger": "/tutorial-hands/two-finger.png",
  "aperture-wide": "/tutorial-hands/aperture-wide.png",
  "aperture-half": "/tutorial-hands/aperture-half.png",
  "aperture-close": "/tutorial-hands/aperture-close.png",
  lower: "/tutorial-hands/open.png",
};
const ACTION_HOLD_MS = 1400;
const RESET_HOLD_MS = 900;
const FEEDBACK_MS = 1700;
const TUTORIAL_PINCH_CONTACT_DISTANCE = 0.66;

const isTutorialPinch = (hand: TrackedHand) =>
  hand.pinching && hand.pinchDistance <= TUTORIAL_PINCH_CONTACT_DISTANCE;

function lessonHand(lesson: LessonId, hands: TrackedHand[]) {
  const visible = hands.filter((hand) => hand.visible);
  if (lesson === "presence") return visible[0];
  if (lesson === "open") return visible.find((hand) => measureOpenPalmPose(hand)?.clear && !isTutorialPinch(hand));
  // Pinch is tracked independently, so a closed fist can legitimately report
  // both states when its thumb and index landmarks are close together. Lesson
  // intent resolves that overlap: fist wins here, while the pinch lesson only
  // accepts a pinch made without a closed hand.
  if (lesson === "fist") return visible.find((hand) => hand.gesture === "fist");
  if (lesson === "pinch") return visible.find((hand) => isTutorialPinch(hand) && hand.gesture !== "fist");
  if (lesson === "two-finger") return visible.find((hand) => measureTwoFingerPose(hand)?.clear);
  return visible[0];
}

export function HandSchool({ hands, resetVersion }: ExperienceProps) {
  const { videoRef: sourceVideoRef, status, start } = useHandTracking();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const candidateSinceRef = useRef(0);
  const releaseSinceRef = useRef(0);
  const swipeStartRef = useRef<number | null>(null);
  const successLockRef = useRef(false);
  const successTimerRef = useRef<number | null>(null);
  const advanceAfterReleaseRef = useRef(false);
  const praiseIndexRef = useRef(0);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [repetitions, setRepetitions] = useState(0);
  const [progress, setProgress] = useState(0);
  const [successPulse, setSuccessPulse] = useState(false);
  const [praise, setPraise] = useState<(typeof PRAISE)[number]>(PRAISE[0]);
  const [awaitingRelease, setAwaitingRelease] = useState(false);
  const [swipeReady, setSwipeReady] = useState(false);
  const [aperturePhase, setAperturePhase] = useState<AperturePhase>("middle");
  const [apertureTarget, setApertureTarget] = useState(0.5);
  const [aspectRatio, setAspectRatio] = useState(16 / 9);

  const lesson = LESSONS[lessonIndex];
  const complete = lessonIndex >= LESSONS.length;
  const showApertureGuide = !complete && lesson.id === "aperture";

  useEffect(() => {
    setLessonIndex(0);
    setRepetitions(0);
    setProgress(0);
    candidateSinceRef.current = 0;
    releaseSinceRef.current = 0;
    swipeStartRef.current = null;
    setAwaitingRelease(false);
    setSwipeReady(false);
    setAperturePhase("middle");
    setApertureTarget(0.5);
    successLockRef.current = false;
    advanceAfterReleaseRef.current = false;
    praiseIndexRef.current = 0;
    setPraise(PRAISE[0]);
    if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
    successTimerRef.current = null;
  }, [resetVersion]);

  useEffect(() => () => {
    if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
  }, []);

  useEffect(() => {
    const source = sourceVideoRef.current;
    const local = videoRef.current;
    if (!source || !local || !source.srcObject) return;
    if (local.srcObject !== source.srcObject) local.srcObject = source.srcObject;
    void local.play().catch(() => undefined);
    if (source.videoWidth && source.videoHeight) setAspectRatio(source.videoWidth / source.videoHeight);
  }, [sourceVideoRef, status]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, bounds.width, bounds.height);

    for (const hand of hands) {
      if (!hand.visible) continue;
      const hue = (hand.id * 67 + 174) % 360;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = 2.5;
      context.strokeStyle = `hsla(${hue}, 74%, 42%, .88)`;
      for (const [a, b] of HAND_CONNECTIONS) {
        context.beginPath();
        context.moveTo((1 - hand.landmarks[a].x) * bounds.width, hand.landmarks[a].y * bounds.height);
        context.lineTo((1 - hand.landmarks[b].x) * bounds.width, hand.landmarks[b].y * bounds.height);
        context.stroke();
      }
      context.fillStyle = "rgba(255,255,255,.96)";
      for (const point of hand.landmarks) {
        context.beginPath();
        context.arc((1 - point.x) * bounds.width, point.y * bounds.height, 3.2, 0, Math.PI * 2);
        context.fill();
      }
      if (showApertureGuide) {
        context.lineWidth = 5;
        context.strokeStyle = "#d75538";
        context.beginPath();
        context.moveTo((1 - hand.landmarks[4].x) * bounds.width, hand.landmarks[4].y * bounds.height);
        context.lineTo((1 - hand.landmarks[8].x) * bounds.width, hand.landmarks[8].y * bounds.height);
        context.stroke();
      }
    }
  }, [hands, showApertureGuide]);

  useEffect(() => {
    if (complete) return;
    const activeLesson = LESSONS[lessonIndex];
    const hand = lessonHand(activeLesson.id, hands);
    const now = performance.now();

    if (successLockRef.current) return;

    if (awaitingRelease) {
      const visibleHands = hands.filter((candidate) => candidate.visible);
      const releaseSatisfied = activeLesson.id === "presence"
        ? visibleHands.length === 0
        : activeLesson.id === "open"
        ? visibleHands.some((candidate) => candidate.gesture === "fist" && !isTutorialPinch(candidate))
        : visibleHands.some((candidate) => measureOpenPalmPose(candidate)?.clear && !isTutorialPinch(candidate));
      if (!releaseSatisfied) {
        releaseSinceRef.current = 0;
        setProgress(0);
        return;
      }
      if (!releaseSinceRef.current) releaseSinceRef.current = now;
      const releaseProgress = Math.min(1, (now - releaseSinceRef.current) / RESET_HOLD_MS);
      setProgress(releaseProgress);
      if (releaseProgress >= 1) {
        successLockRef.current = true;
        setPraise(PRAISE[praiseIndexRef.current++ % PRAISE.length]);
        setSuccessPulse(true);
        setProgress(1);
        successTimerRef.current = window.setTimeout(() => {
          setSuccessPulse(false);
          setAwaitingRelease(false);
          setProgress(0);
          releaseSinceRef.current = 0;
          setAperturePhase("middle");
          if (advanceAfterReleaseRef.current) {
            setRepetitions(0);
            setLessonIndex((current) => Math.min(current + 1, LESSONS.length));
          }
          advanceAfterReleaseRef.current = false;
          successLockRef.current = false;
          successTimerRef.current = null;
        }, FEEDBACK_MS);
      }
      return;
    }

    const recordSuccess = () => {
      const next = repetitions + 1;
      successLockRef.current = true;
      setPraise(PRAISE[praiseIndexRef.current++ % PRAISE.length]);
      setSuccessPulse(true);
      setProgress(1);
      successTimerRef.current = window.setTimeout(() => {
        setSuccessPulse(false);
        setProgress(0);
        candidateSinceRef.current = 0;
        swipeStartRef.current = null;
        setSwipeReady(false);
        const finishedLesson = next >= activeLesson.repetitions;
        const endsOpen = activeLesson.id === "open" || activeLesson.id === "aperture";
        const needsReset = activeLesson.id === "presence" || !(endsOpen && finishedLesson);
        if (needsReset) {
          setRepetitions(next);
          advanceAfterReleaseRef.current = finishedLesson;
          setAwaitingRelease(true);
        } else if (finishedLesson) {
          setRepetitions(0);
          setLessonIndex((current) => Math.min(current + 1, LESSONS.length));
        }
        successLockRef.current = false;
        successTimerRef.current = null;
      }, FEEDBACK_MS);
    };

    if (activeLesson.id === "aperture") {
      if (!hand) {
        candidateSinceRef.current = 0;
        setProgress(0);
        return;
      }
      const value = normalizeApertureDistance(hand.pinchDistance);
      const celebrateStep = (nextPhase: AperturePhase) => {
        successLockRef.current = true;
        setPraise(PRAISE[praiseIndexRef.current++ % PRAISE.length]);
        setSuccessPulse(true);
        setProgress(1);
        successTimerRef.current = window.setTimeout(() => {
          setSuccessPulse(false);
          setProgress(0);
          candidateSinceRef.current = 0;
          setAperturePhase(nextPhase);
          setApertureTarget(nextPhase === "middle" ? 0.5 : nextPhase === "wide" ? 0.84 : 0.18);
          successLockRef.current = false;
          successTimerRef.current = null;
        }, FEEDBACK_MS);
      };
      const holdTarget = (matches: boolean, onComplete: () => void) => {
        if (!matches) {
          candidateSinceRef.current = 0;
          setProgress(0);
          return;
        }
        if (!candidateSinceRef.current) candidateSinceRef.current = now;
        const amount = Math.min(1, (now - candidateSinceRef.current) / RESET_HOLD_MS);
        setProgress(amount);
        if (amount >= 1) onComplete();
      };

      if (aperturePhase === "middle") {
        setApertureTarget(0.5);
        holdTarget(value >= 0.38 && value <= 0.62, () => celebrateStep("wide"));
      } else if (aperturePhase === "wide") {
        setApertureTarget(0.84);
        holdTarget(value >= 0.74, () => celebrateStep("close"));
      } else {
        setApertureTarget(0.18);
        holdTarget(value <= 0.3, recordSuccess);
      }
      return;
    }

    if (activeLesson.id === "two-finger") {
      const pose = hand ? measureTwoFingerPose(hand) : null;
      if (!pose?.clear) {
        swipeStartRef.current = null;
        setSwipeReady(false);
        setProgress(0);
        return;
      }
      if (swipeStartRef.current === null) {
        swipeStartRef.current = pose.point.x;
        setSwipeReady(true);
      }
      const amount = Math.min(1, Math.abs(pose.point.x - swipeStartRef.current) / 0.16);
      setProgress(amount);
      if (amount >= 1) recordSuccess();
      return;
    }

    if (!hand) {
      candidateSinceRef.current = 0;
      setProgress(0);
      return;
    }
    if (!candidateSinceRef.current) candidateSinceRef.current = now;
    const amount = Math.min(1, (now - candidateSinceRef.current) / ACTION_HOLD_MS);
    setProgress(amount);
    if (amount >= 1) recordSuccess();
  }, [aperturePhase, awaitingRelease, complete, hands, lessonIndex, repetitions]);

  const liveHands = hands.filter((hand) => hand.visible);
  const apertureDistance = liveHands[0]?.pinchDistance ?? 0;
  const apertureValue = normalizeApertureDistance(apertureDistance);
  const releaseInstructions: Partial<Record<LessonId, string>> = {
    presence: "Lower your hand.",
    fist: "Open your hand completely.",
    pinch: "Open your hand completely.",
    "two-finger": "Open your hand completely.",
    aperture: "Open your hand completely.",
  };
  const currentInstruction = awaitingRelease
    ? releaseInstructions[lesson?.id] ?? "Lower your hand."
    : lesson?.id === "two-finger" && swipeReady
      ? "Swipe those two fingers sideways."
      : lesson?.id === "aperture" && aperturePhase === "middle"
        ? "Move thumb and index halfway together."
        : lesson?.id === "aperture" && aperturePhase === "wide"
          ? "Open thumb and index wide again."
          : lesson?.id === "aperture" && aperturePhase === "close"
            ? "Move them close together."
        : lesson?.instruction ?? "";
  const attemptPrompt = awaitingRelease
    ? ""
    : repetitions === 0
      ? ""
      : repetitions === (lesson?.repetitions ?? 1) - 1
        ? "ONE LAST TIME"
        : "AGAIN";
  const currentPose: PoseId = complete
    ? "open"
    : awaitingRelease
      ? lesson.id === "presence" ? "lower" : "open"
      : lesson.id === "presence" || lesson.id === "open"
        ? "open"
        : lesson.id === "aperture"
          ? aperturePhase === "middle" ? "aperture-half" : aperturePhase === "wide" ? "aperture-wide" : "aperture-close"
          : lesson.id;
  const poseMotion = lesson?.id === "two-finger" && swipeReady ? " is-swipe" : currentPose === "lower" ? " is-lower" : "";
  const apertureStage = ({ middle: 0, wide: 1, close: 2 } as const)[aperturePhase];
  const repetitionCount = lesson?.id === "aperture" ? 3 : lesson?.repetitions ?? 0;
  const repetitionProgress = lesson?.id === "aperture" ? apertureStage : repetitions;

  return (
    <section className={`training-experience ${successPulse ? "is-success" : ""}`}>
      <div className="training-camera" style={{ "--camera-ratio": aspectRatio } as React.CSSProperties}>
        <video ref={videoRef} muted playsInline />
        <canvas ref={canvasRef} className="training-skeleton" aria-hidden="true" />
        <div className="training-camera__title"><span>LIVE LANDMARK VIEW</span><strong>{liveHands.length ? `${liveHands.length} hand${liveHands.length === 1 ? "" : "s"} understood` : "Step into view"}</strong></div>
        <div className="training-readouts">
          {liveHands.map((hand) => <div key={hand.id}><i style={{ "--hand-hue": (hand.id * 67 + 174) % 360 } as React.CSSProperties} /><span>H{String(hand.id).padStart(2, "0")}</span><strong>{hand.gesture === "fist" ? "FIST" : isTutorialPinch(hand) ? "PINCH" : hand.gesture.toUpperCase()}</strong>{showApertureGuide && <em>{Math.round(normalizeApertureDistance(hand.pinchDistance) * 100)}% APERTURE</em>}</div>)}
        </div>
        {status !== "ready" && <button className="training-camera__start" onClick={start}>{status === "loading" ? "Starting camera…" : "Enable camera to begin"}</button>}
      </div>

      <aside className="training-lesson">
        <p>TUTORIAL · {complete ? "COMPLETE" : `${String(lessonIndex + 1).padStart(2, "0")} / ${String(LESSONS.length).padStart(2, "0")}`}</p>
        {complete ? (
          <div className="training-complete"><div>✓</div><h2>Your hands are ready.</h2><span>Open. Grab. Pinch. Swipe. Control a continuous value.</span></div>
        ) : (
          <>
            <span className="training-lesson__verb">{lesson.label}</span>
            <div key={`${lesson.id}-${attemptPrompt}-${currentInstruction}`} className="training-current-action">{attemptPrompt && <small>{attemptPrompt}</small>}<h2>{currentInstruction}</h2></div>
            <div className="training-support">
              <div className={`training-pose${poseMotion}`}><Image src={GESTURE_IMAGES[currentPose]} width={1254} height={1254} alt="" priority />{currentPose === "lower" && <i aria-hidden="true">↓</i>}</div>
              <div className="training-feedback-slot" aria-live="polite">
                {successPulse && <div className="training-feedback"><b>✓</b><strong>{praise}</strong></div>}
              </div>
            </div>
            <div className="training-repetitions" aria-label={`${repetitionProgress} of ${repetitionCount} successful steps`}>
              {Array.from({ length: repetitionCount }, (_, index) => <i className={index < repetitionProgress ? "is-complete" : index === repetitionProgress ? "is-current" : ""} key={index}><b>{index < repetitionProgress ? "✓" : index + 1}</b></i>)}
            </div>
            {lesson.id === "aperture" && <div className="training-aperture"><i style={{ transform: `scaleX(${apertureValue})` }} /><u className="training-aperture__target" style={{ left: `${apertureTarget * 100}%` }}>TARGET</u><span>THUMB–INDEX APERTURE</span><strong>{Math.round(apertureValue * 100)}%</strong></div>}
            <div className="training-hold"><i><b style={{ transform: `scaleX(${progress})` }} /></i><span>{awaitingRelease ? "HOLD" : lesson.id === "aperture" ? aperturePhase === "middle" ? "HOLD HALFWAY" : aperturePhase === "close" ? "HOLD CLOSE" : "HOLD WIDE" : lesson.id === "two-finger" ? "SWIPE" : "HOLD STEADY"}</span></div>
          </>
        )}
        <nav className="training-steps" aria-label="Tutorial progress">{LESSONS.map((item, index) => <i className={index < lessonIndex ? "is-complete" : index === lessonIndex ? "is-active" : ""} key={item.id}><span>{index + 1}</span><b>{item.label}</b></i>)}</nav>
      </aside>
    </section>
  );
}
