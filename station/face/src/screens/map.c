/* The Map room (map.json): the words that draw it from the spec and the props. In draw order: the stage (kit_stage), the pane (one picture of
   672 x 504 at the spec's rectangle, the host's: the Companion's own map drawer's, the cursor drawn in it; none until the Station has made it) and the card
   (kit_bezel, then its kicker, its title and its lines flowing down, each wrapped to the card's width). There is no ring: the cursor is part of the picture, so
   the pad is a stepper (map.json focus.graph) and says step:up | down | left | right on the pane. While ✓ has opened the row the ring is on its cells (◀ ▶) and the pad's steps stop. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include <stdio.h>
#include <string.h>

#define S "map"
#define WRAP_MAX 6

static void build_pane(void) {
  int r[4]; v_srect(S, "regions.pane.rect", r);
  char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr("regions.pane.picture"));
  v_name("pane"); v_slot("pane.picture", pic, NULL, r[0], r[1], r[2], r[3], *pic != 0);
}

/* one text wrapped to the card's width, each line said at y; returns the y under the last */
static int say_wrapped(const char *id, const char *text, int x, int y, int width, const char *role, const char *ground) {
  char buf[V_STR * 3]; int n = v_role_wrap(text, width, role, buf, sizeof buf, WRAP_MAX), pitch = v_role_pitch(role); const char *q = buf;
  for (int i = 0; i < n; i++) { v_say(v_fmt("%s.%d", id, i), q, x, y, V_ANCHOR_LINE, role, ground, V_ALIGN_LEFT); y += pitch; q += strlen(q) + 1; }
  return y;
}

/* one card line: wider than the card, it breaks at the last " · " that leaves the part before it fitting ("2 crossings · 20 light", then
   "+20 to the flag"), the rest again the same; a part still too wide wraps at its spaces. Returns the y under the last line */
static int say_phrased(const char *id, const char *text, int x, int y, int width, const char *role, const char *ground) {
  static const char sep[] = " \xc2\xb7 ";
  if (v_role_width(text, role) > width) {
    const char *cut = NULL;
    for (const char *p = strstr(text, sep); p; p = strstr(p + 1, sep)) {
      char head[V_STR * 2]; size_t n = (size_t)(p - text); if (n >= sizeof head) break;
      memcpy(head, text, n); head[n] = 0;
      if (v_role_width(head, role) <= width) cut = p;
    }
    if (cut) {
      char head[V_STR * 2]; size_t n = (size_t)(cut - text); memcpy(head, text, n); head[n] = 0;
      char ida[64], idb[64]; snprintf(ida, sizeof ida, "%s.a", id); snprintf(idb, sizeof idb, "%s.b", id);
      y = say_wrapped(ida, head, x, y, width, role, ground);
      return say_phrased(idb, cut + sizeof sep - 1, x, y, width, role, ground);
    }
  }
  return say_wrapped(id, text, x, y, width, role, ground);
}

