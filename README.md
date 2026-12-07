# Hands in the Machine

A persistent, browser-based public installation built with Next.js, React,
TypeScript, MediaPipe Tasks Vision, and MapLibre GL JS.

## Run

```bash
npm install
npm run dev
```

- Display: `http://localhost:3000/display`
- Operator: `http://localhost:3000/operator`
- Route chooser: `http://localhost:3000`

Open the display and operator in two normal Firefox windows in the same profile
and at the exact same origin. The operator writes a versioned state object to
`hands-in-the-machine:installation:v1`; the display reads the initial value and
then responds to cross-window `storage` events without reloading or remounting
the camera tracker.

Camera access requires `localhost` or HTTPS. The MediaPipe WASM runtime and
float16 hand model are stored under `public/mediapipe`, so the installation does
not need a network connection for hand tracking. The tracker attempts the GPU
delegate first and falls back to CPU when the Firefox/graphics combination does
not support it.

## Experiences

- **Threshold Slides** — an eight-page circular deck with full-height side
  regions, persistent two-finger swipe or close-fist-and-pull navigation, a
  commit threshold, and spring-back cancellation.
- **Magnetic Wall** — six-hand intent gating, independent ownership, shared
  pinch-or-fist ownership, shared two-hand transform, launch velocity, damping,
  bounce, cooldown, and dropout tolerance.
- **Gesture Map** — a MapLibre view using OpenStreetMap raster tiles, with
  one-hand pinch-or-fist panning and stable two-hand zoom and rotation. It
  requires network access for map tiles but no API key; a gesture-responsive
  local preview remains beneath the map while tiles load or if unavailable.
- **Cipher Grid** — a multi-participant CRT number field with hand-reactive
  distortion, five revealable in-grid groups per seeded round, open-palm intent
  gating, pinch-or-fist extraction, animated row refill, automatic feeding
  into any reusable participant-chosen bay, stable per-hand ownership colours,
  and loops.
- **Tutorial** — a self-guided introduction with an enlarged mirrored webcam,
  complete live landmark skeletons, animated gesture diagrams, and confirmed
  lessons for presence, open palm, fist, pinch, two-finger swipe, and continuous
  thumb–index aperture control.
- **Aperture Lab** — a two-hand control surface where one hand selects a
  property and the other hand's live thumb–index distance continuously shapes
  a central visual simulation.

An open palm held steadily in the upper-left reset target fills a visible dwell
bar and resets the current experience. This deliberately requires both posture
and dwell time to avoid accidental destructive actions.

## Live tracking configuration

Open **Tracking config** in the operator footer to adjust closed-fist
strictness, separate open/fist/pinch stickiness, independent palm-normalized
pinch detection and release distances, the accepted apparent hand-size range,
and Magnetic Wall contact tolerance while the display is running. The tracker
uses hysteresis: established gestures survive ambiguous intermediate frames
and only change after clear opposing evidence is sustained. Pinch is an
independent, tolerant thumb-to-index near-contact state, so fingertip centres
need not overlap and the other fingers may remain open or closed. The values
use the same synchronized installation state as experience selection. At the
recommended zero-pixel Wall tolerance, the tracked hand centre must be inside a
card's visible rotated and scaled boundary before it can be claimed.

## Licence

Original project code is available under the [MIT Licence](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for bundled components and map data.
