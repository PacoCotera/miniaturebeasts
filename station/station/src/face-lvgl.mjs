// The page's side of the LVGL face: a transport. It loads face.mjs and face.wasm (built by prototypes/face/build.sh and published beside the page), runs LVGL's frames
// from the page's animation frame, copies the rectangles LVGL redrew onto the screen canvas, and speaks the bridge's wire format with the face: JSON messages in through a shared buffer
// (send), JSON messages out by polling (poll). The same messages cross a Unix socket on the Pi. The rules, the views and the specs stay in JavaScript; the face holds no game state.
//   messages in:  hello, palette, spec, asset, props, event, key, tap, drag        messages out: ready, focus, intent, done, log, error
// The face is driven by words only: there is no node path. Tests that need to place primitives by hand use face/tests/node-scene.mjs.
export const LV_KEYS = { up: 17, down: 18, right: 19, left: 20, confirm: 10, back: 27, home: 2, research: 114, library: 108, habitat: 98, dock: 100, bar: 9 };
export const CONTRACT = 1;
const TYPE_KEY = "t";   // the key that names a message's type on the wire
import { PROTOTYPES } from "../../ui/site-base.mjs";

export async function bootFace(base = new URL("face/dist/", PROTOTYPES), { test = false } = {}) {
  const t0 = performance.now();
  const create = (await import(new URL("face.mjs", base).href)).default;
  const M = await create({ locateFile: (p) => new URL(p, base).href });
  M._face_init();
  const W = M._face_width(), H = M._face_height(), version = M.UTF8ToString(M._face_version()), loadMs = performance.now() - t0;
  // ---- the wire, on the module's own memory ----
  const wire = {
    inCap: M._face_in_cap(), width: W, height: H, version,
    send: (b) => { M.HEAPU8.set(b, M._face_in_buf()); return M._face_send(b.length); },
    poll: () => { const p = M._face_poll(); return p ? M.UTF8ToString(p) : null; },
    // a picture's RGBA bytes (straight alpha) into the slot the face gave the last asset, stored as B, G, R, A
    pixels: (d, w, h) => { const hd = M._face_last_asset(), p = M._face_asset_pixels(hd), out = M.HEAPU8.subarray(p, p + w * h * 4); for (let i = 0; i < d.length; i += 4) { out[i] = d[i + 2]; out[i + 1] = d[i + 1]; out[i + 2] = d[i]; out[i + 3] = d[i + 3]; } return hd; },
    frame: (ms) => M._face_frame(ms), key: (code, phase) => { if (phase !== "up") M._face_key(code, 1); if (phase !== "down") M._face_key(code, 0); }, hash: () => M._face_hash() >>> 0,
    objects: () => M._face_object_count(), refused: () => M._face_node_refused(),
  };
  const f = faceTransport(wire, { test });
  let copied = 0, first = true;
  // The page's screen: a 2D context with no smoothing, the one place the page touches a canvas (present() below copies into it).
  // guard:canvas begin
  const display = (canvas) => { canvas.width = W; canvas.height = H; const ctx = canvas.getContext("2d"); ctx.imageSmoothingEnabled = false; return ctx; };
  // guard:canvas end
  // Copy the redrawn rectangles from LVGL's framebuffer (B, G, R, A in memory) to a 2D canvas context as RGBA.
  // guard:canvas begin
  function present(ctx) {
    const n = first ? 1 : M._face_dirty_count(), rects = first ? [0, 0, W, H] : Array.from(M.HEAP32.subarray(M._face_dirty_rects() >> 2, (M._face_dirty_rects() >> 2) + n * 4));
    first = false;
    const u32 = new Uint32Array(M.HEAPU8.buffer, M._face_fb(), W * H);
    for (let i = 0; i < n; i++) {
      const [x, y, w, h] = rects.slice(i * 4, i * 4 + 4), img = ctx.createImageData(w, h), out = new Uint32Array(img.data.buffer);
      for (let r = 0; r < h; r++) { let s = (y + r) * W + x, d = r * w; for (let c = 0; c < w; c++, s++, d++) { const v = u32[s]; out[d] = 0xff000000 | ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff); } }
      ctx.putImageData(img, x, y); copied += w * h;
    }
  }  // guard:canvas end
  const enc = new TextEncoder();
  return Object.assign(f, {
    M, loadMs, display, present, forceFull: () => { first = true; },
    stats: () => ({ frames: f.frames(), copiedPixels: copied, keys: M._face_key_count(), lastKey: M._face_last_key(), dirty: M._face_dirty_count(), pictures: f.pictures(), props: M._face_props_count(), events: M._face_event_count(), heap: M.HEAPU8.buffer.byteLength }),
    // the focus ring of the last scene: its target's box [x, y, w, h] in face px, or null when the scene drew no ring (the play page pans its phone window to it)
    focusBox: (() => { let q = 0; return () => { if (!M._face_focus_box) return null; q = q || M._malloc(16); const on = M._face_focus_box(q), b = Array.from(new Int32Array(M.HEAPU8.buffer, q, 4)); return on && b[2] > 0 && b[3] > 0 ? b : null; }; })(),
    pixel: (x, y) => { const p = M._face_fb() + (y * W + x) * 4; return [M.HEAPU8[p + 2], M.HEAPU8[p + 1], M.HEAPU8[p]]; },
    // the framebuffer as RGBA bytes (opaque), for a headless capture
    rgba: () => { const src = M.HEAPU8.subarray(M._face_fb(), M._face_fb() + W * H * 4), out = new Uint8Array(W * H * 4); for (let i = 0; i < out.length; i += 4) { out[i] = src[i + 2]; out[i + 1] = src[i + 1]; out[i + 2] = src[i]; out[i + 3] = 255; } return out; },
    // test mode: the layers a pass shows (1 chrome; 2 chrome and art; 3 all), the pixels outside the palette on the last frame
    // LVGL keeps a fixed number of invalid areas a refresh and redraws the whole screen on one more: the overflows so far (monotonic), and the cap
    invOverflows: () => M._face_inv_overflows() >>> 0, invCap: () => M._face_inv_cap(),
    pass: (n) => M._face_test_pass(n), hide: (name) => { const b = new TextEncoder().encode(name + "\0"), q = M._malloc(b.length); M.HEAPU8.set(b, q); M._face_test_hide(q); M._free(q); }, offPalette: () => M._face_test_offpalette(),
    // the test build only (face_wasm_node): a node of the last scene by its id string, { kind, box: [x, y, w, h] }, or null when no node has the id
    nodeOpa: M._face_test_node_opa ? (id) => { const b = enc.encode(id + "\0"), s = M._malloc(b.length); M.HEAPU8.set(b, s); const v = M._face_test_node_opa(s); M._free(s); return v; } : null,
    nodeBox: M._face_test_node_box ? (id) => { const b = enc.encode(id + "\0"), s = M._malloc(b.length), o = M._malloc(16); M.HEAPU8.set(b, s); const kind = M._face_test_node_box(s, o), v = new Int32Array(M.HEAPU8.buffer, o, 4), box = Array.from(v); M._free(s); M._free(o); return kind < 0 ? null : { kind, box }; } : null,
  });
}

