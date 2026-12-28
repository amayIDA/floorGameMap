# Floorplay

Use Node 26 and npm install, then npm run dev. Visit http://localhost:3000. For production run npm run build then npm start. Next.js serves the interface. Vite builds the game into public/game. During development run npm run engine in a second terminal for engine changes and reload the page.

Run npm test with the server on port 3000 and Chrome installed. This uses a synthetic video source and writes preview.png.

## Floor setup

### Direct shoes (default)

Move the browser onto the LED display. Select Camera, clear the floor and click Scan empty floor. Stay off until the five pink targets and the empty pitch scan finish. The app maps the targets to the display, checks the center and captures a reference of the pitch. The bottom-right live feed stays visible in fullscreen by default. Green marks a player, cyan dots show shoe contacts, and amber means no fresh contact. Press V to hide or show the feed. Hide it if the camera picks up the preview on the floor. Repeat after moving the camera, changing the output or reloading. The camera must see the playing area. Missing edges cannot be tracked. Manual corner alignment remains available without background filtering.

Direct shoes ignores a narrow perimeter after scanning (5.5% on each side and 7.5% at top and bottom) to reduce detections along seams. The shoe modes bypass head tracking, pose inference, height correction and five-point player calibration. Nearby shoe tracks share one player marker. Either shoe can kick, and the midpoint itself cannot. A briefly held marker without a fresh shoe cannot kick.

Set Maximum players to 1 · Solo for a hard limit of one marker. This setting is remembered on this browser. For multiplayer select 2–4 and have each new player stand apart with both feet visible for a moment before approaching. Grouping relies on proximity and motion, so players standing close together may merge.

- **Direct shoes** looks for dark shoe shapes and brown toe patches against the teal/green floor. The preview shows one circle per player. Shadows, clothing, similar graphics or hidden feet can cause false or missing contacts.
- **Shoes · pink tape** looks for bright pink patches. Place one visible patch on the toe of each shoe. Check the camera sees the color clearly and avoid other pink objects. This can help with mixed footwear.

Only the optional head mode uses the height and five-point settings below.

### Height and player calibration

The bottom-right live preview shows the tracked head during all five targets. Press V to show or hide it. Check that the green circle follows your head. Amber means tracking has gone stale. Only fresh, steady samples advance the capture percentage.

1. Apply the four camera corners first. In Settings choose Overhead. Enter the measured height of the lens above the LED surface and the standing player's height in cm. Defaults are 260 and 170. The player must be shorter than the mounting height.
2. Enter the position directly under the lens as percentages of the floor width from the left and height from the top. Keep both at 50 for a centered mount. Valid measurements and the height toggle save in this browser. Height correction works independently of the five targets.
3. On the LED display, choose Start 5-point calibration. Start in the upper left and stand upright on each target for 1.5 seconds until it advances. Escape cancels. Each target must be visible to the player and the camera must see their head. A higher or wider camera may be needed if coverage is insufficient.
4. The fit adjusts the corrected positions for the current player. Verify alignment in fullscreen. Recalibrate after a reload, camera change, floor remapping, measurement change or player change. Clear 5-point calibration to keep only height correction. Leaning or extending a foot can still move the contact point away from the head projection.

### Camera and controls

Overhead mode supports up to four separated dark heads or caps. Set Maximum players to the expected group size. Calibrate with one representative player. All players share their height correction and head size estimate. Players with very different heights can have different alignment errors. Overlapping heads may merge or switch identities. A similarly shaped dark object can attract the tracker. Amber indicates a stale position that cannot kick. Lost tracks expire after 420 ms.

The LED flicker filter takes the median of three consecutive frames to suppress short flashes or moving bands. It adds about one camera frame of delay and cannot remove persistent patterns. To compare, keep the camera and scene fixed and switch the filter off and on. Check that no heads appear on an empty floor and that each player keeps a circle while walking to each edge. Press V to hide the preview during play if the camera sees the preview on the floor. If heads disappear beyond the image, test a higher or wider camera. Head projection cannot recover individual feet.

Camera mode shows a bottom-right live preview, including in fullscreen. Cyan lines show detected poses. Green dots mark the points used for kicks inside the calibrated floor. Press V or toggle Show camera preview in Settings to hide the feed while keeping tracking active.

1. Connect the LED controller as a second display. Move the browser window onto that display. Use a landscape output.
2. Select Camera and allow access. Choose the overhead webcam under Camera source in calibration or Settings. Switching cameras restarts calibration. Camera names may only appear after permission is granted. Use localhost or HTTPS.
3. In the preview select the physical corners corresponding to the display's top left, top right, bottom right and bottom left, even if the preview is rotated. Apply calibration. Repeat after reloading or moving the camera.
4. Press F. Walk around the edges and check marker alignment. Try Body center in Settings if feet disappear. Hide markers once tested. Space pauses, R resets and Escape leaves fullscreen.
5. Test with the actual lighting and floor graphics. MediaPipe Pose Landmarker Lite estimates up to four poses locally. Direct overhead views can hide limbs or prevent pose detection entirely. Floor calibration maps a plane and cannot correct for body height. The FPS indicator measures rendering.

Model source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
