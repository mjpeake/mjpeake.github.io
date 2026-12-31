import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import * as policy from "../static/showcase/palettes.js";
const { paletteIds, paletteConfig, nextPalette, tilesDensity } = policy;

test("Option B and dark restoration are exact for both native engines", () => {
  assert.deepEqual(paletteConfig("boids", "mono", false), {
    id: "mono", name: "Monochrome", background: "#ECECEC", colors: ["#111111"],
  });
  const lightBoids = paletteConfig("boids", "venom", false);
  assert.equal(lightBoids.background, "#0D6236");
  assert.deepEqual(lightBoids.colors, ["#E7F8DD", "#5BEE79", "#1BAB56"]);
  const darkBoids = paletteConfig("boids", "venom", true);
  assert.equal(darkBoids.background, "#010806");
  assert.deepEqual([...new Set(darkBoids.colors)], ["#E7F8DD", "#5BEE79", "#1BAB56", "#0D6236"]);
  assert.equal(paletteConfig("tiles", "riptide", false).background, "#1A5CAC");
  assert.deepEqual(paletteConfig("tiles", "riptide", false).colors, ["#1A5CAC", "#2475C4", "#3EA3E1", "#D8F5F3"]);
  assert.deepEqual(paletteConfig("tiles", "riptide", true).colors, ["#080D14", "#1A5CAC", "#2475C4", "#3EA3E1", "#D8F5F3"]);
  assert.deepEqual(paletteConfig("tiles", "dusky-mauve", false).colors, ["#3F3244", "#60495A", "#A9ACA9", "#BFC3BA"]);
  assert.equal(paletteIds("boids", false).includes("hot-oil"), false);
  assert.equal(paletteIds("tiles", true).includes("polar-glass"), true);
  assert.equal(paletteIds("tiles", false).includes("polar-glass"), false);
  assert.equal(nextPalette("tiles", false, "riptide"), "solar-flare");
  assert.equal(nextPalette("tiles", true, "riptide"), "molten-edge");
  assert.equal(nextPalette("boids", false, "gold-edge"), "mono");
  assert.equal(tilesDensity(50, 1440, 900), 75);
  assert.equal(tilesDensity(50, 390, 844), 75);
  for (const [width, height] of [[1366, 768], [393, 700], [1920, 1080], [3440, 1440], [844, 320]]) {
    const tile = Math.floor(height / tilesDensity(50, width, height));
    assert.ok(tile >= 7);
    assert.ok(Math.floor(width / tile) * Math.floor(height / tile) <= 12000);
  }
  assert.deepEqual(paletteConfig("flow", "venom", false), lightBoids);
  assert.deepEqual(paletteConfig("flow", "venom", true).colors, [...new Set(darkBoids.colors)]);
});

