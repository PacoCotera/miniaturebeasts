/* Settings (settings.json): a binding table. In draw order: the stage (kit_stage), the six rows (kit_bezel, each its title and its line by role; the sleep row's title (drawn only with realmSleep) in the loss colour, dimmed when its reason says it cannot act), the dashed rule above the
   fifth, the detail of the focused row (kit_bezel, its title, then its blocks flowing down: paragraphs, facts, a label, a notice; its foot line at the bottom) and the ring (word_focusRing on the focused row). Every rectangle, colour and offset is
   the spec's; the props name the words and states. Focus is `focus.graph` of settings.json on the boxes this file drew. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../anim/anim.h"
#include <stdio.h>
#include <string.h>

#define S "settings"
static const char *ROWS[7] = { "realm", "copies", "move", "companion", "sleeping", "rest", "sleep" };

/* Without the developer setting realmSleep the props carry six rows (no sleep): the row is not drawn and the pad walks focus.graphShort.
   With it there are seven and six fit: the props carry the window (regions.row0, the first row shown) and the words "more" above or below (regions.window); a row the props
   give no line is not in the window and is not drawn */
static int is_short(void) { return *v_pstr("regions.sleep.sub") == 0; }
/* Sleeping realms use the list step in the Settings row's own shape (props regions.list.tall): six slots of 400 x 64 on a 76 px pitch, a date on each of two lines */
static int in_tall(void) { return v_pbool("regions.list.tall", 0); }
/* Copies of your realm has two steps on this screen: the list (props regions.list: ten slots of regions.list, the facts of the focused copy in the detail) and a bring-back (props wide: the detail across the stage) */
static int in_list(void) { return v_plen("regions.list.rows") > 0; }
static int in_wide(void) { return v_pbool("wide", 0); }
static int windowed(void) { return *v_pstr("regions.window.up") || *v_pstr("regions.window.down"); }
static void rect_of(const char *key, int r[4]) {
  if (strncmp(key, "copy", 4) == 0 && key[4] >= '0' && key[4] <= '9') {
    v_srect(S, in_tall() ? "regions.list.tall.first" : "regions.list.first", r); r[1] += (key[4] - '0') * v_si(S, in_tall() ? "regions.list.tall.pitch" : "regions.list.pitch", 44); return;
  }
  if (strcmp(key, "bring") == 0) { v_srect(S, "regions.wide.rect", r); return; }
  v_srect(S, v_fmt("regions.%s.rect", key), r);
  r[1] -= v_pint("regions.row0", 0) * v_si(S, "regions.row.pitch", 76);   /* the rows the window has gone past */
}

/* the copies, newest first: one slot each in the row's own look, a quiet "more" at the right end of the first or last when the list goes on */
static void list_slots(void) {
  int n = v_plen("regions.list.rows");
  for (int i = 0; i < n; i++) {
    char id[24], key[16]; snprintf(key, sizeof key, "copy%d", i); snprintf(id, sizeof id, "slot.%s", key);
    int r[4]; rect_of(key, r);
    v_region(id, LAYER_CHROME);
    kit_bezel(id, r[0], r[1], r[2], r[3], v_si(S, "regions.row.radius", 8), v_scol(S, "regions.row.fill"), v_scol(S, "regions.row.edge"), v_scol(S, "regions.row.bevel"), NULL);
    v_region(id, LAYER_TYPE);
    const char *at = in_tall() ? "regions.list.tall" : "regions.list";
    v_say(v_fmt("%s.title", id), v_pstr(v_fmt("regions.list.rows.%d.title", i)), r[0] + v_sk(S, v_fmt("%s.title.at", at), 0), r[1] + v_sk(S, v_fmt("%s.title.at", at), 1), V_ANCHOR_LINE, v_sstr(S, v_fmt("%s.title.role", at)), v_sstr(S, "regions.row.ground"), V_ALIGN_LEFT);
    const char *sub = v_pstr(v_fmt("regions.list.rows.%d.sub", i));
    if (in_tall() && *sub) v_say(v_fmt("%s.sub", id), sub, r[0] + v_sk(S, "regions.list.tall.sub.at", 0), r[1] + v_sk(S, "regions.list.tall.sub.at", 1), V_ANCHOR_LINE, v_sstr(S, "regions.list.tall.sub.role"), v_sstr(S, "regions.row.ground"), V_ALIGN_LEFT);
    const char *more = i == 0 ? v_pstr("regions.list.up") : i == n - 1 ? v_pstr("regions.list.down") : "";
    if (*more) v_say(v_fmt("%s.more", id), more, r[0] + r[2] - 16, r[1] + v_sk(S, v_fmt("%s.more.at", at), 1), V_ANCHOR_LINE, v_sstr(S, "regions.list.more.role"), v_sstr(S, "regions.row.ground"), V_ALIGN_RIGHT);
  }
}

