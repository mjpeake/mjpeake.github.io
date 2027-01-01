(function () {
  const modal = document.getElementById("image-fullscreen");
  const modalImg = document.getElementById("image-fullscreen-content");
  const caption = document.getElementById("image-fullscreen-caption");
  if (!modal || !modalImg || !caption || typeof modal.showModal !== "function") return;

  const closeButton = modal.querySelector("[data-gallery-close]");
  const prevButton = modal.querySelector("[data-gallery-prev]");
  const nextButton = modal.querySelector("[data-gallery-next]");
  const triggers = Array.from(document.querySelectorAll(".image-fullscreen-target"));
  if (!closeButton || !prevButton || !nextButton || !triggers.length) return;

  let activeIndex = 0;
  let activeTrigger = null;
  function updateFragment(fragment) {
    const url = new URL(location.href);
    url.hash = fragment;
    history.replaceState(history.state, "", url);
  }

  function setActiveImage(index) {
    activeIndex = (index + triggers.length) % triggers.length;
    const trigger = triggers[activeIndex];
    modalImg.parentElement.scrollTop = 0;
    updateFragment(trigger.dataset.galleryId);
    modalImg.src = trigger.href;
    modalImg.alt = trigger.dataset.galleryAlt;
    caption.textContent = trigger.dataset.galleryType + " — " + trigger.dataset.galleryTitle + ". " + trigger.dataset.galleryAlt;
  }

  function openModal(index, trigger) {
    activeTrigger = trigger;
    setActiveImage(index);
    modal.showModal();
    document.documentElement.classList.add("gallery-modal-open");
    closeButton.focus({ preventScroll: true });
  }

  function closeModal() {
    if (modal.open) modal.close();
  }

  modal.addEventListener("close", () => {
    document.documentElement.classList.remove("gallery-modal-open");
    modalImg.removeAttribute("src");
    const current = triggers[activeIndex];
    if (location.hash === "#" + current.dataset.galleryId) updateFragment("");
    activeTrigger?.focus();
    activeTrigger = null;
  });
  triggers.forEach((trigger, index) => {
    trigger.addEventListener("click", event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openModal(index, trigger);
    });
  });
  function openFragment() {
    const fragment = location.hash.slice(1);
    const index = triggers.findIndex(trigger => trigger.dataset.galleryId === fragment);
    if (index < 0) { if (modal.open) closeModal(); return; }
    if (modal.open) setActiveImage(index);
    else openModal(index, triggers[index]);
  }
  window.addEventListener("hashchange", openFragment);
  // Fragment navigation can finish after a deferred script runs, replacing
  // its initial focus. Open only once the browser has completed navigation.
  if (document.readyState === "complete") requestAnimationFrame(openFragment);
  else window.addEventListener("pageshow", () => requestAnimationFrame(openFragment), { once: true });
  closeButton.addEventListener("click", closeModal);
  prevButton.addEventListener("click", () => setActiveImage(activeIndex - 1));
  nextButton.addEventListener("click", () => setActiveImage(activeIndex + 1));

  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });
  window.addEventListener("keydown", event => {
    if (!modal.open) return;
    if (event.key === "Tab") {
      if (!modal.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? nextButton : closeButton).focus();
        return;
      }
      const edge = event.shiftKey ? closeButton : nextButton;
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? nextButton : closeButton).focus();
      }
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setActiveImage(activeIndex + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
}());
