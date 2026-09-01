"use client";
/* eslint-disable react-hooks/set-state-in-effect -- live tracker samples are the interaction event source */

import { useEffect, useRef, useState } from "react";
import { measureTwoFingerPose } from "@/lib/gesture-metrics";
import type { ExperienceProps } from "./types";
import { HandPresenceLayer } from "./HandPresenceLayer";

const SLIDES = [
  { number: "01", eyebrow: "THE BODY IS THE INTERFACE", title: "Reach into the machine.", copy: "No controller. No instructions. Just the familiar intelligence of your hands.", color: "#ff6a45" },
  { number: "02", eyebrow: "A SMALL MOVEMENT", title: "A closed fist becomes intention.", copy: "A camera turns distance, velocity and posture into a new physical language.", color: "#a48bff" },
  { number: "03", eyebrow: "SHARED SPACE", title: "One screen. Many authors.", copy: "Objects remember who holds them—and know when they are being shared.", color: "#55d9bd" },
  { number: "04", eyebrow: "HANDS IN THE MACHINE", title: "The future was already here.", copy: "It only needed a cheap webcam, a browser, and someone willing to wave hello.", color: "#ffc95c" },
  { number: "05", eyebrow: "COLLECTIVE SIGNAL", title: "Distance becomes dialogue.", copy: "Every reach changes the room. Every participant leaves motion for the next person to continue.", color: "#4aa8ff" },
  { number: "06", eyebrow: "PHYSICAL MEMORY", title: "The screen remembers momentum.", copy: "A gesture does not end at release. It carries weight, direction, and a trace of its maker.", color: "#ed6fa8" },
  { number: "07", eyebrow: "OPEN SYSTEM", title: "There is always another way through.", copy: "Turn, pull, share, return. The interface is discovered through movement rather than menus.", color: "#80bd5b" },
  { number: "08", eyebrow: "THE LOOP", title: "There is no final slide.", copy: "Keep pulling. The ending curves back into the beginning and the sequence starts breathing again.", color: "#ff8648" },
];

const FULL_PULL_DISTANCE = 0.3;
const COMMIT_DISTANCE = FULL_PULL_DISTANCE * 0.5;
const EDGE_ZONE_WIDTH = 0.35;

type Motion = {
  handId: number;
  input: "fist" | "two-finger";
  direction: 1 | -1;
  startX: number;
  amount: number;
};

type SettlingMotion = Motion & { commit: boolean };

type TwoFingerPoint = { x: number; y: number };
type TwoFingerMemory = {
  active: boolean;
  candidateSince: number;
  lastMatched: number;
  point: TwoFingerPoint;
};

function SlideContent({ slide, className, style, onSettled }: { slide: (typeof SLIDES)[number]; className: string; style?: React.CSSProperties; onSettled?: () => void }) {
  return (
    <article
      className={className}
      data-slide-number={slide.number}
      style={{ ...style, "--slide-accent": slide.color } as React.CSSProperties}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === "transform") onSettled?.();
      }}
    >
      <p>{slide.eyebrow}</p><h2>{slide.title}</h2><div className="slide-rule" /><blockquote>{slide.copy}</blockquote>
    </article>
  );
}

