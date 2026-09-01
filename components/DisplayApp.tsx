"use client";
/* eslint-disable react-hooks/set-state-in-effect -- synchronizing React with the external localStorage channel */

import { useCallback, useEffect, useState } from "react";
import { GestureDwell } from "./GestureDwell";
import { CipherGrid } from "./experiences/CipherGrid";
import { MapNavigator } from "./experiences/MapNavigator";
import { PhysicsWall } from "./experiences/PhysicsWall";
import { SlideDeck } from "./experiences/SlideDeck";
import { HandSchool } from "./experiences/HandSchool";
import { ApertureLab } from "./experiences/ApertureLab";
import { InteractionGuide } from "./experiences/InteractionGuide";
import { DemandDeflector } from "./experiences/DemandDeflector";
import { CollectivePong } from "./experiences/CollectivePong";
import { CameraBubble } from "./tracking/CameraBubble";
import { HandTrackingProvider, useHandTracking } from "./tracking/HandTrackingProvider";
import { DEFAULT_INSTALLATION_STATE, EXPERIENCES, INSTALLATION_STORAGE_KEY, parseInstallationState, type InstallationState } from "@/lib/installation-state";

function PersistentDisplay() {
  const { hands } = useHandTracking();
  const [state, setState] = useState<InstallationState>(DEFAULT_INSTALLATION_STATE);

  useEffect(() => {
    setState(parseInstallationState(localStorage.getItem(INSTALLATION_STORAGE_KEY)));
    const receive = (event: StorageEvent) => { if (event.key === INSTALLATION_STORAGE_KEY) setState(parseInstallationState(event.newValue)); };
    window.addEventListener("storage", receive); return () => window.removeEventListener("storage", receive);
  }, []);

  const reset = useCallback(() => setState((current) => ({ ...current, resetVersion: current.resetVersion + 1 })), []);
  const active = EXPERIENCES.find((item) => item.id === state.experience) ?? EXPERIENCES[0];
  return <main className={`display-shell display-shell--${state.experience}`}>
    <header className="display-header"><div className="display-brand"><i>H/M</i><div><strong>HANDS IN THE MACHINE</strong><small>PUBLIC INTERACTION STUDY</small></div></div><div className="display-mode"><span>{active.label}</span><i /> LIVE EXPERIENCE</div></header>
    <div className="experience-stage">
      {state.experience === "slides" && <SlideDeck hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "physics" && <PhysicsWall hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "globe" && <MapNavigator hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "cipher" && <CipherGrid hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "training" && <HandSchool hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "aperture" && <ApertureLab hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "deflector" && <DemandDeflector hands={hands} resetVersion={state.resetVersion} config={state.config} />}
      {state.experience === "pong" && <CollectivePong hands={hands} resetVersion={state.resetVersion} config={state.config} />}
    </div>
    <InteractionGuide experience={state.experience} />
    {state.experience !== "training" && state.experience !== "aperture" && state.experience !== "deflector" && state.experience !== "pong" && <GestureDwell hands={hands} onConfirm={reset} />}
    <CameraBubble suppressed={state.experience === "training"} />
  </main>;
}

export function DisplayApp() { return <HandTrackingProvider><PersistentDisplay /></HandTrackingProvider>; }
