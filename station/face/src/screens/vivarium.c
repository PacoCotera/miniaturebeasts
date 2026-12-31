/* The Vivarium (the collection v2 design; vivarium.json): one screen, three fields. The chip row and the card never move; only the field changes: the room view (screens/home.c home_viv_room: the room's painting at its crop, its mibis at one
   scale, the drop spots, the reserved silhouettes, the hand and the marks), the Tucked away page (the cold recess and its rails) or the house view (four half-size room tiles). Every rectangle is vivarium.json's; the props name what is drawn. */
#include "screens.h"
#include "room.h"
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

#define V "vivarium"
static int wall_view(void) { return strcmp(v_pstr("view"), "wall") == 0; }
static int has(const char *asset) { return asset && *asset && wire_has_asset(asset); }
/* the one picture call of this file: a picture placed 1:1 (a slot that is the picture when it is on the face) */
static void pic(const char *id, const char *asset, int x, int y, int w, int h) { if (has(asset)) v_slot(id, asset, NULL, x, y, w, h, 1); }
/* the nudge (§3): a press with nothing beyond moves the ring 4 px toward it and lights that edge, until the next key */
static int g_nudge; static char g_nudge_at[48];
static void nudge_of(const char *cur, int *dx, int *dy) { *dx = *dy = 0; if (!g_nudge || strcmp(cur, g_nudge_at)) return; int d = g_nudge - 1; *dx = d == FOCUS_LEFT ? -4 : d == FOCUS_RIGHT ? 4 : 0; *dy = d == FOCUS_UP ? -4 : d == FOCUS_DOWN ? 4 : 0; }
static void ring(const char *target, const int box[4], const char *cur) {
  int dx, dy, r[4]; nudge_of(cur, &dx, &dy); memcpy(r, box, sizeof r); r[0] += dx; r[1] += dy;
  v_region("focus", LAYER_CHROME); word_focusRing("focus", V, target, r);
}
static void fill(const char *id, const int r[4], const char *colour) { kit_panel(id, r[0], r[1], r[2], r[3], colour, NULL, NULL, 0); }
/* a price after a word: its figure's cap top so that the two share a baseline (the word's line top `top` in its role; the price in `prole`) */
static int price_top(int top, const char *role, const char *prole) { return v_role_cap_top(top, V_ANCHOR_LINE, role) + v_cap(v_role_font(role)) - v_cap(v_role_font(prole)); }

