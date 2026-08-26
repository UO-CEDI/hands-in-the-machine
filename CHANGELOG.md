# Changelog

Entries are listed in reverse chronological order. Timestamps record when each
state was committed.

## 0.1.0 — Initial prototype

Committed: 2026-08-26 13:13:10 NZST

- Added a persistent public display at `/display` and a separate operator
  controller at `/operator`.
- Added same-origin, cross-window experience selection using a namespaced
  `localStorage` state object and the browser `storage` event.
- Added shared MediaPipe hand tracking with a floating camera/skeleton bubble,
  stable hand identities, GPU-to-CPU fallback, and locally served WASM and
  model assets for offline installation use.
- Added **Threshold Slides**, with lower-corner pinch-and-pull navigation,
  commit thresholds, and early-release cancellation.
- Added **Magnetic Wall**, with open-before-grab intent, object ownership,
  two-hand transforms, velocity-based launching, damping, edge bounce, and
  launch cooldowns.
- Added **Orbit Atlas**, a credential-free local Three.js globe with one-hand
  rotation and two-hand zoom/view controls.
- Added tracking and interaction support for up to six concurrent hands,
  including brief tracker-dropout tolerance.
- Added a steady open-palm dwell control for deliberate experience resets.
- Validated the prototype with ESLint, an optimized Next.js production build,
  and a two-window browser smoke test covering live operator-to-display swaps.
