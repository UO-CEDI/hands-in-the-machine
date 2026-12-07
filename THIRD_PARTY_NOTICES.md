# Third-party notices

The MIT licence covers this project's original work. Third-party components retain their own licence terms.

## MediaPipe

The [Apache License 2.0](LICENSES/Apache-2.0.txt) is included for the bundled MediaPipe components from Google and the MediaPipe authors.

- `public/mediapipe/wasm/` contains unmodified runtime files from [@mediapipe/tasks-vision 0.10.35](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.35).
- `public/mediapipe/models/hand_landmarker.task` is the [Google MediaPipe Hand Landmarker float16 model bundle](public/mediapipe/models/README.md).

## Map data and dependencies

Gesture Map uses [OpenStreetMap data © OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The map tiles are requested at runtime. Follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) when deploying.

Packages installed through npm retain their respective licences. See the package manifests and licence files in the installed distribution.
