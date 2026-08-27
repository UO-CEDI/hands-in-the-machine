"use client";
/* eslint-disable react-hooks/set-state-in-effect -- live tracker samples are the interaction event source */

import { useEffect, useRef, useState } from "react";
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
  direction: 1 | -1;
  startX: number;
  amount: number;
};

type SettlingMotion = Motion & { commit: boolean };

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

  useEffect(() => {
    setIndex(0); setDrag(null); setSettling(null);
    armedHandsRef.current.clear();
  }, [resetVersion]);

  useEffect(() => {
    if (!drag && !settling) {
      for (const hand of hands) {
        if (hand.visible && hand.gesture === "open") armedHandsRef.current.set(hand.id, true);
      }
    }
    const active = drag && hands.find((hand) => hand.id === drag.handId);
    if (drag) {
      if (active && !active.visible && performance.now() - active.lastSeen < 260) return;
      const holding = active && active.gesture === "fist";
      if (holding && active) {
        const raw = drag.direction === 1
          ? drag.startX - active.x
          : active.x - drag.startX;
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
        const grabbing = hand.gesture === "fist";
        if (grabbing && armedHandsRef.current.get(hand.id)) {
          if (hand.x > 1 - EDGE_ZONE_WIDTH) {
            armedHandsRef.current.set(hand.id, false);
            setDrag({ handId: hand.id, direction: 1, startX: hand.x, amount: 0 });
            break;
          }
          if (hand.x < EDGE_ZONE_WIDTH) {
            armedHandsRef.current.set(hand.id, false);
            setDrag({ handId: hand.id, direction: -1, startX: hand.x, amount: 0 });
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
      <div className={`slide-handle slide-handle--left ${nearLeftEdge ? "is-near" : ""} ${drag?.direction === -1 ? "is-held" : ""}`}><div><i /><span>Close fist + pull previous</span></div></div>
      <div className={`slide-handle slide-handle--right ${nearRightEdge ? "is-near" : ""} ${drag?.direction === 1 ? "is-held" : ""}`}><div><i /><span>Close fist + pull next</span></div></div>
      {drag && <div className="slide-threshold"><span style={{ transform: `scaleX(${commitProgress})` }} /><em>Pull past halfway to commit</em></div>}
      <div className="slide-dots">{SLIDES.map((_, position) => <i key={position} className={position === index ? "active" : ""} />)}</div>
    </section>
  );
}