/* ---- the chip row (regions.rooms, regions.chips) ---- */
/* the Add a room tab is as wide as its words and its price need (regions.chips.newChip: the gap between them, the padding at the right), never less than the row's width: the word and the price never run together */
static int chip_box_at(int i, int r[4]) {
  int a[4], c[4];   // the row's form holds five tabs; a tab past them stands where the row's step puts it (the row slides to the ringed tab)
  if (layout_list_pitch(V, "regions.chips", 5, 0, a) < 0 || layout_list_pitch(V, "regions.chips", 5, 1, c) < 0) return 0;
  for (int k = 0; k < 4; k++) r[k] = a[k] + i * (c[k] - a[k]);
  char base[40]; snprintf(base, sizeof base, "regions.rooms.items.%d", i);
  char k[12]; snprintf(k, sizeof k, "%s", v_pstr(v_fmt("%s.kind", base)));
  if (!strcmp(k, "new")) {
    char nm[48], cnt[24]; snprintf(nm, sizeof nm, "%s", v_pstr(v_fmt("%s.name", base))); snprintf(cnt, sizeof cnt, "%s", v_pstr(v_fmt("%s.count", base)));
    int need = v_sk(V, "regions.chips.name.at", 0) + v_role_width(nm, "small") + v_si(V, "regions.chips.newChip.gap", 0) + v_role_width(cnt, "label") + v_si(V, "regions.chips.newChip.padRight", 0);
    if (need > r[2]) r[2] = need;
  }
  return 1;
}
/* the row is the box regions.rooms.rect holds; the ringed tab slides it left, a whole tab at a time, until the tab shows whole (the 6th room's tab and the ones after it, Your land among them, lie past the box's right edge); a tab the slide leaves outside the box is not drawn. With few rooms nothing moves */
static int chip_box(int i, int r[4]) {
  if (!chip_box_at(i, r)) return 0;
  int row[4]; v_srect(V, "regions.rooms.rect", row);
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur());
  if (strncmp(cur, "room.", 5) == 0) {
    int a[4], c[4], pitch = chip_box_at(0, a) && chip_box_at(1, c) ? c[0] - a[0] : 0;   // one tab's step along the row
    for (int k = 0, m = v_plen("regions.rooms.items"); k < m && pitch > 0; k++) {
      if (strcmp(v_pstr(v_fmt("regions.rooms.items.%d.id", k)), cur + 5)) continue;
      int f[4]; if (chip_box_at(k, f)) { int over = f[0] + f[2] - (row[0] + row[2]); if (over > 0) r[0] -= (over + pitch - 1) / pitch * pitch; }
      break;
    }
  }
  return r[0] >= row[0] && r[0] + r[2] <= row[0] + row[2] ? 1 : 0;
}
static void chips_words(const char *cur, int lit[4]) {
  int n = v_plen("regions.rooms.items"); memset(lit, 0, sizeof(int) * 4);
  v_region("rooms", LAYER_CHROME);
  for (int i = 0; i < n; i++) {
    int r[4]; if (!chip_box(i, r)) continue; char base[40]; snprintf(base, sizeof base, "regions.rooms.items.%d", i);
    const char *kind = v_pstr(v_fmt("%s.kind", base)); char k[12]; snprintf(k, sizeof k, "%s", kind);
    char id[24]; snprintf(id, sizeof id, "chip.%d", i);
    const char *p = v_pstr(v_fmt("%s.picture", base)); char pc[96]; snprintf(pc, sizeof pc, "%s", p);
    v_region("rooms", LAYER_CHROME);   /* the chips are the region `rooms` (the chip row, vivarium.json), each node its own id chip.<i> */
    if (!strcmp(k, "tucked")) fill(id, r, v_scol(V, "colours.coldVeil"));
    else if (!strcmp(k, "room") && has(pc)) { int ph = v_sk(V, "regions.chips.picture", 3); fill(v_fmt("%s.ground", id), r, v_scol(V, "colours.chip.fill")); v_name("rooms"); pic(id, pc, r[0], r[1] + (r[3] - ph) / 2, r[2], ph); }   /* the room's strip keeps its 32 px, centred in the 48 px tab */
    else fill(id, r, v_scol(V, "colours.chip.fill"));
    int nx = r[0] + v_sk(V, "regions.chips.name.at", 0), ty = r[1] + (r[3] - v_role_pitch("small")) / 2;
    if (!strcmp(k, "tucked")) { int mk[4]; v_srect(V, "regions.chips.tuckedChip.mark", mk); if (has(pc)) { v_name("rooms"); pic(v_fmt("%s.mark", id), pc, r[0] + mk[0], r[1] + mk[1], mk[2], mk[3]); } nx = r[0] + v_si(V, "regions.chips.tuckedChip.name", 32); }
    v_region(v_fmt("%s.name", id), LAYER_TYPE); v_say(v_fmt("%s.name", id), v_pstr(v_fmt("%s.name", base)), nx, ty, V_ANCHOR_LINE, "small", "pane", V_ALIGN_LEFT);
    const char *count = v_pstr(v_fmt("%s.count", base)); char cnt[24]; snprintf(cnt, sizeof cnt, "%s", count);
    if (*cnt) { int right = r[0] + (!strcmp(k, "tucked") ? v_si(V, "regions.chips.count.rightTucked", 296) : !strcmp(k, "new") ? r[2] - v_si(V, "regions.chips.newChip.padRight", 0) : v_si(V, "regions.chips.count.right", 120));
      v_region(v_fmt("%s.count", id), LAYER_TYPE);
      if (!strcmp(k, "new")) { const char *cols[V_PRICE_N] = { "label", "label", "label", "label" }; int w = v_role_width(cnt, "label"); v_say_price(v_fmt("%s.count", id), cnt, right - w, price_top(ty, "small", "label"), "label", "pane", cols, "label"); }
      else v_say(v_fmt("%s.count", id), cnt, right, ty, V_ANCHOR_LINE, v_pbool(v_fmt("%s.full", base), 0) ? "small.full" : "small", "pane", V_ALIGN_RIGHT); }
    if (v_pbool(v_fmt("%s.lit", base), 0)) { int u[4] = { r[0], v_si(V, "regions.chips.underline.y", 80), r[2], v_si(V, "regions.chips.underline.h", 2) }; v_region(v_fmt("%s.lit", id), LAYER_CHROME); fill(v_fmt("%s.lit", id), u, v_scol(V, "colours.chip.lit")); memcpy(lit, r, sizeof(int) * 4); }
    if (strncmp(cur, "room.", 5) == 0 && !strcmp(cur + 5, v_pstr(v_fmt("%s.id", base))) && !anim_holding() && spec_len("props", "overlay") < 0) ring("focus.targets.room", r, cur);
  }
}

