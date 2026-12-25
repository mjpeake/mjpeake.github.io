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

    var sketch = ColourfulBoids("home-showcase", color, bgColor);
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var draw = sketch.draw;
    var start;
    var lastFrame = 0;

    // Resizing the original demo re-seeds the flock. Keep this still responsive
    // through CSS instead, including after a change of orientation.
    sketch.windowResized = undefined;
    sketch.draw = function () {
        if (start === undefined) {
            // Fill the ten-point trails before the first paint, even in still mode.
            for (var i = 0; i < 12; i++) draw();
            start = performance.now();
        }
        var progress = (performance.now() - start) / 3200;
        if (motion.matches || progress >= 1) {
            sketch.noLoop();
            return;
        }
        // Ease the rate of simulation steps down to zero.
        var frame = Math.floor(96 * progress * (2 - progress));
        if (frame > lastFrame) {
            draw();
            lastFrame = frame;
        }
    };
    motion.addEventListener("change", function () {
        if (motion.matches) sketch.noLoop();
    });

    syncShowcaseTheme(initialTheme);

    document.addEventListener("themechange", function (event) {
        syncShowcaseTheme(event.detail && event.detail.theme);
    });
});
