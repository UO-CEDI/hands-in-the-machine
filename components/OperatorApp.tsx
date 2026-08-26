"use client";
/* eslint-disable react-hooks/set-state-in-effect -- initial state comes from the external localStorage channel */

import { useEffect, useState } from "react";
import { DEFAULT_INSTALLATION_STATE, EXPERIENCES, INSTALLATION_STORAGE_KEY, parseInstallationState, writeInstallationState, type ExperienceId, type InstallationState } from "@/lib/installation-state";

export function OperatorApp() {
  const [state, setState] = useState<InstallationState>(DEFAULT_INSTALLATION_STATE);
  const [connected, setConnected] = useState(false);
  useEffect(() => { setState(parseInstallationState(localStorage.getItem(INSTALLATION_STORAGE_KEY))); setConnected(true); }, []);
  const update = (next: InstallationState) => { setState(next); writeInstallationState(next); };
  const select = (experience: ExperienceId) => update({ ...state, experience, updatedAt: state.updatedAt + 1 });
  const reset = () => update({ ...state, resetVersion: state.resetVersion + 1, updatedAt: state.updatedAt + 1 });
  return <main className="operator-shell">
    <header className="operator-header"><div><i>H/M</i><span><strong>Installation control</strong><small>Hands in the Machine</small></span></div><p><b className={connected ? "online" : ""} />{connected ? "Same-origin channel ready" : "Connecting…"}</p></header>
    <section className="operator-main"><div className="operator-intro"><p>EXPERIENCE SELECTOR</p><h1>What should<br />the room become?</h1><span>Changes appear instantly on the public display. Camera tracking remains uninterrupted.</span></div>
      <div className="operator-grid">{EXPERIENCES.map((experience, index) => <button key={experience.id} onClick={() => select(experience.id)} className={state.experience === experience.id ? "selected" : ""}><span>0{index + 1}</span><i>{state.experience === experience.id ? "ON AIR" : "SELECT"}</i><strong>{experience.label}</strong><small>{experience.detail}</small><b>↗</b></button>)}</div>
    </section>
    <footer className="operator-footer"><div><span>ACTIVE NOW</span><strong>{EXPERIENCES.find((item) => item.id === state.experience)?.label}</strong></div><button onClick={reset}>Reset active experience <i>↻</i></button><p>Storage namespace<br /><code>{INSTALLATION_STORAGE_KEY}</code></p></footer>
  </main>;
}
