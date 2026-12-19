// The key field of Bring in a realm: the web page's own text input, laid over the box the face draws (settings.json regions.wide.field.rect),
// so a tap on it brings up the device's own keyboard and a keyboard types into it. It is clear: the face draws what is typed, regrouped
// as the key step's grid. The Station has no keyboard of its own; nothing here is on the face.
//   wanted()   whether the field is up now (the step is open and the file asks for a key)
//   typed      get/set the text typed (UI.settings.typed)
//   act, release  the Station's key calls: Enter is ✓ (held for the hold ring), Escape is ←
export function mountKeyField({ parent, embed, rect, wanted, get, set, act, release }) {
  const input = document.createElement("input");
  Object.assign(input, { type: "text", id: "keyField", autocapitalize: "characters", autocomplete: "off", spellcheck: false, enterKeyHint: "done" });
  input.setAttribute("aria-label", "Your recovery key");
  input.className = "key-field"; input.hidden = true; parent.appendChild(input);
  input.addEventListener("input", () => set(input.value));
  input.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") { event.preventDefault(); if (!event.repeat) act("confirm"); }
    else if (event.key === "Escape") { event.preventDefault(); act("back"); }
  });
  input.addEventListener("keyup", (event) => { if (event.key === "Enter") release("confirm"); });
  input.addEventListener("blur", () => release("confirm"));
  let shown = false, tries = 0;
  return {
    input,
    // each frame: shown or hidden, and laid over the box (the screen's own scale and place)
    sync(screen) {
      const up = wanted();
      if (up !== shown) {
        shown = up; input.hidden = !up;
        tries = up ? 120 : 0;
        if (up) input.value = get(); else input.blur();
      }
      if (!up) return;
      if (tries > 0 && document.activeElement !== input) { tries--; input.focus(); } else tries = 0;   // the picker that just closed may have kept the focus: asked again for a moment, then left to the player
      const scale = embed ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--embed-s")) || 1 : screen.clientWidth / 1024, [x, y, w, h] = rect(), ox = embed ? 0 : screen.offsetLeft, oy = embed ? 0 : screen.offsetTop;
      Object.assign(input.style, { left: ox + x * scale + "px", top: oy + y * scale + "px", width: w * scale + "px", height: h * scale + "px" });
      if (input.value !== get()) input.value = get();
    },
  };
}
