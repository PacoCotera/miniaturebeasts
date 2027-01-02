/* The Probe bench (bench.json; "Probe bench"): the words that draw it from the spec and the props' regions, in draw order, then the focus ring. The stage (the room master, over the frame's
   ground), the cradle (one sprite at the spec's rectangle: the Probe of the tier, or the empty cradle while it is away), the shield plates (`shieldPlates`: plain places by tier, four stable nodes, a place the tier lacks drawn with no size, never
   dropped; whole plates from the left, gone ones to the right; none away), then the two modules of Home's `module` build with their objects (the Mend switch: track, knob, the dock mark and the plates it leaves whole; the Upgrade slot: the socket,
   the part, what it adds), then the ring, which stays drawn where it is, with its lift, through every hold. Nothing is drawn here but pictures the host sends: a picture not sent is a slot not yet filled, and nothing is drawn in its place.
   The events: `mend` (the plate that seats goes gone to whole by a 16-level Bayer dither over 300 ms), `switch` (the knob slides over 200 ms in whole pixels over the track it started on; at its end the track, the meaning picture and the lamp change
   together), `install` (0 to 300 the armed part drops 8 px, the cradle and the plates are still tier 1; at 300 the part, the cradle and the plates cut to tier 2 and the fourth plate stands gone; 300 to 600 it seats; 600 to 900 the adds dither from
   their `-new` slices to plain). The props carry the end state of each; the words read how far the event has got. With motion off the end state is what is drawn. Focus is `focus.graph` of bench.json on the boxes this file drew. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include "../anim/anim.h"
#include "../layout/layout.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define S "bench"
static int has(const char *id) { return id && *id && wire_has_asset(id); }
/* a spec string kept in the caller's own buffer: the toolbox's rings are reused by the next call */
static void ps(const char *path, char out[96]) { snprintf(out, 96, "%s", v_pstr(path)); }
/* how far an event on `target` has got (-1: not playing, or motion off: the end state shows) */
static int played(int kind, const char *target, anim_state_t *t) { return v_pbool("motion", 1) && anim_get(kind, target, t) && t->ms > 0 ? t->elapsed : -1; }
/* the longest table of places (the highest tier's): the number of stable plate nodes, and the places a tier that lacks one keeps its hidden node at */
static int longest(int *tier) {
  int best = 0, bt = 1; for (int t = 1; t <= 8; t++) { int n = spec_len(S, v_fmt("regions.plates.places.%d", t)); if (n > best) { best = n; bt = t; } }
  if (tier) *tier = bt; return best;
}
static void hidden_plate(int i, int dy, const char *asset) {   /* a place with no plate: the node of no size, at the place the longest table gives it, so showing it later invalidates nothing of its own at the corner */
  int bt; longest(&bt); char id[24]; snprintf(id, sizeof id, "plates.%d", i);
  int hx = spec_int(S, v_fmt("regions.plates.places.%d.%d.0", bt, i), 0), hy = spec_int(S, v_fmt("regions.plates.places.%d.%d.1", bt, i), 0) + dy; v_name("plates"); v_sprite_hidden(id, asset, hx, hy);
}
static int lift_of(const char *id, const char *cur) { return strcmp(id, cur) == 0 ? v_si(S, v_fmt("focus.targets.%s.lift", id), 2) : 0; }

/* ---- the stage: the frame's ground, and the room master over it (the first of the props' candidates the host has sent) ---- */
static void build_stage(void) { kit_stage(S, "regions.bench.rect", v_scol("frame", "colours.stageGround"), "bench", "bench", "bench.room", "regions.bench.room"); }

/* ---- the cradle: one sprite at the spec's rectangle (the Probe of the tier; the empty cradle away; the tier-1 Probe until the install cuts at 300) ---- */
static void build_cradle(void) {
  int r[4]; v_srect(S, "regions.cradle.rect", r); v_set_focal(r);
  char p[96]; ps("regions.cradle.picture", p);
  anim_state_t t; int inst = played(ANIM_INSTALL, "slot", &t); if (inst >= 0 && inst < 300) snprintf(p, 96, "%s", v_sstr(S, "regions.cradle.pictures.tier1"));
  v_name("cradle"); v_slot("cradle.picture", p, p, r[0], r[1], r[2], r[3], 1);
}

