"use client";

import { useCallback, useState } from "react";
import { useHandTracking } from "./HandTrackingProvider";

export function CameraBubble({ suppressed = false }: { suppressed?: boolean }) {
  const { videoRef, overlayRef, status, message, hands, start } = useHandTracking();
  const [collapsed, setCollapsed] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(16 / 9);
  const syncAspectRatio = useCallback(() => {
    const video = videoRef.current;
    if (video?.videoWidth && video.videoHeight) {
      setAspectRatio(video.videoWidth / video.videoHeight);
    }
  }, [videoRef]);
  return (
    <aside
      className={`camera-bubble camera-bubble--${status} ${collapsed ? "camera-bubble--collapsed" : ""}`}
      style={{ aspectRatio: collapsed ? 1 : aspectRatio }}
      aria-hidden={suppressed}
      inert={suppressed ? true : undefined}
    >
      <div className="camera-bubble__viewport">
        <video ref={videoRef} muted playsInline onLoadedMetadata={syncAspectRatio} onResize={syncAspectRatio} />
        <canvas ref={overlayRef} />
        <div className="camera-bubble__scrim" />
      </div>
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
