/* The placer, an overlay over one mibi up close (placer.json; picture 12 of the Station walk): where a hatched young will live. Drawn after the screen beneath, before the frame's words: the panel, the title, the room in the ring
   (its painting, its residents at their places, her at the place she would take in a gold ring), the rail of cards (a room each, then the land) and the focus ring. Its words are `panel`, `text`, `sprite` and the kit's pane;
   the room's painting is a window of the room's own picture, 1:1. The words, the ids of the pictures, the counts and the ring's targets are props (`overlay.regions`, `overlay.focus`), never the spec. The land has no picture:
   a named empty slot (the four corners of its box, never a closed dashed box). While it is open its graph (placer.json focus.graph over the targets the props list) is the only one and the screen beneath takes no key. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include "../anim/anim.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define P "placer"
#define F "frame"
#define CARDS 5
static const char *col(const char *path) { return v_token(F, v_scol(P, path)); }
static int has(const char *asset) { return asset && *asset && wire_has_asset(asset); }
static int ncards(void) { int n = v_plen("overlay.regions.rail.cards"); return n < 0 ? 0 : n > CARDS ? CARDS : n; }
/* the cards stand in one row, centred in the rail */
static void card_rect(int i, int n, int r[4]) {
  int rail[4], first[4], gap = v_sk(P, "regions.rail.cards.pitch", 0) - v_sk(P, "regions.rail.cards.first", 2); v_srect(P, "regions.rail.rect", rail); v_srect(P, "regions.rail.cards.first", first);
  int total = n * first[2] + (n - 1) * gap; r[0] = rail[0] + (rail[2] - total) / 2 + i * (first[2] + gap); r[1] = first[1]; r[2] = first[2]; r[3] = first[3];
}
/* the place k of the room's row of eight */
static void place_rect(int slot, int r[4]) { v_srect(P, "regions.room.places.first", r); r[0] += slot * v_sk(P, "regions.room.places.pitch", 0); }
/* the box of place `slot` holding `picture`: in a room with spots (placer.json regions.room.spots) the picture's own size, its feet at the
   spot of the room's painting and placed in the window as the painting is; else the place of the row */
static void place_box(int slot, const char *picture, int r[4]) {
  char base[96]; snprintf(base, sizeof base, "regions.room.spots.%s", v_pstr("overlay.regions.room.id"));
  if (slot < 0 || slot >= spec_len(P, base)) { place_rect(slot, r); return; }
  int sz[2] = { 0, 0 }, room[4], from[2] = { v_sk(P, "regions.room.window.from", 0), v_sk(P, "regions.room.window.from", 1) };
  v_asset_size(picture, sz);
  if (sz[0] <= 0 || sz[1] <= 0) { sz[0] = v_sk(P, "regions.room.places.first", 2); sz[1] = v_sk(P, "regions.room.places.first", 3); }
  v_srect(P, "regions.room.rect", room);
  int fx = v_sk(P, v_fmt("%s.%d.foot", base, slot), 0), fy = v_sk(P, v_fmt("%s.%d.foot", base, slot), 1);
  r[0] = room[0] + 1 + fx - from[0] - sz[0] / 2; r[1] = room[1] + 1 + fy - from[1] - sz[1]; r[2] = sz[0]; r[3] = sz[1];
}
/* the foot's y of place `slot` in the room's painting (the order the places are drawn in); a room without spots keeps the row, all one y */
static int foot_y(int slot) {
  char base[96]; snprintf(base, sizeof base, "regions.room.spots.%s", v_pstr("overlay.regions.room.id"));
  return slot >= 0 && slot < spec_len(P, base) ? v_sk(P, v_fmt("%s.%d.foot", base, slot), 1) : 0;
}
/* the soft contact shadow under a mibi of a room with spots: an ellipse in the room's dark at a low opacity,
   the feet's width, centred on the foot, drawn before the mibi */
