import { paletteConfig } from "./palettes.js";
import { playerChannel } from "./player-channel.js";

// Use the existing vendored native ColourfulBoids renderer and its native
// Boid.setBodyColor/draw methods. Only palette/visibility controls are adapted.
const channel = playerChannel();
let dark = channel.dark;
let requestedPause = channel.paused;
let firstFrame = true;
let playing = !requestedPause && !document.hidden;
let config = paletteConfig("boids", channel.palette, dark);

function setSurface() {
  document.documentElement.style.setProperty("--artwork-background", config.background);
}

setSurface();
const ink = () => dark ? "#FAFAFA" : "#111111";
const sketch = window.ColourfulBoids("artwork", ink(), config.background);
const nativeDraw = sketch.draw;
// Resize the actual p5 canvas instead of stretching it with CSS. Preserve
// native flock members and trail shapes, adjusting density for the new area.
let resizeTimer;
sketch.windowResized = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (firstFrame || !sketch.flock?.length) return;
    const parent = sketch.canvas.parentElement;
    const width = parent.offsetWidth, height = parent.offsetHeight;
    const oldWidth = sketch.width, oldHeight = sketch.height;
    if (!width || !height || (width === oldWidth && height === oldHeight)) return;
    sketch.resizeCanvas(width, height, true);
    sketch.determineCellCount(width, height);
    sketch.determinePopSize(width, height, sketch.popDensity);
    for (const boid of sketch.flock) {
      const dx = boid.position.x * (width / oldWidth - 1);
      const dy = boid.position.y * (height / oldHeight - 1);
      boid.position.x += dx;
      boid.position.y += dy;
      for (const point of boid.body) { point.x += dx; point.y += dy; }
      boid.cell = boid.currentCell();
    }
    const NativeBoid = sketch.flock[0].constructor;
    const target = Math.max(1, Math.ceil(sketch.popSize));
    sketch.flock.splice(target);
    while (sketch.flock.length < target) sketch.flock.push(new NativeBoid(sketch));
    applyColours();
    still(); // never advance a paused flock just to redraw it
  }, 100);
};

function applyColours() {
  config = paletteConfig("boids", channel.palette, dark);
  setSurface();
  if (!sketch.flock) return;
  sketch.backgroundColor = sketch.color(config.background);
  sketch.boidColor = sketch.color(ink());
  const colors = config.colors;
  for (let i = 0; i < sketch.flock.length; i++) {
    const boid = sketch.flock[i];
    boid.color = sketch.color(colors[i % colors.length]);
    boid.bodyColor = boid.setBodyColor();
  }
}

function still() {
  if (firstFrame) return;
  sketch.background(sketch.backgroundColor);
  for (const boid of sketch.flock) boid.draw();
}

sketch.draw = function () {
  if (firstFrame) {
    applyColours();
    // Approved initial native settling pass, even when reduced-motion pauses.
    for (let i = 0; i < 12; i++) nativeDraw();
    firstFrame = false;
    channel.ready();
  } else if (playing) nativeDraw();
  if (!playing) sketch.noLoop();
};

function syncPlayback() {
  playing = !requestedPause && !document.hidden;
  if (playing) sketch.loop();
  else if (!firstFrame) sketch.noLoop();
}

channel.listen(message => {
  if (message.action === "play") {
    requestedPause = false;
    syncPlayback();
  } else if (message.action === "pause") {
    requestedPause = true;
    syncPlayback();
  } else if (message.action === "theme") {
    dark = message.dark;
    applyColours();
    if (!playing) still();
  }
});
document.addEventListener("visibilitychange", syncPlayback);
