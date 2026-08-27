"use client";
/* eslint-disable react-hooks/set-state-in-effect -- initial state comes from the external localStorage channel */

import { useEffect, useState } from "react";
import { DEFAULT_INSTALLATION_STATE, DEFAULT_INTERACTION_CONFIG, EXPERIENCES, INSTALLATION_STORAGE_KEY, parseInstallationState, writeInstallationState, type ExperienceId, type InstallationState, type InteractionConfig } from "@/lib/installation-state";

export function OperatorApp() {
  const [state, setState] = useState<InstallationState>(DEFAULT_INSTALLATION_STATE);
  const [connected, setConnected] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  useEffect(() => { setState(parseInstallationState(localStorage.getItem(INSTALLATION_STORAGE_KEY))); setConnected(true); }, []);
  const update = (next: InstallationState) => { setState(next); writeInstallationState(next); };
  const select = (experience: ExperienceId) => update({ ...state, experience, updatedAt: state.updatedAt + 1 });
  const reset = () => update({ ...state, resetVersion: state.resetVersion + 1, updatedAt: state.updatedAt + 1 });
  const updateConfig = (key: keyof InteractionConfig, value: number) => update({ ...state, config: { ...state.config, [key]: value }, updatedAt: state.updatedAt + 1 });
  return <main className="operator-shell">
    <header className="operator-header"><div><i>H/M</i><span><strong>Installation control</strong><small>Hands in the Machine</small></span></div><p><b className={connected ? "online" : ""} />{connected ? "Same-origin channel ready" : "Connecting…"}</p></header>
    <section className="operator-main"><div className="operator-intro"><p>EXPERIENCE SELECTOR</p><h1>What should<br />the room become?</h1><span>Changes appear instantly on the public display. Camera tracking remains uninterrupted.</span></div>
      <div className="operator-grid">{EXPERIENCES.map((experience, index) => <button key={experience.id} onClick={() => select(experience.id)} className={state.experience === experience.id ? "selected" : ""}><span>0{index + 1}</span><i>{state.experience === experience.id ? "ON AIR" : "SELECT"}</i><strong>{experience.label}</strong><small>{experience.detail}</small><b>↗</b></button>)}</div>
    </section>
    <footer className="operator-footer"><div><span>ACTIVE NOW</span><strong>{EXPERIENCES.find((item) => item.id === state.experience)?.label}</strong></div><div className="operator-footer__actions"><button onClick={reset}>Reset experience <i>↻</i></button><button onClick={() => setConfigOpen(true)}>Tracking config <i>⚙</i></button></div><p>Storage namespace<br /><code>{INSTALLATION_STORAGE_KEY}</code></p></footer>
    <aside className={`config-panel ${configOpen ? "is-open" : ""}`} aria-hidden={!configOpen}>
      <div className="config-panel__header"><div><p>LIVE CONFIGURATION</p><h2>Gesture thresholds</h2></div><button onClick={() => setConfigOpen(false)} aria-label="Close tracking configuration">×</button></div>
      <p className="config-panel__intro">Changes are sent directly to the running tracker. Tune them while watching the hand labels and Magnetic Wall hover state.</p>
      <label className="config-control"><span><strong>Closed-hand strictness</strong><em>{Math.round(state.config.closedHandStrictness * 100)}%</em></span><small>Higher requires a more completely closed fist.</small><input type="range" min="0" max="1" step="0.01" value={state.config.closedHandStrictness} onChange={(event) => updateConfig("closedHandStrictness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Open-hand stickiness</strong><em>{Math.round((state.config.openHandStickiness ?? DEFAULT_INTERACTION_CONFIG.openHandStickiness) * 100)}%</em></span><small>How strongly a recognized open palm resists ambiguous closing movement.</small><input type="range" min="0" max="1" step="0.01" value={state.config.openHandStickiness ?? DEFAULT_INTERACTION_CONFIG.openHandStickiness} onChange={(event) => updateConfig("openHandStickiness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Closed-hand stickiness</strong><em>{Math.round((state.config.closedHandStickiness ?? DEFAULT_INTERACTION_CONFIG.closedHandStickiness) * 100)}%</em></span><small>How strongly a recognized fist persists until a clearly open palm appears.</small><input type="range" min="0" max="1" step="0.01" value={state.config.closedHandStickiness ?? DEFAULT_INTERACTION_CONFIG.closedHandStickiness} onChange={(event) => updateConfig("closedHandStickiness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Wall contact tolerance</strong><em>{Math.round(state.config.magneticContactPadding * 30)} px</em></span><small>Zero means the hand point must be inside the visible card.</small><input type="range" min="0" max="1" step="0.01" value={state.config.magneticContactPadding} onChange={(event) => updateConfig("magneticContactPadding", Number(event.target.value))} /></label>
      <div className="config-boundary-demo"><i /><span><strong>Contact boundary</strong><small>Hand centre must cross this line</small></span></div>
      <button className="config-reset" onClick={() => update({ ...state, config: DEFAULT_INTERACTION_CONFIG, updatedAt: state.updatedAt + 1 })}>Restore recommended defaults</button>
    </aside>
    {configOpen && <button className="config-backdrop" onClick={() => setConfigOpen(false)} aria-label="Close configuration" />}
  </main>;
}
