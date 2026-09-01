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

export function ApertureLab({ hands, resetVersion }: ExperienceProps) {
  const [selected, setSelected] = useState(0);
  const [values, setValues] = useState<number[]>(INITIAL_VALUES);
  const [hovered, setHovered] = useState(-1);
  const [selectionProgress, setSelectionProgress] = useState(0);
  const selectionRef = useRef({ index: -1, since: 0 });
  const experienceRef = useRef<HTMLElement>(null);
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
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return;

    const vertexSource = `
      attribute vec2 aPosition;
      void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
    `;
    const fragmentSource = `
      precision highp float;
      uniform vec2 uResolution;
      uniform float uTime;
      uniform float uColour;
      uniform float uDensity;
      uniform float uMotion;
      uniform float uOrbit;

      float hash(vec2 point) {
        return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 point) {
        vec2 cell = floor(point);
        vec2 local = fract(point);
        local = local * local * (3.0 - 2.0 * local);
        return mix(
          mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x),
          mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), local.x),
          local.y
        );
      }

      float fbm(vec2 point) {
        float value = 0.0;
        float amplitude = 0.52;
        mat2 rotation = mat2(0.8, -0.6, 0.6, 0.8);
        for (int octave = 0; octave < 6; octave++) {
          value += amplitude * noise(point);
          point = rotation * point * 2.03 + vec2(8.3, 2.7);
          amplitude *= 0.5;
        }
        return value;
      }

      vec3 palette(float value) {
        vec3 base = vec3(0.48, 0.5, 0.54);
        vec3 amplitude = vec3(0.46, 0.42, 0.5);
        vec3 frequency = vec3(1.0, 1.0, 1.0);
        vec3 phase = vec3(uColour + 0.02, uColour + 0.24, uColour + 0.52);
        return base + amplitude * cos(6.28318 * (frequency * value + phase));
      }

      void main() {
        vec2 pixel = gl_FragCoord.xy;
        vec2 point = (pixel * 2.0 - uResolution) / min(uResolution.x, uResolution.y);
        float radius = length(point);
        float angle = atan(point.y, point.x);
        float time = uTime * (0.12 + uMotion * 1.4);

        angle += uOrbit * (1.05 / (0.24 + radius) + 0.5) + sin(time * 0.22) * uOrbit * 0.35;
        vec2 curled = vec2(cos(angle), sin(angle)) * radius;
        vec2 drift = vec2(time * 0.17, -time * 0.11);
        float first = fbm(curled * (1.25 + uDensity * 1.2) + drift);
        float second = fbm(curled * (2.1 + uDensity * 1.7) - drift * 0.72 + vec2(first * 2.1, first * -1.5));
        vec2 warped = curled + vec2(first - 0.5, second - 0.5) * (0.65 + uOrbit * 1.15);
        float fluid = fbm(warped * (2.0 + uDensity * 2.1) + vec2(second, first) * 1.7 + drift * 0.34);
        float ridge = pow(1.0 - abs(fluid * 2.0 - 1.0), 2.4 - uDensity * 1.25);
        float filament = pow(max(0.0, sin((fluid + second * 0.62) * 17.0 + time * 0.7)), 5.0);
        float body = smoothstep(0.24 - uDensity * 0.12, 0.92, ridge + filament * 0.58);
        float pulse = 0.86 + sin(time * 0.55 + radius * 5.0) * (0.04 + uMotion * 0.1);

        vec3 colour = palette(fluid + second * 0.32 + radius * 0.12);
        vec3 highlight = palette(fluid + 0.22) * (filament * (0.7 + uDensity * 0.8));
        float glow = exp(-radius * (0.72 + (1.0 - uDensity) * 0.42));
        vec3 background = vec3(0.012, 0.018, 0.032) + palette(first) * 0.035;
        vec3 finalColour = background + colour * body * pulse * (0.52 + uDensity * 0.8) + highlight;
        finalColour += colour * glow * (0.07 + uDensity * 0.12);
        finalColour *= 0.82 + smoothstep(1.7, 0.12, radius) * 0.34;
        gl_FragColor = vec4(finalColour, 1.0);
      }
    `;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertex || !fragment) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {
      resolution: gl.getUniformLocation(program, "uResolution"),
      time: gl.getUniformLocation(program, "uTime"),
      colour: gl.getUniformLocation(program, "uColour"),
      density: gl.getUniformLocation(program, "uDensity"),
      motion: gl.getUniformLocation(program, "uMotion"),
      orbit: gl.getUniformLocation(program, "uOrbit"),
    };

    let frame = 0;
    let previous = performance.now();
    let phase = 0;
    const draw = (now: number) => {
      const bounds = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.round(bounds.width * scale);
      const height = Math.round(bounds.height * scale);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const [colour, density, motion, orbit] = valuesRef.current;
      phase += Math.min(now - previous, 40) * 0.001;
      previous = now;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.resolution, width, height);
      gl.uniform1f(uniforms.time, phase);
      gl.uniform1f(uniforms.colour, colour);
      gl.uniform1f(uniforms.density, density);
      gl.uniform1f(uniforms.motion, motion);
      gl.uniform1f(uniforms.orbit, orbit);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    };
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
    const experienceBounds = experienceRef.current?.getBoundingClientRect();
    const cursorY = selector && experienceBounds
      ? experienceBounds.top + selector.y * experienceBounds.height
      : -1;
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
    <section ref={experienceRef} className="aperture-experience" style={fieldStyle}>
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

      <div className="aperture-field" aria-label="Interactive luminous fluid field">
        <canvas ref={visualizationRef} className="aperture-field__canvas" />
        <div className="aperture-field__readout"><span>LUMINOUS FLUID FIELD · LIVE MODEL</span><strong>{PARAMETERS[selected].label}</strong><em>{Math.round(activeValue * 100)}%</em></div>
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
