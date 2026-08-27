"use client";

import { useEffect, useRef, useState } from "react";
import { Map as MapLibreMap } from "maplibre-gl";
import { HandPresenceLayer } from "./HandPresenceLayer";
import type { ExperienceProps } from "./types";

const MAP_CENTER: [number, number] = [174.7756, -41.2866];
const PAIR_ACQUIRE_MS = 350;
const shortestAngleDelta = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function MapNavigator({ hands, resetVersion }: ExperienceProps) {
  const mapHostRef = useRef<HTMLDivElement>(null);
  const fallbackPlaneRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const handsRef = useRef(hands);
  const resetRef = useRef(resetVersion);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => { handsRef.current = hands; }, [hands]);
  useEffect(() => { resetRef.current = resetVersion; }, [resetVersion]);

  useEffect(() => {
    const host = mapHostRef.current;
    if (!host) return;
    const map = new MapLibreMap({
      container: host,
      style: {
        version: 8,
        sources: {
          openstreetmap: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            minzoom: 0,
            maxzoom: 19,
            attribution: "© OpenStreetMap contributors",
          },
        },
        layers: [{ id: "openstreetmap", type: "raster", source: "openstreetmap" }],
      },
      center: MAP_CENTER,
      zoom: 13,
      bearing: 0,
      pitch: 0,
      interactive: false,
      attributionControl: false,
      canvasContextAttributes: { antialias: true },
    });
    mapRef.current = map;
    map.once("load", () => setMapReady(true));
    return () => {
      mapRef.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    let priorReset = resetRef.current;
    let fallbackX = 0;
    let fallbackY = 0;
    let fallbackZoom = 1;
    let twoStart: { distance: number; angle: number; zoom: number; bearing: number; fallbackZoom: number } | null = null;
    let twoPrevious: { x: number; y: number } | null = null;
    let onePrevious: { id: number; x: number; y: number } | null = null;
    let activePair: [number, number] | null = null;
    let candidatePair = "";
    let candidateSince = 0;

    const update = () => {
      const map = mapRef.current;
      if (priorReset !== resetRef.current) {
        priorReset = resetRef.current;
        map?.jumpTo({ center: MAP_CENTER, zoom: 13, bearing: 0 });
        fallbackX = 0; fallbackY = 0; fallbackZoom = 1;
        activePair = null; candidatePair = ""; candidateSince = 0;
        twoStart = null; twoPrevious = null; onePrevious = null;
      }
      const eligible = handsRef.current
        .filter((hand) => hand.visible && (hand.gesture === "fist" || hand.pinching))
        .sort((a, b) => a.id - b.id);
      let grabbed = activePair
        ? activePair.map((id) => eligible.find((hand) => hand.id === id)).filter((hand) => hand !== undefined)
        : [];

      if (activePair && grabbed.length !== 2) {
        activePair = null;
        grabbed = [];
        candidatePair = "";
        candidateSince = 0;
      }
      if (!activePair && eligible.length >= 2) {
        const nextPair: [number, number] = [eligible[0].id, eligible[1].id];
        const nextKey = nextPair.join(":");
        const now = performance.now();
        if (candidatePair !== nextKey) {
          candidatePair = nextKey;
          candidateSince = now;
        } else if (now - candidateSince >= PAIR_ACQUIRE_MS) {
          activePair = nextPair;
          grabbed = [eligible[0], eligible[1]];
        }
      } else if (!activePair) {
        candidatePair = "";
        candidateSince = 0;
      }

      if (grabbed.length === 2) {
        onePrevious = null;
        const [a, b] = grabbed;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (!twoStart) {
          twoStart = {
            distance,
            angle,
            zoom: map?.getZoom() ?? 13,
            bearing: map?.getBearing() ?? 0,
            fallbackZoom,
          };
          twoPrevious = midpoint;
        }
        if (twoPrevious) {
          const dx = midpoint.x - twoPrevious.x;
          const dy = midpoint.y - twoPrevious.y;
          map?.panBy([-dx * window.innerWidth * 1.15, -dy * window.innerHeight * 1.15], { duration: 0 });
          fallbackX += dx * window.innerWidth;
          fallbackY += dy * window.innerHeight;
        }
        twoPrevious = midpoint;
        const ratio = distance / Math.max(twoStart.distance, 0.03);
        const zoom = Math.max(3, Math.min(19, twoStart.zoom + Math.log2(ratio) * 2.2));
        const angleDelta = shortestAngleDelta(angle - twoStart.angle);
        const bearing = twoStart.bearing + angleDelta * (180 / Math.PI);
        if (map) {
          const canvas = map.getCanvas();
          const anchor = map.unproject([midpoint.x * canvas.clientWidth, midpoint.y * canvas.clientHeight]);
          map.easeTo({ zoom, bearing, around: anchor, duration: 0 });
        }
        fallbackZoom = Math.max(0.65, Math.min(2.4, twoStart.fallbackZoom * ratio));
        if (fallbackPlaneRef.current) {
          fallbackPlaneRef.current.style.transformOrigin = `${midpoint.x * 100}% ${midpoint.y * 100}%`;
        }
      } else {
        twoStart = null;
        twoPrevious = null;
        const hand = eligible[0];
        if (hand) {
          if (onePrevious?.id === hand.id) {
            const dx = hand.x - onePrevious.x;
            const dy = hand.y - onePrevious.y;
            const canvas = map?.getCanvas();
            const width = canvas?.clientWidth ?? window.innerWidth;
            const height = canvas?.clientHeight ?? window.innerHeight;
            map?.panBy([-dx * width * 1.15, -dy * height * 1.15], { duration: 0 });
            fallbackX += dx * width;
            fallbackY += dy * height;
          }
          onePrevious = { id: hand.id, x: hand.x, y: hand.y };
        } else {
          onePrevious = null;
        }
      }
      if (fallbackPlaneRef.current) {
        fallbackPlaneRef.current.style.transform = `translate(${fallbackX}px, ${fallbackY}px) scale(${fallbackZoom})`;
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="map-experience">
      <div className="map-fallback">
        <div ref={fallbackPlaneRef} className="map-fallback__plane">
          {Array.from({ length: 14 }, (_, index) => <i key={index} style={{ "--road": index } as React.CSSProperties} />)}
          <b className="map-water" /><span className="map-label map-label--city">WELLINGTON</span><span className="map-label map-label--harbour">TE WHANGANUI-A-TARA</span>
        </div>
      </div>
      <div ref={mapHostRef} className={`maplibre-map ${mapReady ? "is-live" : ""}`} />
      <HandPresenceLayer hands={hands} variant="light" emphasis />
      <div className="map-copy"><p>GESTURE MAP · OPENSTREETMAP</p><h2>Move through the city</h2><span>Pinch or fist to pan · Two zoom and rotate</span></div>
      <a className="map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      <div className="map-location"><i /> WELLINGTON<br />AOTEAROA NEW ZEALAND</div>
    </section>
  );
}
