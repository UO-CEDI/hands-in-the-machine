"use client";
/* eslint-disable react-hooks/set-state-in-effect -- live tracker frames drive the instrument */

import { useEffect, useRef, useState } from "react";
import { HAND_CONNECTIONS, normalizeApertureDistance } from "@/lib/gesture-metrics";
import type { ExperienceProps } from "./types";

const PARAMETERS = [
  { id: "colour", label: "Colour", low: "COOL", high: "HOT", initial: 0.58 },
  { id: "density", label: "Density", low: "AIR", high: "SOLID", initial: 0.46 },
  { id: "motion", label: "Motion", low: "STILL", high: "FAST", initial: 0.34 },
  { id: "orbit", label: "Orbit", low: "CALM", high: "VORTEX", initial: 0.62 },
] as const;

const INITIAL_VALUES = PARAMETERS.map((parameter) => parameter.initial);
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const SPHERE_POINTS = Array.from({ length: 1600 }, (_, index) => {
  const y = 1 - (index / 1599) * 2;
  const radius = Math.sqrt(1 - y * y);
  const angle = Math.PI * (3 - Math.sqrt(5)) * index;
  return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius };
});

const fade = (value: number) => value * value * (3 - 2 * value);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const hash = (x: number, y: number, z: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return value - Math.floor(value);
};
const noise3 = (x: number, y: number, z: number) => {
  const xi = Math.floor(x); const yi = Math.floor(y); const zi = Math.floor(z);
  const tx = fade(x - xi); const ty = fade(y - yi); const tz = fade(z - zi);
  const x00 = mix(hash(xi, yi, zi), hash(xi + 1, yi, zi), tx);
  const x10 = mix(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), tx);
  const x01 = mix(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), tx);
  const x11 = mix(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), tx);
  return mix(mix(x00, x10, ty), mix(x01, x11, ty), tz);
};
const fieldNoise = (x: number, y: number, z: number) => (
  noise3(x, y, z) * 0.58
  + noise3(x * 2.03 + 11, y * 2.03, z * 2.03) * 0.28
  + noise3(x * 4.07, y * 4.07 + 17, z * 4.07) * 0.14
);

