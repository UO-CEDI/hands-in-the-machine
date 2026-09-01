# Changelog

Entries are listed in reverse chronological order. Timestamps record when each
state was committed.

## 0.9.1 — Eight-hand group tracking

Committed: 2026-09-02 07:24:39 NZST

- Increased the shared MediaPipe hand-landmarker capacity from six to eight
  simultaneous hands, allowing Collective Pong to count up to eight independent
  votes while preserving the existing proportional paddle calculation.
- Validated the change with ESLint, TypeScript, source formatting checks, and
  an optimized Next.js production build before restarting the live display.

## 0.9.0 — Collective Pong and adaptive hand contrast

Committed: 2026-09-01 23:58:34 NZST

- Added **Collective Pong**, a gesture-free group game that divides the tracked
  space into left and right teams with upper and lower voting regions.
- Made each visible hand one vote and mapped each team's up/down vote ratio to
  a proportional paddle target, including smooth recentering for an even vote
  and centre return when no hands are present.
- Added responsive paddle motion, deliberately slower ball travel, rally
  acceleration, scoring, trails, collision feedback, and independently
  randomized left-or-right serves at game start and after every point.
- Bounded the full two-by-two game board beneath the installation header,
  clarified its central quadrant cross, moved the score into the playable
  region, and kept instructions and a compact camera preview below the board.
- Integrated Collective Pong with operator selection, persistent display state,
  reset behavior, any-hand interaction guidance, and the existing six-hand
  MediaPipe tracking capacity.
- Improved Aperture Lab's controller visibility without adding landmarks or
  extra drawing passes by using a stronger white skeleton with adaptive
  difference blending and a thicker thumb-to-index value line.
- Validated the release with ESLint, TypeScript, source formatting checks, an
  optimized Next.js production build, and live-display verification.

## 0.8.0 — Demand Deflector and luminous fluid field

Committed: 2026-09-01 22:45:46 NZST

- Added **Demand Deflector**, a gesture-free experience in which fixed-size
  workplace demands enter from all four screen edges and any tracked hand can
  intercept and bat them away across a forgiving two-dimensional field.
- Added hand-velocity-driven ricochets, stationary-contact fallback, impact
  rings, missed-demand and deflection counters, balanced demand categories,
  and clear no-gesture interaction guidance.
- Added randomized pools of Teams messages, emails, text messages, and benignly
  absurd university CRSM tickets, with large card-filling typography and copy
  curated around communication overload rather than genuine urgent work.
- Integrated the seventh experience with the operator, persistent display,
  reset behavior, responsive four-column operator layout, and live camera
  tracking without a gesture-triggered display reset.
- Replaced Aperture Lab's compact particle sphere with a full-panel WebGL
  luminous-fluid field whose palette, coverage, speed, and vortex strength are
  driven by the existing Colour, Density, Motion, and Orbit controls.
- Corrected Aperture Lab selector hit-testing to use the rendered experience
  bounds, keeping the invisible row target aligned with the visible hand cursor.
- Made Threshold Slides consistently two-finger-only in its interaction logic,
  edge prompts, and instruction artwork, and removed the inaccurate claim that
  the installation has no instructions.
- Tightened fist entry so the recommended setting requires all four fingers to
  show genuine closure evidence, and renamed operator controls to distinguish
  fist closure requirements from release stability.
- Validated the release with ESLint, TypeScript, an optimized Next.js production
  build, source formatting checks, and live-browser visual verification.

## 0.7.0 — Interaction guidance and gesture refinement

Committed: 2026-09-01 19:12:26 NZST

- Added a reusable, full-width interaction guide to every experience except
  the self-guided Tutorial, with large action-first copy, gesture artwork,
  clearly separated alternatives, and compact single-row responsive styling.
- Reworded Threshold Slides around the actual left and right thirds and an
  inward pull or slide, and simplified Magnetic Wall guidance to focus on
  grabbing, moving, and coordinated two-hand transforms.
- Streamlined the Tutorial to five lessons by combining hand entry and open
  palm recognition, removing the impractical lower-hand step, and tightening
  its pinch-contact requirement.
- Replaced the fist artwork's baked checkerboard with a true transparent asset
  and preserved raw PNG rendering where image optimization could alter it.
- Reworked closed-fist recognition around 3D finger bend, reach, and palm-fold
  evidence while making thumb position irrelevant and prioritizing fist over
  the independent pinch label.
- Tightened palm-normalized pinch contact and release thresholds, shortened
  sticky release behavior, and versioned the calibration so older permissive
  values cannot silently return from saved operator state.
- Expanded Cipher Grid into the former display-header region, raised its camera
  preview, corrected the cursor-to-canvas coordinate mismatch, and made
  revealed-cluster grabbing substantially larger, vertically tolerant, and
  able to recover from an initial missed acquisition.
- Validated the release with ESLint, an optimized Next.js production build,
  source formatting checks, and live-browser layout measurements.

## 0.6.0 — Tutorial and Aperture Lab

Committed: 2026-09-01 18:20:08 NZST

- Added **Tutorial**, a self-guided six-step hand-training experience with a
  large mirrored camera view, live landmark skeletons, pose illustrations,
  held-pose confirmation, repetition and release gating, and success feedback.
- Added guided lessons for presence, open palm, fist, pinch, two-finger swipe,
  and continuous thumb-to-index aperture control.
- Added **Aperture Lab**, a two-hand control surface that separates property
  selection from continuous thumb-to-index shaping of a central simulation.