/* ---- the plate strip (fix 5 P3): the tier's painted foam strip under the plates in both states, at the spec's rectangle for the tier; away its slots show empty; the install cuts t1 to t2 at 300 ---- */
static void build_strip(void) {
  int tier = v_pint("regions.strip.tier", 1); char p[96]; ps("regions.strip.picture", p);
  anim_state_t t; int inst = played(ANIM_INSTALL, "slot", &t);
  if (inst >= 0 && inst < 300) { tier = 1; snprintf(p, 96, "%s", v_sstr(S, "regions.strip.slices.1")); }   /* the tier-1 strip stays on the face until the install cuts at 300, as the cradle's picture */
  int r[4]; v_srect(S, v_fmt("regions.strip.byTier.%d", tier), r);
  v_region("strip", LAYER_PAINTED); v_name("strip"); v_slot("plates.strip", p, p, r[0], r[1], r[2], r[3], 1);
}

/* ---- shieldPlates: one sprite a place, the places a table by the tier, read as written ---- */
static void build_plates(int docked, const char *cur) {
  int most = longest(NULL); char sw[96], sg[96]; snprintf(sw, 96, "%s", v_sstr(S, "regions.plates.slices.whole")); snprintf(sg, 96, "%s", v_sstr(S, "regions.plates.slices.gone"));
  if (!docked) { for (int i = 0; i < most; i++) hidden_plate(i, 0, sw); return; }   /* away: no plates drawn, every node kept (hidden, not destroyed) */
  int tier = v_pint("regions.plates.tier", 1), whole = v_pint("regions.plates.whole", 0), seat = -1, level = 16;
  anim_state_t t; int inst = played(ANIM_INSTALL, "slot", &t), mend = played(ANIM_MEND, "plates", &t);
  if (inst >= 0) { anim_get(ANIM_INSTALL, "slot", &t);
    if (inst < 300) { tier = 1; whole = t.from; } else if (inst < 600) { whole = 3; seat = 3; level = 16 * (inst - 300) / 300; } else whole = most; }
  else if (mend >= 0) { anim_get(ANIM_MEND, "plates", &t); seat = t.to - 1; level = 16 * mend / t.ms; if (seat >= whole) seat = -1; }
  char tp[48]; snprintf(tp, sizeof tp, "regions.plates.places.%d", tier); int n = spec_len(S, tp);
  if (n <= 0 || whole < 0 || whole > n) { v_error("word shieldPlates: the tier has no table of places, or whole is above its length"); return; }
  int pw = v_sk(S, "regions.plates.plate", 0), ph = v_sk(S, "regions.plates.plate", 1), dy = -lift_of("plates", cur);
  for (int i = 0; i < most; i++) {
    char id[24]; snprintf(id, sizeof id, "plates.%d", i);
    if (i >= n) { hidden_plate(i, dy, sw); continue; }   /* the tier lacks this place */
    int x = spec_int(S, v_fmt("%s.%d.0", tp, i), 0), y = spec_int(S, v_fmt("%s.%d.1", tp, i), 0) + dy;
    int goneNow = i >= whole || i == seat;
    v_name("plates"); v_slot(id, goneNow ? sg : sw, sw, x, y, pw, ph, 1);
    if (i == seat) { v_name("plates"); v_dither("plates.seat", sg, sw, level, x, y, pw, ph); }
  }
}