static void row(const char *key) {
  const char *sub = v_pstr(v_fmt("regions.%s.sub", key));
  if (!*sub) return;   /* not in the props: not shown (the developer rows, or a row the window has gone past) */
  int r[4]; rect_of(key, r);
  int dim = v_pbool(v_fmt("regions.%s.dim", key), 0), loss = strcmp(key, "sleep") == 0;
  char id[32]; snprintf(id, sizeof id, "row.%s", key);   /* the frame has regions of its own named companion: a row's is prefixed */
  v_region(id, LAYER_CHROME);
  kit_bezel(id, r[0], r[1], r[2], r[3], v_si(S, "regions.row.radius", 8), v_scol(S, "regions.row.fill"), v_scol(S, "regions.row.edge"), v_scol(S, "regions.row.bevel"), NULL);
  char title[V_STR], role[40]; spec_str(S, v_fmt("strings.rows.%s.title", key), title, sizeof title);
  snprintf(role, sizeof role, "%s", v_sstr(S, dim ? "regions.row.title.variants.dim" : loss ? "regions.row.title.variants.sleep" : "regions.row.title.role"));
  v_region(id, LAYER_TYPE);
  v_say(v_fmt("%s.title", id), title, r[0] + v_sk(S, "regions.row.title.at", 0), r[1] + v_sk(S, "regions.row.title.at", 1), V_ANCHOR_LINE, role, v_sstr(S, "regions.row.ground"), V_ALIGN_LEFT);
  v_say(v_fmt("%s.sub", id), sub, r[0] + v_sk(S, "regions.row.sub.at", 0), r[1] + v_sk(S, "regions.row.sub.at", 1), V_ANCHOR_LINE, v_sstr(S, "regions.row.sub.role"), v_sstr(S, "regions.row.ground"), V_ALIGN_LEFT);
  const char *more = v_pstr(v_fmt("regions.%s.more", key));
  if (*more) v_say(v_fmt("%s.more", id), more, r[0] + r[2] - 16, r[1] + v_sk(S, "regions.row.more.at", 1), V_ANCHOR_LINE, v_sstr(S, "regions.row.more.role"), v_sstr(S, "regions.row.ground"), V_ALIGN_RIGHT);
}

/* the key field of Bring in a realm: a box at wide.field.rect with the typed key regrouped as the key step's grid (rows split by newlines, cells by tabs);
   the group `mark` (0 first) is set in the notice role. The web page's own text input lies over the same rect. */
static void key_field(int block, const char *text, const char *ground) {
  int r[4]; v_srect(S, "regions.wide.field.rect", r);
  int pad = v_si(S, "regions.wide.field.pad", 12), pitch = v_si(S, "regions.wide.field.pitch", 24), mark = v_pint(v_fmt("regions.detail.blocks.%d.mark", block), -1);
  v_region("field", LAYER_CHROME);
  kit_bezel("field", r[0], r[1], r[2], r[3], v_si(S, "regions.wide.field.radius", 8), v_scol("frame", "colours.stageGround"), v_scol(S, "regions.wide.field.edge"), v_scol(S, "regions.wide.field.bevel"), NULL);
  v_region("field", LAYER_TYPE);
  const char *q = text; int row = 0;
  while (*q) {
    const char *eol = strchr(q, '\n'); size_t len = eol ? (size_t)(eol - q) : strlen(q);
    char line[V_STR]; snprintf(line, sizeof line, "%.*s", (int)len, q);
    const char *c = line; int col = 0;
    while (col < 3) {
      const char *e = strchr(c, '\t'); size_t n = e ? (size_t)(e - c) : strlen(c);
      if (n) {
        char cell[40]; snprintf(cell, sizeof cell, "%.*s", (int)n, c);
        int cx = r[0] + pad + v_sk(S, "regions.wide.keyCols", col), cy = r[1] + pad + row * pitch;
        if (col == 0) { v_say(v_fmt("field.r%d.c0", row), cell, cx, cy, V_ANCHOR_LINE, v_sstr(S, "regions.wide.keyLabel"), ground, V_ALIGN_LEFT); }
        else {   /* a pair of groups "GGGG-GGGG" drawn as the key step draws it: one run; only a marked group is set apart, at the measured place, so the dash stays tight */
          int m0 = mark >= 0 && mark == (row * 2 + (col - 1)) * 2, m1 = mark >= 0 && mark == (row * 2 + (col - 1)) * 2 + 1;
          const char *cell_role = v_sstr(S, "regions.wide.keyCell"), *mark_role = v_sstr(S, "regions.wide.field.markRole");
          if (!m0 && !m1) v_say(v_fmt("field.r%d.c%d", row, col), cell, cx, cy, V_ANCHOR_LINE, cell_role, ground, V_ALIGN_LEFT);
          else {
            char *dash = strchr(cell, '-'); char head[40], tail[40];
            if (m0) {
              snprintf(head, sizeof head, "%.*s", dash ? (int)(dash - cell) : (int)strlen(cell), cell); snprintf(tail, sizeof tail, "%s", dash ? dash : "");
              v_say(v_fmt("field.r%d.c%d.m", row, col), head, cx, cy, V_ANCHOR_LINE, mark_role, ground, V_ALIGN_LEFT);
              if (*tail) v_say(v_fmt("field.r%d.c%d.t", row, col), tail, cx + v_role_width(head, mark_role), cy, V_ANCHOR_LINE, cell_role, ground, V_ALIGN_LEFT);
            } else {
              snprintf(head, sizeof head, "%.*s", dash ? (int)(dash - cell) + 1 : (int)strlen(cell), cell); snprintf(tail, sizeof tail, "%s", dash ? dash + 1 : "");
              v_say(v_fmt("field.r%d.c%d.h", row, col), head, cx, cy, V_ANCHOR_LINE, cell_role, ground, V_ALIGN_LEFT);
              if (*tail) v_say(v_fmt("field.r%d.c%d.m", row, col), tail, cx + v_role_width(head, cell_role), cy, V_ANCHOR_LINE, mark_role, ground, V_ALIGN_LEFT);
            }
          }
        }
      }
      if (!e) break;
      c = e + 1; col++;
    }
    row++; if (!eol) break; q = eol + 1;
  }
}

