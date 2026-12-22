/* The Map room (map.json): the words that draw it from the spec and the props. In draw order: the stage (kit_stage), the pane (one picture of
   672 x 504 at the spec's rectangle, the host's: the Companion's own map drawer's, the cursor drawn in it; none until the Station has made it) and the card
   (kit_bezel, then its kicker, its title and its lines flowing down, each wrapped to the card's width). There is no ring: the cursor is part of the picture, so
   the pad is a stepper (map.json focus.graph) and says step:up | down | left | right on the pane. */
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
  for (int i = 0, n = v_plen("regions.card.lines"); i < n; i++) {
    char line[V_STR * 2]; snprintf(line, sizeof line, "%s", v_pstr(v_fmt("regions.card.lines.%d", i)));
    char lid[24]; snprintf(lid, sizeof lid, "card.l%d", i);
    y = say_phrased(lid, line, x, y, width, body, ground);
  }
}

/* the one target: the pane */
int map_focus(focus_target_t *out, int cap) {
  if (cap < 1) return 0;
  focus_fill(&out[0], "focus.targets", 0, NULL); int r[4]; v_srect(S, "regions.pane.rect", r); focus_fill(&out[0], "focus.targets", 0, r);
  return 1;
}

void map_words(void) {
  kit_stage(S, "regions.stage.rect", v_scol("frame", "colours.stageGround"), "stage", "stage.ground", NULL, NULL);
  build_pane();
  build_card();
}

/* a key on the Map room: ← and the room keys say an intent on the pane; the pad steps (the stepper, map.json focus.graph).
   ▲ at the land's edge never enters the top bar (no_bar). */
void map_key(int code) {
  screens_key_graph(code, S, "focus.graph", map_focus, "pane", &(screens_keys_t){ .steps = 1, .no_bar = 1 });
}
