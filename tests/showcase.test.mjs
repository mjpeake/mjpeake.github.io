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
  for (const engine of policy.engines) {
    for (const dark of [false, true]) {
      const ids = paletteIds(engine, dark);
      for (const previous of [undefined, ...ids]) {
        const choices = ids.filter(id => id !== previous);
        assert.deepEqual(choices.map((_, i) =>
          nextPalette(engine, dark, previous, () => (i + .5) / choices.length)), choices);
      }
    }
  }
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

function harness(reduced = false, random = null, dark = false) {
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
    documentElement: { dataset: { theme: dark ? "dark" : "light" } }, activeElement: null,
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
  const testable = source.replace('await import(new URL("palettes.js", base).href)', "paletteModule");
  // Drive earlier lifecycle tests with a deterministic traversal while still
  // exercising the production random-selection function.
  const paletteModule = { ...policy, nextPalette(engine, theme, previous) {
    if (random) return nextPalette(engine, theme, previous, random);
    const ids = paletteIds(engine, theme);
    const wanted = ids[(ids.indexOf(previous) + 1) % ids.length];
    const choices = ids.filter(id => id !== previous);
    return nextPalette(engine, theme, previous, () => (choices.indexOf(wanted) + .5) / choices.length);
  }};
  const context = {
    document, window, URL, URLSearchParams, paletteModule, console,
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
  return { frames, latest, params, ready, advance, document, window, media, pause, next, progress, subtitle, title, stage, layer };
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
  assert.notEqual(h.subtitle.textContent, "Still image · animation unavailable");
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
  h.advance(500);
  assert.equal(h.frames.length, before + 1);
  const standby = h.latest();
  assert.match(standby.src, /flow\.html/);
  h.ready(standby);
  h.advance(59499);
  assert.equal(h.title.textContent, "Colourful Boids");
  assert.equal(h.frames.length, before + 1);
  h.advance(1);
  assert.equal(h.title.textContent, "Flow Fields");
  assert.equal(h.frames.length, before + 1);
  assert.equal(standby.messages.at(-1).action, "play");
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

function enterBoids(h) {
  h.ready();
  h.next.emit("click");
  h.ready();
  assert.equal(h.title.textContent, "Colourful Boids");
}

test("hidden paused Flow standby promotes immediately on manual skip", () => {
  const h = harness();
  enterBoids(h);
  h.advance(499);
  assert.equal(h.frames.length, 2);
  h.advance(1);
  const standby = h.latest();
  assert.equal(h.params(standby).get("paused"), "1");
  assert.equal(h.layer.children.length, 2);
  assert.equal(standby.parent.classList.contains("active"), false);
  h.ready(standby);
  assert.equal(h.title.textContent, "Colourful Boids");
  assert.equal(standby.messages.some(message => message.action === "play"), false);
  h.next.emit("click");
  assert.equal(h.frames.length, 3);
  assert.equal(h.title.textContent, "Flow Fields");
  assert.equal(standby.messages.at(-1).action, "play");
  assert.equal(Number(h.progress.style["--progress"]), 0);
  h.advance(59999);
  assert.equal(h.title.textContent, "Flow Fields");
  h.advance(1);
  assert.match(h.latest().src, /tiles\.html/);
});

test("a skip before Flow standby is ready promotes its existing load without a blank or duplicate", () => {
  const h = harness();
  enterBoids(h);
  h.advance(500);
  const pending = h.latest();
  h.next.emit("click");
  assert.equal(h.frames.length, 3);
  assert.equal(h.title.textContent, "Colourful Boids");
  assert.equal(pending.messages.some(message => message.action === "play"), false);
  h.ready(pending);
  assert.equal(h.title.textContent, "Flow Fields");
  assert.equal(pending.messages.at(-1).action, "play");
  assert.equal(Number(h.progress.style["--progress"]), 0);
});

test("standby cancels on pause or hidden tab; manual switch while paused still works", () => {
  const h = harness();
  enterBoids(h);
  h.advance(500);
  const stale = h.latest();
  h.pause.emit("click");
  assert.equal(h.layer.children.includes(stale.parent), false);
  h.ready(stale); // late readiness from a discarded iframe must not promote it
  assert.equal(h.title.textContent, "Colourful Boids");
  h.advance(1000);
  assert.equal(h.frames.length, 3);
  h.next.emit("click");
  const manual = h.latest();
  assert.notEqual(manual, stale);
  h.ready(manual);
  assert.equal(h.title.textContent, "Flow Fields");
  assert.equal(manual.messages.at(-1).action, "pause");

  const hidden = harness();
  enterBoids(hidden);
  hidden.advance(500);
  const old = hidden.latest();
  hidden.document.hidden = true;
  hidden.document.emit("visibilitychange");
  assert.equal(hidden.layer.children.includes(old.parent), false);
  hidden.advance(1000);
  assert.equal(hidden.frames.length, 3);
  hidden.document.hidden = false;
  hidden.document.emit("visibilitychange");
  hidden.advance(500);
  assert.equal(hidden.frames.length, 4);
});

test("standby is recreated for the correct theme, never prepared in reduced motion", () => {
  const h = harness();
  enterBoids(h);
  h.advance(500);
  const old = h.latest();
  h.ready(old);
  h.document.emit("themechange", { detail: { theme: "dark" } });
  assert.equal(h.layer.children.includes(old.parent), false);
  h.advance(500);
  const next = h.latest();
  assert.equal(h.params(next).get("dark"), "1");
  assert.equal(h.params(next).get("palette"), "mono");
  h.ready(next);
  h.next.emit("click");
  assert.equal(h.frames.length, 4);
  assert.equal(h.title.textContent, "Flow Fields");

  const reduced = harness(true);
  enterBoids(reduced);
  reduced.advance(60000);
  assert.equal(reduced.frames.length, 2);
});

test("Flow-specific preparation and active-load deadlines allow 20 seconds without changing other engines", () => {
  const standby = harness();
  enterBoids(standby);
  standby.advance(500);
  const waiting = standby.latest();
  standby.advance(13000);
  assert.equal(standby.layer.children.includes(waiting.parent), true);
  assert.equal(standby.title.textContent, "Colourful Boids");
  standby.advance(6999);
  assert.equal(standby.layer.children.includes(waiting.parent), true);
  standby.advance(1);
  assert.equal(standby.layer.children.includes(waiting.parent), false);

  const active = harness();
  enterBoids(active);
  active.next.emit("click");
  const pending = active.latest();
  active.advance(13000);
  assert.equal(active.layer.children.includes(pending.parent), true);
  assert.equal(active.title.textContent, "Colourful Boids");
  active.advance(6999);
  assert.equal(active.layer.children.includes(pending.parent), true);
  active.advance(1);
  assert.equal(active.layer.children.includes(pending.parent), false);
  assert.equal(Number(active.progress.style["--progress"]), 0);
  assert.equal(active.title.textContent, "Colourful Boids");

  const other = harness();
  const first = other.latest();
  other.advance(11999);
  assert.equal(other.layer.children.includes(first.parent), true);
  other.advance(1);
  assert.equal(other.layer.children.includes(first.parent), false);
  assert.equal(other.subtitle.textContent, "Still image · animation unavailable");
});

test("random opening and repeat visits are eligible and standby keeps its draw", () => {
  for (const dark of [false, true]) {
    let draws = 0;
    const h = harness(false, () => ((++draws * .37) % 1), dark);
    const first = h.params().get("palette");
    assert.equal(first, paletteIds("tiles", dark)[2]);
    const seen = new Map([["tiles", first]]);
    h.ready();
    for (let cycle = 0; cycle < 10; cycle++) {
      h.next.emit("click");
      const boids = h.params().get("palette");
      assert.ok(paletteIds("boids", dark).includes(boids));
      assert.notEqual(boids, seen.get("boids"));
      seen.set("boids", boids);
      h.ready();
      h.advance(500);
      const standby = h.latest();
      const flow = h.params(standby).get("palette");
      assert.ok(paletteIds("flow", dark).includes(flow));
      assert.notEqual(flow, seen.get("flow"));
      seen.set("flow", flow);
      h.ready(standby);
      const before = draws;
      if (cycle % 2) h.advance(59500);
      else h.next.emit("click");
      assert.equal(draws, before);
      assert.equal(h.title.textContent, "Flow Fields");
      assert.equal(h.latest(), standby);
      h.next.emit("click");
      const tiles = h.params().get("palette");
      assert.ok(paletteIds("tiles", dark).includes(tiles));
      assert.notEqual(tiles, seen.get("tiles"));
      seen.set("tiles", tiles);
      h.ready();
    }
  }
});

test("initial loader keeps the authentic still until a native scene is ready", () => {
  const h = harness();
  assert.equal(h.layer.children.length, 1);
  assert.equal(h.layer.children[0].classList.contains("active"), false);
  assert.equal(h.pause.disabled, true);
  h.advance(12000);
  assert.equal(h.layer.children.length, 0);
  assert.equal(h.subtitle.textContent, "Still image · animation unavailable");
  assert.equal(h.pause.disabled, true);
  h.next.emit("click");
  h.ready();
  assert.equal(h.layer.children[0].classList.contains("active"), true);
  assert.equal(h.pause.disabled, false);
});

test("an incompatible theme palette rebuild retains elapsed dwell", () => {
  const h = harness(false, null, true);
  h.ready();
  // Find a dark-only tile palette while exercising actual repeated switches.
  for (let i = 0; i < 40 && paletteIds("tiles", false).includes(h.params().get("palette")); i++) {
    for (let n = 0; n < 3; n++) { h.next.emit("click"); h.ready(); }
  }
  assert.equal(paletteIds("tiles", false).includes(h.params().get("palette")), false);
  h.advance(25000);
  h.document.emit("themechange", { detail: { theme: "light" } });
  h.ready();
  assert.equal(Number(h.progress.style["--progress"]), 25/60);
  h.advance(34999);
  assert.match(h.latest().src, /tiles\.html/);
  h.advance(1);
  assert.match(h.latest().src, /boids\.html/);
});

test("title hover and page lifecycle preserve the automatic timer remainder", () => {
  const h = harness();
  h.ready();
  h.advance(12000);
  h.title.emit("pointerenter");
  h.advance(60000);
  assert.equal(h.frames.length, 1);
  assert.match(h.progress.getAttribute("aria-valuetext"), /Rotation paused/);
  h.title.emit("pointerleave");
  h.advance(1000);
  h.window.emit("pagehide");
  h.advance(100000);
  assert.equal(h.frames.length, 1);
  h.window.emit("pageshow");
  h.advance(46999);
  assert.equal(h.frames.length, 1);
  h.advance(1);
  assert.match(h.latest().src, /boids\.html/);
});

test("progress explicitly describes a paused scene", () => {
  const h = harness();
  h.ready();
  h.advance(12000);
  h.pause.emit("click");
  assert.equal(h.progress.getAttribute("aria-valuetext"), "Paused · 48 seconds remaining");
});
