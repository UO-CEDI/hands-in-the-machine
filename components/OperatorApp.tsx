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
  const updateHandSize = (key: "minimumHandSize" | "maximumHandSize", value: number) => {
    const config = { ...state.config, [key]: value };
    if (key === "minimumHandSize" && config.maximumHandSize > 0 && value > config.maximumHandSize) config.maximumHandSize = value;
    if (key === "maximumHandSize" && value > 0 && value < config.minimumHandSize) config.minimumHandSize = value;
    update({ ...state, config, updatedAt: state.updatedAt + 1 });
  };
  const updatePinchDistance = (key: "pinchContactDistance" | "pinchReleaseDistance", value: number) => {
    const config = { ...state.config, [key]: value };
    if (key === "pinchContactDistance" && value > config.pinchReleaseDistance - 0.08) config.pinchReleaseDistance = Math.min(1, value + 0.08);
    if (key === "pinchReleaseDistance" && value < config.pinchContactDistance + 0.08) config.pinchContactDistance = Math.max(0.12, value - 0.08);
    update({ ...state, config, updatedAt: state.updatedAt + 1 });
  };
  return <main className="operator-shell">
    <header className="operator-header"><div><i>H/M</i><span><strong>Installation control</strong><small>Hands in the Machine</small></span></div><p><b className={connected ? "online" : ""} />{connected ? "Same-origin channel ready" : "Connecting…"}</p></header>
    <section className="operator-main"><div className="operator-intro"><p>EXPERIENCE SELECTOR</p><h1>What should<br />the room become?</h1><span>Changes appear instantly on the public display. Camera tracking remains uninterrupted.</span></div>
      <div className="operator-grid">{EXPERIENCES.map((experience, index) => <button key={experience.id} onClick={() => select(experience.id)} className={state.experience === experience.id ? "selected" : ""}><span>0{index + 1}</span><i>{state.experience === experience.id ? "ON AIR" : "SELECT"}</i><strong>{experience.label}</strong><small>{experience.detail}</small><b>↗</b></button>)}</div>
    </section>
    <footer className="operator-footer"><div><span>ACTIVE NOW</span><strong>{EXPERIENCES.find((item) => item.id === state.experience)?.label}</strong></div><div className="operator-footer__actions"><button onClick={reset}>Reset experience <i>↻</i></button><button onClick={() => setConfigOpen(true)}>Tracking config <i>⚙</i></button></div><p>Storage namespace<br /><code>{INSTALLATION_STORAGE_KEY}</code></p></footer>
    <aside className={`config-panel ${configOpen ? "is-open" : ""}`} aria-hidden={!configOpen}>
      <div className="config-panel__header"><div><p>LIVE CONFIGURATION</p><h2>Gesture thresholds</h2></div><button onClick={() => setConfigOpen(false)} aria-label="Close tracking configuration">×</button></div>
      <p className="config-panel__intro">Changes are sent directly to the running tracker. Tune them while watching the hand labels and Magnetic Wall hover state.</p>
      <label className="config-control"><span><strong>Fist closure requirement</strong><em>{Math.round(state.config.closedHandStrictness * 100)}%</em></span><small>How completely all four fingertips must tuck toward the palm. Thumb position does not determine a fist.</small><input type="range" min="0" max="1" step="0.01" value={state.config.closedHandStrictness} onChange={(event) => updateConfig("closedHandStrictness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Open-palm stability</strong><em>{Math.round((state.config.openHandStickiness ?? DEFAULT_INTERACTION_CONFIG.openHandStickiness) * 100)}%</em></span><small>How long an open palm survives brief landmark wobble while the hand begins to close.</small><input type="range" min="0" max="1" step="0.01" value={state.config.openHandStickiness ?? DEFAULT_INTERACTION_CONFIG.openHandStickiness} onChange={(event) => updateConfig("openHandStickiness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Fist release stability</strong><em>{Math.round((state.config.closedHandStickiness ?? DEFAULT_INTERACTION_CONFIG.closedHandStickiness) * 100)}%</em></span><small>How long a confirmed fist survives brief landmark wobble while the fingers begin to open.</small><input type="range" min="0" max="1" step="0.01" value={state.config.closedHandStickiness ?? DEFAULT_INTERACTION_CONFIG.closedHandStickiness} onChange={(event) => updateConfig("closedHandStickiness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Pinch contact distance</strong><em>{Math.round(state.config.pinchContactDistance * 100)}% palm</em></span><small>Pinch begins only when the thumb and index tips are nearly touching.</small><input type="range" min="0.12" max="0.7" step="0.02" value={state.config.pinchContactDistance} onChange={(event) => updatePinchDistance("pinchContactDistance", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Pinch release distance</strong><em>{Math.round(state.config.pinchReleaseDistance * 100)}% palm</em></span><small>Pinch ends once the thumb and index tips clearly separate.</small><input type="range" min="0.2" max="1" step="0.02" value={state.config.pinchReleaseDistance} onChange={(event) => updatePinchDistance("pinchReleaseDistance", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Pinch stickiness</strong><em>{Math.round(state.config.pinchStickiness * 100)}%</em></span><small>How long a thumb-and-index pinch persists while the tracker waits for clear separation.</small><input type="range" min="0" max="1" step="0.01" value={state.config.pinchStickiness} onChange={(event) => updateConfig("pinchStickiness", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Minimum hand size</strong><em>{state.config.minimumHandSize > 0 ? `${(state.config.minimumHandSize * 100).toFixed(1)}%` : "OFF"}</em></span><small>Ignore smaller, more distant hands. This measures apparent palm width within the camera frame.</small><input type="range" min="0" max="0.3" step="0.005" value={state.config.minimumHandSize} onChange={(event) => updateHandSize("minimumHandSize", Number(event.target.value))} /></label>
      <label className="config-control"><span><strong>Maximum hand size</strong><em>{state.config.maximumHandSize > 0 ? `${(state.config.maximumHandSize * 100).toFixed(1)}%` : "OFF"}</em></span><small>Ignore hands that are closer or larger than the upper edge of the accepted range.</small><input type="range" min="0" max="0.3" step="0.005" value={state.config.maximumHandSize} onChange={(event) => updateHandSize("maximumHandSize", Number(event.target.value))} /></label>
      <div className="config-size-band"><i><b style={{ left: `${Math.min(state.config.minimumHandSize / 0.3, 1) * 100}%`, right: `${state.config.maximumHandSize > 0 ? (1 - Math.min(state.config.maximumHandSize / 0.3, 1)) * 100 : 0}%` }} /></i><span><strong>Accepted webcam range</strong><small>{state.config.minimumHandSize > 0 ? `${(state.config.minimumHandSize * 100).toFixed(1)}%` : "any minimum"} — {state.config.maximumHandSize > 0 ? `${(state.config.maximumHandSize * 100).toFixed(1)}%` : "any maximum"}</small></span></div>
      <label className="config-control"><span><strong>Wall contact tolerance</strong><em>{Math.round(state.config.magneticContactPadding * 30)} px</em></span><small>Zero means the hand point must be inside the visible card.</small><input type="range" min="0" max="1" step="0.01" value={state.config.magneticContactPadding} onChange={(event) => updateConfig("magneticContactPadding", Number(event.target.value))} /></label>
      <div className="config-boundary-demo"><i /><span><strong>Contact boundary</strong><small>Hand centre must cross this line</small></span></div>
      <button className="config-reset" onClick={() => update({ ...state, config: DEFAULT_INTERACTION_CONFIG, updatedAt: state.updatedAt + 1 })}>Restore recommended defaults</button>
    </aside>
    {configOpen && <button className="config-backdrop" onClick={() => setConfigOpen(false)} aria-label="Close configuration" />}
  </main>;
}
