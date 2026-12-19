// A sound the Companion's player makes for a moment on the Station's page (the hatch, a trait seen through the lens). The Station has no
// player of its own for these: it names the sound to the play page, which queues it on the Companion's sound queue (src/main-page.mjs).
// Standalone (no play page around the Station) nothing is asked.
export function companionSound(name) {
  if (typeof parent !== "undefined" && parent !== window) parent.postMessage(Object.fromEntries([["t", "mb-sound"], ["sound", name]]), location.origin);   // the play page's word, built as game.mjs builds its own
}
