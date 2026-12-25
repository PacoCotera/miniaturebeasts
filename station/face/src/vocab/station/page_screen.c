/* The Pods screens' word (station-match-3 slice 1a; design/style-guide/station-layouts.md, Pods): the nursery, a pod's page, the pairing screen, what the pods hold, her page and her chapter are one screen. The stage is ONE
   picture the logic process composes (every shape, ring, pill and key); the face draws it 1:1 and lays the text over it with v_say, each text placed by the props' list (regions.page.scale.texts: text, x, baseline, role, align).
   No layout rule of its own. Her page is the wide form: its stage is the screen above the foot line (props regions.page.wide: true) and the frame's bottom line stands under it, as under a room.
   Spec: `pods` regions.page { rect, stage { rect } }. Props: regions.page { stage, scale { texts }, wide }. */
#include "../vocab.h"
#include "../words.h"
#include "../../prim/prim.h"
#include "../../spec/spec.h"
#include "../../bridge/wire.h"
#include <stdio.h>
#include <string.h>

#define S "pods"
#define R "regions.page"

/* a run, so a price's signs (⚡ ❀) are drawn as the top bar's pictures and never as glyphs the font lacks */
static void say(const char *id, const char *text, int x, int base, const char *role, int align) { if (!text || !*text) return; v_say_run(id, text, x, v_role_cap_top(base, V_ANCHOR_BASE, role), role, "glass", align); }