/* ---- the Mend module: the switch (track, knob), the dock mark and the plates it leaves whole ---- */
typedef struct { int count, whole, dy; const char *whole_pic, *gone_pic; } switch_t;
static void switch_plate(int i, const int b[4], void *ctx) {   /* the Mend switch's meaning: the plates it leaves whole, then gone; a place the tier lacks keeps its node with no size */
  const switch_t *s = ctx; char id[24]; snprintf(id, sizeof id, "switch.plate.%d", i); int y = b[1] + s->dy;
  if (i >= s->count) { v_name("switch"); v_sprite_hidden(id, s->whole_pic, b[0], y); return; }
  v_name("switch"); v_slot(id, i < s->whole ? s->whole_pic : s->gone_pic, s->whole_pic, b[0], y, b[2], b[3], 1);
}
static void build_switch(const char *cur, int cnt_cap) {
  int r[4]; v_srect(S, "regions.switch.rect", r); int dy = -lift_of("switch", cur), mx = r[0], my = r[1] + dy;
  char state[96], lamp[96]; ps("regions.switch.state", state); ps("regions.switch.lamp", lamp);
  int on = strcmp(state, "on") == 0, count = v_pint("regions.switch.count", 3), whole = v_pint("regions.switch.whole", 0), floor_ = v_si(S, "regions.switch.meaning.plates.offWhole", 0);
  if (count > cnt_cap) count = cnt_cap; if (whole > count) whole = count;
  anim_state_t t; int sw = played(ANIM_SWITCH, "switch", &t), kx = 0; int xoff = v_si(S, "regions.switch.toggle.knob.x.off", 16), xon = v_si(S, "regions.switch.toggle.knob.x.on", 56);
  kx = on ? xon : xoff;
  if (sw >= 0) {   /* the knob over the track it started on: the track, the meaning picture and the lamp are the start state's until the end */
    int was = t.from != 0, x0 = was ? xon : xoff, x1 = was ? xoff : xon; kx = x0 + (x1 - x0) * sw / t.ms; on = was; whole = was ? count : (floor_ < count ? floor_ : count); snprintf(lamp, sizeof lamp, "%s", was ? "well" : "off");
  }
  build_module(S, "switch", dy, lamp);
  char tk[96], kn[96], dk[96], ws[96], gs[96];
  snprintf(tk, 96, "%s", v_sstr(S, on ? "regions.switch.toggle.track.on" : "regions.switch.toggle.track.off")); snprintf(kn, 96, "%s", v_sstr(S, "regions.switch.toggle.knob.slice")); snprintf(dk, 96, "%s", v_sstr(S, "regions.switch.meaning.dock.slice")); snprintf(ws, 96, "%s", v_sstr(S, "regions.switch.meaning.plates.whole")); snprintf(gs, 96, "%s", v_sstr(S, "regions.switch.meaning.plates.gone"));
  int tx = mx + v_sk(S, "regions.switch.toggle.at", 0), ty = my + v_sk(S, "regions.switch.toggle.at", 1);
  v_name("switch"); v_slot("switch.track", tk, tk, tx, ty, v_sk(S, "regions.switch.toggle.size", 0), v_sk(S, "regions.switch.toggle.size", 1), 1);
  v_name("switch"); v_slot("switch.knob", kn, kn, mx + kx, my + v_si(S, "regions.switch.toggle.knob.y", 56), v_sk(S, "regions.switch.toggle.knob.size", 0), v_sk(S, "regions.switch.toggle.knob.size", 1), 1);
  v_name("switch"); v_slot("switch.dock", dk, dk, mx + v_sk(S, "regions.switch.meaning.dock.at", 0), my + v_sk(S, "regions.switch.meaning.dock.at", 1), v_sk(S, "regions.switch.meaning.dock.size", 0), v_sk(S, "regions.switch.meaning.dock.size", 1), 1);
  switch_t sp = { count, whole, dy, ws, gs };
  kit_tiles(S, "regions.switch.meaning.plates", longest(NULL), switch_plate, &sp, NULL);
}

