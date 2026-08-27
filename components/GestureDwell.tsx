"use client";
/* eslint-disable react-hooks/set-state-in-effect -- live tracker samples drive dwell progress */

import { useEffect, useRef, useState } from "react";
import type { TrackedHand } from "@/lib/hand-types";

export function GestureDwell({ hands, onConfirm }: { hands: TrackedHand[]; onConfirm: () => void }) {
  const startRef = useRef(0);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const firedRef = useRef(false);
  const [progress, setProgress] = useState(0);
  const candidate = hands.find((hand) => hand.visible && hand.gesture === "open" && !hand.pinching && hand.x < 0.19 && hand.y < 0.22);
  useEffect(() => {
    if (!candidate) { startRef.current = 0; originRef.current = null; firedRef.current = false; setProgress(0); return; }
    if (!originRef.current || Math.hypot(candidate.x - originRef.current.x, candidate.y - originRef.current.y) > 0.035) { originRef.current = { x: candidate.x, y: candidate.y }; startRef.current = performance.now(); firedRef.current = false; setProgress(0); return; }
    const elapsed = performance.now() - startRef.current; const next = Math.min(1, elapsed / 1400); setProgress(next);
    if (next >= 1 && !firedRef.current) { firedRef.current = true; onConfirm(); }
  }, [candidate, onConfirm]);
  return <div className={`dwell-reset ${candidate ? "is-active" : ""}`}><span>OPEN PALM TO RESET</span><i><b style={{ transform: `scaleX(${progress})` }} /></i></div>;
}
