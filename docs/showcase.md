# Native homepage artwork

The Hugo homepage loads these three isolated, same-origin renderer frames through
`assets/js/showcase.js`. The existing site theme controller emits the
`themechange` event. Only one renderer plays at a time; hidden or paused
frames stop drawing. The controller's timer runs for 40 seconds of eligible
visible time and uses independent palette rotations for each engine and theme. No
design-study query options are present.

## Sources

- **Colourful Boids:** the existing `static/vendor/colourfulboids.js` is unchanged
  from website commit [20efc253](https://github.com/mjpeake/mjpeake.github.io/commit/20efc25310ec53454cdcfdf6de5a79eaae210a29).
  SHA-256: `017aa4786bc2ed1972b61d6f5e7efd9401b35a7c62e0db103fb8e3659c25783e`.
  Its existing native flock, trail drawing and `setBodyColor()` are used with
  palette and playback controls only. The project is
  [Colourful Boids](https://github.com/mjpeake/colourfulboids).
- **Waving Tiles:** `tiles-engine.js` derives from
  [205e6dbe8d039ebf16d5328b61ee2ab13ef9a8a6](https://github.com/mjpeake/wavingtiles/tree/205e6dbe8d039ebf16d5328b61ee2ab13ef9a8a6),
  whose original renderer SHA-256 is
  `4ca4ae306a5336770467e2c5f49feef0aff33c81296ededa6410aedf09b78c98`.
  It is the same approved homepage-only adaptation: native geometry/noise and
  ordered palette stops retained, clearRect on unchanged canvas sizes, direct
  axis-aligned fillRect, cached contexts, and CSS-provided background. At the
  owner's request its original fixed timestep was tuned to **0.05 phase
  units/second of active elapsed time** (one-third slower than the original
  60 Hz cadence, and two-thirds faster than the first homepage adaptation), so higher refresh rates do not make
  tiles move faster and pausing does not advance the phase. The native gradient
  is recreated only when changing the actual foreground stops. This allows
  dark mode to restore its full native palette without colour substitutions.
- **Flow Fields:** `flow-engine.js` is the compiled native project renderer
  from [62e9c27](https://github.com/mjpeake/flowfields/commit/62e9c27f49a83df32a4f479c4a0aa711e98baaf5)
  on the isolated `restore-progressive-drawing` branch.
  SHA-256: `51d3a69ceff7979f5e9d52b0402ec8b93a0040ed33bb2b079948950ecf0c5059`.
  It reuses the original integrated Perlin vector paths rather than a mask
  or CSS reveal; growing tips are composited onto the completed layer-order
  paths, preserving the same-seed final raster. The showcase requests a
  12-second draw and a small 6% native initial preview. It holds the final
  composition until the next scene, respects pause and reduced motion, and
  starts a new native composition when changing theme palettes. In the
  Flow Fields source checkout, run `npm run build && npm test` for the
  progressive timing, final fidelity, pause/visibility and lifecycle tests.
- The exact palette stops in `palettes.js` come from the approved Ridgeline
  [gradient catalogue](https://github.com/mjpeake/style-guides/blob/main/ui-design/gradients/README.md)
  and the original Waving Tiles presets. The selected light scheme omits the
  darkest authored stop and reserves the next-darkest exact stop for the
  background. Dark keeps the original palette. Monochrome uses the cinematic
  neutral backgrounds and native trail inks.

Native project licences accompany the renderer. The homepage-specific
adapters do not reimplement the animation algorithms. The live project main branches and deployed demos are unchanged. Flow Fields has a
separate restoration branch for review.

## Verification

Run from the website repository root:

```sh
node --test tests/showcase*.test.mjs
```

This checks palette membership and exact colours, rotation order, 40-second
timer and progress, pause/resume, reduced motion, background-tab timing,
theme restoration, same-origin readiness messages, and native Waving Tiles canvas geometry/colour equivalence across refresh rates and paused redraws. The responsive Hugo
homepage additionally needs a browser run to verify its rendered visuals.