/* ---- Add a feature (S5 step 2; features.json, vivarium.json feature): the rings on the floor while a spot is picked, the plate of a spot being built, and the panel in the card's place ---- */
/* a spot's ring box and tap box on the screen: the painting's point (x, foot) of the spot, moved to the window as the room's pieces are (rooms.json crop), the ring the size of the pool's footprint on the floor (features.json sizes.<size>.ring) */
static int feat_spot(int spot, const char *size, int rg[4], int tap[4]) {
  const char *id = v_pstr("regions.room.id"); int c[2]; if (!*id || room_crop(id, c) < 0 || !spec_has("features")) return 0;
  int sx = spec_int("features", v_fmt("rooms.%s.spots.%d.x", id, spot), -1), sf = spec_int("features", v_fmt("rooms.%s.spots.%d.foot", id, spot), -1);
  int rw = spec_int("features", v_fmt("sizes.%s.ring.0", size), 0), rh = spec_int("features", v_fmt("sizes.%s.ring.1", size), 0); if (sx < 0 || sf < 0 || rw <= 0) return 0;
  int dx = v_sk(V, "regions.window.rect", 0) - c[0], dy = v_sk(V, "regions.window.rect", 1) - c[1], th = v_si(V, "feature.ring.tapH", 48);
  rg[0] = sx - rw / 2 + dx; rg[1] = sf - rh + dy; rg[2] = rw; rg[3] = rh;
  tap[0] = rg[0]; tap[1] = sf - th + dy; tap[2] = rw; tap[3] = th;
  return 1;
}
static void feat_rings(void) {
  int n = v_plen("regions.room.rings.items"); if (n <= 0) return;
  int dash[2] = { v_sk(V, "feature.ring.dash", 0), v_sk(V, "feature.ring.dash", 1) };
  v_region("rings", LAYER_CHROME);
  for (int i = 0; i < n; i++) {
    char b[48]; snprintf(b, sizeof b, "regions.room.rings.items.%d", i); int rg[4], tap[4];
    if (!feat_spot(v_pint(v_fmt("%s.spot", b), i), v_pstr(v_fmt("%s.size", b)), rg, tap)) continue;
    const char *st = v_pstr(v_fmt("%s.state", b)), *col = v_scol(V, !strcmp(st, "picked") ? "colours.feature.picked" : !strcmp(st, "taken") ? "colours.feature.taken" : "colours.feature.ring");
    char ops[200]; if (!strcmp(st, "picked")) snprintf(ops, sizeof ops, "[[\"oval\",0,0,%d,%d,\"%s\"],[\"oval\",1,1,%d,%d,\"%s\"]]", rg[2], rg[3], col, rg[2] - 2, rg[3] - 2, col);   /* the selected spot: its own ring, solid orange, two px */
    else snprintf(ops, sizeof ops, "[[\"dovl\",0,0,%d,%d,%d,%d,\"%s\"]]", rg[2], rg[3], dash[0], dash[1], col);
    v_region("rings", LAYER_CHROME); v_composed(v_fmt("ring.%d", i), rg[0], rg[1], rg[2], rg[3], ops);
  }
}
/* where a plate stands: over its ring, else the least step up (to 48 px) that clears the mibis' name tags, else under the ring, kept inside the room */
static int plate_top(const char *text, const int rg[4], int over) {
  int tags[VIV_TAGS_MAX][4], n = home_viv_tags(tags, VIV_TAGS_MAX), top = over, m[4];
  for (int step = 0; step < 9; step++, top = over - step * 6) {
    int hit = 0; nametag_measure(V, "regions.window", text, rg, top, m);
    for (int k = 0; k < n; k++) {
      const int *t = tags[k];
      if (m[0] < t[0] + t[2] && t[0] < m[0] + m[2] && m[1] < t[1] + t[3] && t[1] < m[1] + m[3]) hit = 1;
    }
    if (!hit) return top;
  }
  int low = rg[1] + rg[3] + 4;
  int floor = v_sk(V, "regions.window.rect", 1) + v_sk(V, "regions.window.rect", 3) - 8 - v_si(V, "regions.nameTag.h", 24);
  /* never under the room's bottom edge, the foot bar */
  return low < floor ? low : floor;
}
static void feat_plates(void) {   /* a spot being built: its name and the minutes left, over its ring */
  int n = v_plen("regions.room.features.items");
  for (int i = 0; i < n; i++) {
    char b[56]; snprintf(b, sizeof b, "regions.room.features.items.%d", i); if (strcmp(v_pstr(v_fmt("%s.state", b)), "building")) continue;
    int rg[4], tap[4], tag[4]; if (!feat_spot(v_pint(v_fmt("%s.spot", b), i), v_pstr(v_fmt("%s.size", b)), rg, tap)) continue;
    char text[64]; snprintf(text, sizeof text, "%s", v_pstr(v_fmt("%s.plate", b)));
    char pf[16]; snprintf(pf, sizeof pf, "fp%d.", i); nametag_idprefix(pf);
    int over = rg[1] - 4 - v_si(V, "regions.nameTag.h", 24), top = plate_top(text, rg, over);
    kit_nameTag(V, "regions.window", text, rg, rg[1] + rg[3] + 4, top, KIT_TAG_OVER, 0,
      v_scol(V, "colours.nameTag.fill"), v_scol(V, "colours.nameTag.edge"), NULL, tag);
    nametag_idprefix("");
  }
}
static void feat_box_of(const char *id, int r[4]) {   /* a target of Add a feature: spot.<i> or feat.<kind> */
  if (!strncmp(id, "spot.", 5)) { int rg[4]; int i = atoi(id + 5); char b[48]; snprintf(b, sizeof b, "regions.room.rings.items.%d", i); if (feat_spot(v_pint(v_fmt("%s.spot", b), i), v_pstr(v_fmt("%s.size", b)), rg, r)) return; }
  else if (!strncmp(id, "feat.", 5)) { for (int k = 0, m = v_plen("regions.card.rows"); k < m; k++) if (!strcmp(v_pstr(v_fmt("regions.card.rows.%d.id", k)), id)) { v_srect(V, "feature.row.first", r); r[1] += k * v_si(V, "feature.row.pitch", 80); return; } }
}
static void feat_panel(const char *cur) {
  int t[4], s[4]; v_srect(V, "feature.title", t); v_srect(V, "feature.sub", s);
  v_region("card.name", LAYER_TYPE); v_say("card.name", v_pstr("regions.card.name"), t[0], t[1], V_ANCHOR_LINE, "heading", "pane", V_ALIGN_LEFT);
  char sub[160]; snprintf(sub, sizeof sub, "%s", v_pstr("regions.card.words"));
  v_region("card.state", LAYER_TYPE); v_say("card.state.0", sub, s[0], s[1], V_ANCHOR_LINE, "small.quiet", "pane", V_ALIGN_LEFT);
  for (int k = 0, n = v_plen("regions.card.rows"); k < n; k++) {
    char base[48]; snprintf(base, sizeof base, "regions.card.rows.%d", k); int r[4]; v_srect(V, "feature.row.first", r); r[1] += k * v_si(V, "feature.row.pitch", 80);
    char id[24]; snprintf(id, sizeof id, "row.%d", k); int dim = v_pbool(v_fmt("%s.dim", base), 0);
    v_region(id, LAYER_CHROME); kit_panel(id, r[0], r[1], r[2], r[3], NULL, v_scol(V, "colours.card.plate"), NULL, dim);   /* held (short of Energy): no hairline, as a held plate */
    char pc[96]; snprintf(pc, sizeof pc, "%s", v_pstr(v_fmt("%s.picture", base))); int pr[4]; v_srect(V, "feature.row.picture", pr);
    v_name(id); pic(v_fmt("%s.pic", id), pc, r[0] + pr[0], r[1] + pr[1], pr[2], pr[3]);   /* the panel picture is a named empty slot until the art director makes it (art list 1) */
    int nm[2], lk[2], pp[2]; nm[0] = v_sk(V, "feature.row.name", 0); nm[1] = v_sk(V, "feature.row.name", 1); lk[0] = v_sk(V, "feature.row.likes", 0); lk[1] = v_sk(V, "feature.row.likes", 1);
    v_region(v_fmt("%s.name", id), LAYER_TYPE); v_say(v_fmt("%s.name", id), v_pstr(v_fmt("%s.name", base)), r[0] + nm[0], r[1] + nm[1], V_ANCHOR_LINE, dim ? "label.state" : "label", "pane", V_ALIGN_LEFT);   /* held: the dim role (mist), also under the ring */
    v_region(v_fmt("%s.likes", id), LAYER_TYPE); v_say(v_fmt("%s.likes", id), v_pstr(v_fmt("%s.likes", base)), r[0] + lk[0], r[1] + lk[1], V_ANCHOR_LINE, dim ? "small.dim" : "small.quiet", "pane", V_ALIGN_LEFT);
    char line[80]; snprintf(line, sizeof line, "%s \xc2\xb7 %s", v_pstr(v_fmt("%s.price", base)), v_pstr(v_fmt("%s.time", base))); pp[0] = v_sk(V, "feature.row.price", 0); pp[1] = v_sk(V, "feature.row.price", 1);   /* the price and the time, left under the name */
    { const char *pro = dim ? "label.state" : "label", *cols[V_PRICE_N] = { pro, pro, pro, pro };
      v_region(v_fmt("%s.price", id), LAYER_TYPE); v_say_price(v_fmt("%s.price", id), line, r[0] + pp[0], price_top(r[1] + pp[1], "label", pro), pro, "pane", cols, pro); }
    int fx = r[0] + v_sk(V, "feature.row.faces", 0), fy = r[1] + v_sk(V, "feature.row.faces", 1);
    for (int f = 0, m = v_plen(v_fmt("%s.faces", base)); f < m; f++) { char fc[96]; snprintf(fc, sizeof fc, "%s", v_pstr(v_fmt("%s.faces.%d", base, f))); v_name(id); pic(v_fmt("%s.face.%d", id, f), fc, fx + f * v_si(V, "feature.row.facesPitch", 52), fy, v_sk(V, "feature.row.faces", 2), v_sk(V, "feature.row.faces", 3)); }
    if (dim) {   /* held: the picture and the faces under a Bayer veil of the panel's own colour (a flat dim, no opacity) */
      int vr[4] = { r[0] + pr[0], r[1] + pr[1], pr[2], pr[3] }; char ops[160];
      snprintf(ops, sizeof ops, "[[\"lattice\",0,0,%d,%d,2,[[0,0]],\"%s\"]]", vr[2], vr[3], v_token(V, "panel")); v_region(id, LAYER_CHROME); v_composed(v_fmt("%s.veil", id), vr[0], vr[1], vr[2], vr[3], ops);
      int nf = v_plen(v_fmt("%s.faces", base)); if (nf > 0) { int fw = v_sk(V, "feature.row.faces", 2), fh = v_sk(V, "feature.row.faces", 3), pitch = v_si(V, "feature.row.facesPitch", 52), tw = fw + (nf - 1) * pitch;
        snprintf(ops, sizeof ops, "[[\"lattice\",0,0,%d,%d,2,[[0,0]],\"%s\"]]", tw, fh, v_token(V, "panel")); v_composed(v_fmt("%s.fveil", id), fx, fy, tw, fh, ops); } }
    if (!strcmp(cur, v_pstr(v_fmt("%s.id", base))) && !anim_holding() && spec_len("props", "overlay") < 0) ring("focus.targets.feat", r, cur);
  }
}

