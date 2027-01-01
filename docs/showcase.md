# Native homepage artwork

The Hugo homepage loads these three isolated, same-origin renderer frames through
`assets/js/showcase.js`. The existing site theme controller emits the
`themechange` event. Only one renderer plays at a time; hidden or paused
frames stop drawing. The controller's timer runs for 60 seconds of eligible
visible time and chooses a random approved palette each time an engine appears, excluding its last palette in that theme. No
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
  axis-aligned fillRect, cached contexts, and CSS-provided background. A bounded cache memoises the exact native cosine interpolation, while consecutive identical fill styles avoid redundant canvas state updates. No native geometry, colour, density or timing changes. At the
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
  viewports. Hugo publishes native renderer HTML, CSS, scripts and dependency files under
  one content-addressed directory. Any source change creates a new directory
  and all relative imports resolve within that version, avoiding mixed caches.
- **Flow Fields:** `flow-engine.js` is the compiled native project renderer
  from [4ad6184](https://github.com/mjpeake/flowfields/commit/4ad61845cb3cd4896f66956dbd018e54e70f2d0e)
  on the isolated `showcase-continuous-trails` branch.
  SHA-256: `1eb081f0591000fe62f8f4c500c8fc9470edcea1417149317523c5f952a114bb`.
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
  approaches visual equilibrium before the initial frame. The player opts into
  `continuousDirectCanvas`, using the exact existing CSS artwork background
  and the visible canvas as the transparent history surface. It avoids an
  additional full-size backing canvas and per-frame clear/fill/copy, while
  reusing particle storage on respawns. Native CPU-canvas benchmarks for the
  same seed at 1363×768 and 393×852 produced byte-identical composited PNGs at
  0 and 6 seconds; median draw time dropped 42–58% and 47–57% respectively
  across two runs. The native upstream Perlin implementation is unchanged.
  The host enables
  `continuousAsyncWarmup`, preparing the same complete field in bounded tasks
  and announcing readiness only when finished. The supported source modes
  are standalone progressive drawing and opt-in conventional advection;
  unmerged experimental variants were removed. Native async initial return
  measured 9.2/5.1ms desktop/mobile, complete readiness 7.52/2.31s, with p95
  event-loop gaps 23.4/29.9ms in this run; both final 0/6s PNG pairs were
  byte-identical. The homepage prepares one paused standby before switching.
  These are CPU canvas measurements, not browser FPS.
  The painting continues until the
  showcase switches, rather than freezing or clearing in unison. Rendering
  is capped to 30 Hz while motion uses elapsed time. Paused and hidden scenes
  stop; reduced motion uses a native finished still. A theme palette change
  retints direct transparent history and changes future inks in place, retaining
  live particle positions, trail alpha and playback state without re-running
  the 37-second pre-roll. Same-family inks require no pixel rewrite; mono
  tint is exact, and unrelated historical colour mixtures are transferred to
  mixtures of the new authored stops while future strokes use exact colours.
  Desktop/mobile CPU-canvas theme latency measured 4.1/1.6ms mono, 7.8/0.54ms
  same-family and 166/90ms unrelated, compared with seconds of native setup.
  Every history alpha pixel was equal before/after in all six samples. The approach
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

This checks palette membership and exact colours, random palette membership, no immediate repeats, engine order, 60-second
timer and progress, pause/resume, reduced motion, background-tab timing, rapid-switch frame retirement,
theme restoration, same-origin readiness messages, and native Waving Tiles canvas geometry/colour equivalence across refresh rates and paused redraws. The responsive Hugo
homepage additionally needs a browser run to verify its rendered visuals. The progress display updates at 10 Hz against the actual elapsed-time rotation clock, and the controller retains at most one outgoing still during a swap.

Resize the Boids canvas natively, preserve existing positions and trail shapes,
recalculate native density, and redraw paused artwork without advancing it.
Theme changes retain the current slideshow remainder, and hovered titles or
hidden pages suspend rotation until the visitor leaves or returns.

### Static fallback

The first paint uses an authentic seeded native Waving Tiles frame in the
approved Riptide palette, at 3840×2160 landscape and 1440×2560 portrait.
The exact vendored renderer emitted its native fillRect geometry at those
resolutions (seed 8675309, initial timestamp 0); Cairo rasterized the
fractional-axis-aligned rectangles against the original palette background.
The originals are WebP quality 84, not enlarged gallery images. Hugo emits
smaller responsive widths and the browser chooses based on viewport, DPR and
orientation. Native artwork replaces the still only after readiness. The
existing gallery artworks are not changed.
