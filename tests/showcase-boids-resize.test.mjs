import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// Exercise the real player adapter against the native interface, without a
// browser. Actual painting and orientation still require browser QA.
test("Boids resize preserves existing paths, native shape, density and pause", () => {
  const parent = { offsetWidth: 100, offsetHeight: 100 };
  let timers = [], draws = 0, stills = 0, resizes = 0;
  class Boid {
    constructor(p) {
      this.p = p;
      this.position = {x: 20, y: 30};
      this.body = [{x: 12, y: 23}, {x: 15, y: 25}];
      this.velocity = {x: 1, y: 2};
    }
    currentCell() { return {x: Math.floor(this.position.x / 30), y: Math.floor(this.position.y / 30)}; }
    setBodyColor() { return ["native"]; }
    draw() { stills++; }
  }
  const sketch = {
    width: 100, height: 100, popDensity: .005, popSize: 2,
    canvas: { parentElement: parent },
    color: value => value, background() {}, noLoop() {}, loop() {},
    draw() { draws++; },
    resizeCanvas(w, h, noRedraw) { assert.equal(noRedraw, true); this.width = w; this.height = h; resizes++; },
    determineCellCount() {},
    determinePopSize(w, h) { this.popSize = w * h / 5000; },
  };
  sketch.flock = [new Boid(sketch), new Boid(sketch)];
  const original = sketch.flock[0];
  const source = fs.readFileSync(new URL("../static/showcase/boids-player.js", import.meta.url), "utf8")
    .replace(/^import .*;$/gm, "");
  const channel = { dark: false, palette: "mono", paused: true, listen() {}, ready() {} };
  vm.runInNewContext(source, {
    window: { ColourfulBoids: () => sketch },
    document: { hidden: false, documentElement: {style: {setProperty() {}}}, addEventListener() {} },
    playerChannel: () => channel,
    paletteConfig: () => ({ background: "#fff", colors: ["#111"] }),
    setTimeout: fn => { timers.push(fn); return timers.length; },
    clearTimeout: id => { timers[id - 1] = null; },
  });
  sketch.draw(); // first native still
  assert.equal(draws, 12);
  parent.offsetWidth = 200; parent.offsetHeight = 150;
  sketch.windowResized(); sketch.windowResized();
  timers.filter(Boolean).forEach(fn => fn());
  assert.equal(resizes, 1);
  assert.equal(sketch.flock.length, 6);
  assert.equal(sketch.flock[0], original);
  assert.equal(original.position.x, 40);
  assert.equal(original.position.y, 45);
  assert.equal(original.position.x - original.body[0].x, 8);
  assert.equal(original.position.y - original.body[0].y, 7);
  assert.equal(original.velocity.x, 1);
  assert.equal(draws, 12);
  assert.equal(stills, 6);
});
