"use client";
/* eslint-disable react-hooks/set-state-in-effect -- tracker frames drive the game state */

import { useEffect, useRef, useState } from "react";
import { HandPresenceLayer } from "./HandPresenceLayer";
import type { ExperienceProps } from "./types";

const COLUMNS = 24;
const ROWS = 12;
const CLUSTER_COUNT = 5;
const CLUSTER_ANCHORS = [[5, 2], [12, 3], [18, 6], [7, 8], [15, 9]] as const;
const CLUSTER_GRAB_MIN_REVEAL = 0.08;
const CLUSTER_GRAB_BASE_RADIUS = 92;
const CLUSTER_GRAB_REVEAL_RADIUS = 78;
const CLUSTER_GRAB_MAX_RADIUS = 178;

type NumberCell = {
  id: number;
  digit: number;
  row: number;
  column: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  phase: number;
  clusterId: number | null;
};
type NumberCluster = {
  id: number;
  cellIds: number[];
  digits: number[];
  offsets: { x: number; y: number }[];
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  phase: number;
  prominence: number;
  reveal: number;
  extracted: boolean;
  heldBy: number | null;
  feedingBin: number | null;
  feedStarted: number;
  feedScale: number;
  offsetX: number;
  offsetY: number;
  returning: boolean;
};
type CipherField = { cells: NumberCell[]; clusters: NumberCluster[] };

const gridX = (column: number) => 0.045 + column / (COLUMNS - 1) * 0.91;
const gridY = (row: number) => 0.19 + row / (ROWS - 1) * 0.57;
const emptyBins = () => Array.from({ length: CLUSTER_COUNT }, () => [] as number[]);

function randomFor(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ result >>> 15, result | 1);
    result ^= result + Math.imul(result ^ result >>> 7, result | 61);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function makeField(round: number): CipherField {
  const random = randomFor(49255 + round * 7919);
  const cells: NumberCell[] = Array.from({ length: COLUMNS * ROWS }, (_, id) => {
    const column = id % COLUMNS;
    const row = Math.floor(id / COLUMNS);
    return {
      id,
      digit: Math.floor(random() * 10),
      row,
      column,
      x: gridX(column),
      y: gridY(row),
      targetX: gridX(column),
      targetY: gridY(row),
      phase: random() * Math.PI * 2,
      clusterId: null,
    };
  });
  const clusters = CLUSTER_ANCHORS.map(([column, row], id) => {
    const memberCoordinates = [[column, row], [column + 1, row], [column, row + 1], [column + 1, row + 1]];
    const members = memberCoordinates.map(([memberColumn, memberRow]) => cells[memberRow * COLUMNS + memberColumn]);
    members.forEach((cell) => { cell.clusterId = id; });
    const x = members.reduce((sum, cell) => sum + cell.x, 0) / members.length;
    const y = members.reduce((sum, cell) => sum + cell.y, 0) / members.length;
    return {
      id,
      cellIds: members.map((cell) => cell.id),
      digits: members.map((cell) => cell.digit),
      offsets: members.map((cell) => ({ x: cell.x - x, y: cell.y - y })),
      x,
      y,
      homeX: x,
      homeY: y,
      phase: random() * Math.PI * 2,
      prominence: 0.82 + random() * 0.55,
      reveal: 0.025,
      extracted: false,
      heldBy: null,
      feedingBin: null,
      feedStarted: 0,
      feedScale: 1,
      offsetX: 0,
      offsetY: 0,
      returning: false,
    };
  });
  return { cells, clusters };
}

