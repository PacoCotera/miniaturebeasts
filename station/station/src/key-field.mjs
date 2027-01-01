// A text field of the web page: its own text input, laid over a box the face draws, so a tap on it brings up the
// device's own keyboard and a keyboard types into it. It is clear: the face draws what is typed. Two are mounted
// (main.mjs): the key field of Bring in a realm (settings.json regions.wide.field.rect, regrouped as the key step's
// grid) and the name field of the namer on touch (namer.json regions.field.rect).
// The Station has no keyboard of its own; nothing here is on the face.
//   wanted()   whether the field is up now (the step is open and the file asks for a key)
//   typed      get/set the text typed (UI.settings.typed)
//   act, release  the Station's key calls: Enter is ✓ (held for the hold ring), Escape is ←
const FOCUS_TRIES = 120;

function made(parent, { id, label, autocapitalize }) {
  const input = document.createElement("input");
  Object.assign(input, { type: "text", id, autocapitalize, autocomplete: "off", spellcheck: false, enterKeyHint: "done" });
  input.setAttribute("aria-label", label);
  input.className = "key-field";
  input.hidden = true;
  parent.appendChild(input);
  return input;
}

// `composing`: the phone's keyboard is mid-word (the text in the input is the word being composed); `selecting`: whether the tap that
// focuses the input takes the whole text as selected, so the first letter typed replaces it
function wired(input, { set, act, release, selecting }, composing) {
  input.addEventListener("input", () => set(input.value));
  input.addEventListener("compositionstart", () => { composing.on = true; });
  input.addEventListener("compositionend", () => { composing.on = false; });
  input.addEventListener("click", () => { if (selecting()) input.select(); });
  input.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const call = { Enter: "confirm", Escape: "back" }[event.key];
    if (!call) return;
    event.preventDefault();
    if (!event.repeat) act(call);
  });
  input.addEventListener("keyup", (event) => { if (event.key === "Enter") release("confirm"); });
  input.addEventListener("blur", () => release("confirm"));
}

// the screen's own scale and place: the embed scales by --embed-s, the window by its width
function laid(screen, embed, box) {
  const [bx, by, bw, bh] = box;
  const style = embed ? getComputedStyle(document.documentElement) : null;
  const scale = embed ? parseFloat(style.getPropertyValue("--embed-s")) || 1 : screen.clientWidth / 1024;
  const left = embed ? 0 : screen.offsetLeft, top = embed ? 0 : screen.offsetTop;
  return { left: left + bx * scale + "px", top: top + by * scale + "px", width: bw * scale + "px", height: bh * scale + "px" };
}

// the picker that just closed may have kept the focus: asked again for a moment, then left to the player
function focused(input, tries) {
  if (tries <= 0) return 0;
  if (document.activeElement === input) return 0;
  input.focus();
  return tries - 1;
}

// `focus`: the field takes the focus when it comes up (the key field); not the name field, so the phone's keyboard
// does not cover the namer until a finger taps the name
export function mountKeyField({
  parent, embed, rect, wanted, get, set, act, release, selecting = () => false,
  id = "keyField", label = "Your recovery key", autocapitalize = "characters", focus = true,
}) {
  const input = made(parent, { id, label, autocapitalize });
  const now = { shown: false, tries: 0 }, composing = { on: false };
  wired(input, { set, act, release, selecting }, composing);
  // it comes up or goes away
  const toggled = (up) => {
    now.shown = up;
    input.hidden = !up;
    now.tries = up && focus ? FOCUS_TRIES : 0;
    if (up) input.value = get(); else input.blur();
  };
  return {
    input,
    // each frame: shown or hidden, and laid over the box
    sync(screen) {
      const up = wanted();
      if (up !== now.shown) toggled(up);
      if (!up) return;
      now.tries = focused(input, now.tries);
      Object.assign(input.style, laid(screen, embed, rect()));
      if (!composing.on && input.value !== get()) input.value = get();   // never mid-word: the keyboard would put the word back
    },
  };
}
