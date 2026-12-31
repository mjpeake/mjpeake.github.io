import { paletteConfig } from "./palettes.js";
import { playerChannel } from "./player-channel.js";

const channel = playerChannel();
let dark = channel.dark;
let requestedPause = channel.paused;
let renderer;
let current;

function startScene() {
  const next = paletteConfig("flow", channel.palette, dark);
  if (current && current.background === next.background &&
      current.colors.join(",") === next.colors.join(",")) return;
  current = next;
  renderer?.destroy();
  document.documentElement.style.setProperty("--artwork-background", current.background);
  const examples = new window.FlowFields.Examples();
  const config = next.id === "mono" ? examples.Example7() : examples.Example2();
  config.backgroundColor = next.background;
  config.color = next.colors;
  // Native continuous Perlin field and layered path generation remain intact.
  // Draw over 12 seconds, leaving the rest of the 40-second scene to settle.
  config.drawDuration = 12000;
  config.colorDistribution = "layered";
  config.layerCount = Math.max(0, next.colors.length - 1);
  renderer = window.FlowFields.FlowField("artwork", config, { paused: requestedPause, initialProgress: 0.06 });
  if (!renderer) throw new Error("Flow Fields could not initialise");
}

startScene();
channel.listen(message => {
  if (message.action === "play") {
    requestedPause = false;
    renderer?.resume();
  } else if (message.action === "pause") {
    requestedPause = true;
    renderer?.pause();
  } else if (message.action === "theme") {
    dark = message.dark;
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
channel.ready();
