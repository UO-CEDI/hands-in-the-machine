"use client";
/* eslint-disable react-hooks/set-state-in-effect -- resetVersion deliberately restarts the game */

import { useEffect, useRef, useState } from "react";
import type { ExperienceProps } from "./types";

type Ball = { x: number; y: number; vx: number; vy: number; pauseUntil: number; serveDirection: 1 | -1 };
type Votes = { leftUp: number; leftDown: number; rightUp: number; rightDown: number };

const PADDLE_X = 0.065;
const PADDLE_HALF_HEIGHT = 0.12;
const PADDLE_HALF_WIDTH = 0.011;
const MAX_PADDLE_SPEED = 1.17;

const randomServeDirection = (): 1 | -1 => Math.random() > 0.5 ? 1 : -1;

const makeBall = (direction: 1 | -1 = randomServeDirection()): Ball => ({
  x: 0.5,
  y: 0.5,
  vx: direction * 0.27,
  vy: (Math.random() - 0.5) * 0.24,
  pauseUntil: 0,
  serveDirection: direction,
});

const getVotes = (hands: ExperienceProps["hands"]): Votes => {
  const votes = { leftUp: 0, leftDown: 0, rightUp: 0, rightDown: 0 };
  for (const hand of hands) {
    if (!hand.visible) continue;
    if (hand.x < 0.5) {
      if (hand.y < 0.5) votes.leftUp += 1;
      else votes.leftDown += 1;
    } else if (hand.y < 0.5) votes.rightUp += 1;
    else votes.rightDown += 1;
  }
  return votes;
};

const paddleTarget = (up: number, down: number) => {
  const total = up + down;
  if (!total) return 0.5;
  const availableTravel = 1 - PADDLE_HALF_HEIGHT * 2;
  return PADDLE_HALF_HEIGHT + (down / total) * availableTravel;
};

const moveToward = (position: number, target: number, dt: number) => {
  const distance = target - position;
  const maximumStep = MAX_PADDLE_SPEED * dt;
  return Math.abs(distance) <= maximumStep
    ? target
    : position + Math.sign(distance) * maximumStep;
};