export function SlideDeck({ hands, resetVersion }: ExperienceProps) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState<Motion | null>(null);
  const [settling, setSettling] = useState<SettlingMotion | null>(null);
  const armedHandsRef = useRef(new Map<number, boolean>());
  const twoFingerMemoryRef = useRef(new Map<number, TwoFingerMemory>());

  useEffect(() => {
    setIndex(0); setDrag(null); setSettling(null);
    armedHandsRef.current.clear();
    twoFingerMemoryRef.current.clear();
  }, [resetVersion]);

  useEffect(() => {
    const now = performance.now();
    const twoFingerPoints = new Map<number, TwoFingerPoint>();
    const observedIds = new Set<number>();
    for (const hand of hands) {
      if (!hand.visible) continue;
      observedIds.add(hand.id);
      const pose = measureTwoFingerPose(hand);
      const previous = twoFingerMemoryRef.current.get(hand.id);
      let memory: TwoFingerMemory = previous ?? {
        active: false,
        candidateSince: 0,
        lastMatched: 0,
        point: pose?.point ?? { x: hand.x, y: hand.y },
      };
      if (memory.active) {
        if (pose?.tolerant) {
          memory = {
            ...memory,
            lastMatched: now,
            point: {
              x: memory.point.x * 0.38 + pose.point.x * 0.62,
              y: memory.point.y * 0.38 + pose.point.y * 0.62,
            },
          };
        } else if (now - memory.lastMatched > 360) {
          memory = { ...memory, active: false, candidateSince: 0 };
        }
      } else if (pose?.clear || (pose?.tolerant && memory.candidateSince > 0)) {
        const candidateSince = memory.candidateSince || now;
        memory = {
          ...memory,
          candidateSince,
          point: pose.point,
          active: now - candidateSince >= 90,
          lastMatched: now,
        };
      } else if (memory.candidateSince > 0 && now - memory.lastMatched <= 220) {
        // A brief ambiguous frame should not restart two-finger confirmation.
        memory = { ...memory };
      } else {
        memory = { ...memory, candidateSince: 0 };
      }
      twoFingerMemoryRef.current.set(hand.id, memory);
      if (memory.active) twoFingerPoints.set(hand.id, memory.point);
    }
    for (const [handId, memory] of twoFingerMemoryRef.current) {
      if (!observedIds.has(handId) && now - memory.lastMatched > 1000) twoFingerMemoryRef.current.delete(handId);
    }

    if (!drag && !settling) {
      for (const hand of hands) {
        if (hand.visible && hand.gesture === "open") armedHandsRef.current.set(hand.id, true);
      }
    }
    const active = drag && hands.find((hand) => hand.id === drag.handId);
    if (drag) {
      if (active && !active.visible && performance.now() - active.lastSeen < 260) return;
      const pointer = active ? twoFingerPoints.get(active.id) : null;
      const holding = active && (drag.input === "fist" ? active.gesture === "fist" : Boolean(pointer));
      if (holding && active) {
        const interactionX = drag.input === "two-finger" ? pointer!.x : active.x;
        const raw = drag.direction === 1
          ? drag.startX - interactionX
          : interactionX - drag.startX;
        const amount = Math.max(0, Math.min(FULL_PULL_DISTANCE, raw));
        if (amount >= COMMIT_DISTANCE) {
          const committed = { ...drag, amount, commit: true };
          armedHandsRef.current.clear();
          setSettling(committed);
          setDrag(null);
        } else if (Math.abs(amount - drag.amount) > 0.001) {
          setDrag({ ...drag, amount });
        }
      } else {
        armedHandsRef.current.clear();
        if (drag.amount > 0.002) {
          setSettling({ ...drag, commit: false });
        }
        setDrag(null);
      }
    } else if (!settling) {
      for (const hand of hands) {
        if (!hand.visible) continue;
        const pointer = twoFingerPoints.get(hand.id);
        if (pointer) {
          const edgeX = Math.abs(pointer.x - 0.5) > Math.abs(hand.x - 0.5)
            ? pointer.x
            : hand.x;
          if (edgeX > 1 - EDGE_ZONE_WIDTH) {
            setDrag({ handId: hand.id, input: "two-finger", direction: 1, startX: pointer.x, amount: 0 });
            break;
          }
          if (edgeX < EDGE_ZONE_WIDTH) {
            setDrag({ handId: hand.id, input: "two-finger", direction: -1, startX: pointer.x, amount: 0 });
            break;
          }
        }
        const grabbing = hand.gesture === "fist";
        if (grabbing && armedHandsRef.current.get(hand.id)) {
          if (hand.x > 1 - EDGE_ZONE_WIDTH) {
            armedHandsRef.current.set(hand.id, false);
            setDrag({ handId: hand.id, input: "fist", direction: 1, startX: hand.x, amount: 0 });
            break;
          }
          if (hand.x < EDGE_ZONE_WIDTH) {
            armedHandsRef.current.set(hand.id, false);
            setDrag({ handId: hand.id, input: "fist", direction: -1, startX: hand.x, amount: 0 });
            break;
          }
        }
      }
    }
  }, [drag, hands, index, settling]);

  const motion = drag ?? settling;
  const targetIndex = motion ? (index + motion.direction + SLIDES.length) % SLIDES.length : index;
  const incoming = motion ? SLIDES[targetIndex] : null;
  const pullProgress = motion ? Math.min(1, motion.amount / FULL_PULL_DISTANCE) : 0;
  const commitProgress = motion ? Math.min(1, motion.amount / COMMIT_DISTANCE) : 0;
  const incomingOrigin = motion?.direction === 1 ? 100 : -100;
  const incomingX = settling
    ? settling.commit ? 0 : incomingOrigin
    : incomingOrigin * (1 - pullProgress);
  const currentShift = motion ? -motion.direction * pullProgress * 8 : 0;
  const activeColor = incoming?.color ?? SLIDES[index].color;
  const canReachEdges = !drag && !settling;
  const nearLeftEdge = canReachEdges && hands.some((hand) => hand.visible && hand.x < EDGE_ZONE_WIDTH);
  const nearRightEdge = canReachEdges && hands.some((hand) => hand.visible && hand.x > 1 - EDGE_ZONE_WIDTH);

  return (
    <section className="slide-experience" style={{ "--slide-accent": activeColor } as React.CSSProperties}>
      <div className="slide-grain" />
      <HandPresenceLayer hands={hands} variant="light" />
      <div className="slide-index">{SLIDES[index].number}<span>/ {String(SLIDES.length).padStart(2, "0")}</span></div>
      <SlideContent
        key={`base-${index}`}
        slide={SLIDES[index]}
        className="slide-card slide-card--base"
        style={{ transform: `translate3d(${currentShift}vw, 0, 0) scale(${1 - pullProgress * 0.025})` }}
      />
      {incoming && (
        <SlideContent
          slide={incoming}
          className={`slide-card slide-card--incoming ${settling ? settling.commit ? "is-settling is-committing" : "is-settling is-cancelling" : "is-following"}`}
          style={{ transform: `translate3d(${incomingX}vw, 0, 0)` }}
          onSettled={settling ? () => {
            if (settling.commit) setIndex((current) => (current + settling.direction + SLIDES.length) % SLIDES.length);
            setSettling(null);
          } : undefined}
        />
      )}
      <div className={`slide-handle slide-handle--left ${nearLeftEdge ? "is-near" : ""} ${drag?.direction === -1 ? "is-held" : ""}`}><div><i /><span>Two fingers or fist · swipe previous</span></div></div>
      <div className={`slide-handle slide-handle--right ${nearRightEdge ? "is-near" : ""} ${drag?.direction === 1 ? "is-held" : ""}`}><div><i /><span>Two fingers or fist · swipe next</span></div></div>
      {drag && <div className="slide-threshold"><span style={{ transform: `scaleX(${commitProgress})` }} /><em>Pull past halfway to commit</em></div>}
      <div className="slide-dots">{SLIDES.map((_, position) => <i key={position} className={position === index ? "active" : ""} />)}</div>
    </section>
  );
}