/* ---- the Upgrade module: the socket, the part, and what the upgrade adds ---- */
static void add_piece(const char *id, const char *key, int x, int y, int w, int h, int isNew, int level) {   /* level: -2 plain (fitted); -1 the `-new` slice settled; 0..16 the dither from the `-new` slice to the plain one */
  char plain[96], nw[96]; snprintf(plain, 96, "%s", v_sstr(S, v_fmt("regions.slot.adds.%s.slice", key))); snprintf(nw, 96, "%s", v_sstr(S, v_fmt("regions.slot.adds.%s.newSlice", key)));
  if (!isNew || level == -2) { v_name("slot"); v_slot(id, plain, plain, x, y, w, h, 1); return; }
  if (level == -1) { v_name("slot"); v_slot(id, nw, plain, x, y, w, h, 1); return; }
  v_name("slot"); if (has(plain)) v_sprite_hidden(id, plain, x, y);   /* the settled piece's node stays, no size, while the dither draws */
  v_name("slot"); v_dither(v_fmt("%s.dither", id), nw, plain, level, x, y, w, h);
}
typedef struct { const char *key, *idp; int n, nw, dy, level; } adds_t;
static void adds_piece(int i, const int b[4], void *ctx) { const adds_t *a = ctx; add_piece(v_fmt("%s.%d", a->idp, i), a->key, b[0], b[1] + a->dy, b[2], b[3], i >= a->n - a->nw, a->level); }
static void build_slot(const char *cur) {
  int r[4]; v_srect(S, "regions.slot.rect", r); int dy = -lift_of("slot", cur), mx = r[0], my = r[1] + dy;
  char state[96], lamp[96]; ps("regions.slot.state", state); ps("regions.slot.lamp", lamp);
  anim_state_t t; int inst = played(ANIM_INSTALL, "slot", &t), drop = 0;
  int fitted = strcmp(state, "fitted") == 0, armed = 0, dim = strcmp(state, "dim") == 0, level = fitted ? -2 : -1;   /* the adds: plain once fitted, else the `-new` slice on the one each adds */
  if (inst >= 0) {   /* the install: the armed part drops, then cuts to the fitted one; the adds settle last */
    if (inst < 300) { fitted = 0; armed = 1; drop = 8 * inst / 300; level = -1; } else if (inst < 600) { fitted = 1; level = -1; } else { fitted = 1; level = 16 * (inst - 600) / 300; }
  }
  build_module(S, "slot", dy, lamp);
  char sk[96], pt[96]; snprintf(sk, 96, "%s", v_sstr(S, "regions.slot.socket.slice"));
  snprintf(pt, 96, "%s", v_sstr(S, fitted ? "regions.slot.part.slices.fitted" : dim ? "regions.slot.part.slices.dim" : "regions.slot.part.slices.ready"));
  v_name("slot"); v_slot("slot.socket", sk, sk, mx + v_sk(S, "regions.slot.socket.at", 0), my + v_sk(S, "regions.slot.socket.at", 1), v_sk(S, "regions.slot.socket.size", 0), v_sk(S, "regions.slot.socket.size", 1), 1);
  /* the part and its price under the socket: the props carry the words until the module is the focus (the bottom line says it) or fitted */
  char price[96]; ps("regions.slot.price", price);
  if (*price) {
    int wx = mx + v_sk(S, "regions.slot.price.at", 0), wy = my + v_sk(S, "regions.slot.price.at", 1);
    v_region("slot.price", LAYER_TYPE); v_run("slot.price", price, wx, wy, 16, v_scol(S, "colours.module.price"), V_ALIGN_LEFT);
  }
  int py = armed ? v_sk(S, "regions.slot.part.armedAt", 1) + drop : v_sk(S, "regions.slot.part.at", 1);   /* armed: 8 px out of the socket; fitted and the rest: seated */
  v_name("slot"); v_slot("slot.part", pt, pt, mx + v_sk(S, "regions.slot.part.at", 0), my + py, v_sk(S, "regions.slot.part.size", 0), v_sk(S, "regions.slot.part.size", 1), 1);
  /* what it adds: the plain slices, the one each adds over tier 1 in its `-new` slice until it is fitted (the adds are never dimmed) */
  adds_t pods = { "pods", "slot.pod", v_si(S, "regions.slot.adds.pods.count", 3), v_si(S, "regions.slot.adds.pods.new", 1), dy, level };
  kit_tiles(S, "regions.slot.adds.pods", pods.n, adds_piece, &pods, NULL);
  adds_t plates = { "plates", "slot.plate", v_si(S, "regions.slot.adds.plates.count", 4), v_si(S, "regions.slot.adds.plates.new", 1), dy, level };
  kit_tiles(S, "regions.slot.adds.plates", plates.n, adds_piece, &plates, NULL);
  add_piece("slot.reach", "reach", mx + v_sk(S, "regions.slot.adds.reach.at", 0), my + v_sk(S, "regions.slot.adds.reach.at", 1), v_sk(S, "regions.slot.adds.reach.size", 0), v_sk(S, "regions.slot.adds.reach.size", 1), 1, level);
  add_piece("slot.deep", "deep", mx + v_sk(S, "regions.slot.adds.deep.at", 0), my + v_sk(S, "regions.slot.adds.deep.at", 1), v_sk(S, "regions.slot.adds.deep.size", 0), v_sk(S, "regions.slot.adds.deep.size", 1), 1, level);
}

/* ---- the two doors between the modules, while the Companion is docked: the Map room (the left half) and, once a trip has
   come home, Last trip (the right half): each one plate with one word ---- */
