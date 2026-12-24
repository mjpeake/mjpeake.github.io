document.addEventListener("DOMContentLoaded", function () {
    var showcase = document.getElementById("home-showcase");
    if (!showcase) return;
    if (showcase.dataset.showcaseInitialized === "true") return;

    showcase.dataset.showcaseInitialized = "true";

    var initialTheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    var style = window.getComputedStyle(showcase);
    var color = style.color;
    var bgColor = style.backgroundColor;

    function syncShowcaseTheme(theme) {
        var currentTheme = theme === "dark" ? "dark" : "light";
        showcase.dataset.showcaseInverted = String(currentTheme !== initialTheme);
    }

    // The local ColourfulBoids entry point returns its existing p5 sketch.
    var sketch = ColourfulBoids("home-showcase", color, bgColor);
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var button = document.getElementById("showcase-motion");
    function setPlaying(playing) {
        if (playing) sketch.loop();
        else sketch.noLoop();
        button.setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
        button.firstElementChild.className = playing ? "fas fa-pause" : "fas fa-play";
    }
    setPlaying(!motion.matches);
    button.hidden = false;
    button.addEventListener("click", function () { setPlaying(!sketch.isLooping()); });
    motion.addEventListener("change", function () { setPlaying(!motion.matches); });
    // A canvas resize clears the previous frame, including a paused one.
    new ResizeObserver(function () {
        if (!sketch.isLooping()) sketch.redraw();
    }).observe(sketch.canvas || showcase);

    syncShowcaseTheme(initialTheme);

    document.addEventListener("themechange", function (event) {
        syncShowcaseTheme(event.detail && event.detail.theme);
    });
});
