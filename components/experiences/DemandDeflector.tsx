"use client";
/* eslint-disable react-hooks/set-state-in-effect -- resetVersion deliberately restarts the experience */

import { useEffect, useRef, useState } from "react";
import type { ExperienceProps } from "./types";

type DemandKind = "teams" | "email" | "text" | "crsm";
type DemandState = "incoming" | "deflected" | "missed";
type Edge = "left" | "right" | "top" | "bottom";

type Demand = {
  id: number;
  kind: DemandKind;
  title: string;
  detail: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  opacity: number;
  state: DemandState;
};

type Impact = { x: number; y: number; born: number; hue: string };

const CRSM_REQUESTS = [
  "Please move the office fern two metres left",
  "Can someone count the blue mugs?",
  "Please choose a name for the third-floor printer",
  "Who keeps turning the meeting-room clock backwards?",
  "Could you confirm how many spoons we own?",
  "Can someone alphabetise the lost umbrellas?",
  "Please count the chairs facing north in Building C",
  "Who named the library printer Kevin?",
  "Can we borrow a skeleton from Anatomy until Thursday?",
  "Please confirm whether Seminar Room 4B echoes",
  "The campus ducks may need visitor passes",
  "Who booked the lecture theatre for miscellaneous fog?",
  "Please locate the ceremonial stapler",
  "Can someone measure the philosophy corridor?",
  "The quiet-floor sign is making too much noise",
  "Please check if the lab coats are facing the same way",
  "Does the old lecture theatre still have a piano?",
  "Can someone identify this unclaimed traffic cone?",
  "Please move one whiteboard marker to Anthropology",
  "Who is watering the plastic plant in reception?",
  "Can the observatory see the staff car park?",
];

const TEAMS_MESSAGES = [
  "Hi",
  "Quick question…",
  "Got a sec?",
  "Can we have a quick call?",
  "Thoughts?",
  "Any update on this?",
  "Just checking you saw this",
  "Can you send that again?",
  "Are you joining?",
  "Please react with a thumbs-up when read",
  "Looping you in for visibility",
  "Adding you here just in case",
  "Does anyone know who owns this?",
  "Can we move this meeting forward 15 minutes?",
  "I've added one small comment",
  "Sorry — wrong chat",
  "Following up on my follow-up",
];

const EMAIL_MESSAGES = [
  "Re: Re: Re: Re: Quick question",
  "Updated meeting agenda v7 FINAL",
  "Invitation: Optional working group",
  "You've been added to a mailing list",
  "Webinar recording now available",
  "Please review the attached minutes",
  "Reminder: Update your staff profile",
  "Calendar invitation updated",
  "Correction: Previous correction",
  "Attachment added this time",
  "Revised revised timetable attached",
];

const TEXT_MESSAGES = [
  "Are you around?",
  "Can you call me when you see this?",
  "Hi, is this still your number?",
  "Running five minutes late",
  "Where are you?",
  "Did you get my last message?",
  "Wrong number, sorry",
  "Please ignore my previous message",
  "Are you still on campus?",
  "Which building is this?",
  "Can you send me the room number?",
];

const DEMANDS: Array<{ kind: DemandKind; title: string; detail: string }> = [
  { kind: "teams", title: "TEAMS MESSAGE", detail: "" },
  { kind: "email", title: "NEW EMAIL", detail: "" },
  { kind: "crsm", title: "CRSM TICKET", detail: "" },
  { kind: "text", title: "TEXT MESSAGE", detail: "" },
  { kind: "teams", title: "TEAMS MESSAGE", detail: "" },
  { kind: "crsm", title: "CRSM TICKET", detail: "" },
  { kind: "email", title: "NEW EMAIL", detail: "" },
  { kind: "text", title: "TEXT MESSAGE", detail: "" },
];