/* the detail: the title, the blocks flowing from the top of the flow, the foot at the bottom */
static void detail(void) {
  int r[4], wide = in_wide(); v_srect(S, wide ? "regions.wide.rect" : "regions.detail.rect", r);
  v_region("detail", LAYER_CHROME);
  kit_bezel("detail", r[0], r[1], r[2], r[3], v_si(S, "regions.detail.radius", 8), v_scol(S, "regions.detail.fill"), v_scol(S, "regions.detail.edge"), v_scol(S, "regions.detail.bevel"), NULL);
  const char *ground = v_sstr(S, "regions.detail.ground"); char g[24]; snprintf(g, sizeof g, "%s", ground);
  int pad = v_si(S, wide ? "regions.wide.pad" : "regions.detail.pad", 24), x = r[0] + pad, w = wide ? v_si(S, "regions.wide.flowWidth", 400) : v_si(S, "regions.detail.flow.width", 448), y = r[1] + v_si(S, "regions.detail.flow.top", 72), gap = v_si(S, "regions.detail.flow.gap", 16);
  char title[V_STR], role[40]; snprintf(title, sizeof title, "%s", v_pstr("regions.detail.title")); snprintf(role, sizeof role, "%s", v_sstr(S, strcmp(v_pstr("regions.detail.key"), "sleep") == 0 ? "regions.detail.title.variants.sleep" : "regions.detail.title.role"));
  v_region("detail", LAYER_TYPE);
  v_say("detail.title", title, x, r[1] + v_si(S, "regions.detail.title.y", 20), V_ANCHOR_LINE, role, g, V_ALIGN_LEFT);
  int n = v_plen("regions.detail.blocks"), lgap = v_si(S, "regions.detail.flow.labelGap", 4);
  for (int i = 0; i < n; i++) {
    char kind[16], next[16] = "", text[V_STR * 2], buf[V_STR * 3], rl[40]; snprintf(kind, sizeof kind, "%s", v_pstr(v_fmt("regions.detail.blocks.%d.kind", i))); snprintf(text, sizeof text, "%s", v_pstr(v_fmt("regions.detail.blocks.%d.text", i)));
    if (i + 1 < n) snprintf(next, sizeof next, "%s", v_pstr(v_fmt("regions.detail.blocks.%d.kind", i + 1)));
    if (strcmp(kind, "keyrow") == 0) {   /* the recovery key's row: cells split by tabs, set on fixed columns so the grid reads in typing order (the first cell is the quiet label) */
      int pitch = v_si(S, "regions.wide.keyPitch", 40), col = 0; const char *q = text;
      while (col < 3) {
        const char *e = strchr(q, '\t'); size_t n = e ? (size_t)(e - q) : strlen(q);
        if (n) { char cell[40]; snprintf(cell, sizeof cell, "%.*s", (int)n, q); v_say(v_fmt("detail.b%d.c%d", i, col), cell, x + v_sk(S, "regions.wide.keyCols", col), y, V_ANCHOR_LINE, v_sstr(S, col == 0 ? "regions.wide.keyLabel" : "regions.wide.keyCell"), g, V_ALIGN_LEFT); }
        if (!e) break;
        q = e + 1; col++;
      }
      y += pitch + (strcmp(next, "keyrow") == 0 ? 0 : gap);
      continue;
    }
    if (strcmp(kind, "keyfield") == 0) { key_field(i, text, g); continue; }
    snprintf(rl, sizeof rl, "%s", v_sstr(S, v_fmt("regions.detail.flow.%s", kind)));
    int lines = v_role_wrap(text, w, rl, buf, sizeof buf, 6), pitch = v_role_pitch(rl); const char *q = buf;
    for (int k = 0; k < lines; k++) { v_say(v_fmt("detail.b%d.l%d", i, k), q, x, y, V_ANCHOR_LINE, rl, g, V_ALIGN_LEFT); y += pitch; q += strlen(q) + 1; }
    y += strcmp(kind, "label") == 0 ? lgap : (strcmp(kind, "facts") == 0 && strcmp(next, "facts") == 0) ? 0 : gap;   /* a facts line follows a facts line at the facts pitch; the label sits close above its lines */
  }
  const char *foot = v_pstr("regions.detail.foot");
  if (*foot) { const char *fr = v_sstr(S, "regions.detail.foot.role"); v_say("detail.foot", foot, x, r[1] + r[3] - v_si(S, "regions.detail.foot.bottom", 20) - v_role_pitch(fr), V_ANCHOR_LINE, fr, g, V_ALIGN_LEFT); }
}

