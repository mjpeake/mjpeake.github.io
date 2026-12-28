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
    var frame = showcase.parentElement;
    var button = document.getElementById("showcase-motion");
    var playing = !motion.matches;
    var userPaused = false;
    var firstFrame = true;
    var hideControls;

    // Let the sketch advance at its native rate. Keep its canvas responsive
    // through CSS without re-seeding the flock on a change of orientation.
    sketch.windowResized = undefined;
    sketch.draw = function () {
        if (firstFrame && !playing) {
            // Fill the ten-point trails before presenting a static frame.
            for (var i = 0; i < 12; i++) draw();
        } else if (playing) {
            draw();
        }
        firstFrame = false;
        if (!playing) sketch.noLoop();
    };

    function updateButton() {
        button.setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
        button.firstElementChild.className = playing ? "fas fa-pause" : "fas fa-play";
    }

    function setPlaying(value) {
        playing = value;
        if (playing) sketch.loop();
        else if (!firstFrame) sketch.noLoop();
        updateButton();
    }

    function revealControls() {
        frame.dataset.motionControls = "visible";
        clearTimeout(hideControls);
        hideControls = setTimeout(function () {
            delete frame.dataset.motionControls;
        }, 2500);
    }

    updateButton();
    button.hidden = false;
    frame.addEventListener("pointermove", revealControls);
    frame.addEventListener("pointerdown", revealControls);
    button.addEventListener("click", function () {
        userPaused = playing;
        setPlaying(!playing);
        revealControls();
    });
    motion.addEventListener("change", function () {
        setPlaying(!motion.matches && !userPaused);
    });

    syncShowcaseTheme(initialTheme);

    document.addEventListener("themechange", function (event) {
        syncShowcaseTheme(event.detail && event.detail.theme);
    });
});