function harness(reduced = false) {
  let now = 0;
  let serial = 0;
  const timers = new Map();
  const animationFrames = new Map();
  function eventTarget() {
    const handlers = new Map();
    return {
      addEventListener(type, listener) {
        const list = handlers.get(type) || [];
        list.push(listener);
        handlers.set(type, list);
      },
      emit(type, data = {}) {
        for (const listener of handlers.get(type) || []) listener(data);
      }
    };
  }
  function element() {
    const classes = new Set();
    const attributes = new Map();
    return {
      ...eventTarget(), dataset: {}, style: { setProperty(k, v) { this[k] = v; } },
      children: [], classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        contains: name => classes.has(name),
      },
      setAttribute(name, value) { attributes.set(name, String(value)); },
      getAttribute(name) { return attributes.get(name); },
      append(child) { this.children.push(child); child.parent = this; },
      remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); },
      contains() { return false; },
      matches() { return false; },
    };
  }
  const stage = element();
  stage.dataset.showcaseBase = "/showcase/";
  const layer = element(), title = element(), subtitle = element(), pause = element(), next = element(), progress = element();
  const nodes = new Map([
    [".artwork-layers", layer], ["#work-title", title], ["#work-series", subtitle],
    ["#motion6", pause], ["#next8", next], [".progress9", progress],
  ]);
  stage.querySelector = selector => nodes.get(selector);
  const frames = [];
  const document = {
    ...eventTarget(), baseURI: "https://example.test/", hidden: false,
    documentElement: { dataset: { theme: "light" } }, activeElement: null,
    getElementById: id => id === "stage6" ? stage : null,
    querySelector: selector => nodes.get(selector),
    createElement(tag) {
      const el = element();
      if (tag === "iframe") {
        el.messages = [];
        el.contentWindow = { postMessage: message => el.messages.push(message) };
        frames.push(el);
      }
      return el;
    },
  };
  const media = { ...eventTarget(), matches: reduced };
  const window = { ...eventTarget(), matchMedia: () => media };
  const source = fs.readFileSync(new URL("../assets/js/showcase.js", import.meta.url), "utf8");
  // Supply the already-imported production module in a deterministic DOM VM.
  const testable = source.replace('await import(new URL("palettes.js?v=08591275", base).href)', "paletteModule");
  const context = {
    document, window, URL, URLSearchParams, paletteModule: policy, console,
    location: { origin: "https://example.test" },
    performance: { now: () => now },
    setTimeout(callback, delay) { const id = ++serial; timers.set(id, { callback, due: now + delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame(callback) { const id = ++serial; animationFrames.set(id, callback); return id; },
    cancelAnimationFrame(id) { animationFrames.delete(id); },
  };
  vm.runInNewContext(testable, context);
  function latest() {
    return frames.at(-1);
  }
  function params(frame = latest()) {
    return new URLSearchParams(new URL(frame.src).hash.slice(1));
  }
  function ready(frame = latest()) {
    window.emit("message", {
      source: frame.contentWindow, origin: "https://example.test",
      data: { token: params(frame).get("token"), channel: "homepage-showcase", action: "ready" }
    });
  }
  function advance(milliseconds) {
    const until = now + milliseconds;
    while (true) {
      const item = [...timers.entries()].sort((a, b) => a[1].due - b[1].due)[0];
      if (!item || item[1].due > until) break;
      now = item[1].due;
      timers.delete(item[0]);
      item[1].callback();
    }
    now = until;
    const callbacks = [...animationFrames.values()];
    animationFrames.clear();
    callbacks.forEach(callback => callback(now));
  }
  return { frames, latest, params, ready, advance, document, window, media, pause, next, progress, subtitle, stage, layer };
}

test("60-second timer, pause remainder, manual switch and independent palette rotation", () => {
  const h = harness();
  assert.equal(policy.SHOWCASE_DURATION, 60000);
  assert.equal(h.params().get("palette"), "riptide");
  assert.equal(h.params().get("paused"), "1");
  h.ready();
  h.advance(15000);
  assert.equal(Number(h.progress.style["--progress"]), .25);
  h.pause.emit("click");
  h.advance(60000);
  assert.equal(h.frames.length, 1);
  assert.equal(Number(h.progress.style["--progress"]), .25);
  h.pause.emit("click");
  h.advance(44999);
  assert.equal(h.frames.length, 1);
  h.advance(1);
  assert.equal(h.params().get("palette"), "mono");
  h.ready();
  assert.equal(h.progress.style["--progress"], "0");
  h.next.emit("click");
  assert.equal(h.params().get("palette"), "mono");
  assert.match(h.latest().src, /flow\.html/);
  h.ready();
  h.next.emit("click");
  assert.equal(h.params().get("palette"), "solar-flare");
  h.ready();
  h.next.emit("click");
  assert.equal(h.params().get("palette"), "venom");
});

test("theme switches only rebuild incompatible palette/tiles gradient; preserve pause and timer", () => {
  const h = harness();
  h.ready();
  h.advance(12000);
  h.pause.emit("click");
  h.document.emit("themechange", { detail: { theme: "dark" } });
  assert.equal(h.params().get("palette"), "riptide");
  assert.equal(h.params().get("dark"), "1");
  h.ready();
  assert.equal(Number(h.progress.style["--progress"]), .2);
  assert.equal(h.pause.getAttribute("aria-label"), "Play showcase");
  h.advance(50000);
  assert.equal(h.frames.length, 2);

  h.next.emit("click");
  // Independent dark-mode Boids rotation begins from mono.
  assert.equal(h.params().get("palette"), "mono");
  assert.match(h.latest().src, /boids\.html/);
  h.ready();
  const before = h.frames.length;
  h.document.emit("themechange", { detail: { theme: "light" } });
  assert.equal(h.frames.length, before);
  assert.equal(h.latest().messages.at(-2).action, "theme");
  assert.equal(h.latest().messages.at(-2).dark, false);
});

test("reduced motion, visibility and same-origin frame authentication", () => {
  const h = harness(true);
  h.window.emit("message", {
    source: h.latest().contentWindow, origin: "https://attacker.invalid",
    data: { token: h.params().get("token"), channel: "homepage-showcase", action: "ready" }
  });
  h.ready();
  h.advance(100000);
  assert.equal(h.frames.length, 1);
  assert.equal(Number(h.progress.style["--progress"]), 0);
  assert.equal(h.pause.getAttribute("aria-label"), "Play showcase");
  const a = harness();
  a.ready();
  a.advance(10000);
  a.document.hidden = true;
  a.document.emit("visibilitychange");
  a.advance(80000);
  assert.equal(a.frames.length, 1);
  assert.equal(Number(a.progress.style["--progress"]), 1 / 6);
  a.document.hidden = false;
  a.document.emit("visibilitychange");
  a.advance(50000);
  assert.equal(a.params().get("palette"), "mono");
});

test("keyboard focus suspends automatic rotation without blocking explicit play", () => {
  const h = harness();
  h.ready();
  h.advance(10000);
  h.pause.matches = () => true;
  h.stage.contains = node => node === h.pause;
  h.document.activeElement = h.pause;
  h.stage.emit("focusin");
  h.advance(60000);
  assert.equal(h.frames.length, 1);
  assert.equal(Number(h.progress.style["--progress"]), 1 / 6);
  h.pause.emit("click");
  h.pause.emit("click");
  h.advance(50000);
  assert.equal(h.params().get("palette"), "mono");
});

test("an initial renderer hidden by a background tab does not time out", () => {
  const h = harness();
  h.document.hidden = true;
  h.document.emit("visibilitychange");
  h.advance(60000);
  assert.notEqual(h.subtitle.textContent, "Animation unavailable");
  h.document.hidden = false;
  h.document.emit("visibilitychange");
  h.ready();
  h.advance(60000);
  assert.equal(h.params().get("palette"), "mono");
});

test("theme changes during loading retain the intended new scene's full 60-second dwell", () => {
  const h = harness();
  h.ready();
  h.advance(60000);
  assert.match(h.latest().src, /boids\.html/);
  // Theme switches while the next frame is still preparing its initial still.
  h.document.emit("themechange", { detail: { theme: "dark" } });
  assert.match(h.latest().src, /boids\.html/);
  h.ready();
  const before = h.frames.length;
  h.advance(59999);
  assert.equal(h.frames.length, before);
  h.advance(1);
  assert.match(h.latest().src, /flow\.html/);
});

test("rapid manual swaps retain only the current and immediately retired iframe", () => {
  const h = harness();
  h.ready();
  for (let i = 0; i < 6; i++) {
    h.next.emit("click");
    h.ready();
    assert.ok(h.layer.children.length <= 2);
  }
  h.advance(480);
  assert.equal(h.layer.children.length, 1);
});

test("Flow theme swaps retain its player and 60-second timer across incompatible palettes", () => {
  const h = harness();
  h.ready();
  // Cycle through three light-mode Flow palettes to Rose Flare, unavailable
  // on its dark rotation. This must not recreate the loaded renderer iframe.
  for (let i = 0; i < 8; i++) { h.next.emit("click"); h.ready(); }
  assert.match(h.latest().src, /flow\.html/);
  assert.equal(h.params().get("palette"), "rose-flare");
  h.advance(12000);
  h.pause.emit("click");
  const count = h.frames.length;
  h.document.emit("themechange", { detail: { theme: "dark" } });
  assert.equal(h.frames.length, count);
  const theme = h.latest().messages.at(-2);
  assert.equal(theme.action, "theme");
  assert.equal(theme.dark, true);
  assert.equal(theme.palette, "mono");
  assert.equal(h.subtitle.textContent, "Monochrome");
  assert.equal(Number(h.progress.style["--progress"]), .2);
  assert.equal(h.pause.getAttribute("aria-label"), "Play showcase");
  h.advance(60000);
  assert.equal(h.frames.length, count);
  h.pause.emit("click");
  h.advance(47999);
  assert.equal(h.frames.length, count);
  h.advance(1);
  assert.match(h.latest().src, /tiles\.html/);
});
