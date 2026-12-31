// Minimal, private same-origin iframe playback contract. The controller creates
// one channel token per scene; reject messages from other frames and origins.
export function playerChannel() {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("token");
  const listeners = new Set();
  window.addEventListener("message", event => {
    if (event.source !== parent || event.origin !== location.origin ||
        event.data?.channel !== "homepage-showcase" || event.data.token !== token) return;
    for (const listener of listeners) listener(event.data);
  });

  return {
    palette: params.get("palette"),
    dark: params.get("dark") === "1",
    paused: params.get("paused") === "1",
    listen: listener => listeners.add(listener),
    ready: () => parent.postMessage({ channel: "homepage-showcase", token, action: "ready" }, location.origin)
  };
}
