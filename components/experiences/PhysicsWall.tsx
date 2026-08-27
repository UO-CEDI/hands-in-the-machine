"use client";

import { useEffect, useRef } from "react";
import type { TrackedHand } from "@/lib/hand-types";
import type { ExperienceProps } from "./types";

type WallItem = { id: number; x: number; y: number; width: number; height: number; vx: number; vy: number; angle: number; spin: number; scale: number; hue: number; owners: Set<number>; cooldown: number; zOrder: number };

const makeItems = (): WallItem[] => Array.from({ length: 9 }, (_, index) => ({
  id: index, x: 0.1 + (index % 3) * 0.31 + Math.random() * 0.08, y: 0.12 + Math.floor(index / 3) * 0.29 + Math.random() * 0.05,
  width: index % 2 ? 0.16 : 0.19, height: index % 2 ? 0.19 : 0.14, vx: (Math.random() - 0.5) * 0.018, vy: (Math.random() - 0.5) * 0.014,
  angle: (Math.random() - 0.5) * 0.18, spin: (Math.random() - 0.5) * 0.025, scale: 1, hue: [18, 48, 164, 265, 328][index % 5], owners: new Set(), cooldown: 0, zOrder: index,
}));

function containsHand(item: WallItem, hand: TrackedHand, width: number, height: number, padding: number) {
  const dx = (hand.x - item.x) * width;
  const dy = (hand.y - item.y) * height;
  const cosine = Math.cos(item.angle);
  const sine = Math.sin(item.angle);
  const localX = dx * cosine + dy * sine;
  const localY = -dx * sine + dy * cosine;
  const halfWidth = item.width * width * item.scale / 2 + padding;
  const halfHeight = item.height * height * item.scale / 2 + padding;
  return Math.abs(localX) <= halfWidth && Math.abs(localY) <= halfHeight;
}

