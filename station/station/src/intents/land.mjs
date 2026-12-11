// Your land's keys (land-build-2c): the Pods page state `land` (views/yourland-props.mjs). The Vivarium's "Your land" row opens it;
// ← returns to the Vivarium
// as it was (goScreen resets the wall on entry, so it is put back as her page does, intents/pods.mjs leavePage); ✓ opens today's
// list of the mibis on the land
// (the Vivarium's wall filtered to them), until the ring and touch job.
const podsOf = (host) => host.ui.pods;

export function openLand(host) {
  const pods = podsOf(host);
  pods.view = "land"; pods.page = null; pods.only = null; pods.arrival = null; pods.pageBack = null; pods.landBack = { ...host.ui.viv };
  host.goto("pods");
}

function leave(host) {
  const pods = podsOf(host), back = pods.landBack;
  pods.view = "nursery"; pods.landBack = null; host.goto("vivarium");
  return back;
}

export function landIntent(host, target, verb) {
  if (verb === "back") { const back = leave(host); if (back) Object.assign(host.ui.viv, back, { prev: null }); return; }
  if (verb !== "confirm") return;
  leave(host);
  Object.assign(host.ui.viv, { view: "wall", filter: "tucked", row0: 0, f: null, pick: null });
}