/* the targets as the words drew them, in the props' order */
int settings_focus(focus_target_t *out, int cap) {
  int n = v_plen("focus.targets"); if (n > cap) n = cap;
  for (int i = 0; i < n; i++) {
    focus_target_t *t = &out[i]; focus_fill(t, "focus.targets", i, NULL); int r[4] = { 0, 0, 0, 0 }; rect_of(t->id, r);
    focus_fill(t, "focus.targets", i, r);
  }
  return n;
}
static void ring(const char *cur) {
  if (!cur[0] || anim_holding()) return;
  int copy = strncmp(cur, "copy", 4) == 0 && cur[4] >= '0' && cur[4] <= '9';
  if (copy || strcmp(cur, "bring") == 0) {
    int box[4]; rect_of(cur, box); v_region("focus", LAYER_CHROME);
    word_focusRing("focus", S, copy ? "focus.targets.copy" : "focus.targets.bring", box); return;
  }
  for (int i = 0; i < 7; i++) if (strcmp(cur, ROWS[i]) == 0) {
    int box[4]; rect_of(cur, box); v_region("focus", LAYER_CHROME);
    word_focusRing("focus", S, v_fmt("focus.targets.%s", cur), box); return;
  }
}

void settings_words(void) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur());
  kit_stage(S, "regions.stage.rect", v_scol("frame", "colours.stageGround"), "stage", "stage.ground", NULL, NULL);
  if (in_list()) list_slots(); else if (!in_wide()) for (int i = 0; i < 7; i++) row(ROWS[i]);
  if (!in_list() && !in_wide() && *v_pstr("regions.rest.sub")) {   /* the dashed rule stands above the rest row, wherever the window has put it */
    int s[4]; rect_of("rest", s); s[1] -= v_si(S, "regions.separator.above", 7); s[3] = 1;
    int dash[2] = { v_sk(S, "regions.separator.dash", 0), v_sk(S, "regions.separator.dash", 1) };
    v_region("separator", LAYER_CHROME); kit_hairline("separator", s[0], s[1], s[2], v_scol(S, "regions.separator.colour"), 0, dash);
  }
  detail();
  ring(cur);
}

/* a key on Settings: ✓ ← and the room keys say an intent on the focused row; the pad moves the ring by settings.json focus.graph */
/* a finger on a row: the ring goes there and ✓ is said on it (the host acts as for ✓) */
void settings_tap(int x, int y) { screens_tap_target(settings_focus, "focus.cur", TAP_MIN, NULL, NULL, x, y); }
void settings_key(int code) {
  int stuck = 0; screens_keys_t o = { 0 }; o.stuck = &stuck;
  int win = !in_list() && !in_wide() && windowed();
  o.no_bar = in_list() || (win && *v_pstr("regions.window.up"));   /* the copies list and the rows' window: the host scrolls them first, and the bar is entered at their top */
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur());
  screens_key_graph(code, S, in_wide() ? "focus.graphBring" : in_list() ? "focus.graphList" : is_short() ? "focus.graphShort" : "focus.graph", settings_focus, in_list() ? "copy0" : in_wide() ? "bring" : "realm", &o);
  if ((in_list() || win) && (stuck == FOCUS_UP + 1 || stuck == FOCUS_DOWN + 1)) screens_say("intent", cur[0] ? cur : "copy0", stuck == FOCUS_UP + 1 ? "edge:up" : "edge:down");   /* the ring is on the first or last slot shown: the host moves the list */
}
