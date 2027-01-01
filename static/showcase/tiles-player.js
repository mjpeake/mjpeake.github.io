import { paletteConfig, tilesDensity } from "./palettes.js?v=92b39568";
import { playerChannel } from "./player-channel.js";

// The native engine's requestAnimationFrame loop is retained. Its timestamps
// are accumulated active time so pause/hidden/resume and paused resize cannot
// advance the noise phase.
const channel = playerChannel();
const nativeRequest = window.requestAnimationFrame.bind(window);
const nativeCancel = window.cancelAnimationFrame.bind(window);
const pending = new Map();
let id = 0;
let requestedPause = channel.paused;
let paused = requestedPause || document.hidden;
let firstFrame = true;
let ready = false;
let lastTimestamp = null;
let activeTime = 0;

function schedule(entry) {
  if (entry.nativeId !== null) return;
  entry.nativeId = nativeRequest(timestamp => {
    entry.nativeId = null;
    if (paused && !entry.forced) return;
    pending.delete(entry.id);
    if (!paused && lastTimestamp !== null) activeTime += Math.min(timestamp - lastTimestamp, 100);
    lastTimestamp = paused ? null : timestamp;
    entry.callback(activeTime);
    if (!ready) {
      ready = true;
      channel.ready();
    }
  });
}
window.requestAnimationFrame = callback => {
  const entry = { id: ++id, callback, nativeId: null, forced: firstFrame };
  firstFrame = false;
  pending.set(entry.id, entry);
  if (!paused || entry.forced) schedule(entry);
  return entry.id;
};
window.cancelAnimationFrame = entryId => {
  const entry = pending.get(entryId);
  if (entry?.nativeId !== null && entry?.nativeId !== undefined) nativeCancel(entry.nativeId);
  pending.delete(entryId);
};

function syncPlayback() {
  const next = requestedPause || document.hidden;
  if (next !== paused) lastTimestamp = null;
  paused = next;
  for (const entry of pending.values()) {
    if (paused && !entry.forced && entry.nativeId !== null) {
      nativeCancel(entry.nativeId);
      entry.nativeId = null;
    } else if ((!paused || entry.forced) && entry.nativeId === null) {
      schedule(entry);
    }
  }
}

const palette = paletteConfig("tiles", channel.palette, channel.dark);
function setSurface(background) {
  document.documentElement.style.setProperty("--artwork-background", background);
}

setSurface(palette.background);
channel.listen(message => {
  if (message.action === "pause") {
    requestedPause = true;
    syncPlayback();
  } else if (message.action === "play") {
    requestedPause = false;
    syncPlayback();
  } else if (message.action === "theme") {
    // Shared palettes with unchanged foreground can transition the backing;
    // the controller replaces the frame if the native gradient itself changes.
    document.documentElement.classList.add("theme-ready");
    setSurface(paletteConfig("tiles", channel.palette, message.dark).background);
  }
});
document.addEventListener("visibilitychange", syncPlayback);
window.addEventListener("resize", () => {
  if (!paused) return;
  const entry = pending.values().next().value;
  if (entry) {
    entry.forced = true;
    schedule(entry);
  }
});

window.WavingTiles.WavingTiles(
  "artwork", palette.colors, palette.background,
  tilesDensity(palette.density, innerWidth, innerHeight)
);