const PALETTE: Record<DemandKind, { accent: string; dark: string; label: string }> = {
  teams: { accent: "#9d8cff", dark: "#32276b", label: "T" },
  email: { accent: "#6fc7ff", dark: "#174d6c", label: "@" },
  text: { accent: "#68e0a5", dark: "#14583a", label: "…" },
  crsm: { accent: "#ff8b63", dark: "#6d2e1f", label: "!" },
};

const EDGES: Edge[] = ["left", "right", "top", "bottom"];
const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));

function createDemand(id: number, edge = EDGES[id % EDGES.length], progress = 0): Demand {
  const template = DEMANDS[id % DEMANDS.length];
  const detail = template.kind === "crsm"
    ? CRSM_REQUESTS[Math.floor(Math.random() * CRSM_REQUESTS.length)]
    : template.kind === "teams"
      ? TEAMS_MESSAGES[Math.floor(Math.random() * TEAMS_MESSAGES.length)]
    : template.kind === "email"
      ? EMAIL_MESSAGES[Math.floor(Math.random() * EMAIL_MESSAGES.length)]
      : template.kind === "text"
        ? TEXT_MESSAGES[Math.floor(Math.random() * TEXT_MESSAGES.length)]
    : template.detail;
  const targetX = 0.43 + Math.random() * 0.16;
  const targetY = 0.4 + Math.random() * 0.22;
  let x = targetX;
  let y = targetY;
  if (edge === "left") { x = -0.16; y = 0.18 + Math.random() * 0.66; }
  if (edge === "right") { x = 1.16; y = 0.5 + Math.random() * 0.3; }
  if (edge === "top") { x = 0.24 + Math.random() * 0.42; y = -0.13; }
  if (edge === "bottom") { x = 0.2 + Math.random() * 0.65; y = 1.14; }
  const dx = targetX - x;
  const dy = targetY - y;
  const distance = Math.max(Math.hypot(dx, dy), 0.01);
  const speed = 0.085 + Math.random() * 0.035;
  return {
    id,
    ...template,
    detail,
    x: x + dx * progress,
    y: y + dy * progress,
    targetX,
    targetY,
    vx: (dx / distance) * speed,
    vy: (dy / distance) * speed,
    angle: (Math.random() - 0.5) * 0.16,
    spin: (Math.random() - 0.5) * 0.08,
    opacity: 1,
    state: "incoming",
  };
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function wrapCardText(context: CanvasRenderingContext2D, text: string, x: number, y: number, maximumWidth: number, lineHeight: number, maximumLines = 3) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maximumWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, maximumLines).forEach((value, index) => context.fillText(value, x, y + index * lineHeight));
}

