// The top bar's one stop, the cog (ui specs frame.json regions.settings). No imports, so any screen's stepper can enter the bar.
// enterBar: the ring goes up from the screen's focus `id` (said on face screen `msgScreen`) onto the cog; the place it left is kept
// in ui.bar until a key or a finger takes the ring away or the screen changes (game.mjs goScreen). Leaving puts the ring back on
// exactly that item. The cog's ✓ and a tap open Settings; in Settings they do nothing.
// Not on Idle, under a panel, while a care moment runs (it ends when the ring is full), or on a screen with no bar (ui.barOn).
export function enterBar(host, msgScreen, id) {
  if (host.ui.idle || host.ui.panel || !host.ui.barOn) return false;
  const mode = host.ui.screen === "settings" ? host.ui.settings?.mode : null;
  const bring = ["bring", "lost", "takeover"].includes(mode);   // a held ✓ step stays on the panel
  if (bring) return false;
  const care = host.ui.hab?.care;
  if (host.ui.screen === "pods" && care && !care.moment.done) return false;   // the moment runs: the ring stays on her
  host.ui.bar = { screen: host.ui.screen, msgScreen, focus: id };
  return true;
}
// The cog opens Settings and keeps where it was opened from, for Settings' ←: the screen, the ring (the room's: the place the pad left,
// or where a finger found it; the list's: the whole of the Vivarium's state) and the word the foot's ← carries (the screen's name,
// settings.json strings.backFrom: the Library, the Nursery, the Vivarium, the Companion bench, the Map room).
const nameOf = (host, screen) => {
  const { ui } = host, names = host.specs.settings.strings.backFrom;
  if (screen === "habitat") return host.st.mibis.find((one) => one.id === ui.hab.id)?.name || names.habitat;
  return names[screen.startsWith("library") ? "library" : screen] || null;
};
function openSettings(host) {
  const { ui } = host, screen = ui.screen, room = screen === "vivarium" && ui.viv.view === "room";
  const ring = room ? (ui.bar?.focus ?? ui.viv.f) : null, viv = screen === "vivarium" && !room ? { ...ui.viv } : null;
  const word = nameOf(host, screen);
  host.goto("settings"); ui.settings.ret = { screen: room ? "home" : screen, ring, viv, word };
}
const isBarVerb = (msg) => msg.t === "intent"
  && (msg.verb === "bar:enter" || msg.verb === "bar:leave" || (msg.target === "frame" && msg.verb === "settings"));
// A face message on the bar (bar:enter with the focus id it came from as target, bar:leave, frame/settings); any other key or
// finger takes the ring off the cog. true when the message was the bar's own. `onMessage` is the host's face-message function:
// it puts the focus id back on its screen.
export function barMessage(host, msg, onMessage) {
  if (msg.t !== "intent" && msg.t !== "focus") return false;
  if (!isBarVerb(msg)) { host.ui.bar = null; return false; }
  if (host.holding()) return false;
  if (msg.verb === "bar:enter") enterBar(host, msg.screen, msg.target);
  else if (msg.verb === "bar:leave") {
    const was = host.ui.bar; host.ui.bar = null;
    if (was && was.screen === host.ui.screen) {   // the ring goes back as a focus message on the screen it left
      Object.assign(msg, { screen: was.msgScreen, target: was.focus });
      msg.t = "focus"; delete msg.verb;
      onMessage(host, msg);
    }
  } else if (host.ui.screen !== "settings") openSettings(host);
  return true;
}
// The foot's left while the ring is on the cog: ✓ opens Settings, so it says the screen's name;
// in Settings ✓ does nothing, so it is empty.
export function barLine(ui, screen, line, settingsTitle) {
  if (!ui.bar) return line;
  if (screen === "settings") delete line.ok; else line.ok = settingsTitle;
  return line;
}
