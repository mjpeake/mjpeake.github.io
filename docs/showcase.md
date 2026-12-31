# Native homepage artwork

The Hugo homepage loads these three isolated, same-origin renderer frames through
`assets/js/showcase.js`. The existing site theme controller emits the
`themechange` event. Only one renderer plays at a time; hidden or paused
frames stop drawing. The controller's timer runs for 60 seconds of eligible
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
  owner's request its original fixed timestep was tuned to **0.15 phase
  units/second of active elapsed time** (the owner-selected tempo, twice
  the original 60 Hz cadence), so higher refresh rates do not make
  tiles move faster and pausing does not advance the phase. The native gradient
  is recreated only when changing the actual foreground stops. This allows
  dark mode to restore its full native palette without colour substitutions.
  The homepage requests **75 rows** (1.5× the preset density) where screen
  dimensions permit. The integer tile-size cap limits the actual native
  grid to 12,000 cells and at least 7 CSS pixels per tile. This preserves
  the same native shape/noise/tempo but avoids overly dense wide or short
  viewports. Renderer, palette policy, player and HTML entry point use
  content-derived version queries (renderer `3151ae5f`, palette `08591275`,
  player `652113cc`, entry `0fe34a82`) to avoid stale versions.
- **Flow Fields:** `flow-engine.js` is the compiled native project renderer
  from [cb8d249](https://github.com/mjpeake/flowfields/commit/cb8d249a0a14c1b1228ab31a157a7adf7a4a26fd)
  on the isolated `showcase-continuous-trails` branch.
  SHA-256: `b2fcc248f34f55a2250e11a3830a1ee8b7ca959d423faf14b6f493c41ed793c0`.
  The standalone [progressive restoration](https://github.com/mjpeake/flowfields/tree/restore-progressive-drawing)
  remains unchanged. The homepage uses conventional particle advection:
  actual particles advance through a shared, slowly evolving native Perlin
  field, depositing only translucent segments with 14.7-second exponential
  history decay. This creates depth from overlapping traces, without a bright
  foreground tail overlay or crossing unrelated older field slices. Fine
  1.05px strokes have 23% opacity (18% monochrome), closely aligned palette
  layers, 52% motion speed, and a responsive cap of 600 particles (360 on
  narrow screens), with density 2.3. Multiplicative transparent history
  decay scales inversely with the reduced head velocity, preserving physical
  trail length and palette colors; about 37 seconds of batched native pre-roll
  approaches visual equilibrium before the initial frame.
  The painting continues until the
  showcase switches, rather than freezing or clearing in unison. Rendering
  is capped to 30 Hz while motion uses elapsed time. Paused and hidden scenes
  stop; reduced motion uses a native finished still. A theme palette change
  starts a fresh native composition, preserving playback state. The approach
  takes inspiration from [Shiffman's Perlin flow field](https://thecodingtrain.com/challenges/24-perlin-noise-flow-field),
  [Hobbs's flow-field essay](https://www.tylerxhobbs.com/words/flow-fields),
  and [Agafonkin's persistent wind trails](https://medium.com/mapbox/how-i-built-a-wind-map-with-webgl-b63022b5537f),
  without using their code. In the Flow Fields checkout run `npm run build && npm test`
  (progressive and continuous lifecycle/timing tests).
- The exact palette stops in `palettes.js` come from the approved Ridgeline
  [gradient catalogue](https://github.com/mjpeake/style-guides/blob/main/ui-design/gradients/README.md)
  and the original Waving Tiles presets. The selected light scheme omits the
  darkest authored stop and reserves the next-darkest exact stop for the
  background. Dark keeps the original palette. Monochrome uses the cinematic
  neutral backgrounds and native trail inks.

Native project licences accompany the renderer. The homepage-specific
adapters do not reimplement the animation algorithms. The live project main branches and deployed demos are unchanged. Flow Fields has
separate progressive and continuous-motion branches for review.

## Verification

Run from the website repository root:

```sh
node --test tests/showcase*.test.mjs
```

This checks palette membership and exact colours, rotation order, 60-second
timer and progress, pause/resume, reduced motion, background-tab timing,
theme restoration, same-origin readiness messages, and native Waving Tiles canvas geometry/colour equivalence across refresh rates and paused redraws. The responsive Hugo
homepage additionally needs a browser run to verify its rendered visuals.
