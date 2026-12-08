/* The hatch card, an overlay over one mibi up close (hatchcard.json; picture 11 of the Station walk): she is in her glass capsule, whose she is, and where she landed on each scale of her kind. Drawn after the
   screen beneath, before the frame's words: the panel, the capsule's layers with her seated in the moss (the incubator's hatch draw order: interior, her, shell, open door), the head, and for each scale a bar with its
   steps, the green band this pair's young could land in, a face for each parent and her gold marker, the side word, then the markings line and the foot. The words, the places on each bar (ten-thousandths), the
   picture ids and the ring's one target are props (`overlay.regions`, `overlay.focus`), never the spec. A picture the host has not sent is a slot not yet filled: nothing is drawn. No ring: ✓ Name her acts on the card.
   While it is open its target is the only one and the screen beneath takes no key. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include <stdio.h>
#include <string.h>

#define H "hatchcard"
#define F "frame"
#define ROWS 2
#define STEPS 16
static const char *col(const char *path) { return v_token(F, v_scol(H, path)); }
static int has(const char *asset) { return asset && *asset && wire_has_asset(asset); }
static int stage_top(void) { int r[4]; return v_spec_rect(F, "regions.stage.rect", r) ? r[1] : 0; }
/* a capsule layer of rect r, drawn from the stage's first row (its crown runs under the top bar) */
static void layer(const char *id, const char *asset, const int r[4]) {
  char a[96]; snprintf(a, sizeof a, "%s", asset); if (!has(a)) return;
  int dy = stage_top() - r[1]; if (dy < 0) dy = 0; v_name(id); v_sprite_window(id, a, 0, dy, r[0], r[1] + dy, r[2], r[3] - dy);
}
static void build_panel(void) {
  int r[4]; v_srect(H, "regions.panel.rect", r); v_region("panel", LAYER_CHROME); kit_panel("panel", r[0], r[1], r[2], r[3], col("regions.panel.fill"), col("regions.panel.edge"), col("regions.panel.bevel"), 0);
}
/* her in her capsule: the interior, her picture standing on the moss line, the shell, the open door */
static void build_capsule(void) {
  int cap[4]; v_srect(H, "regions.capsule.rect", cap);
  layer("capsule.interior", v_pstr("overlay.regions.capsule.interior"), cap);
  char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr("overlay.regions.capsule.juvenile.picture"));
  int w = v_pint("overlay.regions.capsule.juvenile.size.0", 0), h = v_pint("overlay.regions.capsule.juvenile.size.1", 0), ax = v_pint("overlay.regions.capsule.juvenile.anchor.0", 0), ay = v_pint("overlay.regions.capsule.juvenile.anchor.1", 0);
  if (has(pic) && w > 0 && h > 0) { v_name("capsule.her"); v_sprite("capsule.her", pic, v_sk(H, "regions.capsule.foot", 0) - ax, v_sk(H, "regions.capsule.foot", 1) - ay, w, h); }
  layer("capsule.shell", v_pstr("overlay.regions.capsule.shell"), cap);
  layer("capsule.door", v_pstr("overlay.regions.capsule.door"), cap);
}
static void say(const char *id, const char *text, const int r[4], const char *role) {
  v_region(id, LAYER_TYPE); v_say(id, text, r[0], r[1], V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
}
static void build_head(void) {
  int r[4]; v_srect(H, "regions.head.rect", r); say("head", v_pstr("overlay.regions.head"), r, v_sstr(H, "regions.head.role"));
  v_srect(H, "regions.sub.rect", r); say("sub", v_pstr("overlay.regions.sub"), r, v_sstr(H, "regions.sub.role"));
  int d = v_si(H, "regions.landHead.dot.d", 10), at[2] = { v_sk(H, "regions.landHead.dot.at", 0), v_sk(H, "regions.landHead.dot.at", 1) }; char ops[96];
  snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"\"]]", d, d, d / 2, col("colours.dot"));
  v_region("landHead.dot", LAYER_CHROME); v_composed("landHead.dot", at[0], at[1], d, d, ops);
  v_srect(H, "regions.landHead.rect", r); say("landHead", v_pstr("overlay.regions.landHead"), r, v_sstr(H, "regions.landHead.role"));
}
/* a place on a bar given in ten-thousandths, as a pixel along it */
static int along(int bx, int bw, int tenk) { return bx + (int)((long)bw * tenk / 10000); }
/* the bar of row i: its track, its steps, the green band, then the parents' faces and her marker on top */
static void build_bar(int i, int y) {
  char base[48]; snprintf(base, sizeof base, "overlay.regions.rows.%d", i);
  int bx = v_si(H, "regions.rows.bar.x", 0), bw = v_si(H, "regions.rows.bar.w", 0), bh = v_si(H, "regions.rows.bar.h", 0), by = y + v_si(H, "regions.rows.bar.dy", 0), rad = v_si(H, "regions.rows.bar.radius", 0);
  char ops[640], *o = ops; int cap = (int)sizeof ops, ns = v_plen(v_fmt("%s.steps", base)); if (ns > STEPS) ns = STEPS;
  o += snprintf(o, (size_t)cap, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"%s\"]", bw, bh, rad, col("colours.track"), col("colours.trackEdge"));
  for (int k = 0; k < ns; k++) o += snprintf(o, (size_t)(cap - (int)(o - ops)), ",[\"v\",%d,%d,%d,\"%s\"]", (int)((long)(bw - 1) * v_pint(v_fmt("%s.steps.%d", base, k), 0) / 10000), bh, v_si(H, "regions.rows.bar.steps.h", 0), col("regions.rows.bar.steps.colour"));
  snprintf(o, (size_t)(cap - (int)(o - ops)), "]");
  v_region(v_fmt("row.%d.bar", i), LAYER_CHROME); v_composed(v_fmt("row.%d.bar", i), bx, by, bw, bh + v_si(H, "regions.rows.bar.steps.h", 0), ops);
  if (v_plen(v_fmt("%s.band", base)) == 2) {   /* where this pair's young could land: the engine's forecast */
    int pad = v_si(H, "regions.rows.band.pad", 0), x0 = along(bx, bw, v_pint(v_fmt("%s.band.0", base), 0)) - pad, x1 = along(bx, bw, v_pint(v_fmt("%s.band.1", base), 0)) + pad, h = bh + 2 * pad;
    snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"\",\"%s\"],[\"rrect\",1,1,%d,%d,%d,\"\",\"%s\"]]", x1 - x0, h, v_si(H, "regions.rows.band.radius", 0), col("colours.band.edge"), x1 - x0 - 2, h - 2, v_si(H, "regions.rows.band.radius", 0) - 1, col("colours.band.fill"));
    v_region(v_fmt("row.%d.band", i), LAYER_CHROME); v_composed(v_fmt("row.%d.band", i), x0, by - pad, x1 - x0, h, ops);
  }
  int fd = v_si(H, "regions.rows.face.d", 40);
  for (int p = 0, n = v_plen(v_fmt("%s.parents", base)); p < n; p++) {
    char face[96]; snprintf(face, sizeof face, "%s", v_pstr(v_fmt("%s.parents.%d.face", base, p)));
    if (has(face)) { int cx = along(bx, bw, v_pint(v_fmt("%s.parents.%d.at", base, p), 0)); v_name(v_fmt("row.%d.parent.%d", i, p)); v_sprite(v_fmt("row.%d.parent.%d", i, p), face, cx - fd / 2, by + bh / 2 - fd / 2 + v_si(H, "regions.rows.face.dy", 0), fd, fd); }
  }
  int d = v_si(H, "regions.rows.her.d", 18), cx = along(bx, bw, v_pint(v_fmt("%s.her", base), 0));   /* her marker: a gold ring round a dark core */
  snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"%s\"],[\"rrect\",3,3,%d,%d,%d,\"%s\",\"\"]]", d, d, d / 2, col("colours.her.ring"), col("colours.her.ring"), d - 6, d - 6, (d - 6) / 2, col("colours.her.core"));
  v_region(v_fmt("row.%d.her", i), LAYER_CHROME); v_composed(v_fmt("row.%d.her", i), cx - d / 2, by + bh / 2 - d / 2, d, d, ops);
}
static void build_row(int i) {
  char base[48]; snprintf(base, sizeof base, "overlay.regions.rows.%d", i);
  int y = v_si(H, "regions.rows.first", 0) + i * v_si(H, "regions.rows.pitch", 0), bx = v_si(H, "regions.rows.bar.x", 0), bw = v_si(H, "regions.rows.bar.w", 0);
  v_region(v_fmt("row.%d.text", i), LAYER_TYPE);
  v_say(v_fmt("row.%d.name", i), v_pstr(v_fmt("%s.name", base)), v_si(H, "regions.rows.name.x", 0), y + v_si(H, "regions.rows.name.dy", 0), V_ANCHOR_LINE, v_sstr(H, "regions.rows.name.role"), "pane", V_ALIGN_LEFT);
  build_bar(i, y);
  int ey = y + v_si(H, "regions.rows.ends.dy", 0); const char *role = v_sstr(H, "regions.rows.ends.role");
  v_region(v_fmt("row.%d.ends", i), LAYER_TYPE);
  v_say(v_fmt("row.%d.low", i), v_pstr(v_fmt("%s.ends.0", base)), bx, ey, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  v_say(v_fmt("row.%d.high", i), v_pstr(v_fmt("%s.ends.1", base)), bx + bw, ey, V_ANCHOR_LINE, role, "pane", V_ALIGN_RIGHT);
  v_say(v_fmt("row.%d.side", i), v_pstr(v_fmt("%s.side", base)), v_si(H, "regions.rows.side.x", 0), y + v_si(H, "regions.rows.side.dy", 0), V_ANCHOR_LINE, v_sstr(H, "regions.rows.side.role"), "pane", V_ALIGN_LEFT);
}
static void build_foot(void) {
  int r[4]; v_srect(H, "regions.markings.rect", r); say("markings", v_pstr("overlay.regions.markings"), r, v_sstr(H, "regions.markings.role"));
  v_srect(H, "regions.foot.rect", r); say("foot", v_pstr("overlay.regions.foot"), r, v_sstr(H, "regions.foot.role"));
}
void hatchcard_words(void) {
  build_panel(); build_capsule(); build_head();
  int n = v_plen("overlay.regions.rows"); if (n > ROWS) n = ROWS;
  for (int i = 0; i < n; i++) build_row(i);
  build_foot();
}
/* the one target the props list, its box the whole card */
int hatchcard_focus(focus_target_t *out, int cap) {
  int n = v_plen("overlay.focus.targets"); if (n > cap) n = cap;
  for (int i = 0; i < n; i++) { int r[4]; v_srect(H, "regions.panel.rect", r); focus_fill(&out[i], "overlay.focus.targets", i, r); }
  return n;
}
/* a key while the card is open: ✓ and ← and the room keys say an intent for its target (screen "hatchcard"); the pad does nothing */
void hatchcard_key(int code) { screens_key_graph(code, H, NULL, NULL, NULL, &(screens_keys_t){ .cur_path = "overlay.focus.cur" }); }