export function ApertureLab({ hands, resetVersion }: ExperienceProps) {
  const [selected, setSelected] = useState(0);
  const [values, setValues] = useState<number[]>(INITIAL_VALUES);
  const [hovered, setHovered] = useState(-1);
  const [selectionProgress, setSelectionProgress] = useState(0);
  const selectionRef = useRef({ index: -1, since: 0 });
  const visualizationRef = useRef<HTMLCanvasElement>(null);
  const handCanvasRef = useRef<HTMLCanvasElement>(null);
  const propertyListRef = useRef<HTMLDivElement>(null);
  const valuesRef = useRef<number[]>(INITIAL_VALUES);

  const visible = hands.filter((hand) => hand.visible);
  const selector = visible.filter((hand) => hand.x < 0.42).sort((a, b) => a.x - b.x)[0];
  const controller = visible.filter((hand) => hand.id !== selector?.id && hand.x > 0.46).sort((a, b) => b.x - a.x)[0];

  useEffect(() => { valuesRef.current = values; }, [values]);

  useEffect(() => {
    const canvas = visualizationRef.current;
    if (!canvas) return;
    let frame = 0;
    let previous = performance.now();
    let phase = 0;
    const draw = (now: number) => {
      const bounds = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 1.35);
      const width = Math.round(bounds.width * scale);
      const height = Math.round(bounds.height * scale);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, bounds.width, bounds.height);
      const [colour, density, motion, orbit] = valuesRef.current;
      phase += Math.min(now - previous, 40) * (0.00005 + motion * 0.00235);
      previous = now;
      const cx = bounds.width / 2;
      const cy = bounds.height / 2 - 6;
      const radius = Math.min(bounds.width, bounds.height) * 0.255;
      const baseHue = 28 + colour * 304;
      const rotationY = phase * (0.24 + orbit * 0.22);
      const rotationX = 0.2 + Math.sin(phase * 0.31) * (0.08 + orbit * 0.16);
      const cosY = Math.cos(rotationY); const sinY = Math.sin(rotationY);
      const cosX = Math.cos(rotationX); const sinX = Math.sin(rotationX);
      const pointCount = Math.round(420 + density * 1180);

      const halo = context.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius * 1.25);
      halo.addColorStop(0, `hsl(${baseHue} 78% 58% / ${0.2 + density * 0.2})`);
      halo.addColorStop(0.58, `hsl(${baseHue + 34} 72% 65% / .1)`);
      halo.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = halo;
      context.beginPath();
      context.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
      context.fill();

      const projected = Array.from({ length: pointCount }, (_, sampleIndex) => {
        const point = SPHERE_POINTS[Math.floor(sampleIndex * SPHERE_POINTS.length / pointCount)];
        const longitude = Math.atan2(point.z, point.x);
        const latitude = Math.asin(point.y);
        const flow = Math.sin(
          longitude * (2 + Math.round(orbit * 5))
          + latitude * (2 + orbit * 9)
          + phase * (0.7 + orbit * 1.8),
        );
        const turbulenceBase = fieldNoise(
          point.x * 1.7 + phase * 0.34 + flow * orbit * 0.32,
          point.y * 1.7 - phase * 0.19,
          point.z * 1.7 + phase * 0.27 - flow * orbit * 0.32,
        );
        const turbulence = clamp(turbulenceBase * (1 - orbit * 0.22) + (flow * 0.5 + 0.5) * orbit * 0.22);
        const displacement = 0.9 + (turbulence - 0.5) * (0.2 + density * 0.42) + flow * orbit * 0.07;
        const x1 = point.x * displacement * cosY - point.z * displacement * sinY;
        const z1 = point.x * displacement * sinY + point.z * displacement * cosY;
        const y2 = point.y * displacement * cosX - z1 * sinX;
        const z2 = point.y * displacement * sinX + z1 * cosX;
        const perspective = 2.7 / (3.45 - z2);
        return { x: cx + x1 * radius * perspective, y: cy + y2 * radius * perspective, z: z2, turbulence, flow };
      }).sort((a, b) => a.z - b.z);

      const drawPoint = (point: (typeof projected)[number], rear = false) => {
        const depth = clamp((point.z + 1.25) / 2.5);
        const pointHue = baseHue + (point.turbulence - 0.5) * 86 + point.flow * orbit * 34;
        const alpha = rear
          ? 0.025 + depth * 0.1
          : 0.18 + depth * (0.42 + density * 0.38);
        context.fillStyle = `hsl(${pointHue} ${54 + density * 34}% ${34 + depth * 38}% / ${alpha})`;
        context.beginPath();
        context.arc(point.x, point.y, 0.65 + density * 0.9 + depth * 1.15, 0, Math.PI * 2);
        context.fill();
      };

      for (const point of projected) if (point.z < 0) drawPoint(point, true);

      const body = context.createRadialGradient(cx - radius * 0.18, cy - radius * 0.2, 0, cx, cy, radius);
      body.addColorStop(0, `hsl(${baseHue} 66% 72% / ${0.12 + density * 0.12})`);
      body.addColorStop(0.72, `hsl(${baseHue + 28} 62% 50% / ${0.08 + density * 0.1})`);
      body.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = body;
      context.beginPath();
      context.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
      context.fill();

      for (const point of projected) if (point.z >= 0) drawPoint(point);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const canvas = handCanvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 1.35);
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, bounds.width, bounds.height);
    if (!controller) return;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 2.4;
    context.strokeStyle = "rgba(215,85,56,.78)";
    for (const [a, b] of HAND_CONNECTIONS) {
      context.beginPath();
      context.moveTo((1 - controller.landmarks[a].x) * bounds.width, controller.landmarks[a].y * bounds.height);
      context.lineTo((1 - controller.landmarks[b].x) * bounds.width, controller.landmarks[b].y * bounds.height);
      context.stroke();
    }
    context.lineWidth = 5;
    context.strokeStyle = "rgba(25,26,24,.9)";
    context.beginPath();
    context.moveTo((1 - controller.landmarks[4].x) * bounds.width, controller.landmarks[4].y * bounds.height);
    context.lineTo((1 - controller.landmarks[8].x) * bounds.width, controller.landmarks[8].y * bounds.height);
    context.stroke();
  }, [controller, hands]);

  useEffect(() => {
    setSelected(0);
    setValues(INITIAL_VALUES);
    setHovered(-1);
    setSelectionProgress(0);
    selectionRef.current = { index: -1, since: 0 };
  }, [resetVersion]);

  useEffect(() => {
    const rows = propertyListRef.current?.children;
    const cursorY = selector ? selector.y * window.innerHeight : -1;
    const target = rows ? Array.from(rows).findIndex((row) => {
      const bounds = row.getBoundingClientRect();
      return cursorY >= bounds.top && cursorY <= bounds.bottom;
    }) : -1;
    setHovered(target);
    if (target < 0 || selector?.gesture === "fist") {
      selectionRef.current = { index: -1, since: 0 };
      setSelectionProgress(0);
      return;
    }
    if (target === selected) {
      selectionRef.current = { index: -1, since: 0 };
      setSelectionProgress(0);
      return;
    }
    const now = performance.now();
    if (selectionRef.current.index !== target) selectionRef.current = { index: target, since: now };
    const progress = clamp((now - selectionRef.current.since) / 520);
    setSelectionProgress(progress);
    if (progress >= 1) {
      setSelected(target);
      selectionRef.current = { index: -1, since: 0 };
      setSelectionProgress(0);
    }
  }, [hands, selected, selector]);

  useEffect(() => {
    if (!controller) return;
    const target = normalizeApertureDistance(controller.pinchDistance);
    setValues((current) => {
      const next = current[selected] + (target - current[selected]) * 0.28;
      if (Math.abs(next - current[selected]) < 0.003) return current;
      return current.map((value, index) => index === selected ? next : value);
    });
  }, [controller, hands, selected]);

  const hue = Math.round(176 + values[0] * 176);
  const activeValue = values[selected];
  const controllerAperture = controller ? normalizeApertureDistance(controller.pinchDistance) : activeValue;
  const fieldStyle = {
    "--field-hue": hue,
    "--field-density": values[1],
    "--field-motion": values[2],
    "--field-orbit": values[3],
  } as React.CSSProperties;

  return (
    <section className="aperture-experience" style={fieldStyle}>
      <div className="aperture-noise" />
      <aside className="aperture-properties">
        <p>SELECTOR HAND</p><h2>Choose a<br />property.</h2><span>Hold one hand over a row.</span>
        <div ref={propertyListRef} className="aperture-property-list">
          {PARAMETERS.map((parameter, index) => (
            <div key={parameter.id} className={`${selected === index ? "is-selected" : ""} ${hovered === index ? "is-hovered" : ""}`}>
              <i>{String(index + 1).padStart(2, "0")}</i><strong>{parameter.label}</strong><em>{Math.round(values[index] * 100)}</em>
              <span><b style={{ transform: `scaleX(${values[index]})` }} /></span>
              {hovered === index && selected !== index && <u style={{ transform: `scaleX(${selectionProgress})` }} />}
            </div>
          ))}
        </div>
      </aside>

      <div className="aperture-field" aria-label="Interactive coloured coherent-noise sphere">
        <canvas ref={visualizationRef} className="aperture-field__canvas" />
        <div className="aperture-field__readout"><span>COHERENT NOISE FIELD · LIVE MODEL</span><strong>{PARAMETERS[selected].label}</strong><em>{Math.round(activeValue * 100)}%</em></div>
      </div>

      <aside className={`aperture-controller ${controller ? "is-live" : ""}`}>
        <p>APERTURE HAND</p><h2>Shape the<br />value.</h2><span>Move thumb and index apart or together.</span>
        <div className="aperture-meter"><i><b style={{ transform: `scaleX(${controllerAperture})` }} /></i><div><span>0</span><strong>{Math.round(controllerAperture * 100)}</strong><span>100</span></div></div>
        <div className="aperture-gap"><i style={{ left: `${16 + controllerAperture * 27}%` }} /><b style={{ right: `${16 + controllerAperture * 27}%` }} /><span>{controller ? "LIVE THUMB–INDEX APERTURE" : "WAITING FOR SECOND HAND"}</span></div>
      </aside>

      <canvas ref={handCanvasRef} className="aperture-hand-layer" aria-hidden="true" />
      {selector && <div className={`aperture-selector-cursor ${hovered >= 0 ? "is-targeting" : ""}`} style={{ left: `${selector.x * 100}%`, top: `${selector.y * 100}%`, "--selector-progress": hovered >= 0 && hovered !== selected ? selectionProgress : 0 } as React.CSSProperties}><i /><span>SELECT</span></div>}
      <div className="aperture-zones"><span>SELECT</span><i /><span>ADJUST</span></div>
    </section>
  );
}