- Extracted reusable open-palm, two-finger, aperture, and skeleton geometry
  helpers for consistent gesture interpretation across experiences.
- Corrected fist detection so a camera-angled raised fingertip cannot satisfy a
  closed-hand pose solely through its joint angle.
- Resolved fist/pinch overlap in the Tutorial by prioritizing a confirmed fist
  and requiring current fingertip contact, rather than sticky pinch history,
  for the pinch lesson and live label.
- Integrated the new experiences with the persistent tracker, operator
  selection, camera presentation, reset behavior, responsive display styling,
  tutorial hand assets, and project documentation.
- Increased Cipher Grid's revealed-cluster grab area and retained the existing
  palm-normalized interaction behavior elsewhere in the installation.
- Validated the release with ESLint and an optimized Next.js production build.

## 0.5.0 — Pinch interaction

Committed: 2026-08-28 00:42:26 NZST

- Added an independent thumb-to-index pinch state to the shared tracker while
  preserving the existing open-palm, closed-fist, and two-finger gestures.
- Enabled pinch-or-fist grabbing in **Magnetic Wall**, **Gesture Map**, and
  **Cipher Grid**, including one- and two-hand map interaction.
- Added palm-normalized pinch geometry with a stable palm scale, smoothed gap
  measurements, near-contact tolerance, activation confirmation, and explicit
  separation evidence for release.
- Added independent operator controls for pinch detection distance, pinch
  release distance, and pinch stickiness, with live measured gap values on the
  hand labels for installation calibration.
- Improved closed-fist-to-open-palm release responsiveness while retaining
  hysteresis against ambiguous intermediate poses.
- Protected open-palm-only actions from active pinches and retained Magnetic
  Wall's open-before-grab intent requirement.
- Added stable two-owner acquisition and rate-limited scale and rotation in
  Magnetic Wall so transient hands cannot abruptly transform an object.
- Updated experience instructions and project documentation for the shared
  pinch interaction language.
- Validated the release with ESLint and an optimized Next.js production build.

## 0.4.0 — Gesture and installation calibration

Committed: 2026-08-27 16:54:14 NZST

- Added a two-finger pointing pose as an alternative Threshold Slides control,
  using the midpoint of the extended fingertips to catch either wide edge
  region and swipe a page inward.
- Added strict gesture entry, tolerant continuation, activation confirmation,
  fingertip smoothing, and short ambiguous-frame persistence to prevent slide
  movement from flickering or detaching during natural finger variation.
- Kept fist-and-pull navigation available, removed the additional two-finger
  crosshair, and retained the existing single hand marker as the only cursor.
- Made left and right edge capture symmetrical by accepting whichever tracked
  point—the palm marker or fingertip midpoint—is nearest the edge.
- Added operator-configurable minimum and maximum apparent hand-size limits so
  distant spectators or unusually close hands can be excluded globally.
- Added a combined accepted-range indicator, independent off states, automatic
  boundary correction, and hysteresis for hands near the configured cutoffs.
- Limited interaction data and the camera skeleton overlay to hands accepted by
  the configured webcam-size range.
- Validated the release with ESLint and an optimized Next.js production build.

## 0.3.0 — Cipher Grid

Committed: 2026-08-27 13:54:24 NZST

- Added **Cipher Grid** as a fourth operator-selectable experience, with a
  retro cyan number field, scanline styling, and five reusable numbered bins.
- Embedded draggable number groups within the regular grid so they remain
  hidden until direct hand movement creates a stronger fisheye enlargement.
- Added open-palm arming and closed-fist extraction, per-hand ownership, and
  an endless-number-field reflow as groups are pulled free.
- Allowed each group to be dragged into any bin and accepted it automatically
  once it crosses the open mouth, without requiring the hand to open.
- Added neutral, top-hinged bin lids, downward intake animation, larger bin
  numbers, and per-bin progress bars that fill as groups are collected.
- Preserved the persistent shared camera and hand tracker, including
  multi-participant interaction and simultaneous bin feedback.
- Documented the experience and updated the operator and display layouts for
  the fourth experience.
- Validated the release with ESLint, an optimized Next.js production build,
  and a browser smoke test with no console errors.

## 0.2.0 — Interaction refinement

Committed: 2026-08-27 12:27:18 NZST

- Reworked **Threshold Slides** into a smooth eight-page circular deck with
  full-height, wide edge regions, fist-and-pull navigation, one-way commit
  behavior, continuous first/last wrapping, and bounce-free settling.
- Replaced Orbit Atlas with **Gesture Map**, a MapLibre experience backed by
  OpenStreetMap raster tiles, with one-fist panning and stable two-fist
  midpoint-anchored panning, zoom, and rotation.
- Improved **Magnetic Wall** targeting with exact visible-card contact bounds,
  configurable contact tolerance, clearer hover/ownership feedback, and
  frontmost z-order while a card is held.
- Standardized participant interactions on explicit open-palm and closed-fist
  states, with configurable entry strictness and independent gesture
  hysteresis; removed permissive pinch activation.
- Improved tracking continuity with frame-wide identity matching, motion
  prediction, soft handedness matching, stable overlay colors, longer dropout
  recovery, and brief active-slide dropout tolerance.
- Made hand-presence indicators available across experiences, strengthened map
  indicators, removed oversized display copy and top shading, and made the
  camera bubble preserve the webcam's native aspect ratio.
- Kept MediaPipe and camera state persistent across operator-driven experience
  changes and retained support for up to six concurrent hands.
- Validated the release with ESLint and an optimized Next.js production build.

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