static void contact_shadow(const char *id, int slot, const int box[4], const char *picture) {
  char base[96]; snprintf(base, sizeof base, "regions.room.spots.%s", v_pstr("overlay.regions.room.id"));
  if (slot < 0 || slot >= spec_len(P, base) || !has(picture)) return;
  int sz[2] = { box[2], box[3] }; v_asset_size(picture, sz);
  int w = sz[0] * v_si(P, "regions.room.shadow.widthPct", 60) / 100, h = w * v_si(P, "regions.room.shadow.heightPct", 24) / 100, cx = box[0] + box[2] / 2, fy = box[1] + box[3];
  char ops[96], sid[40]; snprintf(ops, sizeof ops, "[[\"disc\",0,0,%d,%d,\"%s\"]]", w, h, col("regions.room.shadow.colour")); snprintf(sid, sizeof sid, "%s.shadow", id);
  v_region(sid, LAYER_CHROME); prim_sprite_opa(v_si(P, "regions.room.shadow.opa", 89)); v_composed(sid, cx - w / 2, fy - h / 2, w, h, ops);
}
static int place_of(const char *id, int r[4]) {   /* the box of the resident `id`: 0 when it stands in none */
  for (int q = 0, n = v_plen("overlay.regions.room.places"); q < n; q++)
    if (!strcmp(v_pstr(v_fmt("overlay.regions.room.places.%d.id", q)), id)) {
      char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr(v_fmt("overlay.regions.room.places.%d.picture", q)));
      place_box(v_pint(v_fmt("overlay.regions.room.places.%d.slot", q), 0), pic, r); return 1; }
  return 0;
}
/* a named slot for art not yet placed: the four corners of its box as brackets */
static void slot_box(const char *id, const int r[4]) {
  const char *c = col("colours.slot"); int w = r[2], h = r[3], n = 14; char ops[640];
  snprintf(ops, sizeof ops, "[[\"h\",0,0,%d,\"%s\"],[\"v\",0,0,%d,\"%s\"],[\"h\",%d,0,%d,\"%s\"],[\"v\",%d,0,%d,\"%s\"],[\"h\",0,%d,%d,\"%s\"],[\"v\",0,%d,%d,\"%s\"],[\"h\",%d,%d,%d,\"%s\"],[\"v\",%d,%d,%d,\"%s\"]]",
    n, c, n, c, w - n, n, c, w - 1, n, c, h - 1, n, c, h - n, n, c, w - n, h - 1, n, c, w - 1, h - n, n, c);
  v_region(id, LAYER_CHROME); v_composed(id, r[0], r[1], r[2], r[3], ops);
}