/* ---- the card (regions.card) ---- */
/* a state said on one line of its own under the portrait (an elder: "Elder · 7 generations below"): its words carry a newline between the parts; the plates stand lower by one line */
/* the likes line under the portrait: the elder line and the plates stand one line lower */
static int card_likes(void) { return !strcmp(v_pstr("regions.card.state"), "mibi") && *v_pstr("regions.card.likes"); }
/* the likes line's lines: one when it fits the rect's width, else without its first word ("Likes"), else broken after the third like (the third " . "); returns the count, the second line at *rest */
static int likes_lines(char *first, int cap, const char **rest) {
  int lr[4]; v_srect(V, "regions.card.likes.rect", lr); snprintf(first, cap, "%s", v_pstr("regions.card.likes")); *rest = NULL;
  if (v_role_width(first, "small.quiet") <= lr[2]) return 1;
  char *sp = strchr(first, ' '); if (sp) { memmove(first, sp + 1, strlen(sp)); if (v_role_width(first, "small.quiet") <= lr[2]) return 1; }   /* the word "Likes" goes first */
  char *p = first; for (int k = 0; k < 3 && p; k++) { p = strstr(p, " \xc2\xb7 "); if (p && k < 2) p += 4; }
  if (!p) return 1;
  *p = 0; *rest = p + 4; return 2;
}
/* the likes line's height (its lines at the rect's pitch) and the 8 px gap, as between the plates, to what stands under it */
static int likes_shift(void) { if (!card_likes()) return 0; char b[200]; const char *r; return likes_lines(b, sizeof b, &r) * v_si(V, "regions.card.likes.pitch", 18) + v_si(V, "regions.card.likes.gap", 8); }
static int card_wide(void) { return !strcmp(v_pstr("regions.card.state"), "mibi") && strchr(v_pstr("regions.card.words"), '\n') != NULL; }
/* S5: a mibi of lower vigour says so in the card's head, under the look words; it takes no row */
static int card_vigour(void) { return !strcmp(v_pstr("regions.card.state"), "mibi") && *v_pstr("regions.card.vigour"); }
/* how far the plates, and the why line under them, stand below their spec places: the elder line and the likes line above them */
static int wide_back(void) { return card_wide() && card_likes() ? v_si(V, "regions.card.state.wideBack", 6) : 0; }   /* the elder line stands one text line under the likes line: no extra gap between them */
static int plates_shift(void) { return (card_wide() ? v_si(V, "regions.card.state.wideShift", 23) : 0) - wide_back() + likes_shift(); }
/* past six plates (a young one with Warm her nest) they stand closer, by plates.compact, so the last stays above the foot */
static void plate_box(int k, int r[4]) {
  v_srect(V, "regions.card.plates.first", r); int tight = v_plen("regions.card.plates") > 6;
  if (tight) r[3] = v_si(V, "regions.card.plates.compact.h", 34);
  r[1] += k * v_si(V, tight ? "regions.card.plates.compact.pitch" : "regions.card.plates.pitch", tight ? 38 : 36) + plates_shift(); }
