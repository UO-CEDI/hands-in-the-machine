"use client";
/* eslint-disable react-hooks/set-state-in-effect -- live tracker samples are the interaction event source */

import { useEffect, useRef, useState } from "react";
import type { ExperienceProps } from "./types";

const SLIDES = [
  { number: "01", eyebrow: "THE BODY IS THE INTERFACE", title: "Reach into the machine.", copy: "No controller. No instructions. Just the familiar intelligence of your hands.", color: "#ff6a45" },
  { number: "02", eyebrow: "A SMALL MOVEMENT", title: "Pinch becomes intention.", copy: "A camera turns distance, velocity and posture into a new physical language.", color: "#a48bff" },
  { number: "03", eyebrow: "SHARED SPACE", title: "One screen. Many authors.", copy: "Objects remember who holds them—and know when they are being shared.", color: "#55d9bd" },
  { number: "04", eyebrow: "HANDS IN THE MACHINE", title: "The future was already here.", copy: "It only needed a cheap webcam, a browser, and someone willing to wave hello.", color: "#ffc95c" },
];

export function SlideDeck({ hands, resetVersion }: ExperienceProps) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState<{ handId: number; direction: 1 | -1; startX: number; amount: number } | null>(null);
  const previousGestures = useRef(new Map<number, string>());

  useEffect(() => { setIndex(0); setDrag(null); }, [resetVersion]);

  useEffect(() => {
    const active = drag && hands.find((hand) => hand.id === drag.handId && hand.visible);
    if (drag) {
      const holding = active && (active.gesture === "pinch" || active.gesture === "fist");
      if (holding && active) {
        const raw = (active.x - drag.startX) * drag.direction;
        const amount = Math.max(0, Math.min(0.34, raw));
        if (Math.abs(amount - drag.amount) > 0.001) setDrag({ ...drag, amount });
      } else {
        if (drag.amount > 0.18) setIndex((current) => (current + drag.direction + SLIDES.length) % SLIDES.length);
        setDrag(null);
      }
    } else {
      for (const hand of hands) {
        if (!hand.visible) continue;
        const wasOpen = previousGestures.current.get(hand.id) === "open";
        const grabbing = hand.gesture === "pinch" || hand.gesture === "fist";
        if (grabbing && (wasOpen || hand.y > 0.67)) {
          if (hand.x < 0.2 && index < SLIDES.length - 1) setDrag({ handId: hand.id, direction: 1, startX: hand.x, amount: 0 });
          else if (hand.x > 0.8 && index > 0) setDrag({ handId: hand.id, direction: -1, startX: hand.x, amount: 0 });
        }
      }
    }
    for (const hand of hands) previousGestures.current.set(hand.id, hand.gesture);
  }, [drag, hands, index]);

  const slide = SLIDES[index];
  const progress = drag ? drag.amount / 0.18 : 0;
  return (
    <section className="slide-experience" style={{ "--slide-accent": slide.color } as React.CSSProperties}>
      <div className="slide-grain" />
      <div className="slide-index">{slide.number}<span>/ {String(SLIDES.length).padStart(2, "0")}</span></div>
      <article className="slide-card" style={{ transform: `translateX(${drag ? drag.direction * drag.amount * 75 : 0}vw) rotate(${drag ? drag.direction * drag.amount * 2 : 0}deg)` }}>
        <p>{slide.eyebrow}</p><h2>{slide.title}</h2><div className="slide-rule" /><blockquote>{slide.copy}</blockquote>
      </article>
      <div className={`slide-handle slide-handle--left ${drag?.direction === 1 ? "is-held" : ""}`}><i /><span>Next</span></div>
      <div className={`slide-handle slide-handle--right ${drag?.direction === -1 ? "is-held" : ""}`}><i /><span>Back</span></div>
      {drag && <div className="slide-threshold"><span style={{ transform: `scaleX(${Math.min(1, progress)})` }} /><em>{progress >= 1 ? "Release to commit" : "Pull past the line"}</em></div>}
      <div className="slide-dots">{SLIDES.map((_, position) => <i key={position} className={position === index ? "active" : ""} />)}</div>
    </section>
  );
}
