# Floorplay

Use Node 26 and npm install, then npm run dev. Visit http://localhost:3000. For production run npm run build then npm start. Next.js serves the interface. Vite builds the game into public/game. During development run npm run engine in a second terminal for engine changes and reload the page.

Run npm test with the server on port 3000 and Chrome installed. This uses a synthetic video source and writes preview.png.

## Floor setup

Camera mode shows a bottom-right live preview, including in fullscreen. Cyan lines show detected poses. Green dots mark the points used for kicks inside the calibrated floor. Press V or toggle Show camera preview in Settings to hide the feed while keeping tracking active.

1. Connect the LED controller as a second display. Move the browser window onto that display. Use a landscape output.
2. Select Camera and allow access. Choose the overhead webcam under Camera source in calibration or Settings. Switching cameras restarts calibration. Camera names may only appear after permission is granted. Use localhost or HTTPS.
3. In the preview select the physical corners corresponding to the display's top left, top right, bottom right and bottom left, even if the preview is rotated. Apply calibration. Repeat after reloading or moving the camera.
4. Press F. Walk around the edges and check marker alignment. Try Body center in Settings if feet disappear. Hide markers once tested. Space pauses, R resets and Escape leaves fullscreen.
5. Test with the actual lighting and floor graphics. MediaPipe Pose Landmarker Lite estimates up to four poses locally. Direct overhead views can hide limbs or prevent pose detection entirely. Floor calibration maps a plane and cannot correct for body height. The FPS indicator measures rendering.

Model source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