/* a mibi's picture at its own size (the stand's picture is the place's size or the figure's: v_asset_size says), centred on the place and standing on its foot */
static void stand(const char *id, const char *asset, const int box[4]) {
  int sz[2] = { box[2], box[3] }; v_asset_size(asset, sz); v_name(id); v_sprite(id, asset, box[0] + (box[2] - sz[0]) / 2, box[1] + box[3] - sz[1], sz[0], sz[1]);
}
static void build_panel(void) {
  int r[4]; v_srect(P, "regions.panel.rect", r);
  v_region("panel", LAYER_CHROME); kit_panel("panel", r[0], r[1], r[2], r[3], col("regions.panel.fill"), col("regions.panel.edge"), col("regions.panel.bevel"), 0);
  v_srect(P, "regions.title.rect", r); v_region("title", LAYER_TYPE); v_say("title", v_pstr("overlay.regions.title"), r[0], r[1], V_ANCHOR_LINE, v_sstr(P, "regions.title.role"), "pane", V_ALIGN_LEFT);
  v_srect(P, "regions.sub.rect", r); v_region("sub", LAYER_TYPE); v_say("sub", v_pstr("overlay.regions.sub"), r[0], r[1], V_ANCHOR_LINE, v_sstr(P, "regions.sub.role"), "pane", V_ALIGN_LEFT);
}
/* her ring: three nested rounded outlines in gold around her place, her name above it */
static void her_words(const int box[4]) {
  int g = v_si(P, "regions.room.her.ring.grow", 8), w = v_si(P, "regions.room.her.ring.width", 3), rw = box[2] + 2 * g, rh = box[3] + 2 * g; const char *c = col("regions.room.her.ring.colour"); char ops[200], *o = ops; int n = (int)sizeof ops;
  o += snprintf(o, (size_t)n, "[");
  for (int k = 0; k < w; k++) o += snprintf(o, (size_t)(n - (int)(o - ops)), "%s[\"rrect\",%d,%d,%d,%d,%d,\"\",\"%s\"]", k ? "," : "", k, k, rw - 2 * k, rh - 2 * k, (rw - 2 * k) / 2, c);
  snprintf(o, (size_t)(n - (int)(o - ops)), "]");
  v_region("her.ring", LAYER_CHROME); v_composed("her.ring", box[0] - g, box[1] - g, rw, rh, ops);
  v_region("her.tag", LAYER_TYPE); v_say("her.tag", v_pstr("overlay.regions.room.her.name"), box[0] + box[2] / 2, box[1] - g - v_si(P, "regions.room.her.tag.dy", 4) - v_role_pitch(v_sstr(P, "regions.room.her.tag.role")), V_ANCHOR_LINE, v_sstr(P, "regions.room.her.tag.role"), "pane", V_ALIGN_CENTRE);
}
static void build_room(void) {
  int r[4]; v_srect(P, "regions.room.rect", r); v_region("room", LAYER_CHROME); kit_panel("room", r[0], r[1], r[2], r[3], col("regions.room.well"), col("regions.room.edge"), NULL, 0);
  const char *pic = v_pstr("overlay.regions.room.picture"); char pc[96]; snprintf(pc, sizeof pc, "%s", pic);
  if (has(pc)) { v_name("room.picture"); v_sprite_window("room.picture", pc, v_sk(P, "regions.room.window.from", 0), v_sk(P, "regions.room.window.from", 1), r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2); }
  /* residents and her stand by their feet's y, a nearer one over a farther one (a tie: the lower place first); the land holds her alone */
  int order[9], ys[9], n = 0, hbox[4] = { 0, 0, 0, 0 }, nres = v_plen("overlay.regions.room.places"); if (nres < 0) nres = 0; if (nres > 8) nres = 8;
  for (int q = 0; q < nres; q++) { order[n] = q; ys[n++] = foot_y(v_pint(v_fmt("overlay.regions.room.places.%d.slot", q), 0)); }
  if (v_plen("overlay.regions.room.her") >= 0 && !v_pbool("overlay.regions.room.land", 0)) { order[n] = -1; ys[n++] = foot_y(v_pint("overlay.regions.room.her.slot", 0)); }
  for (int a = 1; a < n; a++) for (int c = a; c > 0 && ys[c] < ys[c - 1]; c--) {
    int t = ys[c]; ys[c] = ys[c - 1]; ys[c - 1] = t; t = order[c]; order[c] = order[c - 1]; order[c - 1] = t; }
  for (int k = 0; k < n; k++) {
    int q = order[k], b[4]; char pb[96], id[32];
    if (q < 0) {
      snprintf(pb, sizeof pb, "%s", v_pstr("overlay.regions.room.her.picture")); int slot = v_pint("overlay.regions.room.her.slot", 0); place_box(slot, pb, hbox);
      contact_shadow("her", slot, hbox, pb); if (has(pb)) stand("her", pb, hbox); continue; }
    snprintf(pb, sizeof pb, "%s", v_pstr(v_fmt("overlay.regions.room.places.%d.picture", q)));
    int slot = v_pint(v_fmt("overlay.regions.room.places.%d.slot", q), 0); place_box(slot, pb, b);
    snprintf(id, sizeof id, "place.%d", q); contact_shadow(id, slot, b, pb); if (has(pb)) stand(id, pb, b);
  }
  if (v_plen("overlay.regions.room.her") < 0) return;
  int box[4]; const char *hp = v_pstr("overlay.regions.room.her.picture"); char hb[96]; snprintf(hb, sizeof hb, "%s", hp);
  if (v_pbool("overlay.regions.room.land", 0)) { int l[4]; v_srect(P, "regions.room.land.rect", l); slot_box("land.slot", l);
    char s[64]; spec_str(P, "strings.landSlot", s, sizeof s); v_region("land.label", LAYER_TYPE); v_say("land.label", s, l[0] + l[2] / 2, l[1] + v_si(P, "regions.room.land.labelTop", 4), V_ANCHOR_LINE, v_sstr(P, "regions.room.land.role"), "pane", V_ALIGN_CENTRE);
    box[0] = l[0] + (l[2] - v_sk(P, "regions.room.places.first", 2)) / 2; box[1] = l[1] + l[3] - v_sk(P, "regions.room.places.first", 3) - 8; box[2] = v_sk(P, "regions.room.places.first", 2); box[3] = v_sk(P, "regions.room.places.first", 3); }
  else { her_words(hbox); return; }
  if (has(hb)) stand("her", hb, box);
  her_words(box);
}
/* the dots under a room's name: one for each place, filled for each resident */
static void dots(int i, const int r[4], int filled) {
  int at[2] = { v_sk(P, "regions.rail.card.dots.at", 0), v_sk(P, "regions.rail.card.dots.at", 1) }, pitch = v_si(P, "regions.rail.card.dots.pitch", 14), d = v_si(P, "regions.rail.card.dots.size", 9), n = v_si(P, "regions.rail.card.dots.n", 8);
  char ops[640], *o = ops; int cap = (int)sizeof ops; o += snprintf(o, (size_t)cap, "[");
  for (int k = 0; k < n; k++) o += snprintf(o, (size_t)(cap - (int)(o - ops)), "%s[\"rrect\",%d,0,%d,%d,%d,\"%s\",\"%s\"]", k ? "," : "", k * pitch, d, d, d / 2, k < filled ? col("colours.dot.on") : "", k < filled ? col("colours.dot.on") : col("colours.dot.off"));
  snprintf(o, (size_t)(cap - (int)(o - ops)), "]");
  v_region(v_fmt("card.%d.dots", i), LAYER_CHROME); v_composed(v_fmt("card.%d.dots", i), r[0] + at[0], r[1] + at[1], (n - 1) * pitch + d, d, ops);
}
static void build_card(int i, int n, int lit) {
  int r[4]; card_rect(i, n, r); char base[48]; snprintf(base, sizeof base, "overlay.regions.rail.cards.%d", i);
  int land = !strcmp(v_pstr(v_fmt("%s.kind", base)), "land"), sz[2] = { v_sk(P, "regions.rail.card.picture.size", 0), v_sk(P, "regions.rail.card.picture.size", 1) }, at[2] = { v_sk(P, "regions.rail.card.picture.at", 0), v_sk(P, "regions.rail.card.picture.at", 1) };
  v_region(v_fmt("card.%d", i), LAYER_CHROME); kit_panel(v_fmt("card.%d", i), r[0], r[1], r[2], r[3], lit ? col("colours.card.lit") : col("colours.card.fill"), col("colours.card.edge"), NULL, 0);
  if (land) { int s[4] = { r[0] + at[0], r[1] + at[1], sz[0], sz[1] }; slot_box(v_fmt("card.%d.slot", i), s); }
  else { const char *p = v_pstr(v_fmt("%s.picture", base)); char pb[96]; snprintf(pb, sizeof pb, "%s", p); if (has(pb)) { v_name(v_fmt("card.%d.picture", i)); v_sprite(v_fmt("card.%d.picture", i), pb, r[0] + at[0], r[1] + at[1], sz[0], sz[1]); } }
  const char *role = v_sstr(P, "regions.rail.card.name.role"); v_region(v_fmt("card.%d.text", i), LAYER_TYPE);
  v_say(v_fmt("card.%d.name", i), v_pstr(v_fmt("%s.name", base)), r[0] + v_sk(P, "regions.rail.card.name.at", 0), r[1] + v_sk(P, "regions.rail.card.name.at", 1), V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  v_say(v_fmt("card.%d.count", i), v_pstr(v_fmt("%s.count", base)), r[0] + v_si(P, "regions.rail.card.count.right", 138), r[1] + v_sk(P, "regions.rail.card.name.at", 1), V_ANCHOR_LINE, v_sstr(P, "regions.rail.card.count.role"), "pane", V_ALIGN_RIGHT);
  if (!land) dots(i, r, v_pint(v_fmt("%s.dots", base), 0));
  v_say(v_fmt("card.%d.line", i), v_pstr(v_fmt("%s.line", base)), r[0] + v_sk(P, "regions.rail.card.line.at", 0), r[1] + v_sk(P, "regions.rail.card.line.at", 1), V_ANCHOR_LINE, v_sstr(P, "regions.rail.card.line.role"), "pane", V_ALIGN_LEFT);
}
/* the box a target's ring is drawn on: a card of the rail, or a resident's place in the pick */
static int target_rect(const char *id, int r[4]) {
  int n = ncards();
  if (!strncmp(id, "res.", 4)) return place_of(id + 4, r);
  for (int i = 0; i < n; i++) if (!strcmp(id, v_pstr(v_fmt("overlay.regions.rail.cards.%d.id", i)))) { card_rect(i, n, r); return 1; }
  return 0;
}
static void build_ring(const char *cur) {
  int box[4]; if (!*cur || anim_holding() || !target_rect(cur, box)) return;
  v_region("focus", LAYER_CHROME); word_focusRing("focus", P, !strncmp(cur, "res.", 4) ? "focus.targets.res" : "focus.targets.room", box);
}
void placer_words(void) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur_at("overlay.focus.cur")); int n = ncards(); build_panel(); build_room();   /* a copy: the props strings are a ring of 32 buffers the cards use up */
  for (int i = 0; i < n; i++) build_card(i, n, !strcmp(cur, v_pstr(v_fmt("overlay.regions.rail.cards.%d.id", i))));
  build_ring(cur);
}
/* the targets the props list, in their order, with the boxes the words gave them */
int placer_focus(focus_target_t *out, int cap) {
  int n = v_plen("overlay.focus.targets"); if (n > cap) n = cap;
  for (int i = 0; i < n; i++) { focus_target_t *t = &out[i]; focus_fill(t, "overlay.focus.targets", i, NULL); int r[4]; if (target_rect(t->id, r)) focus_fill(t, "overlay.focus.targets", i, r); }
  return n;
}
/* a key while the placer is open: ✓ and ← and the room keys say an intent for the focused target (screen "placer"); ◀ ▶ move to the previous and next card or resident and stop at the ends; ▲ ▼ do nothing: placer.json focus.graph */
void placer_key(int code) { screens_key_graph(code, P, "focus.graph", placer_focus, NULL, &(screens_keys_t){ .cur_path = "overlay.focus.cur" }); }
