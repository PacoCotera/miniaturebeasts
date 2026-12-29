/* The crate (crate.json; homecoming sheet 248, steps 2 to 4): the sealed crate an ended expedition brought, and the look inside it one thing lifted a press. In draw order: the wall and the table (plain bands), then
   state "sealed": the head, the trip line, the crate's shadow and the crate; state "inside": the signed look inside (the nest, three wells), the pods left in the nest, the cans in the full wells, the lifted pod, then, over the
   pictures, the counts on small dark tags, the finds on tied paper tags, the ring on what comes out next and the card of the thing lifted. The words, the picture ids, the counts and the ring's kind are props
   (`regions`, `focus`), never the spec; every rectangle, colour and offset is crate.json's. A picture the host has not sent is a slot not yet filled: nothing is drawn. One target (✓ lifts the next thing). */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include <stdio.h>
#include <string.h>

#define C "crate"
#define I "regions.inside"
#define R "regions.receipt"
#define LRN "regions.learned"
#define PODS 4
#define TAGS 4

static int has(const char *asset) { return asset && *asset && wire_has_asset(asset); }
static void rrect(const char *id, int x, int y, int w, int h, int r, const char *fill, const char *edge) {
  char ops[160]; snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"%s\",\"%s\"]]", w, h, r, fill ? fill : "", edge ? edge : "");
  v_composed(id, x, y, w, h, ops);
}
static void picture(const char *id, const char *asset, int x, int y) {
  int size[2]; if (!has(asset) || v_asset_size(asset, size) < 0) return;
  v_name(id); v_sprite(id, asset, x, y, size[0], size[1]);
}
static void backdrop(void) {
  int r[4]; char id[24];
  v_srect(C, "regions.wall.rect", r); v_region("wall", LAYER_CHROME); kit_panel("wall", r[0], r[1], r[2], r[3], v_scol(C, "regions.wall.fill"), NULL, NULL, 0);
  v_srect(C, "regions.table.rect", r); v_region("table", LAYER_CHROME); kit_panel("table", r[0], r[1], r[2], r[3], v_scol(C, "regions.table.fill"), NULL, NULL, 0);
  snprintf(id, sizeof id, "table.edge"); kit_panel(id, r[0], r[1], r[2], v_si(C, "regions.table.edgeH", 2), v_scol(C, "regions.table.edge"), NULL, NULL, 0);
}
static void heads(void) {
  int b0 = v_sk(C, "regions.head.box", 0), b1 = v_sk(C, "regions.head.box", 1) - b0;
  v_region("head", LAYER_TYPE);
  v_say_in("head", v_pstr("regions.head"), b0, b1, v_si(C, "regions.head.y", 0), V_ANCHOR_LINE, v_sstr(C, "regions.head.role"), "pane");
  const char *sub = v_pstr("regions.sub");
  if (*sub) v_say_in("sub", sub, b0, b1, v_si(C, "regions.sub.y", 0), V_ANCHOR_LINE, v_sstr(C, "regions.sub.role"), "pane");
}
static void sealed(void) {
  int r[4], s[4]; v_srect(C, "regions.sealed.rect", r); v_srect(C, "regions.sealed.shadow", s);
  v_name("sealed"); picture("sealed.shadow", v_pstr("regions.sealed.shadow"), s[0], s[1]); picture("sealed.crate", v_pstr("regions.sealed.crate"), r[0], r[1]);
}

