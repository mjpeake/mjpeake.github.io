// Native homepage showcase: one controller, one timer, one active scene.
// The shared palette policy also runs inside each native renderer frame.
(async function () {
  const stage = document.getElementById("stage6");
  if (!stage) return;
  const layers = stage.querySelector(".artwork-layers");
  const title = stage.querySelector("#work-title");
  const subtitle = stage.querySelector("#work-series");
  const pauseButton = stage.querySelector("#motion6");
  const switchButton = stage.querySelector("#next8");
  const progress = stage.querySelector(".progress9");
  const controls = stage.querySelector(".showcase-controls");
  if (!layers || !title || !subtitle || !pauseButton || !switchButton || !progress) return;

  const base = new URL(stage.dataset.showcaseBase, document.baseURI);
  const {
    SHOWCASE_DURATION: duration, engines, projects, paletteIds, nextPalette, paletteConfig, sameStops,
  } = await import(new URL("palettes.js", base).href);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  let dark = root.dataset.theme === "dark";
  let paused = reducedMotion.matches;
  try { paused ||= sessionStorage.getItem("showcase-paused") === "true"; } catch {}
  let titleHovered = false;
  let pageHidden = false;
  let visible = true;
  let active = null;
  let loading = null;
  let retired = null;
  let prepared = null;
  let prepareTimer = null;
  let count = 0;
  let remaining = duration;
  let started = null;
  let clock = null;
  let progressTimer = null;
  let controlsTimer = null;
  let explicitPlayFocus = null;
  const seen = new Map();
  const key = engine => `${dark ? "dark" : "light"}:${engine}`;
  const paletteForNext = engine => nextPalette(engine, dark, seen.get(key(engine)));

  function post(scene, action, extra = {}) {
    scene?.frame.contentWindow?.postMessage(
      { channel: "homepage-showcase", token: scene.token, action, ...extra }, location.origin
    );
  }

  const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7z"/></svg>';
  const pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';

  function canPlay() {
    return !paused && !document.hidden && !pageHidden && visible;
  }

  function syncPlayback() {
    const playing = canPlay();
    pauseButton.disabled = !active;
    // Only the committed frame runs; a loading frame draws one still for
    // readiness. This avoids two CPU-intensive animations running at once.
    post(active, playing ? "play" : "pause");
    post(loading, "pause");
    const label = paused ? "Play showcase" : "Pause showcase";
    pauseButton.setAttribute("aria-label", label);
    pauseButton.setAttribute("title", label);
    pauseButton.dataset.state = paused ? "paused" : "playing";
    pauseButton.innerHTML = paused ? playIcon : pauseIcon;
    reconcilePreparation();
    paintProgress();
  }

  function focusBlocksRotation() {
    const focused = document.activeElement;
    return focused && stage.contains(focused) &&
      focused.matches(".scene6-caption a:focus-visible, .scene6-caption button:focus-visible") &&
      focused !== explicitPlayFocus;
  }

  function paintProgress() {
    const left = started === null ? remaining : Math.max(0, remaining - (performance.now() - started));
    const elapsed = duration - left;
    progress.style.setProperty("--progress", String(Math.min(1, Math.max(0, elapsed / duration))));
    const value = String(Math.floor(elapsed / 1000));
    if (progress.getAttribute("aria-valuenow") !== value) progress.setAttribute("aria-valuenow", value);
    const seconds = Math.ceil(left / 1000);
    const state = loading ? "Preparing animation" :
      paused || reducedMotion.matches ? "Paused" :
      started === null ? "Rotation paused" : null;
    const description = state ? `${state} · ${seconds} seconds remaining` : `${seconds} seconds until next animation`;
    if (progress.getAttribute("aria-valuetext") !== description) progress.setAttribute("aria-valuetext", description);
    // A 60-second line moves less than one CSS pixel in 100ms. Do not
    // compete with native art rendering for every display refresh.
    if (started !== null) progressTimer = setTimeout(paintProgress, 100);
  }

  function stopClock() {
    if (clock !== null) clearTimeout(clock);
    if (progressTimer !== null) clearTimeout(progressTimer);
    clock = null;
    progressTimer = null;
    if (started !== null) {
      remaining = Math.max(0, remaining - (performance.now() - started));
      started = null;
    }
    paintProgress();
  }

  function schedule() {
    stopClock();
    if (!active || loading || !canPlay() || reducedMotion.matches || focusBlocksRotation() || titleHovered) return;
    started = performance.now();
    clock = setTimeout(() => {
      stopClock();
      switchAnimation();
    }, remaining);
    paintProgress();
  }

  function label(scene) {
    const project = projects[scene.engine];
    title.textContent = project.name;
    title.href = project.url;
    subtitle.textContent = scene.config.name;
  }

  function cancelLoading() {
    if (!loading) return;
    clearTimeout(loading.timeout);
    loading.element.remove();
    loading = null;
  }

  function retire(scene) {
    if (!scene) return;
    post(scene, "pause");
    scene.element.style.zIndex = "0";
    // Retain at most one still image for the crossfade. Fast successive manual
    // swaps must not accumulate old full-viewport canvases or iframe heaps.
    if (retired) {
      clearTimeout(retired.retireTimer);
      retired.element.remove();
    }
    retired = scene;
    scene.retireTimer = setTimeout(() => {
      scene.element.remove();
      if (retired === scene) retired = null;
    }, 480);
  }

  function commit(scene) {
    if (loading !== scene) return;
    clearTimeout(scene.timeout);
    const old = active;
    loading = null;
    active = scene;
    seen.set(key(scene.engine), scene.config.id);
    scene.element.classList.add("active");
    scene.element.style.zIndex = "1";
    scene.frame.classList.add("ready");
    retire(old);
    if (scene.resetClock) remaining = duration;
    label(scene);
    progress.hidden = false;
    syncPlayback();
    schedule();
  }

  function armLoadTimeout(scene) {
    if (!scene) return;
    clearTimeout(scene.timeout);
    scene.timeout = null;
    // Browser animation frames stop when hidden. Do not report a failure
    // while the user is in another tab or has scrolled away from the hero.
    if (!visible || document.hidden || pageHidden) return;
    scene.timeout = setTimeout(() => {
      if (loading !== scene) return;
      cancelLoading();
      if (!active) subtitle.textContent = "Still image · animation unavailable";
      else {
        // A failed load should not spin retries at zero remaining time.
        remaining = duration;
        syncPlayback();
        schedule();
      }
    }, scene.engine === "flow" ? 20000 : 12000);
  }

  function createScene(engine, palette, resetClock) {
    const config = paletteConfig(engine, palette, dark);
    const project = projects[engine];
    const element = document.createElement("div");
    element.className = "scene-layer";
    element.setAttribute("aria-hidden", "true");
    element.style.backgroundColor = config.background;
    const frame = document.createElement("iframe");
    frame.title = `${project.name} animation`;
    frame.tabIndex = -1;
    frame.draggable = false;
    element.append(frame);
    return { engine, config, element, frame, token: `scene-${++count}`,
      resetClock, dark, ready: false };
  }

  function startFrame(scene) {
    const { engine, config, frame, token } = scene;
    layers.append(scene.element);
    // Give the native frame an initial still, then start on readiness.
    const url = new URL(projects[engine].page, base);
    url.hash = new URLSearchParams({ token, dark: scene.dark ? "1" : "0", palette: config.id, paused: "1" });
    frame.src = url.href;
  }

  function cancelPreparation() {
    clearTimeout(prepareTimer);
    prepareTimer = null;
    if (prepared) {
      clearTimeout(prepared.timeout);
      prepared.element.remove();
      prepared = null;
    }
  }

  function eligibleToPrepare() {
    return active?.engine === "boids" && !loading && canPlay() && !reducedMotion.matches;
  }

  function reconcilePreparation() {
    if (!eligibleToPrepare()) {
      cancelPreparation();
      return;
    }
    if (prepared) {
      if (prepared.dark === dark) return;
      cancelPreparation();
    }
    if (prepareTimer !== null) return;
    // Wait until the outgoing scene's crossfade has retired. The next Flow
    // player prepares only one initial still, stays hidden and paused, and
    // consumes no slideshow time until it actually becomes active.
    prepareTimer = setTimeout(() => {
      prepareTimer = null;
      if (!eligibleToPrepare()) return;
      const scene = createScene("flow", paletteForNext("flow"), true);
      prepared = scene;
      startFrame(scene);
      scene.timeout = setTimeout(() => {
        if (prepared === scene) cancelPreparation();
      }, 20000);
    }, 500);
  }

  function loadScene(engine, palette, resetClock = true) {
    stopClock();
    cancelLoading();
    if (engine === "flow" && prepared?.dark === dark && prepared.config.id === palette) {
      const scene = prepared;
      prepared = null;
      clearTimeout(scene.timeout);
      scene.resetClock = resetClock;
      loading = scene;
      if (scene.ready) commit(scene);
      else {
        armLoadTimeout(scene);
        syncPlayback();
      }
      return;
    }
    cancelPreparation();
    const scene = createScene(engine, palette, resetClock);
    loading = scene;
    startFrame(scene);
    armLoadTimeout(scene);
    syncPlayback();
  }

  function switchAnimation() {
    const current = loading || active;
    const engine = engines[(engines.indexOf(current?.engine) + 1) % engines.length];
    // A warmed Flow scene already has its random palette. Reuse that draw
    // instead of choosing again and throwing away the prepared canvas.
    const palette = engine === "flow" && prepared?.dark === dark
      ? prepared.config.id : paletteForNext(engine);
    loadScene(engine, palette);
  }

  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.data?.channel !== "homepage-showcase" ||
        event.data.action !== "ready") return;
    const scene = [loading, prepared].find(candidate => candidate &&
      event.source === candidate.frame.contentWindow && event.data.token === candidate.token);
    if (!scene) return;
    scene.ready = true;
    if (scene === prepared) {
      clearTimeout(scene.timeout);
      return;
    }
    commit(scene);
  });

  // The shared site theme controller owns storage, system preferences and the
  // theme button. Apply new palettes only after its documented theme event.
  document.addEventListener("themechange", event => {
    const nextDark = event.detail.theme === "dark";
    if (dark === nextDark) return;
    dark = nextDark;
    const scene = loading || active;
    if (!scene) return;
    const ids = paletteIds(scene.engine, dark);
    const palette = ids.includes(scene.config.id) ? scene.config.id : paletteForNext(scene.engine);
    const config = paletteConfig(scene.engine, palette, dark);
    // Flow Fields can replace its palette within its existing native player.
    // Keep the iframe and elapsed scene time, even when the target theme uses
    // a different palette. Tiles still needs a rebuild when its stops change.
    const rebuild = loading || (scene.engine !== "flow" && palette !== scene.config.id) ||
      (scene.engine === "tiles" && !sameStops(config.colors, scene.config.colors));
    if (rebuild) {
      // Native tile gradients capture their ordered stops at startup. Rebuild
      // only when those stops actually change; keep the 60s timer remainder.
      loadScene(scene.engine, palette, Boolean(loading?.resetClock));
    } else {
      const changed = scene.config.id !== config.id || scene.config.background !== config.background ||
        !sameStops(scene.config.colors, config.colors);
      scene.config = config;
      scene.element.style.backgroundColor = config.background;
      seen.set(key(scene.engine), config.id);
      if (scene.engine === "flow") {
        if (changed) post(scene, "theme", { dark, palette: config.id });
      } else post(scene, "theme", { dark });
      label(scene);
      syncPlayback();
      schedule();
    }
  });

  pauseButton.addEventListener("click", () => {
    paused = !paused;
    try { sessionStorage.setItem("showcase-paused", String(paused)); } catch {}
    explicitPlayFocus = paused ? null : pauseButton;
    syncPlayback();
    schedule();
  });
  switchButton.addEventListener("click", switchAnimation);
  reducedMotion.addEventListener("change", event => {
    if (event.matches) paused = true;
    syncPlayback();
    schedule();
  });
  document.addEventListener("visibilitychange", () => {
    armLoadTimeout(loading);
    syncPlayback();
    schedule();
  });

  window.addEventListener("pagehide", () => {
    pageHidden = true;
    armLoadTimeout(loading);
    syncPlayback();
    schedule();
  });
  window.addEventListener("pageshow", () => {
    pageHidden = false;
    armLoadTimeout(loading);
    syncPlayback();
    schedule();
  });
  title.addEventListener("pointerenter", () => { titleHovered = true; schedule(); });
  title.addEventListener("pointerleave", () => { titleHovered = false; schedule(); });

  // Interaction exposes controls without allowing selection/drag over the art.
  for (const type of ["selectstart", "dragstart"]) {
    stage.addEventListener(type, event => {
      if (!event.target.closest(".scene6-caption")) event.preventDefault();
    });
  }
  function revealControls() {
    stage.classList.add("controls-visible");
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => stage.classList.remove("controls-visible"), 2500);
  }
  stage.addEventListener("pointermove", revealControls);
  stage.addEventListener("pointerdown", revealControls);
  stage.addEventListener("pointerleave", () => stage.classList.remove("controls-visible"));
  stage.addEventListener("focusin", () => {
    explicitPlayFocus = null;
    schedule();
  });
  stage.addEventListener("focusout", () => {
    explicitPlayFocus = null;
    setTimeout(schedule, 0);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].intersectionRatio >= 0.05;
      armLoadTimeout(loading);
      syncPlayback();
      schedule();
    }, { threshold: 0.05 }).observe(stage);
  }

  // Preserve the engine order, with a fresh random palette for each visit.
  if (controls) controls.hidden = false;
  loadScene("tiles", paletteForNext("tiles"));
})().catch(error => {
  console.error("Could not initialise the homepage showcase", error);
  const subtitle = document.querySelector("#work-series");
  if (subtitle) subtitle.textContent = "Still image · animation unavailable";
  const controls = document.querySelector(".showcase-controls");
  if (controls) controls.hidden = true;
});
