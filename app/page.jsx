"use client";
import { useRef, useState, useEffect } from "react";
import { defaults, valid } from "../engine/calibration.mjs";
import {
  MousePointer2,
  Video,
  Maximize,
  RotateCcw,
  Pause,
  Play,
  Settings2,
  X,
  ScanLine,
  Mouse,
  HelpCircle,
} from "lucide-react";
export default function Home() {
  const canvas = useRef(),
    video = useRef(),
    game = useRef(),
    request = useRef(0),
    dialog = useRef();
  const [score, update] = useState([0, 0]),
    [paused, pause] = useState(false),
    [camera, setCamera] = useState(false),
    [devices, setDevices] = useState([]),
    [device, setDevice] = useState(""),
    [connecting, setConnecting] = useState(false),
    [status, message] = useState(""),
    [points, mark] = useState([]),
    [panel, show] = useState(""),
    [fps, setFPS] = useState(0),
    [preview, setPreview] = useState(true),
    [mode, setMode] = useState("shoes"),
    [limit, setLimit] = useState(4),
    [flicker, setFlicker] = useState(true),
    [settings, setSettings] = useState(defaults),
    [result, setResult] = useState(""),
    [ready, setReady] = useState(false);
  function change(next) {
    setSettings(next);
    if (valid(next)) {
      setResult("");
      game.current?.configure(next);
      try {
        localStorage.setItem("floorplay.heights", JSON.stringify(next));
      } catch {}
    }
  }
  function calibrate() {
    dialog.current.close();
    canvas.current
      .requestFullscreen()
      .then(() => {
        if (
          !game.current.begin((outcome) => {
            setResult(outcome);
            if (document.fullscreenElement === canvas.current)
              document.exitFullscreen();
            if (outcome !== "Applied") open("Settings");
          })
        )
          document.exitFullscreen();
      })
      .catch(() => {
        setResult("Fullscreen unavailable. Allow fullscreen and retry.");
        open("Settings");
      });
  }
  async function scanFloor() {
    dialog.current.close();
    try {
      await canvas.current.requestFullscreen();
      if (
        !game.current.scanFloor((outcome) => {
          if (outcome === "Aligned") {
            mark([]);
            setPreview(false);
            return;
          }
          if (document.fullscreenElement === canvas.current)
            document.exitFullscreen();
          open("Calibrate camera");
          setResult(outcome);
        })
      )
        throw new Error();
    } catch {
      if (document.fullscreenElement === canvas.current)
        document.exitFullscreen();
      open("Calibrate camera");
      setResult(
        "Unable to start. Check camera access and fullscreen permissions.",
      );
    }
  }
  function open(p) {
    if (p === "Calibrate camera") setResult("");
    show(p);
    if (!dialog.current.open) dialog.current.showModal();
  }
  function toggle() {
    pause(game.current.toggle());
  }
  function reset() {
    game.current.reset();
    pause(false);
  }
  function simulation() {
    request.current++;
    setConnecting(false);
    game.current.stop();
    setCamera(false);
    message("");
  }
  async function connect(id = device) {
    const attempt = ++request.current;
    setConnecting(true);
    mark([]);
    setCamera(true);
    message("Connecting camera…");
    try {
      if (await game.current.start(id)) {
        if (attempt !== request.current) return;
        setConnecting(false);
        video.current.srcObject.getVideoTracks()[0].onended = () => {
          if (attempt !== request.current) return;
          simulation();
          setDevice("");
          dialog.current.close();
          message("Camera disconnected. Choose another camera in Settings.");
        };
        message("Camera active");
        mark([]);
        open("Calibrate camera");
      }
    } catch (e) {
      if (attempt !== request.current) return;
      simulation();
      setDevice("");
      dialog.current.close();
      message(
        e.name === "NotAllowedError"
          ? "Camera permission denied. Allow camera access and retry."
          : e.name === "NotFoundError"
            ? "No camera found. Connect a camera and retry."
            : "Camera unavailable. " + e.message,
      );
    }
  }
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media?.enumerateDevices) return;
    let generation = 0;
    async function refresh() {
      const token = ++generation;
      try {
        const inputs = (await media.enumerateDevices()).filter(
          (d) => d.kind === "videoinput" && d.deviceId,
        );
        if (token !== generation) return;
        setDevices(inputs);
        if (!camera)
          setDevice((id) => (inputs.some((d) => d.deviceId === id) ? id : ""));
      } catch {
        // The browser may still allow the default camera.
      }
    }
    refresh();
    media.addEventListener("devicechange", refresh);
    return () => {
      generation++;
      media.removeEventListener("devicechange", refresh);
    };
  }, [camera, connecting, panel]);
  useEffect(() => {
    if (ready) game.current.preview = preview;
  }, [preview, ready]);
  useEffect(() => {
    let disposed = false;
    import(/* webpackIgnore: true */ "/game/arena.js")
      .then(({ mount }) => {
        if (!disposed) {
          game.current = mount(
            canvas.current,
            video.current,
            update,
            setFPS,
            message,
          );
          try {
            const saved = JSON.parse(localStorage.getItem("floorplay.heights"));
            if (saved && valid(saved)) change(saved);
          } catch {}
          try {
            const count = Number(
              localStorage.getItem("floorplay.maximumPlayers"),
            );
            if ([1, 2, 3, 4].includes(count)) {
              setLimit(count);
              game.current.trackingOptions(count, true);
            }
          } catch {}
          setReady(true);
        }
      })
      .catch(() => message("Game failed to load. Refresh to retry."));
    function key(e) {
      if (
        !game.current ||
        (game.current.calibrating && e.code !== "KeyV") ||
        dialog.current.open ||
        e.repeat ||
        e.target.matches("input,select")
      )
        return;
      if (e.code === "Space" && !e.target.closest("button")) {
        e.preventDefault();
        toggle();
      }
      if (e.code === "KeyR") reset();
      if (e.code === "KeyV") setPreview((visible) => !visible);
      if (e.code === "KeyF")
        document.fullscreenElement
          ? document.exitFullscreen()
          : canvas.current.requestFullscreen();
    }
    window.addEventListener("keydown", key);
    return () => {
      disposed = true;
      game.current?.destroy();
      window.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <>
      <header>
        <nav>
          <strong>
            <svg
              width="36"
              height="36"
              viewBox="0 0 36 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinejoin="round"
            >
              <path d="M2 13 18 4l16 9-16 9Z" fill="currentColor" />
              <path d="m3 19 15 8.5L33 19M3 25l15 8.5L33 25" />
            </svg>
            Floorplay
          </strong>
          <small>
            <i />
            {ready ? "System online" : "Starting"}
          </small>
          <button aria-label="Help" onClick={() => open("How to play")}>
            <HelpCircle />
          </button>
          <button aria-label="Settings" onClick={() => open("Settings")}>
            <Settings2 />
          </button>
        </nav>
      </header>
      <main>
        <section>
          <div>
            <h1>Football</h1>
            <p>
              {camera
                ? status
                : status ||
                  "Move your cursor across the floor to kick the ball."}
            </p>
          </div>
          <div className="switch">
            <button
              disabled={!ready}
              className={!camera ? "active" : ""}
              onClick={simulation}
            >
              <MousePointer2 />
              Simulation
            </button>
            <button
              disabled={!ready}
              className={camera ? "active" : ""}
              onClick={() => (camera ? open("Calibrate camera") : connect())}
            >
              <Video />
              Camera
            </button>
          </div>
        </section>
        <article>
          <div className="top">
            <b>
              <i />
              {paused ? "Paused" : "Live"}
            </b>
            <div className="score">
              <em />
              Blue <span>{score[0]}</span>
              <u>–</u>
              <span>{score[1]}</span> Orange
              <em />
            </div>
            <code>{fps} FPS</code>
          </div>
          <div className="field">
            <canvas ref={canvas} />
            {paused && (
              <button className="overlay" onClick={toggle}>
                <Play />
                Resume
              </button>
            )}
          </div>
          <footer>
            <div>
              {camera ? (
                <button onClick={() => open("Calibrate camera")}>
                  <ScanLine />
                  Calibrate
                </button>
              ) : (
                <>
                  <Mouse />
                  Mouse tracking
                </>
              )}
            </div>
            <button disabled={!ready} onClick={toggle}>
              {paused ? <Play /> : <Pause />}
              {paused ? "Resume" : "Pause"}
            </button>
            <button disabled={!ready} onClick={reset}>
              <RotateCcw />
              Reset
            </button>
            <button
              className="full"
              onClick={() => canvas.current.requestFullscreen()}
            >
              <Maximize />
              Fullscreen
            </button>
          </footer>
        </article>
      </main>
      <dialog ref={dialog}>
        <section>
          <h2>{panel}</h2>
          <button aria-label="Close" onClick={() => dialog.current.close()}>
            <X />
          </button>
        </section>
        {panel === "How to play" && (
          <p>
            Move the green marker into the ball. Faster strikes send it farther.
            Score in the opposite goal to earn a point. Reset clears both
            scores.
            <br />
            <br />
            Direct shoes follows visible shoes against the green pitch. Use Scan
            empty floor to align kicks. Use F for fullscreen, V to toggle the
            camera preview, Space to pause and R to reset. Escape exits
            fullscreen.
          </p>
        )}
        {(panel === "Settings" || panel === "Calibrate camera") && (
          <>
            <label>
              Camera source
              <select
                style={{ maxWidth: "65%" }}
                disabled={connecting}
                value={device}
                onChange={(e) => {
                  const id = e.target.value;
                  setDevice(id);
                  if (camera) connect(id);
                }}
              >
                <option value="">Browser default</option>
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || "Camera " + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
            {connecting ? (
              <p>Connecting camera…</p>
            ) : (
              !devices.length && (
                <p>Select Camera and allow access to list available cameras.</p>
              )
            )}
          </>
        )}
        <div hidden={panel !== "Settings"}>
          <label>
            Ball speed
            <input
              type="range"
              min="0.5"
              max="2"
              step=".1"
              defaultValue="1"
              onChange={(e) => (game.current.speed = +e.target.value)}
            />
          </label>
          <label>
            Show camera preview (V)
            <input
              type="checkbox"
              checked={preview}
              onChange={(e) => setPreview(e.target.checked)}
            />
          </label>
          <label>
            Show player markers
            <input
              type="checkbox"
              defaultChecked
              onChange={(e) => (game.current.markers = e.target.checked)}
            />
          </label>
          <label>
            Tracking mode
            <select
              disabled={!ready}
              style={{ maxWidth: "60%" }}
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                game.current.mode = e.target.value;
              }}
            >
              <option value="shoes">Direct shoes</option>
              <option value="tape">Shoes · pink tape</option>
              <option value="head">Overhead · heads</option>
              <option value="feet">Feet · full pose</option>
              <option value="body">Body center</option>
            </select>
          </label>
          {["head", "shoes", "tape"].includes(mode) && (
            <div className="heightSettings">
              <label>
                Maximum players
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(+e.target.value);
                    try {
                      localStorage.setItem(
                        "floorplay.maximumPlayers",
                        e.target.value,
                      );
                    } catch {}
                    game.current.trackingOptions(+e.target.value, flicker);
                  }}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? "1 · Solo" : n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                LED flicker filter
                <input
                  type="checkbox"
                  checked={flicker}
                  onChange={(e) => {
                    setFlicker(e.target.checked);
                    game.current.trackingOptions(limit, e.target.checked);
                  }}
                />
              </label>
              {mode !== "head" ? (
                <p>
                  {mode === "tape"
                    ? "Put bright pink tape on the top of each shoe near the toe."
                    : "Wear dark or brown shoes that contrast with the green LED floor."}{" "}
                  Each player gets one marker. Either foot can kick. Select 1 ·
                  Solo to block extra players, or enter separately with both
                  shoes visible for multiplayer.
                </p>
              ) : (
                <>
                  <p>
                    Calibrate with one player. The height and head size estimate
                    apply to everyone. Keep heads in view and separated.
                  </p>
                  <label>
                    Height compensation
                    <input
                      type="checkbox"
                      checked={settings.enabled}
                      onChange={(e) =>
                        change({ ...settings, enabled: e.target.checked })
                      }
                    />
                  </label>
                  {Object.entries({
                    camera: "Camera height (cm)",
                    player: "Player height (cm)",
                    x: "Camera position X (%)",
                    y: "Camera position Y (%)",
                  }).map(([key, title]) => (
                    <label key={key}>
                      {title}
                      <input
                        type="number"
                        step="any"
                        value={settings[key]}
                        onChange={(e) =>
                          change({
                            ...settings,
                            [key]:
                              e.target.value === ""
                                ? ""
                                : Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  ))}
                  {!valid(settings) && (
                    <p role="alert">
                      Fill every field. Camera height must exceed player height
                      and both must be positive. The last valid settings remain
                      active.
                    </p>
                  )}
                  <p>
                    Measure to the lens and the top of the head. X and Y mark
                    the floor point directly below the lens, measured from the
                    left and top. A centered camera is 50%, 50%.
                  </p>
                  <h3>5-point player calibration</h3>
                  <p>
                    {!camera || !game.current?.floorReady
                      ? "Select Camera and apply the four floor corners first."
                      : "Use the LED display. Stand on each numbered target for 1.5 seconds. Escape cancels. Changing measurements or floor corners clears the fit."}
                  </p>
                  {result && result !== "Applied" && (
                    <p role="status">{result}</p>
                  )}
                  <button
                    className="full"
                    disabled={
                      !valid(settings) || !camera || !game.current?.floorReady
                    }
                    onClick={calibrate}
                  >
                    Start 5-point calibration
                  </button>
                  {game.current?.calibrated && (
                    <button onClick={() => change({ ...settings })}>
                      Clear 5-point calibration
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        <div hidden={panel !== "Calibrate camera" || connecting}>
          <div className="floorSetup">
            <h3>Automatic floor alignment</h3>
            <p>
              Move this window onto the LED display and clear the floor. Keep it
              empty through all five pink targets and the pitch scan. Play
              starts fullscreen. Press V to check the camera.
            </p>
            <button className="full" onClick={scanFloor}>
              <ScanLine />
              Scan empty floor
            </button>
            {result && <p role="status">{result}</p>}
          </div>
          <h3>Manual alignment</h3>
          <p>
            Click the floor corners in display order. Start at the top left,
            then top right, bottom right and bottom left. {points.length}/4
          </p>
          <div
            className="preview"
            onClick={(e) => {
              if (points.length === 4) return;
              let r = e.currentTarget.getBoundingClientRect();
              mark([
                ...points,
                [
                  (e.clientX - r.left) / r.width,
                  (e.clientY - r.top) / r.height,
                ],
              ]);
            }}
          >
            <video muted playsInline ref={video} />
            {points.map(([x, y], k) => (
              <i key={k} style={{ left: x * 100 + "%", top: y * 100 + "%" }} />
            ))}
          </div>
          <footer>
            <button onClick={() => mark([])}>Clear</button>
            <button
              className="full"
              disabled={points.length !== 4}
              onClick={() => {
                if (game.current.map(points)) dialog.current.close();
                else {
                  mark([]);
                  alert("Choose four distinct corners in order.");
                }
              }}
            >
              Apply calibration
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
