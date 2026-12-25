/* The hatch card, an overlay over one mibi up close (hatchcard.json; picture 11 of the Station walk): she is in her glass capsule, whose she is, and where she landed on each scale of her kind. Drawn after the
   screen beneath, before the frame's words: the panel, the capsule's layers with her seated in the moss (the incubator's hatch draw order: interior, her, shell, open door), the head, and for each scale a bar (its track picture running the trait's two colours, the steps, the
   green band this pair's young could land in, a round face for each parent above the bar on a stem to its place with the name beside it, and her gold marker), the side word, then the markings line and the foot. The words, the places on each bar (ten-thousandths), the
   picture ids and the ring's one target are props (`overlay.regions`, `overlay.focus`), never the spec. A picture the host has not sent is a slot not yet filled: nothing is drawn. No ring: ✓ Name her acts on the card.
   While it is open its target is the only one and the screen beneath takes no key. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include <stdio.h>
#include <stdlib.h>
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
void hatchcard_capsule(void) {   /* also the name screen after a hatch (namer.c): the same layers, over the same props path */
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
/* where the parents' faces sit above the bar: each face's true place on the bar (tx) and its centre (fx); two faces that would touch slide apart sideways, the pair kept centred on their middle. Returns the parent count (at most two). */
static int parent_places(const char *base, int fx[2], int tx[2]) {
  int bx = v_si(H, "regions.rows.bar.x", 0), bw = v_si(H, "regions.rows.bar.w", 0), n = v_plen(v_fmt("%s.parents", base)), need = v_si(H, "regions.rows.face.d", 0) + v_si(H, "regions.rows.face.gap", 0);
  if (n > 2) n = 2;
  for (int p = 0; p < n; p++) fx[p] = tx[p] = along(bx, bw, v_pint(v_fmt("%s.parents.%d.at", base, p), 0));
  if (n == 2 && abs(tx[0] - tx[1]) < need) {
    int mid = (tx[0] + tx[1]) / 2, lo = tx[0] <= tx[1] ? 0 : 1;   /* the left parent is the one whose place is further left (the first, when equal) */
    fx[lo] = mid - need / 2; fx[1 - lo] = mid + need / 2;
  }
  return n;
}
/* where this pair's young could land when both parents are alike: one point only, a short solid green mark there, taller than the bar and her marker */
static void build_band_point(int i, int centre, int by, int bh) {
  int pw = v_si(H, "regions.rows.band.pointW", 4), h = bh + 2 * v_si(H, "regions.rows.band.pointPad", 0);
  char ops[128]; snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"%s\"]]", pw, h, pw / 2, col("colours.band.edge"), col("colours.band.edge"));
  v_region(v_fmt("row.%d.band", i), LAYER_CHROME); v_composed(v_fmt("row.%d.band", i), centre - pw / 2, by - (h - bh) / 2, pw, h, ops);
}

