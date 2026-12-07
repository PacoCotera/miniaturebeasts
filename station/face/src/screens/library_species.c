/* The Library's Level 2 (library.json `l2`, the screen `library.species`, states board and open): the page of one kind, drawn the way her page is (vocab/station/page_screen.c): the stage (kit_stage on l1.stage, as on
   Level 1), then ONE picture the logic process composes (the board's rows and the kind with its people, or an opened chapter's cards or bar) laid 1:1 on l2.page.rect, and the words over it with v_say, each on its
   baseline from the props' list (regions.page.texts). The focus ring is in the picture (the orange row ring of the pods' board); the pad moves it by l2.focus.<state> over the targets' boxes the props give in the
   picture's coordinates (regions.page.targets), and on an opened chapter the pad steps the host's chapter (a stepper). No layout rule of its own. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include <stdio.h>
#include <string.h>

#define S "library"
#define R "regions.page"

/* the targets, each its box in the picture's coordinates plus the page's origin */
int species_focus(focus_target_t *out, int cap) {
  int n = v_plen("focus.targets"); if (n > cap) n = cap; if (n < 0) n = 0;
  int ox = v_sk(S, "l2.page.rect", 0), oy = v_sk(S, "l2.page.rect", 1);
  for (int i = 0; i < n; i++) {
    focus_target_t *t = &out[i]; focus_fill(t, "focus.targets", i, NULL); int box[4] = { 0, 0, 0, 0 };
    v_pbox(R ".targets", t->id, ox, oy, box); focus_fill(t, "focus.targets", i, box);
  }
  return n;
}

/* a word of the list on its baseline: left, right, or centred in its width w */
static void say_one(int i, int ox, int oy) {
  char id[40], text[V_STR], role[32], align[8]; snprintf(id, sizeof id, "page.text.%d", i);
  snprintf(text, sizeof text, "%s", v_pstr(v_fmt(R ".texts.%d.text", i))); snprintf(role, sizeof role, "%s", v_pstr(v_fmt(R ".texts.%d.role", i))); snprintf(align, sizeof align, "%s", v_pstr(v_fmt(R ".texts.%d.align", i)));
  if (!*text) return;
  int x = ox + v_pint(v_fmt(R ".texts.%d.x", i), 0), w = v_pint(v_fmt(R ".texts.%d.w", i), 0), base = oy + v_pint(v_fmt(R ".texts.%d.base", i), 0);
  if (align[0] == 'c') v_say_in(id, text, x, w, base, V_ANCHOR_BASE, role, "glass");
  else v_say(id, text, x, base, V_ANCHOR_BASE, role, "glass", align[0] == 'r' ? V_ALIGN_RIGHT : V_ALIGN_LEFT);
}

void library_species_words(void) {
  /* the stage's nodes are Level 2's own: going from Level 1 the old ground is dropped first, so its whole box is redrawn once, not each of Level 1's sixteen cells (LVGL keeps 128 invalid areas a refresh) */
  kit_stage(S, "l1.stage.rect", v_scol(S, "l1.stage.ground"), "stage", "species.stage.ground", "species.stage.picture", "regions.stage.picture");
  int r[4]; v_srect(S, "l2.page.rect", r);
  { char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr(R ".picture")); v_region("page", LAYER_CHROME); v_name("page"); v_slot("page.picture", pic, NULL, r[0], r[1], r[2], r[3], *pic != 0); }
  v_region("page.text", LAYER_TYPE);
  for (int i = 0, n = v_plen(R ".texts"); i < n; i++) say_one(i, r[0], r[1]);
}

/* a key on Level 2: ✓ ← and the room keys are intents on the focused target; the pad moves the ring by l2.focus.<state> and says `focus`, or on an opened chapter steps it */
void library_species_key(int code) {
  char g[32]; snprintf(g, sizeof g, "l2.focus.%s", strcmp(v_pstr("state"), "open") == 0 ? "open" : "board");
  screens_key_graph(code, S, g, species_focus, NULL, &(screens_keys_t){ .steps = 1 });
}
