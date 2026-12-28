# Floorplay

Use Node 26 and npm install, then npm run dev. Visit http://localhost:3000. For production run npm run build then npm start. Next.js serves the interface. Vite builds the game into public/game. During development run npm run engine in a second terminal for engine changes and reload the page.

Run npm test with the server on port 3000 and Chrome installed. This uses a synthetic video source and writes preview.png.

## Floor setup

### Height and player calibration

The bottom-right live preview shows the tracked head during all five targets. Press V to show or hide it. Check that the green circle follows your head. Amber means tracking has gone stale. Only fresh, steady samples advance the capture percentage.

1. Apply the four camera corners first. In Settings choose Overhead. Enter the measured height of the lens above the LED surface and the standing player's height in cm. Defaults are 260 and 170. The player must be shorter than the mounting height.
2. Enter the position directly under the lens as percentages of the floor width from the left and height from the top. Keep both at 50 for a centered mount. Valid measurements and the height toggle save in this browser. Height correction works independently of the five targets.
3. On the LED display, choose Start 5-point calibration. Start in the upper left and stand upright on each target for 1.5 seconds until it advances. Escape cancels. Each target must be visible to the player and the camera must see their head. A higher or wider camera may be needed if coverage is insufficient.
4. The fit adjusts the corrected positions for the current player. Verify alignment in fullscreen. Recalibrate after a reload, camera change, floor remapping, measurement change or player change. Clear 5-point calibration to keep only height correction. Leaning or extending a foot can still move the contact point away from the head projection.

### Camera and controls

Settings → Tracking mode defaults to Overhead for one player. The green circle follows a compact dark head or cap that contrasts with its surroundings. It needs two consecutive observations to appear and holds the last position for up to 420 ms during brief occlusion. Amber means the position is stale and cannot kick. A similarly shaped dark object may attract the tracker. Keep clutter outside the calibrated area. This estimates player position, not individual kicks by each foot. Choose Feet or Body center for multiplayer when bodies are clearly visible.

Camera mode shows a bottom-right live preview, including in fullscreen. Cyan lines show detected poses. Green dots mark the points used for kicks inside the calibrated floor. Press V or toggle Show camera preview in Settings to hide the feed while keeping tracking active.

1. Connect the LED controller as a second display. Move the browser window onto that display. Use a landscape output.
2. Select Camera and allow access. Choose the overhead webcam under Camera source in calibration or Settings. Switching cameras restarts calibration. Camera names may only appear after permission is granted. Use localhost or HTTPS.
3. In the preview select the physical corners corresponding to the display's top left, top right, bottom right and bottom left, even if the preview is rotated. Apply calibration. Repeat after reloading or moving the camera.
4. Press F. Walk around the edges and check marker alignment. Try Body center in Settings if feet disappear. Hide markers once tested. Space pauses, R resets and Escape leaves fullscreen.
5. Test with the actual lighting and floor graphics. MediaPipe Pose Landmarker Lite estimates up to four poses locally. Direct overhead views can hide limbs or prevent pose detection entirely. Floor calibration maps a plane and cannot correct for body height. The FPS indicator measures rendering.

Model source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