/* the bar of row i: its track (the trait's two colours along it), its steps, the green band, then the parents' faces and her marker on top */
static void build_bar(int i, int y) {
  char base[48]; snprintf(base, sizeof base, "overlay.regions.rows.%d", i);
  int bx = v_si(H, "regions.rows.bar.x", 0), bw = v_si(H, "regions.rows.bar.w", 0), bh = v_si(H, "regions.rows.bar.h", 0), by = y + v_si(H, "regions.rows.bar.dy", 0), rad = v_si(H, "regions.rows.bar.radius", 0);
  char ops[2048], *o = ops; int cap = (int)sizeof ops, ns = v_plen(v_fmt("%s.steps", base)); if (ns > STEPS) ns = STEPS;
  char track[96]; snprintf(track, sizeof track, "%s", v_pstr(v_fmt("%s.track", base)));
  if (has(track)) { v_name(v_fmt("row.%d.track", i)); v_sprite(v_fmt("row.%d.track", i), track, bx, by, bw, bh); }
  /* a kind with no coat colours for the scale has a flat track */
  o += snprintf(o, (size_t)cap, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"%s\"]", bw, bh, rad, has(track) ? "" : col("colours.track"), col("colours.trackEdge"));
  for (int k = 0; k < ns; k++) o += snprintf(o, (size_t)(cap - (int)(o - ops)), ",[\"v\",%d,%d,%d,\"%s\"]", (int)((long)(bw - 1) * v_pint(v_fmt("%s.steps.%d", base, k), 0) / 10000), bh, v_si(H, "regions.rows.bar.steps.h", 0), col("regions.rows.bar.steps.colour"));
  snprintf(o, (size_t)(cap - (int)(o - ops)), "]");
  v_region(v_fmt("row.%d.bar", i), LAYER_CHROME); v_composed(v_fmt("row.%d.bar", i), bx, by, bw, bh + v_si(H, "regions.rows.bar.steps.h", 0), ops);
  int two = v_plen(v_fmt("%s.band", base)) == 2, lo = two ? along(bx, bw, v_pint(v_fmt("%s.band.0", base), 0)) : 0, hi = two ? along(bx, bw, v_pint(v_fmt("%s.band.1", base), 0)) : 0;
  if (two && hi - lo < v_si(H, "regions.rows.band.pointW", 4)) build_band_point(i, (lo + hi) / 2, by, bh);
  else if (two) {   /* where this pair's young could land: the engine's forecast, a soft green over the track inside a green edge */
    int pad = v_si(H, "regions.rows.band.pad", 0), x0 = along(bx, bw, v_pint(v_fmt("%s.band.0", base), 0)) - pad, x1 = along(bx, bw, v_pint(v_fmt("%s.band.1", base), 0)) + pad, h = bh + 2 * pad, r = v_si(H, "regions.rows.band.radius", 0);
    int alpha = v_si(H, "regions.rows.band.alpha", 0), n = snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"\",\"%s\"]", x1 - x0, h, r, col("colours.band.edge"));
    for (int yy = 1; yy < h - 1; yy++) {   /* the fill row by row inside the rounded edge: a row's inset is where the corner circle of radius r has reached */
      int dy = yy < r ? r - yy : yy >= h - r ? yy - (h - r - 1) : 0, inset = 1; while (dy && (r - inset) * (r - inset) + dy * dy > r * r) inset++;
      if (dy == 0) inset = 1;
      n += snprintf(ops + n, sizeof ops - (size_t)n, ",[\"veil\",%d,%d,%d,1,%d,\"%s\"]", inset, yy, x1 - x0 - 2 * inset, alpha, col("colours.band.fill"));
    }
    snprintf(ops + n, sizeof ops - (size_t)n, "]");
    v_region(v_fmt("row.%d.band", i), LAYER_CHROME); v_composed(v_fmt("row.%d.band", i), x0, by - pad, x1 - x0, h, ops);
  }
  int fd = v_si(H, "regions.rows.face.d", 40), fy = y + v_si(H, "regions.rows.face.dy", 0), fx[2], true_x[2], n = parent_places(base, fx, true_x);
  for (int p = 0; p < n; p++) {   /* the face above the bar on a short stem that leans to the parent's true place */
    int sy = fy + fd, len = by - sy, x0 = fx[p] < true_x[p] ? fx[p] : true_x[p], w = abs(fx[p] - true_x[p]) + 1, n = snprintf(ops, sizeof ops, "[");
    for (int k = 0; k < len; k++) {   /* one pixel column a row, from the face's foot to the place on the bar */
      int x = fx[p] + (int)((long)(true_x[p] - fx[p]) * (k + 1) / len) - x0;
      n += snprintf(ops + n, sizeof ops - (size_t)n, "%s[\"v\",%d,%d,1,\"%s\"]", k ? "," : "", x, k, col("colours.stem"));
    }
    snprintf(ops + n, sizeof ops - (size_t)n, "]");
    v_region(v_fmt("row.%d.stem.%d", i, p), LAYER_CHROME); v_composed(v_fmt("row.%d.stem.%d", i, p), x0, sy, w, len, ops);
    char face[96]; snprintf(face, sizeof face, "%s", v_pstr(v_fmt("%s.parents.%d.face", base, p)));
    if (has(face)) { v_name(v_fmt("row.%d.parent.%d", i, p)); v_sprite(v_fmt("row.%d.parent.%d", i, p), face, fx[p] - fd / 2, fy, fd, fd); }
  }
  int d = v_si(H, "regions.rows.her.d", 18), ring = v_si(H, "regions.rows.her.ring", 0), cx = along(bx, bw, v_pint(v_fmt("%s.her", base), 0));   /* her marker: a solid gold dot in a dark ring */
  snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"\"],[\"rrect\",%d,%d,%d,%d,%d,\"%s\",\"\"]]", d, d, d / 2, col("colours.her.ring"), ring, ring, d - 2 * ring, d - 2 * ring, (d - 2 * ring) / 2, col("colours.her.dot"));
  v_region(v_fmt("row.%d.her", i), LAYER_CHROME); v_composed(v_fmt("row.%d.her", i), cx - d / 2, by + bh / 2 - d / 2, d, d, ops);
}
/* each parent's name beside that parent's face, up above the bar: the left face's name to its left, the right face's to its right, so two names never meet */
static void build_names(int i, int y) {
  char base[48]; snprintf(base, sizeof base, "overlay.regions.rows.%d", i);
  int fx[2], tx[2], n = parent_places(base, fx, tx), half = v_si(H, "regions.rows.face.d", 0) / 2 + v_si(H, "regions.rows.parentName.gap", 0), ny = y + v_si(H, "regions.rows.parentName.dy", 0);
  const char *role = v_sstr(H, "regions.rows.parentName.role");
  v_region(v_fmt("row.%d.names", i), LAYER_TYPE);
  for (int p = 0; p < n; p++) {
    int left = n == 2 ? fx[p] < fx[1 - p] : 0;
    v_say(v_fmt("row.%d.parentName.%d", i, p), v_pstr(v_fmt("%s.parents.%d.name", base, p)), fx[p] + (left ? -half : half), ny, V_ANCHOR_LINE, role, "pane", left ? V_ALIGN_RIGHT : V_ALIGN_LEFT);
  }
}
static void build_row(int i) {
  char base[48]; snprintf(base, sizeof base, "overlay.regions.rows.%d", i);
  int y = v_si(H, "regions.rows.first", 0) + i * v_si(H, "regions.rows.pitch", 0), bx = v_si(H, "regions.rows.bar.x", 0), bw = v_si(H, "regions.rows.bar.w", 0);
  v_region(v_fmt("row.%d.text", i), LAYER_TYPE);
  v_say(v_fmt("row.%d.name", i), v_pstr(v_fmt("%s.name", base)), v_si(H, "regions.rows.name.x", 0), y + v_si(H, "regions.rows.name.dy", 0), V_ANCHOR_LINE, v_sstr(H, "regions.rows.name.role"), "pane", V_ALIGN_LEFT);
  build_bar(i, y);
  build_names(i, y);
  int ey = y + v_si(H, "regions.rows.ends.dy", 0); const char *role = v_sstr(H, "regions.rows.ends.role");
  v_region(v_fmt("row.%d.ends", i), LAYER_TYPE);
  v_say(v_fmt("row.%d.low", i), v_pstr(v_fmt("%s.ends.0", base)), bx, ey, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  v_say(v_fmt("row.%d.high", i), v_pstr(v_fmt("%s.ends.1", base)), bx + bw, ey, V_ANCHOR_LINE, role, "pane", V_ALIGN_RIGHT);
  v_say(v_fmt("row.%d.side", i), v_pstr(v_fmt("%s.side", base)), v_si(H, "regions.rows.side.x", 0), y + v_si(H, "regions.rows.side.dy", 0), V_ANCHOR_LINE, v_sstr(H, "regions.rows.side.role"), "pane", V_ALIGN_LEFT);
}
/* the cassette's line under the markings (a young grown with a cassette; up to two looks, so it wraps inside its column onto a second line
   when it must, never cutting a word); the goal's line and the foot stand lower by `below` for each line it takes */
static int cassette_lines(char *buf, int cap) {
  const char *c = v_pstr("overlay.regions.cassette"); if (!c || !*c) return 0;
  int r[4]; v_srect(H, "regions.cassette.rect", r);
  return v_role_wrap(c, r[2], v_sstr(H, "regions.cassette.role"), buf, cap, 2);
}
static int cassette_below(void) { char buf[V_STR * 3]; return cassette_lines(buf, sizeof buf) * v_si(H, "regions.cassette.below", 0); }
static void build_foot(void) {
  int r[4]; v_srect(H, "regions.markings.rect", r); say("markings", v_pstr("overlay.regions.markings"), r, v_sstr(H, "regions.markings.role"));
  char cb[V_STR * 3]; int cn = cassette_lines(cb, sizeof cb); const char *cq = cb;
  if (cn) {
    int c[4]; v_srect(H, "regions.cassette.rect", c); v_region("cassette", LAYER_TYPE);
    for (int i = 0; i < cn; i++) { v_say(v_fmt("cassette.%d", i), cq, c[0], c[1] + i * v_si(H, "regions.cassette.below", 0), V_ANCHOR_LINE, v_sstr(H, "regions.cassette.role"), "pane", V_ALIGN_LEFT); cq += strlen(cq) + 1; }
  }
  v_srect(H, "regions.foot.rect", r); r[1] += cassette_below();
  const char *goal = v_pstr("overlay.regions.goal.text");
  if (goal && *goal) r[1] += v_si(H, "regions.foot.belowGoal", 0);   /* the goal's line sits above the foot */
  say("foot", v_pstr("overlay.regions.foot"), r, v_sstr(H, "regions.foot.role"));
}
/* the breeding goal's line under the markings, with its mark before it when she wears the look; props with no text have no line */
static void build_goal(void) {
  const char *text = v_pstr("overlay.regions.goal.text"); if (!text || !*text) return;
  int r[4], m[4], lower = cassette_below(); v_srect(H, "regions.goal.rect", r); v_srect(H, "regions.goal.markRect", m); r[1] += lower; m[1] += lower;
  char mark[96]; snprintf(mark, sizeof mark, "%s", v_pstr("overlay.regions.goal.mark"));
  if (!has(mark)) { r[2] += r[0] - m[0]; r[0] = m[0]; }   /* no mark: the words start where the mark would */
  say("goal", text, r, v_sstr(H, "regions.goal.role"));
  if (has(mark)) { v_name("goal.mark"); v_sprite("goal.mark", mark, m[0], m[1], m[2], m[3]); }
}
void hatchcard_words(void) {
  build_panel(); hatchcard_capsule(); build_head();
  int n = v_plen("overlay.regions.rows"); if (n > ROWS) n = ROWS;
  for (int i = 0; i < n; i++) build_row(i);
  build_foot(); build_goal();
}
/* the one target the props list, its box the whole card */
int hatchcard_focus(focus_target_t *out, int cap) {
  int n = v_plen("overlay.focus.targets"); if (n > cap) n = cap;
  for (int i = 0; i < n; i++) { int r[4]; v_srect(H, "regions.panel.rect", r); focus_fill(&out[i], "overlay.focus.targets", i, r); }
  return n;
}
/* a key while the card is open: ✓ and ← and the room keys say an intent for its target (screen "hatchcard"); the pad does nothing */
void hatchcard_key(int code) { screens_key_graph(code, H, NULL, NULL, NULL, &(screens_keys_t){ .cur_path = "overlay.focus.cur" }); }
/* a finger on the card: on her in her capsule it is ✓ Name her; the bars, the faces and the words are readings and take no touch */
void hatchcard_tap(int x, int y) {
  int r[4]; v_srect(H, "regions.capsule.rect", r); char id[48];
  int on_her = x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];
  if (!on_her || spec_str("props", "overlay.focus.targets.0.id", id, sizeof id) <= 0) return;
  screens_say("intent", id, "tap");
}