static void build_door_plate(const char *id, const char *word, const char *cur) {
  char p[48], q[64]; int r[4]; v_srect(S, v_fmt("regions.%s.rect", id), r); int y = r[1] - lift_of(id, cur);
  snprintf(p, sizeof p, "%splate", id);
  v_region(p, LAYER_CHROME);
  snprintf(q, sizeof q, "regions.%s", id);
  kit_bezel(p, r[0], y, r[2], r[3], v_si(S, v_fmt("%s.radius", q), 8),
            v_scol(S, v_fmt("%s.fill", q)), v_scol(S, v_fmt("%s.edge", q)), v_scol(S, v_fmt("%s.bevel", q)), NULL);
  v_region(p, LAYER_TYPE);
  snprintf(p, sizeof p, "%splate.word", id);
  v_say(p, word, r[0] + v_sk(S, v_fmt("%s.word.at", q), 0), y + v_sk(S, v_fmt("%s.word.at", q), 1), V_ANCHOR_LINE,
        v_sstr(S, v_fmt("%s.word.role", q)), v_sstr(S, v_fmt("%s.ground", q)), V_ALIGN_LEFT);
}
static void build_door(int docked, const char *cur) {
  if (!docked) return;
  build_door_plate("door", v_sstr(S, "strings.door"), cur);
  if (v_plen("regions.lasttrip") >= 0) build_door_plate("lasttrip", v_sstr(S, "strings.lastTrip"), cur);
}

/* ---- the targets as the words drew them, in the props' order ---- */
int bench_focus(focus_target_t *out, int cap) {
  int n = v_plen("focus.targets"); if (n > cap) n = cap; int k = 0;
  for (int i = 0; i < n; i++) {
    focus_target_t *t = &out[k]; focus_fill(t, "focus.targets", i, NULL); int r[4]; v_srect(S, v_fmt("regions.%s.rect", t->id), r);
    focus_fill(t, "focus.targets", i, r); k++;
  }
  return k;
}

/* the ring on the focused target, round the object as drawn: its region's rect lifted by the target's lift (the plates: the union of the drawn plates, lifted); it is drawn through the bench's holds, where it is */
static void build_ring(const char *cur) {
  if (!cur[0] || spec_len("props", "overlay") >= 0) return;   /* the decision panel is open: its ring is the only one */
  int box[4]; v_srect(S, v_fmt("regions.%s.rect", cur), box); if (box[2] <= 0) return;
  if (strcmp(cur, "plates") == 0) {   /* the drawn plates' union: the places of the tier, each plate-sized */
    char tp[48]; snprintf(tp, sizeof tp, "regions.plates.places.%d", v_pint("regions.plates.tier", 1)); int n = spec_len(S, tp); if (n <= 0) return;
    int pw = v_sk(S, "regions.plates.plate", 0), ph = v_sk(S, "regions.plates.plate", 1), x0 = 1 << 30, y0 = 1 << 30, x1 = -(1 << 30), y1 = -(1 << 30);
    for (int i = 0; i < n; i++) { int px = spec_int(S, v_fmt("%s.%d.0", tp, i), 0), py = spec_int(S, v_fmt("%s.%d.1", tp, i), 0); if (px < x0) x0 = px; if (py < y0) y0 = py; if (px + pw > x1) x1 = px + pw; if (py + ph > y1) y1 = py + ph; }
    box[0] = x0; box[1] = y0; box[2] = x1 - x0; box[3] = y1 - y0;
  }
  box[1] -= lift_of(cur, cur);
  v_region("focus", LAYER_CHROME); word_focusRing("focus", S, v_fmt("focus.targets.%s", cur), box);
}

void bench_words(void) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur());
  int docked = strcmp(v_pstr("state"), "docked") == 0;
  int cap = longest(NULL); { anim_state_t t; int inst = played(ANIM_INSTALL, "slot", &t); if (inst >= 0 && inst < 300) cap = spec_len(S, "regions.plates.places.1"); }   /* the meaning picture's count cuts 3 → 4 at 300 */
  build_stage(); build_cradle(); build_strip(); build_plates(docked, cur); build_switch(cur, cap); build_door(docked, cur); build_slot(cur); build_ring(cur);
}

/* a key on the bench: ✓ ← and the room keys say an intent on the focused target; the pad moves the ring by bench.json focus.graph (the hold, in screens_key, lets only a room key through) */
void bench_key(int code) { screens_key_graph(code, S, "focus.graph", bench_focus, "switch", &(screens_keys_t){ 0 }); }