export function CollectivePong({ hands, resetVersion }: ExperienceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef(hands);
  const ballRef = useRef<Ball>(makeBall());
  const paddlesRef = useRef({ left: 0.5, right: 0.5 });
  const scoresRef = useRef({ left: 0, right: 0 });
  const [scores, setScores] = useState({ left: 0, right: 0 });

  useEffect(() => { handsRef.current = hands; }, [hands]);
  useEffect(() => {
    ballRef.current = makeBall();
    paddlesRef.current = { left: 0.5, right: 0.5 };
    scoresRef.current = { left: 0, right: 0 };
    setScores({ left: 0, right: 0 });
  }, [resetVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    let previous = performance.now();

    const draw = (now: number) => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(bounds.width * ratio) || canvas.height !== Math.round(bounds.height * ratio)) {
        canvas.width = Math.round(bounds.width * ratio);
        canvas.height = Math.round(bounds.height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const width = bounds.width;
      const height = bounds.height;
      const dt = Math.min((now - previous) / 1000, 0.04);
      previous = now;
      const votes = getVotes(handsRef.current);
      const paddles = paddlesRef.current;
      paddles.left = moveToward(paddles.left, paddleTarget(votes.leftUp, votes.leftDown), dt);
      paddles.right = moveToward(paddles.right, paddleTarget(votes.rightUp, votes.rightDown), dt);

      let ball = ballRef.current;
      if (ball.pauseUntil > 0 && now >= ball.pauseUntil) {
        ball = makeBall(ball.serveDirection);
        ballRef.current = ball;
      }
      if (ball.pauseUntil === 0) {
        const previousX = ball.x;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        if (ball.y < 0.025) { ball.y = 0.025; ball.vy = Math.abs(ball.vy); }
        if (ball.y > 0.975) { ball.y = 0.975; ball.vy = -Math.abs(ball.vy); }
        const ballRadiusX = 13 / width;
        const ballRadiusY = 13 / height;
        if (ball.vx < 0 && previousX > PADDLE_X && ball.x <= PADDLE_X + PADDLE_HALF_WIDTH + ballRadiusX && Math.abs(ball.y - paddles.left) <= PADDLE_HALF_HEIGHT + ballRadiusY) {
          const offset = (ball.y - paddles.left) / PADDLE_HALF_HEIGHT;
          ball.x = PADDLE_X + PADDLE_HALF_WIDTH + ballRadiusX;
          ball.vx = Math.min(0.48, Math.abs(ball.vx) * 1.025);
          ball.vy = Math.max(-0.55, Math.min(0.55, ball.vy + offset * 0.24));
        }
        const rightX = 1 - PADDLE_X;
        if (ball.vx > 0 && previousX < rightX && ball.x >= rightX - PADDLE_HALF_WIDTH - ballRadiusX && Math.abs(ball.y - paddles.right) <= PADDLE_HALF_HEIGHT + ballRadiusY) {
          const offset = (ball.y - paddles.right) / PADDLE_HALF_HEIGHT;
          ball.x = rightX - PADDLE_HALF_WIDTH - ballRadiusX;
          ball.vx = -Math.min(0.48, Math.abs(ball.vx) * 1.025);
          ball.vy = Math.max(-0.55, Math.min(0.55, ball.vy + offset * 0.24));
        }
        if (ball.x < -0.04) {
          scoresRef.current.right += 1;
          setScores({ ...scoresRef.current });
          ball.pauseUntil = now + 720;
          ball.serveDirection = randomServeDirection();
        } else if (ball.x > 1.04) {
          scoresRef.current.left += 1;
          setScores({ ...scoresRef.current });
          ball.pauseUntil = now + 720;
          ball.serveDirection = randomServeDirection();
        }
      }

      context.clearRect(0, 0, width, height);
      const background = context.createLinearGradient(0, 0, width, height);
      background.addColorStop(0, "#081211");
      background.addColorStop(0.5, "#071011");
      background.addColorStop(1, "#0b1015");
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
      context.fillStyle = "rgba(61,210,159,.075)";
      context.fillRect(0, 0, width, height / 2);
      context.fillStyle = "rgba(255,93,77,.07)";
      context.fillRect(0, height / 2, width, height / 2);

      context.strokeStyle = "rgba(244,241,232,.4)";
      context.lineWidth = 2;
      context.setLineDash([8, 10]);
      context.beginPath(); context.moveTo(width / 2, 0); context.lineTo(width / 2, height); context.stroke();
      context.beginPath(); context.moveTo(0, height / 2); context.lineTo(width, height / 2); context.stroke();
      context.setLineDash([]);

      const drawZone = (x: number, y: number, direction: "up" | "down", count: number, colour: string) => {
        context.textAlign = "center";
        context.textBaseline = "alphabetic";
        context.fillStyle = colour;
        context.font = `900 ${Math.max(36, Math.min(64, width * 0.046))}px ui-monospace, monospace`;
        context.fillText(`${direction === "up" ? "↑" : "↓"} ${String(count).padStart(2, "0")}`, x, y + 22);
      };
      drawZone(width * 0.28, height * 0.25, "up", votes.leftUp, "rgba(104,235,185,.52)");
      drawZone(width * 0.28, height * 0.75, "down", votes.leftDown, "rgba(255,117,94,.48)");
      drawZone(width * 0.72, height * 0.25, "up", votes.rightUp, "rgba(104,235,185,.52)");
      drawZone(width * 0.72, height * 0.75, "down", votes.rightDown, "rgba(255,117,94,.48)");

      const paddleWidth = Math.max(16, width * PADDLE_HALF_WIDTH * 2);
      const paddleHeight = height * PADDLE_HALF_HEIGHT * 2;
      const drawPaddle = (x: number, y: number, up: number, down: number) => {
        const glow = up === down ? "rgba(244,241,232,.8)" : up > down ? "#68ebb9" : "#ff755e";
        context.shadowColor = glow;
        context.shadowBlur = 26;
        context.fillStyle = glow;
        context.beginPath();
        context.roundRect(x - paddleWidth / 2, y * height - paddleHeight / 2, paddleWidth, paddleHeight, paddleWidth / 2);
        context.fill();
        context.shadowColor = "transparent";
      };
      drawPaddle(PADDLE_X * width, paddles.left, votes.leftUp, votes.leftDown);
      drawPaddle((1 - PADDLE_X) * width, paddles.right, votes.rightUp, votes.rightDown);

      if (ball.pauseUntil === 0) {
        const ballX = ball.x * width;
        const ballY = ball.y * height;
        context.strokeStyle = "rgba(255,255,255,.18)";
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(ballX, ballY);
        context.lineTo(ballX - ball.vx * 115, ballY - ball.vy * 115);
        context.stroke();
        context.shadowColor = "#fff";
        context.shadowBlur = 24;
        context.fillStyle = "#fff";
        context.beginPath(); context.arc(ballX, ballY, 13, 0, Math.PI * 2); context.fill();
        context.shadowColor = "transparent";
      }

      for (const hand of handsRef.current.filter((value) => value.visible)) {
        const x = hand.x * width;
        const y = hand.y * height;
        const isUp = hand.y < 0.5;
        const colour = isUp ? "#68ebb9" : "#ff755e";
        context.shadowColor = colour;
        context.shadowBlur = 22;
        context.strokeStyle = colour;
        context.lineWidth = 4;
        context.beginPath(); context.arc(x, y, 31, 0, Math.PI * 2); context.stroke();
        context.shadowColor = "transparent";
        context.fillStyle = "rgba(4,8,9,.76)";
        context.beginPath(); context.arc(x, y, 25, 0, Math.PI * 2); context.fill();
        context.fillStyle = colour;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = "900 11px ui-monospace, monospace";
        context.fillText(isUp ? "UP" : "DOWN", x, y);
      }

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="pong-experience">
      <canvas ref={canvasRef} />
      <div className="pong-score" aria-label={`Left ${scores.left}, right ${scores.right}`}><span>LEFT</span><strong>{String(scores.left).padStart(2, "0")} <i>:</i> {String(scores.right).padStart(2, "0")}</strong><span>RIGHT</span></div>
    </section>
  );
}