export function CipherGrid({ hands, resetVersion }: ExperienceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const binRowRef = useRef<HTMLDivElement>(null);
  const handsRef = useRef(hands);
  const fieldRef = useRef(makeField(0));
  const roundRef = useRef(0);
  const assignmentsRef = useRef(emptyBins());
  const armedHandsRef = useRef(new Set<number>());
  const grabHandsRef = useRef(new Set<number>());
  const hoveredBinsRef = useRef<number[]>([]);
  const completeAtRef = useRef(0);
  const [round, setRound] = useState(0);
  const [bins, setBins] = useState<number[][]>(emptyBins);
  const [hoveredBins, setHoveredBins] = useState<number[]>([]);

  useEffect(() => { handsRef.current = hands; }, [hands]);
  useEffect(() => {
    roundRef.current = 0;
    fieldRef.current = makeField(0);
    assignmentsRef.current = emptyBins();
    armedHandsRef.current.clear();
    grabHandsRef.current.clear();
    hoveredBinsRef.current = [];
    completeAtRef.current = 0;
    setRound(0);
    setBins(emptyBins());
    setHoveredBins([]);
  }, [resetVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let frame = 0;

    const binMouthAt = (screenX: number, screenY: number) => {
      const row = binRowRef.current;
      if (!row) return -1;
      return [...row.children].findIndex((slot) => {
        const bounds = slot.getBoundingClientRect();
        return screenX >= bounds.left + 12 && screenX <= bounds.right - 12 && screenY >= bounds.top - 8 && screenY <= bounds.top + 34;
      });
    };

    const approachingBinAt = (screenX: number, screenY: number) => {
      const row = binRowRef.current;
      if (!row) return -1;
      let nearest = -1;
      let nearestDistance = 115;
      [...row.children].forEach((slot, index) => {
        const bounds = slot.getBoundingClientRect();
        const dx = Math.max(bounds.left - screenX, 0, screenX - bounds.right);
        const dy = Math.max(bounds.top - screenY, 0, screenY - bounds.bottom);
        const distance = Math.hypot(dx, dy);
        if (distance < nearestDistance) {
          nearest = index;
          nearestDistance = distance;
        }
      });
      return nearest;
    };

    const extractCluster = (cluster: NumberCluster, now: number) => {
      const field = fieldRef.current;
      const memberIds = new Set(cluster.cellIds);
      const members = field.cells.filter((cell) => memberIds.has(cell.id));
      const centerX = members.reduce((sum, cell) => sum + cell.x, 0) / members.length;
      const centerY = members.reduce((sum, cell) => sum + cell.y, 0) / members.length;
      cluster.x = centerX;
      cluster.y = centerY;
      cluster.homeX = centerX;
      cluster.homeY = centerY;
      cluster.digits = members.map((cell) => cell.digit);
      cluster.offsets = members.map((cell) => ({ x: cell.x - centerX, y: cell.y - centerY }));
      cluster.extracted = true;
      cluster.feedingBin = null;
      cluster.feedScale = 1;
      cluster.returning = false;

      for (const rowNumber of new Set(members.map((cell) => cell.row))) {
        const rowCells = field.cells.filter((cell) => cell.row === rowNumber).sort((a, b) => a.targetX - b.targetX);
        const removed = rowCells.filter((cell) => memberIds.has(cell.id));
        const survivors = rowCells.filter((cell) => !memberIds.has(cell.id));
        survivors.forEach((cell, index) => {
          cell.column = index;
          cell.targetX = gridX(index);
        });
        removed.forEach((cell, index) => {
          const column = survivors.length + index;
          cell.clusterId = null;
          cell.column = column;
          cell.digit = Math.abs(Math.floor(now + cell.id * 17 + roundRef.current * 31)) % 10;
          cell.x = 1.035 + index * 0.045;
          cell.targetX = gridX(column);
        });
      }
    };

    const rematerializeCluster = (cluster: NumberCluster) => {
      const available = fieldRef.current.cells
        .filter((cell) => cell.clusterId === null)
        .sort((a, b) => Math.hypot(a.x - cluster.homeX, a.y - cluster.homeY) - Math.hypot(b.x - cluster.homeX, b.y - cluster.homeY))
        .slice(0, cluster.digits.length);
      available.forEach((cell, index) => {
        cell.clusterId = cluster.id;
        cell.digit = cluster.digits[index];
      });
      cluster.cellIds = available.map((cell) => cell.id);
      cluster.extracted = false;
      cluster.feedingBin = null;
      cluster.feedScale = 1;
      cluster.returning = false;
      cluster.reveal = 0.025;
    };

    const sendHome = (cluster: NumberCluster) => {
      cluster.heldBy = null;
      cluster.feedingBin = null;
      cluster.feedScale = 1;
      cluster.returning = true;
    };

    const startFeeding = (cluster: NumberCluster, bin: number, now: number) => {
      cluster.heldBy = null;
      cluster.returning = false;
      cluster.feedingBin = bin;
      cluster.feedStarted = now;
      cluster.feedScale = 1;
    };

    const finishFeeding = (cluster: NumberCluster, now: number) => {
      const bin = cluster.feedingBin;
      if (bin === null) return;
      assignmentsRef.current[bin].push(cluster.id);
      cluster.feedingBin = null;
      cluster.feedScale = 0;
      setBins(assignmentsRef.current.map((contents) => [...contents]));
      const storedCount = assignmentsRef.current.reduce((sum, contents) => sum + contents.length, 0);
      if (storedCount === CLUSTER_COUNT) completeAtRef.current = now + 2200;
    };

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(devicePixelRatio, 2);
      const pixelWidth = Math.round(rect.width * pixelRatio);
      const pixelHeight = Math.round(rect.height * pixelRatio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const width = rect.width;
      const height = rect.height;
      const allHands = handsRef.current;
      const stageRect = canvas.closest(".cipher-experience")?.getBoundingClientRect() ?? rect;
      const localHands = allHands.filter((hand) => hand.visible).map((hand) => ({
        ...hand,
        px: stageRect.left + hand.x * stageRect.width - rect.left,
        py: stageRect.top + hand.y * stageRect.height - rect.top,
      }));

      if (completeAtRef.current && now >= completeAtRef.current) {
        const nextRound = roundRef.current + 1;
        roundRef.current = nextRound;
        fieldRef.current = makeField(nextRound);
        assignmentsRef.current = emptyBins();
        armedHandsRef.current.clear();
        grabHandsRef.current.clear();
        hoveredBinsRef.current = [];
        completeAtRef.current = 0;
        setRound(nextRound);
        setBins(emptyBins());
        setHoveredBins([]);
      }

      const field = fieldRef.current;
      const assignedClusters = new Set(assignmentsRef.current.flat());
      for (const cell of field.cells) {
        cell.x += (cell.targetX - cell.x) * 0.1;
        cell.y += (cell.targetY - cell.y) * 0.1;
      }
      for (const cluster of field.clusters) {
        if (assignedClusters.has(cluster.id) || cluster.heldBy !== null || cluster.feedingBin !== null) continue;
        if (!cluster.extracted) {
          const members = field.cells.filter((cell) => cell.clusterId === cluster.id);
          if (members.length) {
            cluster.x = members.reduce((sum, cell) => sum + cell.x, 0) / members.length;
            cluster.y = members.reduce((sum, cell) => sum + cell.y, 0) / members.length;
          }
          let waveInfluence = 0;
          for (const hand of localHands) {
            const distanceToHand = Math.hypot(cluster.x * width - hand.px, cluster.y * height - hand.py);
            const proximity = Math.max(0, 1 - distanceToHand / 210);
            const wave = Math.min(1, hand.speed / 1.15);
            waveInfluence = Math.max(waveInfluence, proximity * (0.18 + wave * 1.05));
          }
          const restingReveal = 0.02;
          cluster.reveal += (Math.max(restingReveal, waveInfluence) - cluster.reveal) * (waveInfluence > cluster.reveal ? 0.17 : 0.038);
        } else if (cluster.returning) {
          cluster.x += (cluster.homeX - cluster.x) * 0.13;
          cluster.y += (cluster.homeY - cluster.y) * 0.13;
          if (Math.hypot(cluster.x - cluster.homeX, cluster.y - cluster.homeY) < 0.003) rematerializeCluster(cluster);
        }
      }

      const nextHoveredBins = new Set<number>();
      for (const cluster of field.clusters) {
        if (cluster.feedingBin === null) continue;
        nextHoveredBins.add(cluster.feedingBin);
        const slot = binRowRef.current?.children[cluster.feedingBin];
        if (!slot) continue;
        const bounds = slot.getBoundingClientRect();
        const progress = Math.min(1, (now - cluster.feedStarted) / 520);
        const eased = 1 - Math.pow(1 - progress, 3);
        const targetX = (bounds.left + bounds.width / 2 - rect.left) / width;
        const targetY = (bounds.bottom - rect.top) / height;
        cluster.x += (targetX - cluster.x) * (0.12 + eased * 0.18);
        cluster.y += (targetY - cluster.y) * (0.12 + eased * 0.22);
        cluster.feedScale = 1 - eased;
        if (progress >= 1) finishFeeding(cluster, now);
      }
      for (const hand of localHands) {
        const grabbing = hand.gesture === "fist" || hand.pinching;
        let held = field.clusters.find((cluster) => cluster.heldBy === hand.id);
        if (held && grabbing) {
          held.x += (hand.px / width + held.offsetX - held.x) * 0.48;
          held.y += (hand.py / height + held.offsetY - held.y) * 0.48;
          held.reveal += (1 - held.reveal) * 0.3;
        }
        if (held) {
          const clusterScreenX = rect.left + held.x * width;
          const clusterScreenY = rect.top + held.y * height;
          const exactBin = binMouthAt(clusterScreenX, clusterScreenY);
          if (exactBin >= 0) {
            startFeeding(held, exactBin, now);
            held = undefined;
          } else if (grabbing) {
            const candidateBin = approachingBinAt(clusterScreenX, clusterScreenY);
            if (candidateBin >= 0) nextHoveredBins.add(candidateBin);
          }
        }
        if (hand.gesture === "open" && !hand.pinching) {
          armedHandsRef.current.add(hand.id);
          grabHandsRef.current.delete(hand.id);
          if (held) sendHome(held);
          continue;
        }
        if (!grabbing) {
          grabHandsRef.current.delete(hand.id);
          continue;
        }
        grabHandsRef.current.add(hand.id);
        if (!armedHandsRef.current.has(hand.id) || held || completeAtRef.current) continue;
        let nearest: NumberCluster | undefined;
        let nearestDistance = Infinity;
        for (const cluster of field.clusters) {
          if (assignedClusters.has(cluster.id) || cluster.extracted || cluster.heldBy !== null || cluster.feedingBin !== null || cluster.reveal < CLUSTER_GRAB_MIN_REVEAL) continue;
          const dx = cluster.x * width - hand.px;
          const dy = cluster.y * height - hand.py;
          // The revealed group is two rows tall, so vertical reach is made
          // deliberately generous rather than using a small circular target.
          const distanceToCluster = Math.hypot(dx, dy * 0.72);
          const grabRadius = Math.min(
            CLUSTER_GRAB_MAX_RADIUS,
            CLUSTER_GRAB_BASE_RADIUS + cluster.reveal * CLUSTER_GRAB_REVEAL_RADIUS * cluster.prominence,
          );
          if (distanceToCluster <= grabRadius && distanceToCluster < nearestDistance) {
            nearest = cluster;
            nearestDistance = distanceToCluster;
          }
        }
        if (nearest) {
          armedHandsRef.current.delete(hand.id);
          extractCluster(nearest, now);
          nearest.heldBy = hand.id;
          nearest.offsetX = nearest.x - hand.px / width;
          nearest.offsetY = nearest.y - hand.py / height;
          nearest.reveal = 1;
        }
      }
      const nextHovered = [...nextHoveredBins].sort((a, b) => a - b);
      if (nextHovered.join(":") !== hoveredBinsRef.current.join(":")) {
        hoveredBinsRef.current = nextHovered;
        setHoveredBins(nextHovered);
      }

      for (const cluster of field.clusters) {
        if (cluster.heldBy === null) continue;
        const owner = allHands.find((hand) => hand.id === cluster.heldBy);
        if (!owner || (!owner.visible && now - owner.lastSeen > 420)) sendHome(cluster);
      }

      context.clearRect(0, 0, width, height);
      for (const cell of field.cells) {
        const baseX = cell.x * width;
        const baseY = cell.y * height;
        let offsetX = 0;
        let offsetY = 0;
        let proximity = 0;
        for (const hand of localHands) {
          const dx = baseX - hand.px;
          const dy = baseY - hand.py;
          const handDistance = Math.max(Math.hypot(dx, dy), 1);
          const influence = Math.max(0, 1 - handDistance / 150);
          proximity = Math.max(proximity, influence);
          offsetX += dx / handDistance * influence * 12;
          offsetY += dy / handDistance * influence * 12;
        }
        const cluster = cell.clusterId === null ? null : field.clusters[cell.clusterId];
        const revealScale = cluster && !cluster.extracted ? 1 + Math.pow(cluster.reveal, 0.72) * 3.15 * cluster.prominence : 1;
        const pulse = Math.sin(now * 0.0024 + cell.phase);
        const fontSize = (10 + proximity * 7 + pulse * 0.7) * revealScale;
        const flicker = 0.34 + ((cell.id * 17 + Math.floor(now / 110)) % 11) / 44;
        context.save();
        context.translate(baseX + offsetX, baseY + offsetY);
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = `${cluster && cluster.reveal > 0.25 ? 750 : 560} ${fontSize}px ui-monospace, monospace`;
        context.fillStyle = `rgba(159, 240, 246, ${flicker + proximity * 0.25})`;
        context.shadowColor = proximity > 0.35 || (cluster?.reveal ?? 0) > 0.35 ? "#64f6ff" : "transparent";
        context.shadowBlur = proximity * 12 + (cluster?.reveal ?? 0) * 13;
        context.fillText(String(cell.digit), 0, 0);
        context.restore();
      }

      for (const cluster of field.clusters) {
        if (!cluster.extracted || assignedClusters.has(cluster.id)) continue;
        const owner = cluster.heldBy;
        const hue = owner === null ? 186 : (owner * 67 + 174) % 360;
        const heldScale = (owner === null ? 1 : 1.14) * cluster.feedScale;
        const pulse = 1 + Math.sin(now * 0.003 + cluster.phase) * 0.035;
        context.save();
        context.translate(cluster.x * width, cluster.y * height);
        context.shadowColor = `hsl(${hue} 92% 65%)`;
        context.shadowBlur = owner === null ? 16 : 30;
        context.fillStyle = `hsla(${hue}, 96%, 86%, .98)`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        cluster.digits.forEach((digit, index) => {
          const offset = cluster.offsets[index];
          const fontSize = (24 + cluster.prominence * 5) * heldScale * pulse;
          context.font = `750 ${fontSize}px ui-monospace, monospace`;
          context.fillText(String(digit), offset.x * width * heldScale, offset.y * height * heldScale);
        });
        context.restore();
      }

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  const complete = bins.flat().length === CLUSTER_COUNT;

  return (
    <section className="cipher-experience">
      <div className="cipher-terminal">
        <canvas ref={canvasRef} />
        <div className="cipher-scanlines" />
        <header className="cipher-header"><strong>SIENA</strong><span>01 DRAG CIPHER</span><i>H/M</i></header>
        <div className="cipher-brief"><p>{complete ? "FIELD CLASSIFIED" : "FIND THE SIGNAL IN THE FIELD"}</p><span>{complete ? "Generating next field…" : "Sweep to reveal · pinch or close fist to extract · carry fully into any numbered bay"}</span></div>
        <div className="cipher-progress" ref={binRowRef}>
          {bins.map((contents, index) => <div aria-label={`Bin ${index + 1}: ${contents.length} of ${CLUSTER_COUNT}`} className={hoveredBins.includes(index) ? "is-drop-target" : ""} key={index}><span>{index + 1}</span><em className="cipher-bin-progress"><u style={{ transform: `scaleX(${contents.length / CLUSTER_COUNT})` }} /></em><b className="cipher-bin-lid"><i /><i /></b></div>)}
        </div>
        <div className="cipher-code">0x{String(137056 + round * 977).padStart(6, "0")} : 0x{String(32 + round * 17).padStart(6, "0")}</div>
      </div>
      <HandPresenceLayer hands={hands} variant="dark" />
    </section>
  );
}
