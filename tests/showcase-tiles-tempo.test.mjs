import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../static/showcase/tiles-engine.js", import.meta.url), "utf8");

function nativeFrames(timestamps, width = 320, height = 640, density = 65) {
  let seed = 8675309;
  const math = Object.create(Math);
  math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const queue = [];
  let operations = [];
  class Canvas {
    constructor() {
      this.id = "artwork";
      this.offsetWidth = this.width = width;
      this.offsetHeight = this.height = height;
      this.ctx = {
        canvas: this,
        fillStyle: null,
        clearRect() {},
        fillRect(...values) {
          operations.push([this.fillStyle, ...values.map(value => Math.round(value * 1e7) / 1e7)]);
        },
      };
    }
    getContext() { return this.ctx; }
  }
  const canvas = new Canvas();
  const context = {
    Math: math, HTMLCanvasElement: Canvas,
    document: { getElementById: () => canvas },
    requestAnimationFrame: callback => queue.push(callback),
    console,
  };
  vm.runInNewContext(source, context);
  context.WavingTiles.WavingTiles("artwork", ["#1A5CAC", "#2475C4", "#3EA3E1", "#D8F5F3"], "#1A5CAC", density);
  let first;
  for (const timestamp of timestamps) {
    assert.equal(queue.length, 1);
    operations = [];
    queue.shift()(timestamp);
    first ||= JSON.stringify(operations);
  }
  return { first, last: JSON.stringify(operations) };
}

function interval(rate) {
  return Array.from({ length: rate + 1 }, (_, i) => i * 1000 / rate);
}

test("native geometry and exact tile colours match across refresh rates", () => {
  const thirty = nativeFrames(interval(30));
  const sixty = nativeFrames(interval(60));
  const oneTwenty = nativeFrames(interval(120));
  assert.equal(thirty.last, sixty.last);
  assert.equal(sixty.last, oneTwenty.last);
  assert.notEqual(sixty.first, sixty.last, "the actual native tile field must move");
});

test("a forced paused redraw using the same active timestamp preserves phase", () => {
  const normal = interval(60);
  const pauseResize = [...normal.slice(0, 31), 500, 500, ...normal.slice(31)];
  assert.equal(nativeFrames(normal).last, nativeFrames(pauseResize).last);
});