static void build_card(void) {
  int r[4]; v_srect(S, "regions.card.rect", r);
  v_region("mapcard", LAYER_CHROME);
  kit_bezel("mapcard", r[0], r[1], r[2], r[3], v_si(S, "regions.card.radius", 8), v_scol(S, "regions.card.fill"), v_scol(S, "regions.card.edge"), v_scol(S, "regions.card.bevel"), NULL);
  char ground[24]; snprintf(ground, sizeof ground, "%s", v_sstr(S, "regions.card.ground"));
  int x = r[0] + v_si(S, "regions.card.pad", 16), width = v_si(S, "regions.card.flow.width", 272), gap = v_si(S, "regions.card.flow.gap", 8);
  char kicker[V_STR], title[V_STR], body[24], name[24];
  snprintf(kicker, sizeof kicker, "%s", v_pstr("regions.card.kicker")); snprintf(title, sizeof title, "%s", v_pstr("regions.card.title"));
  snprintf(body, sizeof body, "%s", v_sstr(S, "regions.card.flow.role")); snprintf(name, sizeof name, "%s", v_sstr(S, "regions.card.title.role"));
  v_region("mapcard", LAYER_TYPE);
  v_say("card.kicker", kicker, x, r[1] + v_si(S, "regions.card.kicker.y", 18), V_ANCHOR_LINE, v_sstr(S, "regions.card.kicker.role"), ground, V_ALIGN_LEFT);
  int y = r[1] + v_si(S, "regions.card.title.y", 46);
  if (*title) y = say_wrapped("card.title", title, x, y, width, name, ground) + gap;
  char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr("regions.card.picture"));
  int glyph = v_si(S, "regions.card.glyph.cell", 24), indent = v_si(S, "regions.card.glyph.indent", 28);
  for (int i = 0, n = v_plen("regions.card.lines"); i < n; i++) {
    char line[V_STR * 2]; snprintf(line, sizeof line, "%s", v_pstr(v_fmt("regions.card.lines.%d", i)));
    int shape = *pic ? v_pint(v_fmt("regions.card.glyphs.%d", i), -1) : -1;
    if (shape < 0) { char lid[24]; snprintf(lid, sizeof lid, "card.l%d", i); y = say_phrased(lid, line, x, y, width, body, ground); continue; }
    /* his own mark's shape in front of its line: the signed 20 px piece, cut 1:1 from the row's picture, level with the line's first row */
    v_region("mapcard", LAYER_CHROME); v_name(v_fmt("card.l%d.shape", i));
    v_sprite_window(v_fmt("card.l%d.shape", i), pic, 1 + shape * glyph, v_si(S, "regions.row.pictureCell", 48), x, y - v_si(S, "regions.card.glyph.rise", 17), glyph, glyph);
    v_region("mapcard", LAYER_TYPE);
    char lid[24]; snprintf(lid, sizeof lid, "card.l%d", i);
    y = say_phrased(lid, line, x + indent, y, width - indent, body, ground);
  }
}