// The transport over a wire, whatever carries it (the WebAssembly module's memory above; the native face's pipe in prototypes/playtest): the handshake, the messages in and out, the picture table and the props.
// wire: { inCap, width, height, version, send(bytes) -> rc, poll() -> JSON string or null, pixels(rgba, w, h) -> the last asset's handle (its pixels filled), frame(ms), key(code), hash() -> uint32, objects(), refused() }
export function faceTransport(wire, { test = false } = {}) {
  const W = wire.width, H = wire.height, version = wire.version;
  const enc = new TextEncoder();
  // ---- the wire ----
  const inCap = wire.inCap;
  const inbox = [];   // messages the face sent, parsed, in order
  function send(msg) {
    const b = enc.encode(typeof msg === "string" ? msg : JSON.stringify(msg));
    if (b.length > inCap) throw new Error(`the bridge's in-buffer holds ${inCap} bytes; a ${msg.t ?? "message"} of ${b.length} is refused`);
    const rc = wire.send(b); drain(); return rc;
  }
  function drain() { for (let p; (p = wire.poll());) inbox.push(JSON.parse(p)); }
  // The next message out (or the first of a type), parsed, or null.
  function poll(t) { drain(); const i = t ? inbox.findIndex((m) => m.t === t) : 0; return i >= 0 && inbox.length ? inbox.splice(i, 1)[0] : null; }
  // The errors the face has sent since the last call (consumed), as their words.
  const errors = () => { drain(); const out = []; for (let i = inbox.length - 1; i >= 0; i--) if (inbox[i].t === "error") out.unshift(inbox.splice(i, 1)[0].what); return out; };
  send({ t: "hello", contract: CONTRACT, test });
  const ready = poll("ready"), refused = poll("error");
  if (!ready) throw new Error("the LVGL face refused the handshake: " + (refused ? refused.what : "no answer"));
  let frames = 0;
  // A picture's pixels into the face (RGBA bytes, straight alpha: a picture's rgba(), stored as B, G, R, A), once per asset id, by the `asset` message: the face allocates the buffer for the id and the page fills it.
  // The table holds 256 pictures: a picture's slot is kept while its scene draws it and recycled, least recently used first, when a scene needs a slot and none is free;
  // a single scene that needs more than the table holds is refused loudly.
  const handles = new Map(); let sceneNo = 0; const limit = ready.limits.pictures;
  function handleOf(id, picture) {
    const have = handles.get(id); if (have) { have.used = sceneNo; return have.h; }
    const pic = picture(id); if (!pic) return -1;
    if (handles.size >= limit) {
      let victim = null; for (const [k, v] of handles) if (!v.pinned && v.used < sceneNo && (!victim || v.used < victim[1].used)) victim = [k, v];
      if (!victim) throw new Error(`the face's picture table is full (${limit} pictures all in this scene); ${id} cannot be added`);
      send({ t: "asset", id: victim[0], drop: true }); handles.delete(victim[0]);
    }
    if (pic.policy !== "art" && pic.policy !== "painted") throw new Error(`the picture ${id} has no layer policy: the host sends "art" or "painted" with every picture (host.mjs picture())`);   // the layer a picture shows on is the host's (ui/asset-policy.mjs); the transport never guesses it
    const status = pic.status === "master" ? "master" : "placeholder", policy = pic.policy;
    if (send({ t: "asset", id, w: pic.w, h: pic.h, policy, status, src: "heap", ...(pic.slice ? { slice: pic.slice } : {}), ...(Number.isInteger(pic.tile) && pic.tile ? { tile: pic.tile } : {}), ...(pic.foot ? { foot: pic.foot } : {}) }) < 0) throw new Error(`the face refused the picture ${id} (${pic.w}×${pic.h}): ${errors().pop()}`);
    const h = wire.pixels(pic.data, pic.w, pic.h);
    handles.set(id, { h, used: sceneNo }); return h;
  }
  // The pictures the host sends at boot, after the specs and before the first props, and never drops: the name plates and the rail tab grounds. `pictures`: [{ id, w, h }]; `picture(id)` gives its pixels.
  // A picture the host has done with (the light's three others: the old light's paintings once the new light's props are in): released by name; an id the face does not hold is ignored.
  function drop(id) { if (handles.has(id)) { send({ t: "asset", id, drop: true }); handles.delete(id); } }
  function pin(pictures, picture) { for (const p of pictures) { handleOf(p.id, picture); handles.get(p.id).pinned = true; } }
  // The props of a screen: hashed without their seq, so an unchanged screen is not sent again; seq is the transport's, one more than the last sent, never the caller's.
  let seq = 0, lastProps = null;
  function props(p) {
    const { seq: _ignored, ...body } = p, key = JSON.stringify(body); if (key === lastProps) return 0;
    const rc = send({ t: "props", seq: seq + 1, ...body }); if (rc === 0) { seq++; lastProps = key; } return rc;
  }
  return {
    version, ready, objects: () => wire.objects(), refused: () => wire.refused(), beginScene: () => ++sceneNo,
    size: [W, H], send, props, poll, drain, errors, handleOf, pin, drop,
    // a finger lifted at (x, y) in face px (the face finds its target); one dragging: where it began, which touch, how far (whole px)
    tap: (x, y) => send({ [TYPE_KEY]: "tap", x: Math.round(x), y: Math.round(y) }),
    drag: (startX, startY, gesture, travel, travelX) => send({ [TYPE_KEY]: "drag", startX, startY, gesture, travel, travelX }),
    frame: (ms) => { frames++; wire.frame(Math.floor(ms)); drain(); },
    key: (name, phase) => { const code = LV_KEYS[name]; if (code == null) return; wire.key(code, phase); },   // phase "down" or "up": a press or a release alone (a held ✓, anim/hold.c); none: both
    hash: () => (wire.hash() >>> 0).toString(16).padStart(8, "0"),
    frames: () => frames, pictures: () => handles.size,
  };
}