export function DemandDeflector({ hands, resetVersion }: ExperienceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef(hands);
  const demandsRef = useRef<Demand[]>([]);
  const impactsRef = useRef<Impact[]>([]);
  const nextIdRef = useRef(0);
  const nextSpawnRef = useRef(0);
  const [deflected, setDeflected] = useState(0);
  const [missed, setMissed] = useState(0);

  useEffect(() => { handsRef.current = hands; }, [hands]);
  useEffect(() => {
    nextIdRef.current = 4;
    demandsRef.current = [
      createDemand(0, "left", 0.55),
      createDemand(1, "right", 0.36),
      createDemand(2, "top", 0.24),
      createDemand(3, "bottom", 0.08),
    ];
    impactsRef.current = [];
    nextSpawnRef.current = performance.now() + 1150;
    setDeflected(0);
    setMissed(0);
  }, [resetVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    let previous = performance.now();

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(rect.width * ratio) || canvas.height !== Math.round(rect.height * ratio)) {
        canvas.width = Math.round(rect.width * ratio);
        canvas.height = Math.round(rect.height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const width = rect.width;
      const height = rect.height;
      const dt = Math.min((now - previous) / 1000, 0.04);
      previous = now;

      if (now >= nextSpawnRef.current && demandsRef.current.length < 8) {
        demandsRef.current.push(createDemand(nextIdRef.current++));
        nextSpawnRef.current = now + 1050 + Math.random() * 650;
      }

      const background = context.createLinearGradient(0, 0, width, height);
      background.addColorStop(0, "#13232d");
      background.addColorStop(0.5, "#091118");
      background.addColorStop(1, "#05070a");
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);

      context.save();
      context.strokeStyle = "rgba(132,220,231,.09)";
      context.lineWidth = 1;
      for (let x = 0; x < width; x += 54) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke(); }
      for (let y = 0; y < height; y += 54) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }
      context.setLineDash([8, 10]);
      context.strokeStyle = "rgba(127,245,223,.18)";
      context.beginPath();
      context.arc(width * 0.51, height * 0.5, Math.min(width, height) * 0.17, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = "rgba(201,255,246,.28)";
      context.textAlign = "center";
      context.font = "700 8px ui-monospace, monospace";
      context.fillText("DO NOT LET WORK THROUGH", width * 0.51, height * 0.5 + 4);
      context.restore();

      const liveHands = handsRef.current.filter((hand) => hand.visible);
      for (const demand of demandsRef.current) {
        if (demand.state === "incoming") {
          demand.x += demand.vx * dt;
          demand.y += demand.vy * dt;
          demand.angle += demand.spin * dt;
          const hit = liveHands.find((hand) => {
            const dx = hand.x * width - demand.x * width;
            const dy = hand.y * height - demand.y * height;
            const collisionWidth = clamp(width * 0.2, 190, 260);
            const collisionHeight = collisionWidth * 0.56;
            return Math.abs(dx) < collisionWidth / 2 + 72 && Math.abs(dy) < collisionHeight / 2 + 58;
          });
          if (hit) {
            const radialX = demand.x - hit.x;
            const radialY = demand.y - hit.y;
            const radialDistance = Math.max(Math.hypot(radialX, radialY), 0.025);
            const moving = hit.speed > 0.055;
            demand.state = "deflected";
            demand.vx = moving ? hit.velocityX * 0.72 + (radialX / radialDistance) * 0.24 : (radialX / radialDistance) * 0.52;
            demand.vy = moving ? hit.velocityY * 0.72 + (radialY / radialDistance) * 0.24 : (radialY / radialDistance) * 0.52;
            demand.spin = (Math.random() - 0.5) * 4.2 + hit.velocityX * 1.1;
            impactsRef.current.push({ x: hit.x, y: hit.y, born: now, hue: PALETTE[demand.kind].accent });
            setDeflected((value) => value + 1);
          } else if (Math.hypot(demand.x - demand.targetX, demand.y - demand.targetY) < 0.035) {
            demand.state = "missed";
            impactsRef.current.push({ x: demand.x, y: demand.y, born: now, hue: "#ff6262" });
            setMissed((value) => value + 1);
          }
        } else if (demand.state === "deflected") {
          demand.x += demand.vx * dt;
          demand.y += demand.vy * dt;
          demand.angle += demand.spin * dt;
          demand.opacity -= dt * 0.68;
        } else {
          demand.angle += demand.spin * dt;
          demand.opacity -= dt * 1.8;
        }
      }

      demandsRef.current = demandsRef.current.filter((demand) => demand.opacity > 0 && demand.x > -0.4 && demand.x < 1.4 && demand.y > -0.5 && demand.y < 1.5);

      for (const demand of demandsRef.current) {
        const palette = PALETTE[demand.kind];
        const cardWidth = clamp(width * 0.2, 190, 260);
        const cardHeight = cardWidth * 0.56;
        const x = demand.x * width;
        const y = demand.y * height;
        context.save();
        context.globalAlpha = clamp(demand.opacity, 0, 1);
        context.translate(x, y);
        context.rotate(demand.angle);
        context.shadowColor = demand.state === "missed" ? "rgba(255,76,76,.8)" : palette.accent;
        context.shadowBlur = demand.state === "incoming" ? 18 : 34;
        context.shadowOffsetY = 8;
        const cardGradient = context.createLinearGradient(-cardWidth / 2, -cardHeight / 2, cardWidth / 2, cardHeight / 2);
        cardGradient.addColorStop(0, palette.accent);
        cardGradient.addColorStop(1, palette.dark);
        context.fillStyle = cardGradient;
        roundedRect(context, -cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 13);
        context.fill();
        context.shadowColor = "transparent";
        context.strokeStyle = demand.state === "missed" ? "#ff6f6f" : "rgba(255,255,255,.56)";
        context.lineWidth = 1.5;
        context.stroke();
        context.textAlign = "left";
        context.textBaseline = "alphabetic";
        context.fillStyle = "rgba(255,255,255,.96)";
        context.font = "900 22px ui-monospace, monospace";
        context.fillText(demand.title, -cardWidth / 2 + 14, -cardHeight / 2 + 28, cardWidth - 28);
        context.fillStyle = "rgba(255,255,255,.92)";
        context.font = "750 19px \"Helvetica Neue\", Arial, sans-serif";
        wrapCardText(context, demand.detail, -cardWidth / 2 + 14, -cardHeight / 2 + 60, cardWidth - 28, 24, 3);
        context.restore();
      }

      impactsRef.current = impactsRef.current.filter((impact) => now - impact.born < 650);
      for (const impact of impactsRef.current) {
        const progress = (now - impact.born) / 650;
        context.beginPath();
        context.arc(impact.x * width, impact.y * height, 38 + progress * 105, 0, Math.PI * 2);
        context.strokeStyle = `${impact.hue}${Math.round((1 - progress) * 210).toString(16).padStart(2, "0")}`;
        context.lineWidth = 5 * (1 - progress) + 1;
        context.stroke();
      }

      for (const hand of liveHands) {
        const x = hand.x * width;
        const y = hand.y * height;
        const pulse = 4 + Math.sin(now / 170 + hand.id) * 3;
        const shield = context.createRadialGradient(x, y, 8, x, y, 86 + pulse);
        shield.addColorStop(0, "rgba(115,245,224,.32)");
        shield.addColorStop(0.58, "rgba(85,217,189,.12)");
        shield.addColorStop(1, "rgba(85,217,189,0)");
        context.fillStyle = shield;
        context.beginPath();
        context.arc(x, y, 90 + pulse, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "rgba(158,255,238,.9)";
        context.lineWidth = 2;
        context.setLineDash([7, 7]);
        context.beginPath();
        context.arc(x, y, 72 + pulse, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = "#effffa";
        context.beginPath();
        context.arc(x, y, 8, 0, Math.PI * 2);
        context.fill();
        context.font = "700 8px ui-monospace, monospace";
        context.fillStyle = "rgba(213,255,247,.88)";
        context.textAlign = "center";
        context.fillText(`DEFLECTOR H${String(hand.id).padStart(2, "0")}`, x, y + 104);
      }

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  const activeHands = hands.filter((hand) => hand.visible).length;
  return (
    <section className="deflector-experience">
      <canvas ref={canvasRef} />
      <div className="deflector-title"><p>WORKLOAD INTERCEPTION FIELD</p><h2>Demand<br />Deflector</h2><span>Work enters from every edge. Get in its way.</span></div>
      <div className="deflector-status">
        <div><span>DEFLECTED</span><strong>{String(deflected).padStart(2, "0")}</strong></div>
        <div><span>GOT THROUGH</span><strong>{String(missed).padStart(2, "0")}</strong></div>
        <div className={activeHands ? "is-active" : ""}><span>DEFLECTORS</span><strong>{activeHands || "—"}</strong></div>
      </div>
      {!activeHands && <div className="deflector-waiting"><i /><span>Move any hand into view</span><strong>No gesture required</strong></div>}
    </section>
  );
}
