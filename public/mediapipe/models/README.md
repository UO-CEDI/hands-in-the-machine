# Hand model asset

The application expects MediaPipe's `hand_landmarker.task` at this location.
Download the float16 Hand Landmarker model from Google's official MediaPipe model bucket:

`https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`

Keeping the model and the files in `../wasm/` local prevents installation runtime from depending on a CDN.