/* the row ✓ opens: the cell of item i, the five side by side inside the row's panel */
#define ROW_MAX 5
static int row_n(void) { int n = v_plen("regions.row.items"); return n < 0 ? 0 : n > ROW_MAX ? ROW_MAX : n; }
static void row_cell(int i, int r[4]) {
  int panel[4]; v_srect(S, "regions.row.rect", panel);
  r[0] = panel[0] + v_si(S, "regions.row.pad", 8) + i * v_sk(S, "regions.row.cell", 0); r[1] = panel[1] + v_si(S, "regions.row.pad", 8);
  r[2] = v_sk(S, "regions.row.cell", 0); r[3] = v_sk(S, "regions.row.cell", 1);
}
/* the target's glyph: the four corner brackets of a square, the way the Companion marks its target (a diagram, drawn from ops) */
static void target_glyph(const char *id, const int cell[4]) {
  int size = v_si(S, "regions.row.glyph.size", 36), arm = v_si(S, "regions.row.glyph.arm", 10); const char *c = v_token("frame", v_sstr(S, "regions.row.glyph.colour"));
  char ops[960], *o = ops; int cap = (int)sizeof ops, e = size - 1; o += snprintf(o, (size_t)cap, "[");
  for (int k = 0; k < 4; k++) {
    int x = k & 1 ? e : 0, y = k & 2 ? e : 0, dx = k & 1 ? -arm + 1 : 0, dy = k & 2 ? -arm + 1 : 0, w = k & 1 ? -1 : 1, v = k & 2 ? -1 : 1;
    for (int t = 0; t < 2; t++) {
      o += snprintf(o, (size_t)(cap - (int)(o - ops)), "%s[\"h\",%d,%d,%d,\"%s\"],[\"v\",%d,%d,%d,\"%s\"]", k || t ? "," : "", x + dx, y + t * v, arm, c, x + t * w, y + dy, arm, c);
    }
  }
  snprintf(o, (size_t)(cap - (int)(o - ops)), "]");
  int pic = v_si(S, "regions.row.pictureCell", 48);
  v_region(id, LAYER_CHROME); v_composed(id, cell[0] + (cell[2] - size) / 2, cell[1] + v_si(S, "regions.row.picture.top", 2) + (pic - size) / 2, size, size, ops);
}
/* the row (its picture starts one pixel in: a window at source (0, 0) is the whole picture): a panel over the foot of the pane, a cell for each item (the target's glyph, or its shape cut from the row's picture), the word under it, the ring's cell edged */
static void build_row(void) {
  int n = row_n(); if (n == 0) return;
  int r[4]; v_srect(S, "regions.row.rect", r);
  v_region("maprow", LAYER_CHROME); kit_panel("maprow", r[0], r[1], r[2], r[3], v_token("frame", v_sstr(S, "regions.row.fill")), v_token("frame", v_sstr(S, "regions.row.edge")), NULL, 0);
  char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr("regions.row.picture")); const char *cur = v_focus_cur_at("focus.cur"); int cellw = v_si(S, "regions.row.pictureCell", 48);
  for (int i = 0; i < n; i++) {
    int c[4]; row_cell(i, c); char id[24], at[40]; snprintf(at, sizeof at, "regions.row.items.%d", i);
    snprintf(id, sizeof id, "%s", v_pstr(v_fmt("%s.id", at))); int lit = !strcmp(id, cur), shape = v_pint(v_fmt("%s.shape", at), -1);
    v_region(v_fmt("maprow.%d", i), LAYER_CHROME);
    kit_panel(v_fmt("maprow.%d", i), c[0], c[1], c[2], c[3], v_token("frame", v_sstr(S, "regions.row.cellFill")), lit ? v_token("frame", v_sstr(S, "regions.row.litEdge")) : NULL, NULL, 0);
    if (lit) kit_panel(v_fmt("maprow.%d.in", i), c[0] + 1, c[1] + 1, c[2] - 2, c[3] - 2, NULL, v_token("frame", v_sstr(S, "regions.row.litEdge")), NULL, 0);
    if (shape >= 0) { v_name(v_fmt("maprow.%d.shape", i)); v_sprite_window(v_fmt("maprow.%d.shape", i), pic, 1 + shape * cellw, 0, c[0] + (c[2] - cellw) / 2, c[1] + v_si(S, "regions.row.picture.top", 2), cellw, cellw); }
    else target_glyph(v_fmt("maprow.%d.glyph", i), c);
    v_region(v_fmt("maprow.%d.text", i), LAYER_TYPE);
    v_say(v_fmt("maprow.%d.label", i), v_pstr(v_fmt("%s.label", at)), c[0] + c[2] / 2, c[1] + v_si(S, "regions.row.label.y", 60), V_ANCHOR_LINE, v_sstr(S, "regions.row.label.role"), "pane", V_ALIGN_CENTRE);
  }
}

/* the targets the words gave: the cells of the row while it is open, else the one pane */
int map_focus(focus_target_t *out, int cap) {
  int n = row_n();
  if (n > 0) {
    if (n > cap) n = cap;
    for (int i = 0; i < n; i++) { int r[4]; row_cell(i, r); focus_fill(&out[i], "focus.targets", i, NULL); focus_fill(&out[i], "focus.targets", i, r); }
    return n;
  }
  if (cap < 1) return 0;
  focus_fill(&out[0], "focus.targets", 0, NULL); int r[4]; v_srect(S, "regions.pane.rect", r); focus_fill(&out[0], "focus.targets", 0, r);
  return 1;
}

void map_words(void) {
  kit_stage(S, "regions.stage.rect", v_scol("frame", "colours.stageGround"), "stage", "stage.ground", NULL, NULL);
  build_pane();
  build_card();
  build_row();
}

/* a key on the Map room: ← and the room keys say an intent on the pane; the pad steps (the stepper, map.json focus.graph).
   ▲ at the land's edge never enters the top bar (no_bar). */
void map_key(int code) {
  screens_key_graph(code, S, "focus.graph", map_focus, "pane", &(screens_keys_t){ .steps = 1, .no_bar = 1 });
}
