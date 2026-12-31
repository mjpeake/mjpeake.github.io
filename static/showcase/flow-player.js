import { paletteConfig } from "./palettes.js";
import { playerChannel } from "./player-channel.js";

const channel = playerChannel();
let dark = channel.dark;
let palette = channel.palette;
let requestedPause = channel.paused;
let renderer;
let current;
let announced = false;

function announceWhenPrepared(instance) {
  const announce = () => {
    if (!announced && renderer === instance) {
      announced = true;
      channel.ready();
    }
  };
  if (instance.ready) instance.ready.then(ready => { if (ready) announce(); });
  else announce();
}

function startScene() {
  const next = paletteConfig("flow", palette, dark);
  if (current && current.background === next.background &&
      current.colors.join(",") === next.colors.join(",")) return;
  // Direct continuous histories retint in place; keep geometry and playback
  // rather than running the expensive native pre-roll again on a theme toggle.
  const intensity = next.id === "mono" ? .18 : .23;
  if (renderer?.setPalette?.(next.colors, next.background, intensity)) {
    current = next;
    document.documentElement.style.setProperty("--artwork-background", current.background);
    return;
  }
  current = next;
  renderer?.destroy();
  document.documentElement.style.setProperty("--artwork-background", current.background);
  const examples = new window.FlowFields.Examples();
  const config = next.id === "mono" ? examples.Example7() : examples.Example2();
  config.backgroundColor = next.background;
  config.color = next.colors;
  // Actual particles follow a shared slowly evolving native Perlin field.
  // Translucent travelled segments accumulate naturally; no bright moving
  // foreground tails or whole-canvas reset.
  config.flowWidth = 1.05;
  config.flowIntensity = intensity;
  config.noiseScale = .024;
  config.noiseResolution = .09;
  config.layerStep = .08;
  config.colorDistribution = "layered";
  config.layerCount = Math.max(0, next.colors.length - 1);
  renderer = window.FlowFields.FlowField("artwork", config, {
    paused: requestedPause,
    continuous: "advection",
    continuousSpeed: .52,
    continuousDensity: 2.3,
    continuousWarmup: 1,
    continuousPersistence: 14.7,
    continuousEvolution: .035,
    continuousTurns: 1.65,
    // frame.css already paints the exact approved artwork background.
    continuousDirectCanvas: true,
    // Integrate the same native pre-roll in short tasks; the parent only
    // displays the iframe after the complete initial field is ready.
    continuousAsyncWarmup: true
  });
  if (!renderer) throw new Error("Flow Fields could not initialise");
  announceWhenPrepared(renderer);
}

channel.listen(message => {
  if (message.action === "play") {
    requestedPause = false;
    renderer?.resume();
  } else if (message.action === "pause") {
    requestedPause = true;
    renderer?.pause();
  } else if (message.action === "theme") {
    dark = message.dark;
    if (typeof message.palette === "string") palette = message.palette;
    startScene();
  }
});
window.addEventListener("pagehide", event => {
  if (event.persisted) renderer?.pause();
  else renderer?.destroy();
});
window.addEventListener("pageshow", () => {
  if (!requestedPause) renderer?.resume();
});
startScene();
