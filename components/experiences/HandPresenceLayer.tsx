"use client";

import type { TrackedHand } from "@/lib/hand-types";

export function HandPresenceLayer({ hands, variant, emphasis = false }: { hands: TrackedHand[]; variant: "light" | "dark"; emphasis?: boolean }) {
  return (
    <div className={`hand-presence hand-presence--${variant}${emphasis ? " hand-presence--emphasis" : ""}`} aria-hidden="true">
      {hands.filter((hand) => hand.visible).map((hand) => {
        const hue = (hand.id * 67 + 174) % 360;
        const velocityScale = Math.min(hand.speed * 11, 34);
        const displayedGesture = hand.gesture === "fist"
          ? "fist"
          : hand.pinching
            ? "pinch"
            : hand.gesture;
        return (
          <div
            className={`world-hand world-hand--${displayedGesture}`}
            key={hand.id}
            style={{
              left: `${hand.x * 100}%`,
              top: `${hand.y * 100}%`,
              "--hand-hue": hue,
              "--trail-x": `${-hand.velocityX * velocityScale}px`,
              "--trail-y": `${-hand.velocityY * velocityScale}px`,
            } as React.CSSProperties}
          >
            <i className="world-hand__trail" />
            <i className="world-hand__outer" />
            <i className="world-hand__inner" />
            <span>H{String(hand.id).padStart(2, "0")} · {displayedGesture} · {Math.round(hand.pinchDistance * 100)}% gap</span>
          </div>
        );
      })}
    </div>
  );
}
