**Hands in the Machine: Embodied Interfaces**

*Browser-based hand tracking studies, 2026*

**Artist:** Ryan Walker

**Hands in the Machine: Embodied Interfaces** explores how increasingly accessible forms of machine vision might change the way people interact with digital systems in educational environments. Rather than treating the computer as something operated individually through a mouse, keyboard or touchscreen, the work asks what happens when gesture itself becomes part of the interface. Hands can point, select, move, respond and act within a shared digital space, opening possibilities for interaction that are more physical, social and collaborative.

The installation presents a series of small interaction studies rather than a single finished application. Some are deliberately playful, while others suggest more direct educational uses. Together they operate as experiments in human-computer interaction, exploring how multiple participants might engage with shared digital material without each person needing their own controller or device. The broader proposition is intentionally practical: if these interactions can be created using equipment already present in many teaching spaces, they become available as a design material rather than a specialist technology.

The system uses **Google MediaPipe** for real-time hand tracking through an ordinary webcam, running within a web browser. A separate browser-based control interface communicates with the main interactive experience using local browser technologies, allowing individual studies to be selected and configured while keeping the participant-facing display uncluttered. The experience was developed through an iterative agentic coding process with **Codex**, where interaction concepts were progressively built, tested and revised through dialogue with the coding agent.

The relative simplicity of the technical stack is important to the work. Computer vision systems that once required specialised cameras, sensors and substantial technical infrastructure can increasingly be realised using commodity hardware and open software. **Hands in the Machine** considers what this shift might enable within higher education, particularly in shared teaching environments where interaction can become less individualised and more collective. The work does not propose a definitive interface. Instead, it offers a set of possibilities for how bodies, gestures and computational systems might begin to meet differently within the classroom.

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
