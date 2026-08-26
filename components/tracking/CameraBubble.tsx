"use client";

import { useState } from "react";
import { useHandTracking } from "./HandTrackingProvider";

export function CameraBubble() {
  const { videoRef, overlayRef, status, message, hands, start } = useHandTracking();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <aside className={`camera-bubble ${collapsed ? "camera-bubble--collapsed" : ""}`}>
      <video ref={videoRef} muted playsInline />
      <canvas ref={overlayRef} />
      <div className="camera-bubble__scrim" />
      <div className="camera-bubble__meta">
        <span className={`live-dot live-dot--${status}`} />
        <div><strong>{status === "ready" ? `${hands.filter((hand) => hand.visible).length} hands` : "Live input"}</strong><small>{message}</small></div>
      </div>
      {status !== "ready" && (
        <button className="camera-bubble__start" onClick={start}>{status === "loading" ? "Starting…" : "Enable camera"}</button>
      )}
      <button className="camera-bubble__collapse" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand camera" : "Minimize camera"}>{collapsed ? "+" : "−"}</button>
    </aside>
  );
}
