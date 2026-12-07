/* Pods' binding table: every Pods state is one `page` (pods.json states): the nursery, what the pods hold, a pod's page, the pairing screen and her page are all words of word_mibiPage, drawn from the `pods` spec and the
   props' regions. Her page is the whole 1024 x 600 screen (no top bar, no bottom line) and draws no focus ring: the rail's cells carry their own frame. The frame's words follow (screens.c). */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int page_rail_box(int k, int out[4]);

/* the targets as the words drew them, in the props' order: a chapter's cell in her rail has its box, the others none */
int pods_focus(focus_target_t *out, int cap) {
  int n = v_plen("focus.targets"); if (n > cap) n = cap;
  for (int i = 0; i < n; i++) {
    focus_target_t *t = &out[i]; focus_fill(t, "focus.targets", i, NULL);
    int r[4] = { 0, 0, 0, 0 };
    if (strncmp(t->id, "rail.", 5) == 0) page_rail_box(atoi(t->id + 5), r);
    focus_fill(t, "focus.targets", i, r);
  }
  return n;
}

/* a change of the whole stage (the stage picture): the whole screen is said as one area first (prim_invalidate) */
static void whole_stage(void) {
  static char last[160];
  const char *stage = v_pstr("regions.page.stage");
  if (strcmp(stage, last) == 0) return;
  snprintf(last, sizeof last, "%s", stage); prim_invalidate(0, 0, 1024, 600);
}

void pods_words(void) { whole_stage(); word_mibiPage(); }