static int g_pod[PODS][4], g_pods, g_tag[TAGS][4], g_tags, g_well[3][4], g_wells;   /* the boxes this draw made, for the ring */
static void ring_box(const char *id, const int b[4]) {
  int pad = v_si(C, I ".ring.pad", 6), rad = v_si(C, I ".ring.radius", 16), w = v_si(C, I ".ring.w", 2);
  const char *col = v_scol(C, I ".ring.colour");
  for (int k = 0; k < w; k++) {
    char n[32]; snprintf(n, sizeof n, "%s.%d", id, k);
    rrect(n, b[0] - pad + k, b[1] - pad + k, b[2] + 2 * pad - 2 * k, b[3] + 2 * pad - 2 * k, rad - k, "", col);
  }
}
static void nest(int ox, int oy) {
  g_pods = v_plen(I ".pods"); if (g_pods > PODS) g_pods = PODS;
  int pitch = v_si(C, I ".pods.pitch", 92), mid = v_si(C, I ".pods.centre", 490), foot = v_si(C, I ".pods.foot", 250);
  for (int i = 0; i < g_pods; i++) {
    const char *a = v_pstr(v_fmt(I ".pods.%d", i)); int size[2];
    if (!has(a) || v_asset_size(a, size) < 0) { g_pod[i][2] = 0; continue; }
    int x = ox + mid - (g_pods - 1) * pitch / 2 + i * pitch - size[0] / 2, y = oy + foot - size[1];
    g_pod[i][0] = x; g_pod[i][1] = y; g_pod[i][2] = size[0]; g_pod[i][3] = size[1];
    v_name(v_fmt("pod.%d", i)); v_sprite(v_fmt("pod.%d", i), a, x, y, size[0], size[1]);
  }
  const char *lifted = v_pstr(I ".lifted");
  if (*lifted) picture("pod.lifted", lifted, ox + v_sk(C, I ".pods.lifted", 0), oy + v_sk(C, I ".pods.lifted", 1));
}
static void cans(int ox, int oy) {
  g_wells = 0;
  for (int i = 0, n = v_plen(I ".wells"); i < n && i < 3; i++) {
    const char *name = v_pstr(v_fmt(I ".wells.%d.name", i)), *can = v_pstr(v_fmt(I ".wells.%d.can", i)); int r[4], size[2];
    if (!*can || !has(can) || v_asset_size(can, size) < 0) continue;
    v_srect(C, v_fmt(I ".wells.%s.rect", name), r);
    g_well[g_wells][0] = ox + r[0]; g_well[g_wells][1] = oy + r[1]; g_well[g_wells][2] = r[2]; g_well[g_wells][3] = r[3]; g_wells++;
    v_name(v_fmt("can.%d", i)); v_sprite(v_fmt("can.%d", i), can, ox + r[0] + (r[2] - size[0]) / 2, oy + r[1] + (r[3] - size[1]) / 2, size[0], size[1]);
  }
}
/* the count on a small dark tag at the lower right of its well */
static void counts(int ox, int oy) {
  const char *role = v_sstr(C, I ".wells.tag.role");
  for (int i = 0, n = v_plen(I ".wells"); i < n && i < 3; i++) {
    const char *count = v_pstr(v_fmt(I ".wells.%d.count", i)), *name = v_pstr(v_fmt(I ".wells.%d.name", i)); int r[4];
    if (!*count) continue;
    v_srect(C, v_fmt(I ".wells.%s.rect", name), r);
    int pad = v_si(C, I ".wells.tag.pad", 8), h = v_si(C, I ".wells.tag.h", 24), w = v_role_width(count, role) + 2 * pad, ins = v_si(C, I ".wells.tag.inset", 10);
    if (w < v_si(C, I ".wells.tag.min", 36)) w = v_si(C, I ".wells.tag.min", 36);
    int x = ox + r[0] + r[2] - ins - w, y = oy + r[1] + r[3] - ins - h; char id[24]; snprintf(id, sizeof id, "count.%d", i);
    v_region(id, LAYER_TYPE); rrect(id, x, y, w, h, v_si(C, I ".wells.tag.radius", 6), v_scol(C, I ".wells.tag.fill"), v_scol(C, I ".wells.tag.edge"));
    char t[40]; snprintf(t, sizeof t, "%s.t", id); v_say_in(t, count, x, w, y + (h - v_role_pitch(role)) / 2, V_ANCHOR_LINE, role, "pane");
  }
}
/* the finds: paper tags, tied with one dark hole, one above the other from the first at the top */
static void tags(int ox, int oy) {
  g_tags = v_plen(I ".tags"); if (g_tags > TAGS) g_tags = TAGS;
  const char *role = v_sstr(C, I ".tags.role"); int pad = v_si(C, I ".tags.pad", 10), h = v_si(C, I ".tags.h", 26), hole = v_si(C, I ".tags.hole", 3);
  for (int i = 0; i < g_tags; i++) {
    const char *text = v_pstr(v_fmt(I ".tags.%d", i)); char id[24];
    int w = v_role_width(text, role) + 2 * pad + 2 * hole + 4, x = ox + v_si(C, I ".tags.right", 930) - w, y = oy + v_si(C, I ".tags.y", 336) - (g_tags - 1 - i) * v_si(C, I ".tags.pitch", 34);
    g_tag[i][0] = x; g_tag[i][1] = y; g_tag[i][2] = w; g_tag[i][3] = h;
    snprintf(id, sizeof id, "tag.%d", i); v_region(id, LAYER_TYPE);
    rrect(id, x, y, w, h, v_si(C, I ".tags.radius", 6), v_scol(C, I ".tags.fill"), v_scol(C, I ".tags.edge"));
    char hid[40]; snprintf(hid, sizeof hid, "tag.%d.hole", i); rrect(hid, x + pad - 2, y + h / 2 - hole, 2 * hole, 2 * hole, hole, v_scol(C, I ".tags.edge"), "");
    char tid[40]; snprintf(tid, sizeof tid, "tag.%d.t", i); v_say(tid, text, x + pad + 2 * hole + 2, y + (h - v_role_pitch(role)) / 2, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  }
}
/* the ring on what comes out next: the first pod left in the nest, the wells that hold something, the first tag */
static void ring(void) {
  const char *kind = v_pstr(I ".ring"); v_region("ring", LAYER_TYPE);
  if (!strcmp(kind, "pod") && g_pods > 0 && g_pod[0][2] > 0) ring_box("ring.pod", g_pod[0]);
  else if (!strcmp(kind, "supplies")) for (int i = 0; i < g_wells; i++) ring_box(v_fmt("ring.well.%d", i), g_well[i]);
  else if (!strcmp(kind, "find") && g_tags > 0) ring_box("ring.tag", g_tag[0]);
}
/* the card of the thing lifted: its lines top down, each in the role its kind names; a row is a supply's sign, figure and name */
#define CARD_WRAP 3   /* a line too long for the card's inner width wraps, at most this many lines, the size stays */
static int line_words(int i, char *buf, int cap) {
  const char *kind = v_pstr(v_fmt(I ".card.%d.kind", i)), *text = v_pstr(v_fmt(I ".card.%d.text", i));
  return v_role_wrap(text, v_si(C, I ".card.w", 392) - 2 * v_si(C, I ".card.pad", 16), v_sstr(C, v_fmt(I ".card.kinds.%s", kind)), buf, cap, CARD_WRAP);
}
static int line_pitch(int i) {
  const char *kind = v_pstr(v_fmt(I ".card.%d.kind", i)); char buf[V_STR * 3];
  if (!strcmp(kind, "row")) return v_si(C, I ".card.row.icon", 16) + 8;
  int k = line_words(i, buf, sizeof buf); return (k > 1 ? k : 1) * v_role_pitch(v_sstr(C, v_fmt(I ".card.kinds.%s", kind)));
}
static void card(void) {
  int n = v_plen(I ".card"); if (n <= 0) return;
  int x = v_si(C, I ".card.x", 600), y = v_si(C, I ".card.y", 70), w = v_si(C, I ".card.w", 392), pad = v_si(C, I ".card.pad", 16), gap = v_si(C, I ".card.gap", 6), h = 2 * pad - gap;
  for (int i = 0; i < n; i++) h += line_pitch(i) + gap;
  v_region("card", LAYER_TYPE); kit_bezelComposed("card", x, y, w, h, v_si(C, I ".card.radius", 10), v_scol(C, I ".card.fill"), v_scol(C, I ".card.edge"), NULL);
  int cy = y + pad;
  for (int i = 0; i < n; i++) {
    const char *kind = v_pstr(v_fmt(I ".card.%d.kind", i)), *text = v_pstr(v_fmt(I ".card.%d.text", i)); char id[24]; snprintf(id, sizeof id, "card.%d", i);
    if (!strcmp(kind, "row")) {
      const char *icon = v_pstr(v_fmt(I ".card.%d.icon", i)), *role = v_sstr(C, I ".card.row.role"); int d = v_si(C, I ".card.row.icon", 16), fig = v_si(C, I ".card.row.figure", 56), gp = v_si(C, I ".card.row.gap", 8);
      if (has(icon)) { v_name(id); v_sprite(id, icon, x + pad, cy, d, d); }
      char f[40], nm[40]; snprintf(f, sizeof f, "%s.f", id); snprintf(nm, sizeof nm, "%s.n", id);
      int ty = cy + (d - v_role_pitch(role)) / 2;
      v_say(f, v_pstr(v_fmt(I ".card.%d.figure", i)), x + pad + d + gp, ty, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
      v_say(nm, v_pstr(v_fmt(I ".card.%d.name", i)), x + pad + d + gp + fig, ty, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
    } else {
      const char *role = v_sstr(C, v_fmt(I ".card.kinds.%s", kind)); char buf[V_STR * 3]; int k = line_words(i, buf, sizeof buf); const char *q = buf;
      if (k < 1) { k = 1; q = text; }
      for (int j = 0; j < k; j++, q += strlen(q) + 1) { char lid[48]; snprintf(lid, sizeof lid, "%s.%d", id, j % 10); v_say(lid, q, x + pad, cy + j * v_role_pitch(role), V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT); }
    }
    cy += line_pitch(i) + gap;
  }
}
static void inside(void) {
  int r[4]; v_srect(C, I ".rect", r);
  v_name("inside"); picture("inside", v_pstr(I ".picture"), r[0], r[1]);
  nest(r[0], r[1]); cans(r[0], r[1]);
  counts(r[0], r[1]); tags(r[0], r[1]); ring(); card();
}
/* the receipt (sheet step 6): the open crate and the pods on the table at the left; at the right the Home again page on a panel: the head,
   the trip line, then a row under a hairline for each thing that has something: a label, and under it its lines (wrapped), or the
   supplies' three signs and figures on the label's line */
static void receipt_scene(void) {
  const char *crate = v_pstr(R ".picture.crate"); int n = v_plen(R ".picture.pods"); if (n > 4) n = 4;
  v_name("scene"); picture("scene.crate", crate, v_sk(C, R ".crate", 0), v_sk(C, R ".crate", 1));
  int left = v_si(C, R ".pods.left", 272), right = v_si(C, R ".pods.right", 496);
  int foot = v_si(C, R ".pods.foot", 478), pitch = v_si(C, R ".pods.pitch", 100);
  if (n > 1 && (right - left) / n < pitch) pitch = (right - left) / n;
  for (int i = 0; i < n; i++) {
    const char *a = v_pstr(v_fmt(R ".picture.pods.%d", i)); int size[2]; if (!has(a) || v_asset_size(a, size) < 0) continue;
    int mid = (left + right) / 2 - (n - 1) * pitch / 2 + i * pitch;
    picture(v_fmt("scene.pod.%d", i), a, mid - size[0] / 2, foot - size[1]);
  }
}
/* the supplies' row: each sign and its figure on the label's line, from the figure column; */
static void receipt_figures(int i, int nf, int x, int ty, const char *label, const char *fig) {
  int icon = v_si(C, R ".rows.icon", 16), gap = v_si(C, R ".rows.iconGap", 4), fx = x + v_si(C, R ".rows.figureAt", 136);
  for (int j = 0; j < nf && j < 3; j++) {
    const char *ic = v_pstr(v_fmt(R ".rows.%d.figures.%d.icon", i, j)), *tx = v_pstr(v_fmt(R ".rows.%d.figures.%d.text", i, j));
    if (has(ic)) {
      const char *id = v_fmt("row.%d.i%d", i, j); v_name(id); v_sprite(id, ic, fx, ty + (v_role_pitch(label) - icon) / 2, icon, icon);
    }
    v_say(v_fmt("row.%d.f%d", i, j), tx, fx + icon + gap, ty, V_ANCHOR_LINE, fig, "pane", V_ALIGN_LEFT);
    fx += icon + gap + v_role_width(tx, fig) + v_si(C, R ".rows.figureGap", 28);
  }
}
/* a text row's lines under its label, wrapped to the page's width; returns the y below the last */
static int receipt_lines(int i, int x, int w, int ty, const char *line) {
  for (int k = 0, m = v_plen(v_fmt(R ".rows.%d.lines", i)); k < m; k++) {
    char buf[V_STR * 3]; const char *text = v_pstr(v_fmt(R ".rows.%d.lines.%d", i, k));
    int lines = v_role_wrap(text, w, line, buf, sizeof buf, v_si(C, R ".rows.wrap", 3)); const char *q = buf;
    for (int j = 0; j < lines; j++, q += strlen(q) + 1) {
      v_say(v_fmt("row.%d.t%d.%d", i, k, j % 10), q, x, ty, V_ANCHOR_LINE, line, "pane", V_ALIGN_LEFT); ty += v_role_pitch(line);
    }
  }
  return ty;
}
/* the height a row takes: its label, then its wrapped lines (a figures row is the label's line only) */
static int receipt_height(int i, int w, const char *label, const char *line) {
  int pad = v_si(C, R ".rows.pad", 10), gap = v_si(C, R ".rows.gap", 2), tall = pad + v_role_pitch(label) + pad + gap;
  if (v_plen(v_fmt(R ".rows.%d.figures", i)) > 0) return tall;
  for (int part = 0, parts = v_plen(v_fmt(R ".rows.%d.lines", i)); part < parts; part++) {
    char buf[V_STR * 3];
    const char *words = v_pstr(v_fmt(R ".rows.%d.lines.%d", i, part));
    tall += v_role_wrap(words, w, line, buf, sizeof buf, v_si(C, R ".rows.wrap", 3)) * v_role_pitch(line);
  }
  return tall;
}
static int receipt_keeps(int i) { return *v_pstr(v_fmt(R ".rows.%d.keep", i)) != 0; }
static void receipt(void) {
  int r[4]; v_srect(C, R ".panel.rect", r); v_region("rpanel", LAYER_CHROME);
  kit_panel("rpanel", r[0], r[1], r[2], r[3], v_scol(C, R ".panel.fill"), NULL, NULL, 0);
  receipt_scene();
  int x = v_si(C, R ".x", 536), w = v_si(C, R ".w", 456), y = v_si(C, R ".rows.y", 134);
  int pad = v_si(C, R ".rows.pad", 10), gap = v_si(C, R ".rows.gap", 2);
  v_region("rhead", LAYER_TYPE);
  v_say("rhead.t", v_pstr("regions.head"), x, v_si(C, R ".head.y", 62), V_ANCHOR_LINE, v_sstr(C, R ".head.role"), "pane", V_ALIGN_LEFT);
  const char *sub = v_pstr("regions.sub");
  if (*sub) v_say("rhead.sub", sub, x, v_si(C, R ".sub.y", 100), V_ANCHOR_LINE, v_sstr(C, R ".sub.role"), "pane", V_ALIGN_LEFT);
  const char *label = v_sstr(C, R ".rows.label"), *line = v_sstr(C, R ".rows.line"), *fig = v_sstr(C, R ".rows.figure");
  v_region("rrows", LAYER_TYPE);
  int foot = v_si(C, R ".rows.foot", 544), n = v_plen(R ".rows"), keepH = 0;
  for (int i = 0; i < n && i < 8; i++) if (receipt_keeps(i)) keepH += receipt_height(i, w, label, line);
  for (int i = 0; i < n && i < 8; i++) {
    /* a row that would run under the foot is left out; the rows the props mark `keep` (You met, noted, found) hold their place, so the rows before them give way */
    int tall = receipt_height(i, w, label, line), keeps = receipt_keeps(i);
    if (keeps) keepH -= tall;
    if (y + tall + keepH > foot) continue;
    kit_panel(v_fmt("row.%d.rule", i), x, y, w, 1, v_scol(C, R ".rows.rule"), NULL, NULL, 0);
    int ty = y + pad, nf = v_plen(v_fmt(R ".rows.%d.figures", i));
    v_say(v_fmt("row.%d.l", i), v_pstr(v_fmt(R ".rows.%d.label", i)), x, ty, V_ANCHOR_LINE, label, "pane", V_ALIGN_LEFT);
    ty += v_role_pitch(label);
    if (nf > 0) receipt_figures(i, nf, x, ty - v_role_pitch(label), label, fig);
    else ty = receipt_lines(i, x, w, ty, line);
    y = ty + pad + gap;
  }
}
/* What you learned (sheet step 5): the empty open crate on the table at the left (the receipt's panel and crate); at the right the head and, flowing
   down from the top, a section for each thing the trip taught that the props sent: the kinds met (a round face and the name), the habits noted
   (one line each) and the landmarks found (their pictures at their own size, standing on one ground line, the name under each). */
static int learned_label(const char *id, const char *text, int x, int y, const char *role) {
  v_say(id, text, x, y, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  return y + v_role_pitch(role) + v_si(C, LRN ".label.gap", 8);
}
static int learned_kinds(int x, int y) {
  int n = v_plen(LRN ".kinds.items"), face = v_si(C, LRN ".kinds.face", 40), per = v_si(C, LRN ".kinds.perRow", 4), step = v_si(C, LRN ".kinds.colStep", 122);
  int rowgap = v_si(C, LRN ".kinds.rowGap", 6), gap = v_si(C, LRN ".kinds.nameGap", 8); const char *role = v_sstr(C, LRN ".kinds.name");
  if (n > 8) n = 8;
  y = learned_label("lrn.kinds", v_pstr(LRN ".kinds.label"), x, y, v_sstr(C, LRN ".label.role"));
  for (int i = 0; i < n; i++) {
    int fx = x + (i % per) * step, fy = y + (i / per) * (face + rowgap), tx = fx; char id[32];
    const char *a = v_pstr(v_fmt(LRN ".kinds.items.%d.face", i));
    if (has(a)) { snprintf(id, sizeof id, "lrn.kind.%d", i); v_name(id); v_sprite(id, a, fx, fy, face, face); tx += face + gap; }
    snprintf(id, sizeof id, "lrn.kind.%d.t", i);
    v_say(id, v_pstr(v_fmt(LRN ".kinds.items.%d.name", i)), tx, fy + (face - v_role_pitch(role)) / 2, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT);
  }
  return y + ((n + per - 1) / per) * (face + rowgap) - rowgap;
}
static int learned_habits(int x, int y) {
  int n = v_plen(LRN ".habits.lines"), pad = v_si(C, LRN ".habits.pad", 2); const char *role = v_sstr(C, LRN ".habits.role");
  if (n > 4) n = 4;
  y = learned_label("lrn.habits", v_pstr(LRN ".habits.label"), x, y, v_sstr(C, LRN ".label.role"));
  for (int i = 0; i < n; i++) {
    char id[32]; snprintf(id, sizeof id, "lrn.habit.%d", i);
    v_say(id, v_pstr(v_fmt(LRN ".habits.lines.%d", i)), x, y, V_ANCHOR_LINE, role, "pane", V_ALIGN_LEFT); y += v_role_pitch(role) + pad;
  }
  return y - pad;
}
/* The row of landmarks (at most four): each picture at its own size, its name under it. The host measures the row for the page's box
   and the wall's and sends a smaller step (pictures, names on two lines) for a box the row does not fit in; the face lays it out. */
typedef struct { int n, pw[4], ph[4], slot[4], total, tall, two; const char *key; } LRow;
/* the box's variant (".panel", ".wall"): the host's smaller step for it, or "" when the row keeps its own size there */
static void landmark_row(LRow *r, int gap, const char *role, const char *box) {
  r->n = v_plen(LRN ".landmarks.items"); if (r->n > 4) r->n = 4;
  r->key = v_pint(v_fmt(LRN ".landmarks%s", box), 0) ? box : "";
  r->total = 0; r->tall = 0; r->two = 0;
  for (int i = 0; i < r->n; i++) {
    int size[2] = { 0, 0 }; const char *a = v_pstr(v_fmt(LRN ".landmarks.items.%d%s.picture", i, r->key));
    if (has(a) && v_asset_size(a, size) == 0) { r->pw[i] = size[0]; r->ph[i] = size[1]; } else { r->pw[i] = 0; r->ph[i] = 0; }
    int nw = v_role_width(v_pstr(v_fmt(LRN ".landmarks.items.%d.name", i)), role);
    if (r->key[0]) {
      nw = v_role_width(v_pstr(v_fmt(LRN ".landmarks.items.%d%s.l1", i, r->key)), role);
      const char *l2 = v_pstr(v_fmt(LRN ".landmarks.items.%d%s.l2", i, r->key));
      if (has(l2)) { int w2 = v_role_width(l2, role); if (w2 > nw) nw = w2; r->two = 1; }
    }
    r->slot[i] = r->pw[i] > nw ? r->pw[i] : nw; r->total += r->slot[i] + (i ? gap : 0); if (r->ph[i] > r->tall) r->tall = r->ph[i];
  }
}
static int landmark_foot(const LRow *r, int ngap, const char *role) { return r->tall + ngap + v_role_pitch(role) * (r->two ? 2 : 1); }
static int learned_landmarks(int x, int w, int y, int gap, int wall) {
  int ngap = v_si(C, LRN ".landmarks.nameGap", 8); LRow r;
  const char *role = wall ? "body.umber" : v_sstr(C, LRN ".landmarks.name");
  landmark_row(&r, gap, role, wall ? ".wall" : ".panel");
  y = learned_label("lrn.landmarks", v_pstr(LRN ".landmarks.label"), x, y, wall ? "label.umber" : v_sstr(C, LRN ".label.role"));
  int ground = y + r.tall, at = x + (w - r.total) / 2;
  for (int i = 0; i < r.n; i++) {
    char id[32]; const char *a = v_pstr(v_fmt(LRN ".landmarks.items.%d%s.picture", i, r.key));
    if (r.pw[i] > 0) { snprintf(id, sizeof id, "lrn.mark.%d", i); v_name(id); v_sprite(id, a, at + (r.slot[i] - r.pw[i]) / 2, ground - r.ph[i], r.pw[i], r.ph[i]); }
    snprintf(id, sizeof id, "lrn.mark.%d.t", i);
    const char *path = r.key[0] ? LRN ".landmarks.items.%d%s.l1" : LRN ".landmarks.items.%d%s.name";
    v_say_in(id, v_pstr(v_fmt(path, i, r.key)), at, r.slot[i], ground + ngap, V_ANCHOR_LINE, role, "pane");
    const char *l2 = r.key[0] ? v_pstr(v_fmt(LRN ".landmarks.items.%d%s.l2", i, r.key)) : "";
    if (has(l2)) {
      snprintf(id, sizeof id, "lrn.mark.%d.t2", i);
      v_say_in(id, l2, at, r.slot[i], ground + ngap + v_role_pitch(role), V_ANCHOR_LINE, role, "pane");
    }
    at += r.slot[i] + gap;
  }
  return ground + landmark_foot(&r, ngap, role);
}
static void learned(void) {
  int r[4]; v_srect(C, R ".panel.rect", r); v_region("rpanel", LAYER_CHROME);
  kit_panel("rpanel", r[0], r[1], r[2], r[3], v_scol(C, R ".panel.fill"), NULL, NULL, 0);
  v_name("scene"); picture("scene.crate", v_pstr(LRN ".picture.crate"), v_sk(C, R ".crate", 0), v_sk(C, R ".crate", 1));
  int x = v_si(C, LRN ".x", 520), w = v_si(C, LRN ".w", 488), y = v_si(C, LRN ".top", 112), section = v_si(C, LRN ".section", 22);
  v_region("rhead", LAYER_TYPE);
  v_say("rhead.t", v_pstr("regions.head"), x, v_si(C, LRN ".head.y", 62), V_ANCHOR_LINE, v_sstr(C, LRN ".head.role"), "pane", V_ALIGN_LEFT);
  v_region("lrows", LAYER_TYPE);
  if (v_plen(LRN ".kinds.items") > 0) y = learned_kinds(x, y) + section;
  if (v_plen(LRN ".habits.lines") > 0) y = learned_habits(x, y) + section;
  if (v_plen(LRN ".landmarks.items") > 0) {
    /* a trip that taught so much that the landmarks would stand under the foot: they stand on the wall at the left, over the crate */
    const char *lrole = v_sstr(C, LRN ".landmarks.name"); int label = v_role_pitch(v_sstr(C, LRN ".label.role")) + v_si(C, LRN ".label.gap", 8);
    LRow row; landmark_row(&row, v_si(C, LRN ".landmarks.gap", 14), lrole, ".panel");
    int need = label + landmark_foot(&row, v_si(C, LRN ".landmarks.nameGap", 8), lrole);
    if (y + need > v_si(C, LRN ".bottom", 544)) learned_landmarks(v_si(C, LRN ".wall.x", 12), v_si(C, LRN ".wall.w", 480), v_si(C, LRN ".wall.top", 56), v_si(C, LRN ".wall.gap", 4), 1);
    else learned_landmarks(x, w, y, v_si(C, LRN ".landmarks.gap", 14), 0);
  }
}
void crate_words(void) {
  backdrop();
  const char *state = v_pstr("state");
  if (!strcmp(state, "receipt")) receipt();
  else if (!strcmp(state, "learned")) learned();
  else if (!strcmp(state, "inside")) inside();
  else { heads(); sealed(); }
}
/* the one target as the props name it, boxed by the stage */
static int crate_focus(focus_target_t *out, int cap) {
  int r[4]; v_spec_rect("frame", "regions.stage.rect", r); if (cap < 1 || v_plen("focus.targets") < 1) return 0;
  focus_fill(&out[0], "focus.targets", 0, r); return 1;
}
/* a key: ✓ and ← and the room keys say an intent for its target (screen "crate"); ▲ goes up to the cog in the bar and ▼ comes back; ◀ ▶ do nothing (one target) */
void crate_key(int code) { screens_key_graph(code, C, "focus.graph", crate_focus, "crate.next", &(screens_keys_t){ .cur_path = "focus.cur" }); }
/* a finger on the stage is ✓ */
void crate_tap(int x, int y) {
  int r[4]; v_spec_rect("frame", "regions.stage.rect", r); char id[48];
  if (x < r[0] || y < r[1] || x >= r[0] + r[2] || y >= r[1] + r[3] || spec_str("props", "focus.targets.0.id", id, sizeof id) <= 0) return;
  screens_say("intent", id, "tap");
}