void word_mibiPage(void) {
  char t[V_STR], a[160]; int r[4];
  /* the ground under the picture: the frame's stage in its own colour over the whole stage (the picture is the phone window's width; the rest of the stage is never seen on a phone) */
  { v_region("page.ground", LAYER_CHROME); v_rect("page.ground", 0, 0, 1024, 600, v_scol("frame", "colours.stageGround")); }   /* her page is the whole screen: no bar above, no line below */
  /* the stage: one picture, the window's size (her page: the wide form's) */
  v_srect(S, R ".stage.rect", r);
  if (v_pbool(R ".wide", 0)) v_srect(S, R ".wide.rect", r);   /* her page, the wide form: the stage is the screen above the foot line (the spec's regions.page.wide.rect) and the frame's bottom line stands under it */
  if (v_pbool(R ".full", 0)) v_srect(S, R ".full.rect", r);   /* the rest on your land: the whole screen (regions.page.full) */
  snprintf(a, sizeof a, "%s", v_pstr(R ".stage")); v_name("page.stage"); v_slot("page.stage", a, NULL, r[0], r[1], r[2], r[3], 1);
  /* her chapter (the scale): the stage is its picture, the words are the props' list, each placed on its baseline */
  { int ns = v_plen(R ".scale.texts"); if (ns > 0) { v_region("page.scale", LAYER_TYPE);
      for (int i = 0; i < ns; i++) { char id[40], role[32], al[8]; int x = v_pint(v_fmt(R ".scale.texts.%d.x", i), 0), w = v_pint(v_fmt(R ".scale.texts.%d.w", i), 0), b = v_pint(v_fmt(R ".scale.texts.%d.base", i), 0);
        snprintf(t, sizeof t, "%s", v_pstr(v_fmt(R ".scale.texts.%d.text", i))); snprintf(role, sizeof role, "%s", v_pstr(v_fmt(R ".scale.texts.%d.role", i))); snprintf(al, sizeof al, "%s", v_pstr(v_fmt(R ".scale.texts.%d.align", i))); snprintf(id, sizeof id, "page.scale.%d", i);
        if (!*t) continue; if (al[0] == 'c') v_say_in(id, t, x, w, b, V_ANCHOR_BASE, role, "glass"); else say(id, t, x, b, role, al[0] == 'r' ? V_ALIGN_RIGHT : V_ALIGN_LEFT); }
      return; } }
  /* her page, the wide form: her name and where she is from, the tag's word on its pill, and a row a chapter (its name at the left, its line at the right edge); the picture holds the shapes (regions.page.wide in the spec) */
  if (v_pbool(R ".wide", 0)) {
    #define W_ R ".wide"
    char nr[32], sr[32], rr[32]; int tg[4], rect[4]; v_srect(S, W_ ".tag.rect", tg); v_srect(S, W_ ".rect", rect);
    v_region("page.name", LAYER_TYPE);
    snprintf(t, sizeof t, "%s", v_pstr(R ".name")); say("page.name", t, v_si(S, W_ ".name.x", 0), v_si(S, W_ ".name.baseline", 0), v_sstr(S, W_ ".name.role"), V_ALIGN_LEFT);
    snprintf(t, sizeof t, "%s", v_pstr(R ".origin")); say("page.origin", t, v_si(S, W_ ".origin.x", 0), v_si(S, W_ ".origin.baseline", 0), v_sstr(S, W_ ".origin.role"), V_ALIGN_LEFT);
    /* the newest care sample's line (care.json), at the foot of the picture, its glyph before it */
    snprintf(t, sizeof t, "%s", v_pstr(R ".sample"));
    if (*t) {
      say("page.sample", t, v_si(S, W_ ".sample.x", 0), v_si(S, W_ ".sample.baseline", 0), v_sstr(S, W_ ".sample.role"), V_ALIGN_LEFT);
      snprintf(a, sizeof a, "%s", v_pstr(R ".sampleGlyph"));
      if (*a) { v_name("page.sampleGlyph"); v_slot("page.sampleGlyph", a, NULL, v_si(S, W_ ".sample.glyph.x", 0), v_si(S, W_ ".sample.glyph.y", 0), 24, 24, 1); }
    }
    snprintf(t, sizeof t, "%s", v_pstr(R ".tag")); snprintf(rr, sizeof rr, "%s", v_sstr(S, W_ ".tag.role")); if (*t) { int tx = v_si(S, W_ ".tag.textX", tg[0]); v_say_in("page.tag", t, tx, tg[0] + tg[2] - tx, v_si(S, W_ ".tag.baseline", 0), V_ANCHOR_BASE, rr, "glass"); }
    /* what she can spend (props regions.page.hand): a count each, its figure after the picture the stage holds; the places are the spec's
       sums, the same as views/page-head.mjs */
    int hn = v_plen(R ".hand.items");
    if (hn > 8) hn = 8;
    if (hn > 0) {
      int pad = v_si(S, W_ ".hand.pad", 0), gap = v_si(S, W_ ".hand.iconGap", 0);
      int between = v_si(S, W_ ".hand.between", 0), total = 2 * pad + between * (hn - 1), size[8], width[8];
      int boxTop = v_si(S, W_ ".hand.y", 0);
      char role[32], dim[32];
      snprintf(role, sizeof role, "%s", v_sstr(S, W_ ".hand.role"));
      snprintf(dim, sizeof dim, "%s", v_sstr(S, W_ ".hand.dimRole"));
      for (int i = 0; i < hn; i++) {
        size[i] = v_pbool(v_fmt(R ".hand.items.%d.glyph", i), 0) ? v_si(S, W_ ".hand.glyph", 0) : v_si(S, W_ ".hand.icon", 0);
        snprintf(t, sizeof t, "%s", v_pstr(v_fmt(R ".hand.items.%d.text", i)));
        width[i] = v_role_width(t, v_pbool(v_fmt(R ".hand.items.%d.dim", i), 0) ? dim : role);
        total += size[i] + gap + width[i];
      }
      int left = v_si(S, W_ ".hand.right", 0) - total + pad;
      v_region("page.hand", LAYER_TYPE);
      for (int i = 0; i < hn; i++) {
        char id[40];
        snprintf(t, sizeof t, "%s", v_pstr(v_fmt(R ".hand.items.%d.text", i)));
        snprintf(id, sizeof id, "page.hand.%d", i);
        const char *use = v_pbool(v_fmt(R ".hand.items.%d.dim", i), 0) ? dim : role;
        say(id, t, left + size[i] + gap, boxTop + v_si(S, W_ ".hand.baseline", 0), use, V_ALIGN_LEFT);
        left += size[i] + gap + width[i] + between;
      }
    }
    /* the rows fill from `top`; a kind with more chapters than fit starts higher, never below the foot (views/page-props.mjs, the same rule for the picture) */
    int n = v_plen(R ".rail.cells"), h = v_si(S, W_ ".rows.h", 56), gap = v_si(S, W_ ".rows.gap", 8), top = v_si(S, W_ ".rows.top", 0), x = v_si(S, W_ ".rows.x", 0);
    int lowest = rect[3] - 12 - (n * (h + gap) - gap); if (lowest < top) top = lowest;
    snprintf(nr, sizeof nr, "%s", v_sstr(S, W_ ".rows.nameRole")); snprintf(sr, sizeof sr, "%s", v_sstr(S, W_ ".rows.subRole"));
    v_region("page.rows", LAYER_TYPE);
    for (int i = 0; i < n; i++) { char id[40]; int base = top + i * (h + gap) + v_si(S, W_ ".rows.baseDy", 0);
      snprintf(t, sizeof t, "%s", v_pstr(v_fmt(R ".rail.cells.%d.name", i))); snprintf(id, sizeof id, "page.row.%d.name", i); say(id, t, x + v_si(S, W_ ".rows.nameX", 0), base, nr, V_ALIGN_LEFT);
      snprintf(t, sizeof t, "%s", v_pstr(v_fmt(R ".rail.cells.%d.sub", i))); snprintf(id, sizeof id, "page.row.%d.sub", i); say(id, t, x + v_si(S, W_ ".rows.subRight", 0), base, sr, V_ALIGN_RIGHT); }
  }
}