/* a state's words: each part up to a newline wrapped by itself (an elder's "Elder" and "7 generations below" are two lines), the lines one after another, NUL-ended, at most `max` in all */
static int wrap_parts(const char *s, int w, const char *role, char *out, int cap, int max) {
  int n = 0, used = 0; char part[96];
  for (const char *p = s; *p && n < max;) {
    const char *e = strchr(p, '\n'); int len = e ? (int)(e - p) : (int)strlen(p); if (len >= (int)sizeof part) len = sizeof part - 1; memcpy(part, p, len); part[len] = 0;
    char b[200]; int k = v_role_wrap(part, w, role, b, sizeof b, max - n); const char *q = b;
    for (int i = 0; i < k && n < max; i++) { int l = (int)strlen(q) + 1; if (used + l > cap) return n; memcpy(out + used, q, l); used += l; n++; q += l; }
    p = e ? e + 1 : p + len;
  }
  return n;
}
static void card_words(const char *cur) {
  int c[4]; v_srect(V, "regions.card.rect", c); const char *state = v_pstr("regions.card.state"); char st[12]; snprintf(st, sizeof st, "%s", state);
  v_region("card", LAYER_CHROME); kit_panel("card", c[0], c[1], c[2], c[3], v_scol(V, "colours.card.fill"), NULL, v_scol(V, "colours.card.bevel"), 0);
  if (!strcmp(st, "none")) {   /* an empty room's card says who goes there: the room list's line, wrapped inside the panel */
    char words[160], buf[320]; snprintf(words, sizeof words, "%s", v_pstr("regions.card.name")); if (!*words) return;
    int x = c[0] + 12, y = v_sk(V, "regions.card.name.rect", 1), nl = v_role_wrap(words, c[2] - 24, "label", buf, sizeof buf, 6); const char *q = buf;
    for (int i = 0; i < nl; i++) { v_region("card.name", LAYER_TYPE); v_say(v_fmt("card.name.%d", i), q, x, y + i * v_role_pitch("label"), V_ANCHOR_LINE, "label", "pane", V_ALIGN_LEFT); q += strlen(q) + 1; }
    return;
  }
  if (!strcmp(st, "feature")) { feat_panel(cur); return; }
  int nm[4]; v_srect(V, "regions.card.name.rect", nm);
  char name[48]; snprintf(name, sizeof name, "%s", v_pstr("regions.card.name"));
  if (!strcmp(st, "mibi")) {
    int w[4], pl[4]; v_srect(V, "regions.card.well", w); v_srect(V, "regions.card.place", pl);
    v_region("card.well", LAYER_CHROME); fill("card.well", w, v_scol(V, "colours.card.well"));
    const char *pc = v_pstr("regions.card.picture"); char pcb[96]; snprintf(pcb, sizeof pcb, "%s", pc); int ps[2] = { 144, 148 }; v_asset_size(pcb, ps);
    v_name("card.portrait"); pic("card.portrait", pcb, pl[0] + (pl[2] - ps[0]) / 2, pl[1] + pl[3] - ps[1], ps[0], ps[1]);   /* its bottom row on the place's foot */
  }
  const char *role = v_role_width(name, "label") <= nm[2] ? "label" : "small";   /* 16 px; 14 px when it does not fit; never clipped */
  if (strcmp(st, "mibi")) nm[0] = v_sk(V, "regions.card.plates.first", 0);   /* no portrait (No mibis yet): the words over the plate */
  v_region("card.name", LAYER_TYPE); v_say("card.name", name, nm[0], nm[1], V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  int y = v_sk(V, "regions.card.looks.rect", 1), lx = v_sk(V, "regions.card.looks.rect", 0), lw = v_sk(V, "regions.card.looks.rect", 2), lp = v_si(V, "regions.card.looks.pitch", 18);
  if (!strcmp(st, "mibi")) {
    /* the looks joined by " · " in 120 px lines, three at most; when they take more, the last looks are left off (trait order kept): no line is wider than the column */
    int maxl = v_si(V, "regions.card.looks.max", 3), nl = 0; char buf[400] = ""; const char *q = buf;
    for (int k = v_plen("regions.card.looks"); k > 0; k--) { char joined[200] = "";
      for (int i = 0; i < k; i++) { if (i) strncat(joined, " \xc2\xb7 ", sizeof joined - strlen(joined) - 1); strncat(joined, v_pstr(v_fmt("regions.card.looks.%d", i)), sizeof joined - strlen(joined) - 1); }
      nl = v_role_wrap(joined, lw, "small.quiet", buf, sizeof buf, maxl + 3); if (nl <= maxl) break; if (k == 1) nl = maxl; }
    for (int i = 0; i < nl; i++) { v_region("card.looks", LAYER_TYPE); v_say(v_fmt("card.looks.%d", i), q, lx, y, V_ANCHOR_LINE, "small.quiet", "pane", V_ALIGN_LEFT); q += strlen(q) + 1; y += lp; }
    if (card_likes() && !*v_pstr("regions.card.why")) {   /* a why to show takes the likes line's place while the ring is on its plate */
      int lr[4]; v_srect(V, "regions.card.likes.rect", lr); v_region("card.likes", LAYER_TYPE);
      char lb[200]; const char *lrest; int ln = likes_lines(lb, sizeof lb, &lrest);
      v_say("card.likes.0", lb, lr[0], lr[1], V_ANCHOR_LINE, "small.quiet", "pane", V_ALIGN_LEFT);
      if (ln > 1) v_say("card.likes.1", lrest, lr[0], lr[1] + v_si(V, "regions.card.likes.pitch", 18), V_ANCHOR_LINE, "small.quiet", "pane", V_ALIGN_LEFT);
    }
    const char *mk = v_pstr("regions.card.mark"); char mkb[64]; snprintf(mkb, sizeof mkb, "%s", mk); const char *words = v_pstr("regions.card.words"); char wb[96]; snprintf(wb, sizeof wb, "%s", words);
    if (*wb && card_wide()) { int wr[4]; v_srect(V, "regions.card.state.wide", wr); wr[1] += likes_shift() - wide_back(); char one[160] = ""; for (const char *p = wb; *p; p++) { if (*p == '\n') strncat(one, " \xc2\xb7 ", sizeof one - strlen(one) - 1); else strncat(one, (char[2]){ *p, 0 }, sizeof one - strlen(one) - 1); }
      int lead = 0; if (has(mkb)) { int ms[2] = { 16, 16 }; v_asset_size(mkb, ms); v_name("card.mark"); pic("card.mark", mkb, wr[0] + (16 - ms[0]) / 2, wr[1] + 1 + (16 - ms[1]) / 2, ms[0], ms[1]); lead = 20; }
      v_region("card.state", LAYER_TYPE); v_say("card.state.0", one, wr[0] + lead, wr[1], V_ANCHOR_LINE, "small", "pane", V_ALIGN_LEFT); }
    else if (*wb) { int wr[4]; v_srect(V, "regions.card.state.words", wr); char b2[240]; int n2 = wrap_parts(wb, wr[2], "small", b2, sizeof b2, v_si(V, "regions.card.state.lines", 2)); const char *q2 = b2;
      if (has(mkb)) { int ms[2] = { 16, 16 }; v_asset_size(mkb, ms); v_name("card.mark"); pic("card.mark", mkb, v_si(V, "regions.card.state.markX", 880) + (16 - ms[0]) / 2, y + 1 + (16 - ms[1]) / 2, ms[0], ms[1]); }
      for (int i = 0; i < n2; i++) { v_region("card.state", LAYER_TYPE); v_say(v_fmt("card.state.%d", i), q2, wr[0], y, V_ANCHOR_LINE, "small", "pane", V_ALIGN_LEFT); q2 += strlen(q2) + 1; y += lp; } }
    if (card_vigour()) {   /* up to four short lines in the head column under the look words (and the state words), in their quiet role; no row of their own */
      char vb[200]; const char *vq = vb; int vn = wrap_parts(v_pstr("regions.card.vigour"), lw, "small.quiet", vb, sizeof vb, 4); y += v_si(V, "regions.card.looks.vigourGap", 4); v_region("card.vigour", LAYER_TYPE);
      for (int i = 0; i < vn; i++) { v_say(v_fmt("card.vigour.%d", i), vq, lx, y, V_ANCHOR_LINE, "small.quiet", "pane", V_ALIGN_LEFT); vq += strlen(vq) + 1; y += lp; } }
  }
  for (int k = 0, n = v_plen("regions.card.plates"); k < n; k++) {
    char base[40]; snprintf(base, sizeof base, "regions.card.plates.%d", k); int r[4]; plate_box(k, r); int held = v_pbool(v_fmt("%s.held", base), 0);
    char id[24]; snprintf(id, sizeof id, "plate.%d", k);
    v_region(id, LAYER_CHROME); kit_panel(id, r[0], r[1], r[2], r[3], NULL, v_scol(V, "colours.card.plate"), NULL, held);   /* live: a 1 px hairline; held: no hairline (the same nodes with no size) */
    char verb[48]; snprintf(verb, sizeof verb, "%s", v_pstr(v_fmt("%s.verb", base))); const char *pr = v_pstr(v_fmt("%s.price", base)); char price[24]; snprintf(price, sizeof price, "%s", pr);
    int vx = r[0] + v_si(V, "regions.card.plates.verb", 12), vy = r[1] + (r[3] - v_role_pitch("plate")) / 2;
    v_region(v_fmt("%s.verb", id), LAYER_TYPE); v_say(v_fmt("%s.verb", id), verb, vx, vy, V_ANCHOR_LINE, held ? "plate.held" : "plate", "pane", V_ALIGN_LEFT);
    if (*price) { const char *pro = held ? "quiet" : "label", *cols[V_PRICE_N] = { pro, pro, pro, pro };
      v_region(v_fmt("%s.price", id), LAYER_TYPE); v_say_price(v_fmt("%s.price", id), price, vx + v_role_width(verb, "plate") + v_si(V, "regions.card.plates.price.gap", 6), price_top(vy, held ? "plate.held" : "plate", pro), pro, "pane", cols, pro); }
    const char *pid = v_pstr(v_fmt("%s.id", base)); if (!strcmp(cur, pid) && !anim_holding() && spec_len("props", "overlay") < 0) ring("focus.targets.plate", r, cur);
  }
  const char *why = v_pstr("regions.card.why"); char wb[300]; snprintf(wb, sizeof wb, "%s", why);
  if (*wb) { int wr[4]; v_srect(V, card_likes() ? "regions.card.likes.rect" : "regions.card.why.rect", wr); if (!card_likes()) wr[1] += plates_shift();   /* on a mibi it stands in the likes line's place (the plates never move for it); else under the plates */
    int lines = card_likes() ? 1 : v_si(V, "regions.card.why.lines", 3); char b[600]; int n = v_role_wrap(wb, wr[2], "small.why", b, sizeof b, lines); const char *q = b;
    for (int i = 0; i < n; i++) { v_region("card.why", LAYER_TYPE); v_say_run(v_fmt("card.why.%d", i), q, wr[0], v_role_cap_top(wr[1] + i * v_si(V, "regions.card.why.pitch", 20), V_ANCHOR_LINE, "small.why"), "small.why", "pane", V_ALIGN_LEFT); q += strlen(q) + 1; } }   /* a run: a price's icon inline */
}

/* the lit edge of a nudge: a 2 px bone line on the side of the region the ring could not leave */
static void edge_words(const char *cur) {
  if (!g_nudge || strcmp(cur, g_nudge_at)) return; int d = g_nudge - 1, r[4];
  if (strncmp(cur, "room.", 5) == 0) v_srect(V, "regions.rooms.rect", r); else if (strncmp(cur, "plate.", 6) == 0) v_srect(V, "regions.card.rect", r); else v_srect(V, "regions.window.rect", r);
  int e[4] = { d == FOCUS_RIGHT ? r[0] + r[2] - 2 : r[0], d == FOCUS_DOWN ? r[1] + r[3] - 2 : r[1], d == FOCUS_LEFT || d == FOCUS_RIGHT ? 2 : r[2], d == FOCUS_UP || d == FOCUS_DOWN ? 2 : r[3] };
  v_region("edge", LAYER_CHROME); fill("edge", e, "bone");
}

/* The room view in the upright phone window (props `bare`; the accepted pictures walk-1-idle and walk-2-pick): no chip row, no card; the two cues at the top, over the room: the pad (left and right) to choose, ✓ to look closer. Strings are the spec's (strings.foot.choose, .lookCloser); the pad is a diagram (code may draw diagrams), the ✓ is the frame's 16 px cap. */
static void bare_cues(void) {
  const int right = v_pbool("narrow", 0) ? 522 : 680, y = 52; char ops[480]; int n = 0;
  v_region("cues", LAYER_CHROME);
  { int g[4] = { 0, 0, 1024, 88 }, f[4] = { 0, 562, 1024, 38 }; fill("cues.ground.top", g, v_scol(V, "colours.stageGround")); fill("cues.ground.foot", f, v_scol(V, "colours.stageGround")); }   /* no top bar and no bottom line: the stage's ground runs the whole screen */
  n += snprintf(ops + n, sizeof ops - (size_t)n, "[[\"rrect\",0,0,24,18,4,\"%s\",\"%s\"]", v_scol(V, "colours.card.fill"), v_scol(V, "colours.card.bevel"));
  for (int k = 0; k < 7; k++) { static const int dy[7] = { 0, -1, 1, -2, 2, -3, 3 }, dl[7] = { 5, 4, 4, 3, 3, 2, 2 }, dx[7] = { 0, 1, 1, 2, 2, 3, 3 };
    n += snprintf(ops + n, sizeof ops - (size_t)n, ",[\"h\",%d,%d,%d,\"bone\"],[\"h\",%d,%d,%d,\"bone\"]", 4 + dx[k], 9 + dy[k], dl[k], 19 - dx[k] - dl[k] + 1, 9 + dy[k], dl[k]); }
  snprintf(ops + n, sizeof ops - (size_t)n, "]");
  v_region("cues", LAYER_CHROME); v_composed("cue.pad", 16, y, 24, 18, ops);
  char choose[32]; spec_str(V, "strings.foot.choose", choose, sizeof choose);
  v_region("cues", LAYER_TYPE); v_say("cue.choose", choose, 48, y + 1, V_ANCHOR_LINE, "label", "field", V_ALIGN_LEFT);
  const char *look = v_pstr("regions.cues.look"); char lb[48]; snprintf(lb, sizeof lb, "%s", look); int w = v_role_width(lb, "label");
  char mk[96]; spec_str("frame", "regions.marks.roomCue.confirm", mk, sizeof mk);
  if (has(mk)) { v_name("cues"); pic("cue.check", mk, right - w - 20, y + 1, 16, 16); }
  v_region("cues", LAYER_TYPE); v_say("cue.look", lb, right - w, y + 1, V_ANCHOR_LINE, "label", "field", V_ALIGN_LEFT);
}

void vivarium_words(void) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur());
  kit_stage(V, "regions.stage.rect", v_scol(V, "colours.stageGround"), "stage", "stage.ground", NULL, NULL);
  { int dx, dy; nudge_of(cur, &dx, &dy); home_viv_nudge(dx, dy); }
  if (wall_view()) { wall_words_all(cur); return; }
  home_viv_room(cur);
  feat_rings(); feat_plates();
  home_viv_nudge(0, 0);
  if (v_pbool("bare", 0)) { bare_cues(); return; }   /* the phone window's room view: the room, its labels and the two cues, nothing else */
  int lit[4]; chips_words(cur, lit);
  card_words(cur);
  edge_words(cur);
}