export function PhysicsWall({ hands, resetVersion, config }: ExperienceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef(hands);
  const configRef = useRef(config);
  const itemsRef = useRef<WallItem[]>([]);
  const openReadyRef = useRef(new Map<number, number>());
  const grabOffsetsRef = useRef(new Map<number, { item: number; x: number; y: number }>());
  const twoHandRef = useRef(new Map<number, { distance: number; angle: number; scale: number; itemAngle: number; acquiredAt: number }>());
  const topZRef = useRef(10);

  useEffect(() => { handsRef.current = hands; }, [hands]);
  useEffect(() => { configRef.current = config; }, [config]);

  useEffect(() => { itemsRef.current = makeItems(); grabOffsetsRef.current.clear(); topZRef.current = 10; }, [resetVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(rect.width * ratio) || canvas.height !== Math.round(rect.height * ratio)) {
        canvas.width = Math.round(rect.width * ratio); canvas.height = Math.round(rect.height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const width = rect.width, height = rect.height;
      const dt = Math.min((now - last) / 1000, 0.04); last = now;
      const liveHands = handsRef.current;
      const trackedIds = new Set(liveHands.map((hand) => hand.id));
      const contactPadding = configRef.current.magneticContactPadding * 30;
      const hoveredItems = new Set<number>();

      for (const hand of liveHands) {
        if (hand.visible && hand.gesture === "open" && !hand.pinching) openReadyRef.current.set(hand.id, now);
        const grab = grabOffsetsRef.current.get(hand.id);
        const holding = hand.visible && (hand.gesture === "fist" || hand.pinching);
        const intentReady = now - (openReadyRef.current.get(hand.id) ?? -9999) < 2200;
        let nearest: WallItem | undefined;
        if (!grab && hand.visible && intentReady) {
          for (const item of itemsRef.current) {
            if (item.cooldown > now) continue;
            if (!containsHand(item, hand, width, height, contactPadding)) continue;
            if (!nearest || item.zOrder > nearest.zOrder) nearest = item;
          }
          if (nearest) hoveredItems.add(nearest.id);
        }
        if (!grab && holding && intentReady) {
          if (nearest) {
            if (nearest.owners.size === 0) nearest.zOrder = topZRef.current++;
            nearest.owners.add(hand.id);
            grabOffsetsRef.current.set(hand.id, { item: nearest.id, x: nearest.x - hand.x, y: nearest.y - hand.y });
            openReadyRef.current.delete(hand.id);
          }
        } else if (grab && hand.visible && !holding) {
          const item = itemsRef.current[grab.item];
          item?.owners.delete(hand.id); grabOffsetsRef.current.delete(hand.id);
        } else if (grab && holding) {
          const item = itemsRef.current[grab.item];
          if (!item) continue;
          if (hand.speed > 1.55) {
            item.vx = hand.velocityX * 0.5; item.vy = hand.velocityY * 0.5; item.spin = (hand.velocityX - hand.velocityY) * 0.22;
            item.cooldown = now + 700; item.owners.clear();
            for (const [owner, ownership] of grabOffsetsRef.current) if (ownership.item === item.id) grabOffsetsRef.current.delete(owner);
          }
        }
      }
      for (const [handId, grab] of grabOffsetsRef.current) if (!trackedIds.has(handId)) { itemsRef.current[grab.item]?.owners.delete(handId); grabOffsetsRef.current.delete(handId); }

      const paintOrder = [...itemsRef.current].sort((a, b) => a.zOrder - b.zOrder);
      for (const item of paintOrder) {
        const owners = [...item.owners].map((id) => liveHands.find((hand) => hand.id === id)).filter(Boolean) as TrackedHand[];
        if (owners.length === 1) {
          const hand = owners[0], offset = grabOffsetsRef.current.get(hand.id)!;
          const tx = hand.x + offset.x, ty = hand.y + offset.y;
          item.vx = (tx - item.x) * 13; item.vy = (ty - item.y) * 13; item.x += (tx - item.x) * 0.38; item.y += (ty - item.y) * 0.38;
          twoHandRef.current.delete(item.id);
        } else if (owners.length >= 2) {
          const [a, b] = owners; const d = Math.hypot(a.x - b.x, a.y - b.y); const handAngle = Math.atan2(b.y - a.y, b.x - a.x);
          let start = twoHandRef.current.get(item.id);
          if (!start) { start = { distance: d, angle: handAngle, scale: item.scale, itemAngle: item.angle, acquiredAt: now }; twoHandRef.current.set(item.id, start); }
          if (now - start.acquiredAt < 280) {
            const offset = grabOffsetsRef.current.get(a.id);
            if (offset) {
              const tx = a.x + offset.x, ty = a.y + offset.y;
              item.vx = (tx - item.x) * 13; item.vy = (ty - item.y) * 13;
              item.x += (tx - item.x) * 0.38; item.y += (ty - item.y) * 0.38;
            }
            start.distance = d; start.angle = handAngle; start.scale = item.scale; start.itemAngle = item.angle;
          } else {
            item.x += ((a.x + b.x) / 2 - item.x) * 0.34; item.y += ((a.y + b.y) / 2 - item.y) * 0.34;
            const targetScale = Math.max(0.55, Math.min(2.2, start.scale * d / Math.max(start.distance, 0.03)));
            const maximumScaleStep = dt * 0.65;
            item.scale += Math.max(-maximumScaleStep, Math.min(maximumScaleStep, targetScale - item.scale));
            const targetAngle = start.itemAngle + handAngle - start.angle;
            const angleDelta = Math.atan2(Math.sin(targetAngle - item.angle), Math.cos(targetAngle - item.angle));
            const maximumAngleStep = dt * 2.4;
            item.angle += Math.max(-maximumAngleStep, Math.min(maximumAngleStep, angleDelta));
            item.vx = (a.velocityX + b.velocityX) * 0.18; item.vy = (a.velocityY + b.velocityY) * 0.18;
          }
        } else {
          twoHandRef.current.delete(item.id); item.x += item.vx * dt; item.y += item.vy * dt; item.angle += item.spin * dt;
          const damping = Math.pow(0.982, dt * 60); item.vx *= damping; item.vy *= damping; item.spin *= damping;
          if (Math.abs(item.vx) < 0.004) item.vx += (Math.random() - 0.5) * 0.001;
          const halfW = item.width * item.scale / 2, halfH = item.height * item.scale / 2;
          if (item.x < halfW || item.x > 1 - halfW) { item.x = Math.max(halfW, Math.min(1 - halfW, item.x)); item.vx *= -0.78; }
          if (item.y < halfH || item.y > 1 - halfH) { item.y = Math.max(halfH, Math.min(1 - halfH, item.y)); item.vy *= -0.78; }
        }
      }

      context.clearRect(0, 0, width, height);
      context.fillStyle = "rgba(255,255,255,.035)";
      for (let x = 20; x < width; x += 48) for (let y = 20; y < height; y += 48) { context.beginPath(); context.arc(x, y, 1, 0, Math.PI * 2); context.fill(); }
      for (const item of paintOrder) {
        const w = item.width * width * item.scale, h = item.height * height * item.scale;
        context.save(); context.translate(item.x * width, item.y * height); context.rotate(item.angle);
        const hovered = hoveredItems.has(item.id);
        context.shadowColor = item.owners.size ? `hsla(${item.hue},90%,60%,.7)` : hovered ? "rgba(255,255,255,.45)" : "rgba(0,0,0,.45)"; context.shadowBlur = item.owners.size ? 35 : hovered ? 28 : 18; context.shadowOffsetY = 8;
        const gradient = context.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); gradient.addColorStop(0, `hsl(${item.hue} 70% 62%)`); gradient.addColorStop(1, `hsl(${(item.hue + 55) % 360} 58% 24%)`);
        context.fillStyle = gradient; context.beginPath(); context.roundRect(-w / 2, -h / 2, w, h, 14); context.fill();
        context.shadowColor = "transparent"; context.strokeStyle = item.owners.size ? "rgba(255,255,255,.88)" : hovered ? "rgba(255,255,255,.72)" : "rgba(255,255,255,.2)"; context.lineWidth = item.owners.size ? 3 : hovered ? 2 : 1; context.stroke();
        context.fillStyle = "rgba(255,255,255,.86)"; context.font = "600 12px var(--font-mono)"; context.fillText(`OBJECT ${String(item.id + 1).padStart(2, "0")}`, -w / 2 + 15, -h / 2 + 24);
        if (item.owners.size || hovered) { context.fillStyle = "rgba(255,255,255,.7)"; context.fillText(item.owners.size ? `${item.owners.size}× HELD` : "INSIDE · PINCH OR CLOSE", -w / 2 + 15, h / 2 - 14); }
        context.restore();
      }
      for (const hand of liveHands.filter((value) => value.visible)) {
        const owns = grabOffsetsRef.current.has(hand.id); context.beginPath(); context.arc(hand.x * width, hand.y * height, owns ? 24 : 17, 0, Math.PI * 2);
        context.strokeStyle = owns ? "rgba(255,255,255,.95)" : hand.gesture === "open" ? "#55d9bd" : "rgba(255,255,255,.35)"; context.lineWidth = owns ? 4 : 2; context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw); return () => cancelAnimationFrame(frame);
  }, []);

  return <section className="physics-experience"><canvas ref={canvasRef} /><div className="experience-instructions"><span>01 · OPEN</span><span>02 · PINCH OR CLOSE TO CLAIM</span><span>03 · FLICK TO LAUNCH</span></div><div className="physics-title"><p>MULTI-USER FIELD</p><h2>Magnetic<br />Wall</h2></div></section>;
}
