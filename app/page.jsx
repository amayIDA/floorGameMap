"use client";
import { useRef, useState, useEffect } from "react";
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
    dialog = useRef();
  const [score, update] = useState([0, 0]),
    [paused, pause] = useState(false),
    [camera, setCamera] = useState(false),
    [status, message] = useState(""),
    [points, mark] = useState([]),
    [panel, show] = useState(""),
    [fps, setFPS] = useState(0),
    [preview, setPreview] = useState(true),
    [ready, setReady] = useState(false);
  function open(p) {
    show(p);
    dialog.current.showModal();
  }
  function toggle() {
    pause(game.current.toggle());
  }
  function reset() {
    game.current.reset();
    pause(false);
  }
  function simulation() {
    game.current.stop();
    setCamera(false);
    message("");
  }
  async function connect() {
    setCamera(true);
    message("Connecting camera…");
    try {
      if (await game.current.start()) {
        message("Camera active");
        mark([]);
        open("Calibrate camera");
      }
    } catch (e) {
      simulation();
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
          setReady(true);
        }
      })
      .catch(() => message("Game failed to load. Refresh to retry."));
    function key(e) {
      if (
        !game.current ||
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
            Choose Camera to track up to four players. Use F for fullscreen, V
            to toggle the camera preview, Space to pause and R to reset. Escape
            exits fullscreen.
          </p>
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
            Tracking point
            <select
              onChange={(e) => (game.current.body = e.target.value === "body")}
            >
              <option value="feet">Feet</option>
              <option value="body">Body center</option>
            </select>
          </label>
        </div>
        <div hidden={panel !== "Calibrate camera"}>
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
