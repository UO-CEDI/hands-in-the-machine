# Hands in the Machine

A persistent, browser-based public installation built with Next.js, React,
TypeScript, MediaPipe Tasks Vision, and Three.js.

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
not need a CDN or network connection at runtime. The tracker attempts the GPU
delegate first and falls back to CPU when the Firefox/graphics combination does
not support it.

## Experiences

- **Threshold Slides** — left/right pinch-and-pull slide navigation with a
  commit threshold and spring-back cancellation.
- **Magnetic Wall** — six-hand intent gating, independent ownership, shared
  two-hand transform, launch velocity, damping, bounce, cooldown, and dropout
  tolerance.
- **Orbit Atlas** — a local Three.js globe with one-hand rotation and two-hand
  zoom/view adjustment.

An open palm held steadily in the upper-left reset target fills a visible dwell
bar and resets the current experience. This deliberately requires both posture
and dwell time to avoid accidental destructive actions.
