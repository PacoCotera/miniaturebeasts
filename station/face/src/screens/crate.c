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
void crate_words(void) {
  backdrop();
  if (!strcmp(v_pstr("state"), "inside")) inside(); else { heads(); sealed(); }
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