/* the targets as the words drew them, in the props' order */
int vivarium_focus(focus_target_t *out, int cap) {
  int n = v_plen("focus.targets"); if (n > cap) n = cap;
  for (int i = 0; i < n; i++) {
    focus_target_t *t = &out[i]; focus_fill(t, "focus.targets", i, NULL);
    int r[4] = { 0, 0, 0, 0 };
    if (wall_view()) wall_target_box(t->id, r);
    else if (strncmp(t->id, "resident.", 9) == 0 || strncmp(t->id, "feature.", 8) == 0) home_viv_box(t->id, r);
    else if (strncmp(t->id, "room.", 5) == 0) { for (int k = 0, m = v_plen("regions.rooms.items"); k < m; k++) if (!strcmp(v_pstr(v_fmt("regions.rooms.items.%d.id", k)), t->id + 5)) chip_box(k, r); }
    else if (strncmp(t->id, "spot.", 5) == 0 || strncmp(t->id, "feat.", 5) == 0) feat_box_of(t->id, r);
    else if (strncmp(t->id, "plate.", 6) == 0) plate_box(!strcmp(t->id, "plate.incubator") ? 0 : atoi(t->id + 6), r);
    focus_fill(t, "focus.targets", i, r);
  }
  return n;
}

/* a tap (touch): the target under the finger, from the same boxes the keys walk. The ring goes there first (a `focus`), then ✓ is said on it as `tap:first` when the ring had to move and `tap` when it was already there
   (the host's two-tap spend reads the difference). On the Wall the sort tabs, Pick several, Add a room and the mibis act on the first tap (they only change the view, ring her, or toggle her in a pick); a rail row's first tap rings it and shows its list (the host does that on the ring), a tap on the ringed row is ✓ (into the list); her card is up
   and the ring on its plate: a tap on her again is that plate's ✓. The card's plates, the room rows and the swap grid take two taps: the first rings, the second does what ✓ does. Nothing under the finger says nothing. */
static int wall_two_taps(const char *id) { return !strncmp(id, "plate.", 6) || !strncmp(id, "move.", 5) || !strncmp(id, "swap.", 5) || !strcmp(id, "band"); }
void vivarium_tap(int x, int y) {
  if (wall_view()) {
    char id[48], cur[48]; if (!screens_hit(vivarium_focus, x, y, 0, NULL, NULL, id, sizeof id)) return;
    snprintf(cur, sizeof cur, "%s", v_focus_cur());
    if ((wall_two_taps(id) || (!strncmp(id, "rail.", 5) && strcmp(id, "rail.add") != 0)) && strcmp(cur, id) != 0) { v_focus_set(id); screens_redraw(); screens_say("focus", id, NULL); return; }   /* the first tap rings it (a rail row: and shows its list) */
    if (!strncmp(id, "cell.", 5) && !strcmp(id + 5, v_pstr("regions.card.id")) && !strncmp(cur, "plate.", 6)) screens_tap_on("focus.cur", cur);   /* her card is up and the ring is on its plate: her second tap is that plate's ✓ */
    else screens_tap_on("focus.cur", id);
    return;
  }
  char id[48];   /* a mibi: its feet, or the figure above them */
  if (!home_viv_care_at(x, y, id, sizeof id) && !screens_hit(vivarium_focus, x, y, 0, NULL, home_viv_figure, id, sizeof id)) return;
  if (g_nudge) { g_nudge = 0; screens_redraw(); }
  screens_tap_on("focus.cur", id);
}

/* a key: ✓, ← and the room keys say an intent on the focused target; the pad moves the ring by vivarium.json focus.graph (the host's selectors in focus.resolve); a press with nothing beyond, and ✓ on a room's chip, nudge the ring */
void vivarium_key(int code) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur()); int stuck = 0, was = g_nudge; g_nudge = 0;
  if (code == 10 && strncmp(cur, "room.", 5) == 0 && cur[5] >= '0' && cur[5] <= '9') { g_nudge = FOCUS_DOWN + 1; snprintf(g_nudge_at, sizeof g_nudge_at, "%s", cur); screens_redraw(); }   /* a room's chip has no ✓ cap */
  if (wall_view()) { screens_key_graph(code, V, "focus.wall", vivarium_focus, "rail.all", &(screens_keys_t){ .steps = 1 }); return; }   /* the Wall's walk is the host's: every group steps */
  screens_key_graph(code, V, "focus.graph", vivarium_focus, "room", &(screens_keys_t){ .resolve = 1, .room_at = "focus.roomAt", .stuck = &stuck });
  if (stuck) { g_nudge = stuck; snprintf(g_nudge_at, sizeof g_nudge_at, "%s", cur); screens_redraw(); }
  else if (was && !g_nudge) screens_redraw();
}
