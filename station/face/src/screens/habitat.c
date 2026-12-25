/* One mibi up close, the Vivarium's closest level (habitat.json; "The Vivarium: the whole and one mibi up close"): the words that draw it from the spec and the props' regions, in draw order, then the focus ring.
   The stage, the living window (the near Vivarium of the light) with the mibi large in it (or the out mark while it is out with the Companion), its name tag (or the meet ribbon), the card (the species line and its guide mark, the story,
   the code, the heart, the skill notches, the stamp label and one plate a chapter), the four modules (the Companion's set, Portrait with its picture over the frame's window, Cross, Wild) and the strip of bays. A picture the host has not sent is a slot not yet filled: nothing is drawn.
   The events: `moment` (the placeholder's two hops: the creature lifts by the spec's table, the box, the tag and the ring stay), `read` (the stamp prints its cells row by row over its length), `dither` on the resident (the swap to a tile's mibi), `flash`
   on the tag (the namer saved a name). Habitat's focus is `focus.graph` of habitat.json on the boxes this file drew; while the namer (an overlay, screens/namer.c) is open habitat draws no ring and takes no key. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include "../anim/anim.h"
#include "../layout/layout.h"
#include "moving.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define S "habitat"
#define MAXP 8
#define MAXF 11
static int has(const char *id) { return id && *id && wire_has_asset(id); }
static int g_tag[4];   /* the name tag as drawn (the name target's box), zeros while the meet ribbon stands in its place */

/* ---- the stage and the living window ---- */
static void build_stage(void) { kit_stage(S, "regions.stage.rect", v_scol("frame", "colours.stageGround"), "stage", "stage.ground", "stage.room", "regions.stage.room"); }   /* the up-close stage master, until it is signed the ground alone */

/* ---- the resident ---- */
/* the lift of the placeholder's hops (events.moment.placeholder): hop h begins at `hops[h]` ms of the moment and runs `ms`; `lift` is [ms into the hop, px above where the creature stands]; whole pixels, no ease */
static int hop_lift(void) {
  anim_state_t t; if (!v_pbool("motion", 1) || !anim_get(ANIM_MOMENT, "resident", &t)) return 0;
  int ms = v_si(S, "events.moment.placeholder.ms", 400), lift = 0;
  for (int h = 0, n = spec_len(S, "events.moment.placeholder.hops"); h < n; h++) {
    int at = v_sk(S, "events.moment.placeholder.hops", h), dt = t.elapsed - at; if (dt < 0 || dt >= ms) continue;
    for (int k = 0, m = spec_len(S, "events.moment.placeholder.lift"); k < m; k++) { int step = v_sk(S, v_fmt("events.moment.placeholder.lift.%d", k), 0); if (step <= dt) lift = v_sk(S, v_fmt("events.moment.placeholder.lift.%d", k), 1); }
  }
  return lift;
}
/* ---- up close with a moving set: the resident from the close atlas at the rect and its shadow at the feet (drawn before the feet ring, build_moving_shadow); its own 80 ms tick from the screen's first frame, at the seed's phase; awake the breath, asleep the asleep loop;
   Greet the set's hops (events.moment), a sleeper's Greet wake, hops, curl (events.moment.asleep); dithers 16 levels over 180 ms; the blink (an adult with a blink cell) every 4–9 s for 2 ticks at rest; never mirrored. ---- */
static uint32_t g_ht0; static int g_hhave, g_hlast_tick = -1; static uint32_t g_hbreath0, g_hmoment_end; static int g_hmoment_on; static char g_hid[24];
static unsigned g_bs; static long g_bnext; static int g_bseeded;   /* the blink's LCG and its next tick */
void habitat_hidden(void) { g_hhave = 0; }
static const mv_stage_t *close_set(void) {
  const char *set = v_pstr("regions.resident.moving.set"), *atlas = v_pstr("regions.resident.moving.close"), *stg = v_pstr("regions.resident.stage"); if (!*set || !has(atlas)) return NULL;
  const mv_stage_t *ms = moving_stage(set, !strcmp(stg, "juvenile") ? MV_JUV : !strcmp(stg, "elder") ? MV_ELDER : MV_ADULT); int r[4]; v_srect(S, "regions.resident.rect", r);
  return ms && ms->cw == r[2] && ms->ch == r[3] ? ms : NULL;
}
static int loop_at(const mv_loop_t *l, int t) { int p = 0; for (int i = 0; i < l->n; i++) p += l->ms[i] / 80; if (p <= 0) return l->cell[0]; t %= p; for (int i = 0; i < l->n; i++) { int d = l->ms[i] / 80; if (t < d) return l->cell[i]; t -= d; } return l->cell[0]; }
static int loop_len(const mv_loop_t *l) { int p = 0; for (int i = 0; i < l->n; i++) p += l->ms[i] / 80; return p > 0 ? p : 1; }
/* the frame of the moving resident at the face's time: its close cell (by name), lift, dy, a dither (from, to, level; from NULL is clear) and shadow-75 */
typedef struct { const char *cell, *dfrom, *dto; int lift, dy, dl, ddf, ddt, sh75; } close_t;
/* the step up close (closeStep, the animator's S05 ruling): crouch, the step cell, then stand; NULL outside it */
static const char *close_step(const mv_stage_t *S0, int dt) { if (dt < 0 || !S0->cstep_ms || dt >= S0->cstep_crouch + S0->cstep_ms) return NULL; return dt < S0->cstep_crouch ? "crouch" : S0->ccell[S0->cstep_cell]; }
static void close_frame(const mv_stage_t *S0, close_t *f, int scale_n, int scale_d) {
  memset(f, 0, sizeof *f); uint32_t now = anim_now(); int asleep = !strcmp(v_pstr("regions.resident.rest"), "asleep"), seed = v_pint("regions.resident.seed", 0), motion = v_pbool("motion", 1);
  const char *stand = "stand", *curl = "curl";
  if (!motion) { f->cell = asleep ? curl : stand; return; }   /* motion off: stand, or curl when asleep */
  anim_state_t t; int moment = anim_get(ANIM_MOMENT, "resident", &t);
  if (moment && !g_hmoment_on) g_hmoment_on = 1;
  if (!moment && g_hmoment_on) { g_hmoment_on = 0; g_hbreath0 = now; g_hmoment_end = now; }   /* after a moment the breath starts again from b0 */
  int dither = S0->close_dither_ms > 0 ? S0->close_dither_ms : 180;
  if (moment) {
    int e = t.elapsed, h0 = spec_int(S, "events.moment.placeholder.hops.0", 0), h1 = spec_int(S, "events.moment.placeholder.hops.1", 900);
    if (asleep && t.ms == spec_int(S, "events.moment.asleep.ms", 2880)) {   /* a sleeper's Greet: wake (dither, crouch 400, stand), the hops, crouch 320, dither, curl */
      int wcr = S0->wake_crouch ? S0->wake_crouch : 400, hops0 = dither + wcr, hopEnd = hops0 + h1 + (S0->chop_nlift ? S0->chop_crouch + S0->chop_nlift * 80 + S0->chop_land : S0->cstep_crouch + S0->cstep_ms), ccr = S0->curl_crouch ? S0->curl_crouch : 320;
      if (e < dither) { f->cell = "crouch"; f->dy = 2; f->dl = 16 * e / dither; f->dfrom = curl; f->dto = "crouch"; f->ddt = 2; if (f->dl < 1) f->dl = 1; return; }
      if (e < hops0) { f->cell = "crouch"; f->dy = 2; return; }
      if (e < hopEnd) { const char *c = stand; int up = 0, sh = 0; if (S0->chop_nlift) { if (!moving_close_hop(S0, e - hops0 - h0, S0->chop_lift, S0->chop_nlift, scale_n, scale_d, &c, &up, &sh)) moving_close_hop(S0, e - hops0 - h1, S0->chop_lift, S0->chop_nlift, scale_n, scale_d, &c, &up, &sh); } else c = close_step(S0, e - hops0 - h0) ? close_step(S0, e - hops0 - h0) : close_step(S0, e - hops0 - h1) ? close_step(S0, e - hops0 - h1) : stand; f->cell = c; f->lift = up; f->sh75 = sh; return; }
      if (e < hopEnd + ccr) { f->cell = "crouch"; f->dy = 2; return; }
      if (e < hopEnd + ccr + dither) { f->cell = curl; f->dl = 16 * (e - hopEnd - ccr) / dither; if (f->dl < 1) f->dl = 1; f->dfrom = "crouch"; f->ddf = 2; f->dto = curl; return; }
      f->cell = curl; return;
    }
    if (!asleep) { const char *c = stand; int up = 0, sh = 0;   /* Greet: the hops at 0 and 900 ms of the moment */
      if (S0->chop_nlift && (moving_close_hop(S0, e - h0, S0->chop_lift, S0->chop_nlift, scale_n, scale_d, &c, &up, &sh) || moving_close_hop(S0, e - h1, S0->chop_lift, S0->chop_nlift, scale_n, scale_d, &c, &up, &sh))) { f->cell = c; f->lift = up; f->sh75 = sh; return; }
      if (!S0->chop_nlift && S0->cstep_ms) { const char *st = close_step(S0, e - h0); if (!st) st = close_step(S0, e - h1); if (st) { f->cell = st; return; } }   /* a set with no hop up close (S05): the eager step, twice, on the hop's schedule */
      f->cell = stand; return; }
  }
  int tick = (int)((now - g_hbreath0) / 80u);
  if (asleep) { f->cell = S0->ccell[0]; int c = loop_at(&S0->asleep, tick + (g_hbreath0 == g_ht0 ? seed % loop_len(&S0->asleep) : 0)); f->cell = S0->wcell[c]; return; }
  int c = loop_at(&S0->breathe, tick + (g_hbreath0 == g_ht0 ? seed % loop_len(&S0->breathe) : 0)); f->cell = S0->wcell[c];
  if (S0->blink_ms > 0 && moving_close_cell(S0, "blink") >= 0) {   /* the blink: every blink[1]–blink[2] ms (seeded) for blink[0] ms, awake, at rest, never in a moment */
    long at = (long)((now - g_ht0) / 80u), lo = S0->blink_lo / 80, hi = S0->blink_hi / 80, len = S0->blink_ms / 80;
    if (!g_bseeded) { g_bseeded = 1; g_bs = (unsigned)seed ^ 0x9e3779b9u; g_bs = g_bs * 1664525u + 1013904223u; g_bnext = lo + (long)((g_bs >> 16) % (unsigned)(hi - lo + 1)); }
    while (at >= g_bnext + len) { g_bs = g_bs * 1664525u + 1013904223u; g_bnext += lo + (long)((g_bs >> 16) % (unsigned)(hi - lo + 1)); }
    if (at >= g_bnext && at < g_bnext + len) f->cell = "blink";
  }
}
int habitat_tick(uint32_t now) {   /* a moving resident's 80 ms tick is due: draw again */
  if (strcmp(v_pstr("screen"), "habitat") != 0 || !g_hhave || !v_pbool("motion", 1) || !v_pstr("regions.resident.moving.set")[0]) return 0;
  int k = (int)((now - g_ht0) / 80u); if (k == g_hlast_tick) return 0; g_hlast_tick = k; return 1;
}
int habitat_test_cell(void) { const mv_stage_t *S0 = close_set(); if (!S0) return -100; close_t f; close_frame(S0, &f, 1, 1); return f.dl ? -1 - f.dl : moving_close_cell(S0, f.cell); }   /* test hook: the close cell shown (−1 − level while it dithers) */
int habitat_test_lift(void) { const mv_stage_t *S0 = close_set(); if (!S0) return -100; close_t f; close_frame(S0, &f, 1, 1); return f.lift; }
static void close_now(const mv_stage_t *S0, const int r[4], close_t *f) {   /* this frame's close cell: its own tick from the screen's first frame (and a new mibi's), the hop scaled to the window */
  { const char *id = v_pstr("regions.resident.id"); if (!g_hhave || strcmp(g_hid, id)) { g_hhave = 1; g_ht0 = anim_now(); g_hbreath0 = g_ht0; g_hmoment_end = 0; g_hmoment_on = 0; g_bseeded = 0; snprintf(g_hid, sizeof g_hid, "%s", id); } }
  int glass[4]; v_srect(S, "regions.glass.rect", glass); int room = r[1] - glass[1], apex = 0; for (int i = 0; i < S0->chop_nlift; i++) if (S0->chop_lift[i] > apex) apex = S0->chop_lift[i];
  int sn = 1, sd = 1; if (apex > room && apex > 0) { sn = room > 0 ? room : 0; sd = apex; }   /* the hop scales down to fit the window above the figure, never clipped */
  close_frame(S0, f, sn, sd);
}
/* the moving resident's shadow at its feet, never lifted, drawn before the feet ring (UI/UX Q8: the walkers' order, glass, shadow, ring, resident); a mibi without a set keeps its baked shadow */
static void build_moving_shadow(void) {
  const mv_stage_t *S0 = close_set(); if (!S0) return;
  const char *shadow = v_pstr("regions.resident.moving.shadow"); char sh[96]; snprintf(sh, sizeof sh, "%s", shadow); if (!has(sh)) return;
  int r[4]; v_srect(S, "regions.resident.rect", r); close_t f; close_now(S0, r, &f);
  v_name("resident.shadow"); v_sprite_window("resident.shadow", sh, 1 + (f.sh75 ? 1 : 0) * S0->scw, 0, r[0], r[1] + r[3] - S0->sch, S0->scw, S0->sch);
}
static int build_moving_resident(const char *cur, int r[4], int lift) {
  const mv_stage_t *S0 = close_set(); if (!S0) return 0;
  const char *atlas = v_pstr("regions.resident.moving.close"); char at[96]; snprintf(at, sizeof at, "%s", atlas);
  close_t f; close_now(S0, r, &f);
  int y = r[1] - lift - f.lift + f.dy;
  v_region("resident", LAYER_ART);
  char from[96] = ""; int level = 16; anim_state_t t; const char *pic = v_pstr("regions.resident.picture");
  if (v_pbool("motion", 1) && anim_get(ANIM_DITHER, "resident", &t) && t.from_id[0] && t.ms > 0 && wire_has_asset(t.from_id)) { snprintf(from, sizeof from, "%s", t.from_id); level = 16 * t.elapsed / t.ms; if (level > 16) level = 16; }   /* the swap: from the old mibi's picture to this cell */
  int ci = moving_close_cell(S0, f.cell); if (ci < 0) ci = 0;
  if (from[0]) { v_name("resident"); v_sprite_hidden("resident.pic", at, r[0], y); v_dither_window("resident.dither", from, 0, 0, at, 1 + ci * S0->cw, 0, level, r[0], y, r[2], r[3]); }
  else if (f.dl) {
    int a = f.dfrom ? moving_close_cell(S0, f.dfrom) : -1, b = moving_close_cell(S0, f.dto); int D = f.ddf > f.ddt ? f.ddf : f.ddt, hh = r[3] - (f.ddf > f.ddt ? f.ddf - f.ddt : f.ddt - f.ddf);
    v_name("resident"); v_sprite_hidden("resident.pic", at, r[0], y);
    v_dither_window("resident.dither", a >= 0 ? at : NULL, a >= 0 ? 1 + a * S0->cw : 0, D - f.ddf, at, 1 + b * S0->cw, D - f.ddt, f.dl, r[0], r[1] - lift + D, r[2], hh);
  } else { v_name("resident"); v_sprite_window("resident.pic", at, 1 + ci * S0->cw, 0, r[0], y, r[2], r[3]); }
  (void)pic; (void)cur;
  return 1;
}
static void build_resident(const char *cur) {
  int r[4], lp[4]; v_srect(S, "regions.resident.rect", r); v_srect(S, "regions.resident.lamp.rect", lp);
  if (build_moving_resident(cur, r, strcmp(cur, "resident") == 0 ? v_si(S, "regions.resident.lift", 4) : 0)) {
    int waiting = v_pbool("regions.resident.waiting", 0), lift = (strcmp(cur, "resident") == 0 ? v_si(S, "regions.resident.lift", 4) : 0); const char *pic = v_pstr("regions.resident.picture");
    if (has(pic)) v_sprite_hidden("resident.out", pic, r[0], r[1]);
    v_name("resident.lamp"); build_waitingLamp("resident.lamp", lp[0], lp[1] - lift, waiting);
    return;
  }
  const char *pic = v_pstr("regions.resident.picture"), *outPic = v_pstr("regions.resident.out"); int waiting = v_pbool("regions.resident.waiting", 0), lift = (strcmp(cur, "resident") == 0 ? v_si(S, "regions.resident.lift", 4) : 0);
  char from[96] = ""; int level = 16; anim_state_t t;
  if (v_pbool("motion", 1) && anim_get(ANIM_DITHER, "resident", &t) && t.from_id[0] && t.ms > 0 && wire_has_asset(t.from_id) && has(pic)) { snprintf(from, sizeof from, "%s", t.from_id); level = 16 * t.elapsed / t.ms; if (level > 16) level = 16; }   /* the swap: the old mibi cross-dithers to the new in 16 levels */
  kit_resident(S, "regions.resident.rect", "regions.resident.out.rect", "resident", pic, outPic, lift + hop_lift(), from, level, NULL, NULL, NULL);
  v_name("resident.lamp"); build_waitingLamp("resident.lamp", lp[0], lp[1] - lift, waiting && !has(outPic));   /* rides the focus lift */
}

/* ---- Greet's heart (events.moment.heart, loop-audit UX F5a): the art desk's fx-greet-heart-16x16 in a named slot above the resident's box. Nothing is drawn in code: until that picture is placed (the host sends it), the slot shows nothing.
   It rises `rise` px over `ms` and is gone after; with reduced motion it stands still for `stillMs` and cuts. Only while props regions.resident.heart is on and the moment plays. ---- */
static void build_greetHeart(const char *cur) {
  anim_state_t t; if (!v_pbool("regions.resident.heart", 0) || !anim_get(ANIM_MOMENT, "resident", &t)) return;
  const char *pic = v_sstr(S, "events.moment.heart.asset"); if (!*pic || !wire_has_asset(pic)) return;
  int motion = v_pbool("motion", 1), ms = v_si(S, "events.moment.heart.ms", 700), still = v_si(S, "events.moment.heart.stillMs", 1200), rise = v_si(S, "events.moment.heart.rise", 8), gap = v_si(S, "events.moment.heart.gap", 3), e = t.elapsed;
  if (e < 0 || e >= (motion ? ms : still)) return;
  int up = motion ? rise * e / ms : 0, r[4], gl[4]; v_srect(S, "regions.resident.rect", r); v_srect(S, "regions.glass.rect", gl);
  int lift = strcmp(cur, "resident") == 0 ? v_si(S, "regions.resident.lift", 4) : 0, x = r[0] + r[2] / 2 - 8, y = r[1] - lift - gap - 16 - up; if (y < gl[1]) y = gl[1];
  v_region("greetHeart", LAYER_TYPE); v_name("greetHeart"); v_slot("greetHeart.pic", pic, NULL, x, y, 16, 16, 1);
}

/* ---- the name tag, or the meet ribbon in its place ---- */
static void dim_slot(const char *region, const char *id, const char *pic, const char *under, int x, int y, int w, int h, int hx, int hy);
static int g_mod_held;   /* the module being built is held (props regions.<module>.held, the house rule; a carried mibi's card is held too): its objects draw in the dimmed role */
static int held_state(void) { return strcmp(v_pstr("state"), "out") == 0; }   /* a carried mibi up close: every action on its card is held (habitat.json heldRule) */

static void build_tag(void) {
  int box[4], rib[4]; v_srect(S, "regions.resident.rect", box); v_srect(S, "regions.meetRibbon.rect", rib);
  const char *name = v_pstr("regions.nameTag.text"), *words = v_pstr("regions.meetRibbon.text"); int meet = strcmp(v_pstr("state"), "meet") == 0 && *words;
  anim_state_t t; int flash = v_pbool("motion", 1) && anim_get(ANIM_FLASH, "nameTag", &t);   /* the frame's flash, solid for the event's 240 ms as a counter's (frame.c) */
  memset(g_tag, 0, sizeof g_tag);
  v_region("meetRibbon", LAYER_CHROME);
  word_ribbon("meetRibbon", rib, meet ? words : "", v_si(S, "regions.meetRibbon.pad", 0), flash ? v_scol("frame", "colours.flash") : v_scol(S, "colours.ribbon.fill"), v_scol(S, "colours.ribbon.edge"), flash ? "heading.flash" : NULL);
  int below = box[1] + box[3] + v_si(S, "regions.nameTag.under", 0), over = box[1] - v_si(S, "regions.resident.lift", 4) - v_si(S, "regions.nameTag.overGap", 0) - v_si(S, "regions.nameTag.h", 0);   /* the tag's top under the feet (nameTag.under), or its bottom a gap (nameTag.overGap) above the lifted box when it would pass the glass's bottom margin */
  if (!meet) kit_nameTag(S, "regions.glass", name, box, below, over, KIT_TAG_AUTO, 0, flash ? v_scol("frame", "colours.flash") : v_scol(S, "colours.nameTag.fill"), v_scol(S, "colours.nameTag.edge"), flash ? "nameTag.flash" : held_state() ? "nameTag.dim" : NULL, g_tag);   /* Rename held while carried: the plate kept, the name in the dimmed role (mist), no dither */
  else { kit_nameTag(S, "regions.glass", name, box, below, over, KIT_TAG_AUTO, 1, v_scol(S, "colours.nameTag.fill"), v_scol(S, "colours.nameTag.edge"), NULL, g_tag); memset(g_tag, 0, sizeof g_tag); }   /* the same nodes with no size, at the tag's place: the opening redraws nothing at the origin */
}

/* ---- the card ---- */
static void card_sprite(const char *id, const char *pic, int x, int y, int w, int h) { v_name("card"); v_slot(id, pic, v_pstr("regions.glass.picture"), x, y, w, h, 1); }
/* ---- the care moment (care.json; props regions.care, walkthrough picture 7): the card's plate holds her care words, the ring stands over her head ---- */
static int care_on(void) { return v_pbool("regions.care.on", 0); }
/* the signed care ring (props regions.care.ring: the 48 px picture of the hold's step), drawn 1:1; none once the moment is done */
static void care_ring(const char *id, int x, int y) {
  char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr("regions.care.ring")); if (!*pic) return;
  int ps[2] = { 48, 48 }; v_asset_size(pic, ps); v_name("careRing"); v_slot(id, pic, NULL, x, y, ps[0], ps[1], 1);
}
static int care_rows(void) {
  if (!care_on()) return 0;
  const char *sample = v_pstr("regions.care.sample"); if (!*sample) return 0;
  int r[4]; v_srect(S, "regions.care.rect", r); char buf[400];
  return v_wrap(sample, r[2] - 24 - v_si(S, "regions.care.glyphGap", 8) - v_si(S, "regions.care.padRight", 24), v_si(S, "regions.care.px", 16), buf, sizeof buf, 3);
}
static void build_care(void) {
  if (!care_on()) return;
  int r[4]; v_srect(S, "regions.care.rect", r); const int px = v_si(S, "regions.care.px", 16);
  v_region("care", LAYER_TYPE);
  v_line_at("care.title", v_pstr("regions.care.title"), r[0], v_si(S, "regions.care.titleTop", 72), V_ANCHOR_LINE, v_si(S, "regions.care.titlePx", 20), v_scol(S, "colours.care.title"), V_ALIGN_LEFT);
  v_line_at("care.stay", v_pstr("regions.care.stay"), r[0], v_si(S, "regions.care.stayTop", 112), V_ANCHOR_LINE, px, v_scol(S, "colours.care.line"), V_ALIGN_LEFT);
  v_line_at("care.letGo", v_pstr("regions.care.letGo"), r[0], v_si(S, "regions.care.letGoTop", 136), V_ANCHOR_LINE, px, v_scol(S, "colours.care.line"), V_ALIGN_LEFT);
  const char *sample = v_pstr("regions.care.sample");
  if (*sample) {   /* done: the ring is gone and the kept sample's line, with its glyph before it, stands where "Up close" was (care.json) */
    char gl[96], buf[400]; snprintf(gl, sizeof gl, "%s", v_pstr("regions.care.glyph")); const int gw = 24, gap = v_si(S, "regions.care.glyphGap", 8), lh = v_si(S, "regions.care.lineH", 20);
    int n = v_wrap(sample, r[2] - gw - gap - v_si(S, "regions.care.padRight", 24), px, buf, sizeof buf, 3); const char *q = buf;
    const int top = v_si(S, "regions.care.upTop", 184) - (n > 1 ? v_si(S, "regions.care.twoRowsUp", 0) : 0);   /* two rows or more stand higher, so the signs below are clear of the panel's edge */
    for (int i = 0; i < n; i++) { v_line_at(v_fmt("care.sample.%d", i), q, r[0] + gw + gap, top + i * lh, V_ANCHOR_LINE, px, v_scol(S, "colours.care.up"), V_ALIGN_LEFT); q += strlen(q) + 1; }
    if (*gl) { v_name("careGlyph"); v_slot("care.glyph", gl, NULL, r[0], top - v_si(S, "regions.care.glyphUp", 17), gw, gw, 1); }
  } else v_line_at("care.up", v_pstr("regions.care.up"), r[0], v_si(S, "regions.care.upTop", 184), V_ANCHOR_LINE, px, v_scol(S, "colours.care.up"), V_ALIGN_LEFT);
  /* the ring over her head: centred on her figure, a gap above its top, inside the glass; the name tag is under her feet, so it is clear of both */
  int box[4], gl[4], fx = v_pint("regions.care.figure.0", 0), fy = v_pint("regions.care.figure.1", 0), fw = v_pint("regions.care.figure.2", 0); v_srect(S, "regions.resident.rect", box); v_srect(S, "regions.glass.rect", gl);
  int rp[2] = { 48, 48 }; char rpic[96]; snprintf(rpic, sizeof rpic, "%s", v_pstr("regions.care.ring")); if (*rpic) v_asset_size(rpic, rp);
  int sz = rp[0], cx = box[0] + (fw > 0 ? fx + fw / 2 : box[2] / 2) + v_pint("regions.care.ringDx", 0), top = box[1] + fy - rp[1] - v_si(S, "regions.care.ring.gap", 10);
  if (top < gl[1] + 4) top = gl[1] + 4;
  care_ring("care.ring", cx - sz / 2, top);
}
static void build_card(void) {
  int c[4]; v_srect(S, "regions.card.rect", c);
  { const char *pl = v_pstr("regions.card.plate"); v_region("card", LAYER_PAINTED); if (*pl) v_sprite("card", pl, c[0], c[1], c[2], c[3]); }   /* fix 2 F1: the card is its device plate, 1:1, the region's first node; no picture, no plate (F6) */
  card_sprite("card.heart", v_pstr("regions.card.heart"), c[0] + v_sk(S, "regions.card.heart.at", 0), c[1] + v_sk(S, "regions.card.heart.at", 1), v_sk(S, "regions.card.heart.size", 0), v_sk(S, "regions.card.heart.size", 1));
  int n = v_pint("regions.card.notches.count", 0); if (n > 3) n = 3; const char *np = v_pstr("regions.card.notches.picture"); int nw = v_sk(S, "regions.card.notches.notch", 0), nh = v_sk(S, "regions.card.notches.notch", 1);
  for (int i = 0; i < 3; i++) { int x = i < n ? v_sk(S, v_fmt("regions.card.notches.places.%d.%d", n, i), 0) : 0, y = i < n ? v_sk(S, v_fmt("regions.card.notches.places.%d.%d", n, i), 1) : 0; if (i < n) card_sprite(v_fmt("card.notch.%d", i), np, x, y, nw, nh); else card_sprite(v_fmt("card.notch.%d", i), "", 0, 0, 0, 0); }
}
static void build_speciesLine(void) {
  int r[4]; v_srect(S, "regions.speciesLine.rect", r); const char *text = v_pstr("regions.card.species.text"), *mark = v_pstr("regions.card.species.mark"); v_region("speciesLine", LAYER_TYPE); int w = v_line_at("speciesLine.text", text, r[0], v_si(S, "regions.speciesLine.lineTop", 66), V_ANCHOR_LINE, v_si(S, "regions.speciesLine.px", 16), v_scol(S, "colours.card.species"), V_ALIGN_LEFT);
  int mw = v_sk(S, "regions.speciesLine.mark.size", 0), mh = v_sk(S, "regions.speciesLine.mark.size", 1);
  v_name("speciesLine"); v_slot_at("speciesLine.mark", mark, v_pstr("regions.glass.picture"), r[0] + w + v_si(S, "regions.speciesLine.mark.gap", 4), r[1] + v_fdiv(r[3] - mh, 2), mw, mh, 1, 0, 0);   /* 4 px after the line's last word, on its centre */
}
static void build_story(void) {
  v_region("story", LAYER_TYPE); int px = v_si(S, "regions.story.px", 16);
  for (int i = 0; i < 3; i++) { const char *t = v_pstr(v_fmt("regions.card.story.%d", i)); v_line_at(v_fmt("story.%d", i), t, v_sk(S, "regions.story.rect", 0), v_sk(S, "regions.story.lineTops", i), V_ANCHOR_LINE, px, v_scol(S, "colours.card.story"), V_ALIGN_LEFT); }
}
static void build_chapters(void) {   /* the chapters caption (plan 3.17 F3c): strings.chaptersRead with {n} the chapters read and {N} the chapters it has, where the code stood */
  char tmpl[96], n[12], N[12], text[128]; snprintf(tmpl, sizeof tmpl, "%s", v_sstr(S, "strings.chaptersRead"));
  snprintf(n, sizeof n, "%d", v_pint("regions.card.chapters.read", 0)); snprintf(N, sizeof N, "%d", v_pint("regions.card.chapters.total", 0));
  int o = 0; for (const char *q = tmpl; *q && o < (int)sizeof text - 12; ) {
    if (!strncmp(q, "{n}", 3)) { o += snprintf(text + o, sizeof text - (size_t)o, "%s", n); q += 3; }
    else if (!strncmp(q, "{N}", 3)) { o += snprintf(text + o, sizeof text - (size_t)o, "%s", N); q += 3; }
    else text[o++] = *q++;
  }
  text[o] = 0;
  v_region("chapters", LAYER_TYPE); v_line_at("chapters", text, v_sk(S, "regions.chapters.rect", 0), v_si(S, "regions.chapters.lineTop", 162), V_ANCHOR_LINE, v_si(S, "regions.chapters.px", 16), v_scol(S, "colours.card.chapters"), V_ALIGN_LEFT);
}
/* the stamp label: the dimmed plate (stampCase: 120 x 120, a 1 px edge) and the dimmed stamp centred on it; the read event prints its cells row by row from the top over its length (N + 2 rows of `cell` px, whole rows); no stamp: no label;
   a portrayed mibi's label carries the gilt corner 1:1 at regions.stamp.portrayed.at (kit_stamp's corner) */
static void build_stamp(void) {
  const char *a = v_pstr("regions.card.stamp.asset"); int size = v_pint("regions.card.stamp.size", 0), N = v_pint("regions.card.stamp.N", 0), cell = v_pint("regions.card.stamp.cell", 0);
  int rows = N + 2, shown = rows; anim_state_t t;
  if (v_pbool("motion", 1)) for (int i = 0, n = v_plen("regions.plates.items"); i < n; i++) if (anim_get(ANIM_READ, v_fmt("plate.%d", i), &t) && t.ms > 0) { shown = rows * t.elapsed / t.ms; break; }
  char corner[96]; snprintf(corner, sizeof corner, "%s", v_pstr("regions.card.stamp.corner"));   /* the portrayed corner (regions.stamp.portrayed), "" when not portrayed */
  kit_stamp_t o = { "stamp", "stamp", "stamp", 0, NULL, NULL, corner, { v_sk(S, "regions.stamp.portrayed.at", 0), v_sk(S, "regions.stamp.portrayed.at", 1) } };
  kit_stamp(S, "regions.stamp.rect", v_pstr("regions.card.stamp.plate"), a, size, shown * cell, &o);
}

/* ---- the plates: one a chapter in ring order, left-aligned from x 608: the signed ground and the rail's 24 x 24 emblem at (8, 8) ---- */
static int care_rows(void);   /* the kept sample's wrapped rows (0 while none) */
static void plate_rect(int n, int i, int out[4]) { layout_list_pitch(S, "regions.plates.places", n, i, out); int rows = care_rows(); if (rows > 1) out[1] += (rows - 1) * v_si(S, "regions.care.platesDrop", 0) - v_si(S, "regions.care.twoRowsUp", 0); }   /* a wrapped sample line gives the row below it air (care.json): the plates stand lower by platesDrop for each row after the first, less the twoRowsUp the line itself stands higher */
static void build_chapterPlates(const char *cur) {
  int n = v_plen("regions.plates.items"); if (n > MAXP) n = MAXP; if (n < 0) n = 0;
  int ex = v_sk(S, "regions.plates.plate.emblem.at", 0), ey = v_sk(S, "regions.plates.plate.emblem.at", 1);
  for (int i = 0; i < MAXP; i++) {
    int b[4] = { 0, 0, 0, 0 }; if (i < n) plate_rect(n, i, b);
    int focused = i < n && strncmp(cur, "plate.", 6) == 0 && atoi(cur + 6) == i, lift = focused ? v_si(S, "focus.targets.plate.lift", 2) : 0;
    const char *ground = i < n ? v_pstr(v_fmt("regions.plates.items.%d.ground", i)) : "", *emb = i < n ? v_pstr(v_fmt("regions.plates.items.%d.emblem", i)) : "";
    char id[24]; snprintf(id, sizeof id, "plate.%d", i); v_name("plates");
    v_slot_at(id, ground, v_pstr("regions.glass.picture"), b[0], b[1] - lift, b[2], b[3], 1, b[0], b[1]);
    snprintf(id, sizeof id, "plate.%d.emblem", i); v_name("plates");
    v_slot_at(id, emb, v_pstr("regions.glass.picture"), b[0] + ex, b[1] + ey - lift, 24, 24, 1, b[0], b[1]);
  }
}

/* ---- the modules: the one `module` build with no lamp (build_module), and each module's objects, lifted with it ---- */
static void free_node(const char *id, int x, int y, int w, int h) {   /* a free place is the well alone, no dash (fix 2 F4): the node keeps its box with no ops */
  v_composed(id, x, y, w, h, "[]");
}
static void door_objects(int dy) {
  int r[4]; v_srect(S, "regions.door.rect", r); int pw = v_sk(S, "regions.door.places.size", 0), ph = v_sk(S, "regions.door.places.size", 1), gx = v_sk(S, "regions.door.glyph.at", 0), gy = v_sk(S, "regions.door.glyph.at", 1), gw = v_sk(S, "regions.door.glyph.size", 0), gh = v_sk(S, "regions.door.glyph.size", 1);
  const char *glyph = v_pstr("regions.door.glyph"), *lampPic = v_pstr("regions.door.lamp");
  v_name("door"); dim_slot("door", "door.glyph", glyph, v_pstr("regions.glass.picture"), r[0] + gx, r[1] + dy + gy, gw, gh, r[0], r[1]);   /* the Companion held (its set is full): the glyph in the dimmed role */
  for (int i = 0; i < 3; i++) {
    int x = r[0] + v_sk(S, v_fmt("regions.door.places.at.%d", i), 0), y = r[1] + dy + v_sk(S, v_fmt("regions.door.places.at.%d", i), 1);
    char P[48]; snprintf(P, sizeof P, "regions.door.places.%d", i); int some = spec_len("props", P) >= 0 && v_pstr(v_fmt("%s.picture", P))[0];
    const char *pic = some ? v_pstr(v_fmt("%s.picture", P)) : "";
    { const char *wl = v_pstr(v_fmt("%s.well", P)); v_region("door", LAYER_PAINTED); if (*wl) v_sprite(v_fmt("door.recess.%d", i), wl, x, y, pw, ph); }   /* the place is its well in every state (fix 2 F4): the mibi stands in it, or the well alone */
    v_name("door"); v_slot(v_fmt("door.place.%d", i), pic, glyph[0] ? glyph : v_pstr("regions.glass.picture"), x, y, pw, ph, 1);
    v_name("door"); v_slot_at(v_fmt("door.lamp.%d", i), lampPic, v_pstr("regions.glass.picture"), x + v_sk(S, "regions.door.places.lampAt", 0), y + v_sk(S, "regions.door.places.lampAt", 1), 8, 8, some && v_pbool(v_fmt("%s.waiting", P), 0), x, y);
    v_region("door", LAYER_CHROME); free_node(v_fmt("door.free.%d", i), x, y, pw, ph);
  }
}
/* a carried mibi up close (state out): Portrait, Cross and Wild draw in the dimmed role, the picture dithered at level 8 of 16 (v_dither_window, as the carried tile's thumbnail), the node standing hidden before it so the order holds (R4b-1b) */
static void dim_slot(const char *region, const char *id, const char *pic, const char *under, int x, int y, int w, int h, int hx, int hy) {
  int dim = g_mod_held && has(pic);
  v_slot_at(id, pic, under, x, y, w, h, !dim, hx, hy);
  if (dim) { char d[48]; snprintf(d, sizeof d, "%s.dither", id); v_name(region); v_dither_window(d, pic, 0, 0, NULL, 0, 0, 8, x, y, w, h); }
}
static void portrait_objects(int dy) {
  int r[4]; v_srect(S, "regions.portrait.rect", r); const char *f = v_pstr("regions.portrait.frame"); int fx = v_sk(S, "regions.portrait.frame.at", 0), fy = v_sk(S, "regions.portrait.frame.at", 1), fw = v_sk(S, "regions.portrait.frame.size", 0), fh = v_sk(S, "regions.portrait.frame.size", 1);
  v_name("portrait"); dim_slot("portrait", "portrait.frame", f, v_pstr("regions.glass.picture"), r[0] + fx, r[1] + dy + fy, fw, fh, r[0], r[1]);
  /* its picture, over the frame's window (frame.picture: at and size from the spec, 1:1): painted from the asset; not landed (""), a 0x0 window that draws nothing and the frame master's own window shows */
  const char *p = v_pstr("regions.portrait.picture"); int px = v_sk(S, "regions.portrait.frame.picture.at", 0), py = v_sk(S, "regions.portrait.frame.picture.at", 1), pw = v_sk(S, "regions.portrait.frame.picture.size", 0), ph = v_sk(S, "regions.portrait.frame.picture.size", 1);
  v_name("portrait"); dim_slot("portrait", "portrait.picture", p, has(f) ? f : v_pstr("regions.glass.picture"), r[0] + fx + px, r[1] + dy + fy + py, pw, ph, r[0], r[1]);
}
static void cross_face(int i, const int b[4], void *ctx) {
  int dy = *(int *)ctx, x = b[0], y = b[1] + dy, w = b[2], h = b[3];   /* the module's lift moves the faces with it */
  char id[32], P[48]; snprintf(P, sizeof P, "regions.cross.faces.%d", i); const char *pic = v_pstr(v_fmt("%s.picture", P)); int away = v_pbool(v_fmt("%s.away", P), 0);
  snprintf(id, sizeof id, "cross.face.%d", i); v_name("cross");
  if (has(pic)) { if (g_mod_held && !away) dim_slot("cross", id, pic, NULL, x, y, w, h, x, y); else v_sprite(id, pic, x, y, w, h); }   /* a held Cross: the faces in the dimmed role (a partner out with the Companion is already dim) */ else v_faceHolder(id, S, x, y, w, h, away);   /* until the face is painted, the ring alone, as the top bar's */
}
static void cross_objects(int dy) {
  int n = v_plen("regions.cross.faces"); if (n > MAXF) n = MAXF; if (n < 0) n = 0;
  kit_tiles(S, "regions.cross.faces", n, cross_face, &dy, NULL);   /* one row of up to seven, or two rows (the spec's forms) */
}
static void wild_objects(int dy) {
  int r[4]; v_srect(S, "regions.wild.rect", r); const char *g = v_pstr("regions.wild.gate"); int gx = v_sk(S, "regions.wild.gate.at", 0), gy = v_sk(S, "regions.wild.gate.at", 1), gw = v_sk(S, "regions.wild.gate.size", 0), gh = v_sk(S, "regions.wild.gate.size", 1);
  v_name("wild"); dim_slot("wild", "wild.gate", g, v_pstr("regions.glass.picture"), r[0] + gx, r[1] + dy + gy, gw, gh, r[0], r[1]);
}
static const char *MODS[4] = { "door", "portrait", "cross", "wild" };
static void build_modules(const char *cur) {
  for (int m = 0; m < 4; m++) {
    int dy = strcmp(cur, MODS[m]) == 0 ? -v_si(S, v_fmt("focus.targets.%s.lift", MODS[m]), 2) : 0;
    g_mod_held = v_pbool(v_fmt("regions.%s.held", MODS[m]), 0);   /* the house rule: the props say which modules are held (a carried mibi's Portrait, Cross and Wild; Wild bonded or going; a young Cross; the Companion when full) */
    build_module_held(S, MODS[m], dy, "", g_mod_held);
    if (m == 0) door_objects(dy); else if (m == 1) portrait_objects(dy); else if (m == 2) cross_objects(dy); else wild_objects(dy);
    g_mod_held = 0;
  }
}

/* ---- the targets as the words drew them, in the props' order ---- */
int habitat_focus(focus_target_t *out, int cap) {
  int n = v_plen("focus.targets"); if (n > cap) n = cap; int np = v_plen("regions.plates.items"), nt = v_plen("regions.tiles.items"), nc = v_plen("regions.rooms.items"); if (nt > 8 || nc > 4) return 0;   /* the panes refuse more than eight places or four rooms: no targets */
  int have = nt > 0 && layout_list_form(S, "regions.tiles", nt, NULL, 0) >= 0, haveChips = nc > 0 && layout_list_form(S, "regions.chips", nc, NULL, 0) >= 0, k = 0;
  for (int i = 0; i < n; i++) {
    focus_target_t *t = &out[k]; focus_fill(t, "focus.targets", i, NULL); int r[4] = { 0, 0, 0, 0 }, ix = i;
    if (strcmp(t->id, "resident") == 0) v_srect(S, "regions.resident.rect", r);
    else if (strcmp(t->id, "name") == 0) memcpy(r, g_tag, sizeof r);
    else if (strcmp(t->id, "species") == 0) v_srect(S, "regions.speciesLine.rect", r);
    else if (strcmp(t->id, "family") == 0) {   /* the story's origin lines as drawn (one for a founder, two for a bred mibi, as the props name them), the widest clipped to the story's width, a pitch a line */
      int s[4], px = v_si(S, "regions.story.px", 16), n = v_pint(v_fmt("focus.targets.%d.lines", i), 1), w = 0; v_srect(S, "regions.story.rect", s);
      for (int q = 0; q < n && q < 2; q++) { char tx[V_STR]; snprintf(tx, sizeof tx, "%s", v_pstr(v_fmt("regions.card.story.%d", q))); int m = v_measure(tx, px); if (m > w) w = m; }
      r[0] = s[0]; r[1] = s[1]; r[2] = w < s[2] ? w : s[2]; r[3] = v_si(S, "regions.story.pitch", 24) * n;
    }
    else if (strncmp(t->id, "plate.", 6) == 0) { int j = atoi(t->id + 6); if (j >= 0 && j < np) plate_rect(np, j, r); }
    else if (strncmp(t->id, "tile.", 5) == 0 && have) { for (int q = 0; q < nt; q++) if (strcmp(v_pstr(v_fmt("regions.tiles.items.%d.id", q)), t->id + 5) == 0) layout_list_pitch(S, "regions.tiles", nt, q, r); ix = 0; for (int q = 0; q < k; q++) if (strncmp(out[q].id, "tile.", 5) == 0) ix++; }
    else if (strncmp(t->id, "room.", 5) == 0 && haveChips) { for (int q = 0; q < nc; q++) if (strcmp(v_fmt("room.%s", v_pstr(v_fmt("regions.rooms.items.%d.id", q))), t->id) == 0) layout_list_pitch(S, "regions.chips", nc, q, r); ix = 0; for (int q = 0; q < k; q++) if (strncmp(out[q].id, "room.", 5) == 0) ix++; }   /* a chip: its rectangle in its form, its index among the chips */
    else v_srect(S, v_fmt("regions.%s.rect", t->id), r);
    focus_fill(t, "focus.targets", i, r); t->index = ix; k++;
  }
  return k;
}

static void build_ring_under(const char *cur) {
  if (strcmp(cur, "resident") != 0 || spec_len("props", "overlay") >= 0 || care_on()) return;   /* no white ring at her feet during her care moment */
  int r[4]; v_srect(S, "regions.resident.rect", r); v_region("focus", LAYER_CHROME);
  const mv_stage_t *S0 = close_set();   /* the footprint ring: on the ground under the creature, as on Home; a moving set's cell by name (curl asleep, stand otherwise), a still's whole picture */
  if (S0) { char at[96]; snprintf(at, sizeof at, "%s", v_pstr("regions.resident.moving.close")); close_t f; close_now(S0, r, &f); word_focusRingFootprint("focus", S, "focus.targets.resident", at, strncmp(f.cell, "curl", 4) == 0 ? "curl" : f.sh75 ? "shadow" : "stand", r);   /* shadow: a hop's air tick that shows shadow-75 */ }
  else { char pic[96]; snprintf(pic, sizeof pic, "%s", v_pstr("regions.resident.picture")); word_focusRingFootprint("focus", S, "focus.targets.resident", pic, "", r); }
}
/* the ring on the focused target (the resident's is under the creature, drawn before it): a plate or a module lifted 2 px, a tile in its form, the name and the species word round. The box is the focus table's. */
static void build_ring(const char *cur) {
  if (!cur[0] || strcmp(cur, "resident") == 0 || spec_len("props", "overlay") >= 0 || anim_holding()) return;
  focus_target_t t[40]; int n = habitat_focus(t, 40), at = -1; for (int i = 0; i < n; i++) if (strcmp(t[i].id, cur) == 0) at = i;
  int box[4] = { 0, 0, 0, 0 }; char target[96];
  v_region("focus", LAYER_CHROME);
  if (strncmp(cur, "tile.", 5) == 0 || strncmp(cur, "room.", 5) == 0 || at < 0) return;   /* the panes' own ring (build_rooms and build_places' boxes) */
  box[0] = t[at].x; box[1] = t[at].y; box[2] = t[at].w; box[3] = t[at].h;
  if (strcmp(cur, "name") == 0) snprintf(target, sizeof target, "focus.targets.name");
  else if (strcmp(cur, "species") == 0) {   /* the line's text and guide mark as drawn: the word adds the chip's 4 px each side */
    int r[4] = { box[0], box[1], box[2], box[3] }; const char *text = v_pstr("regions.card.species.text"); char tx[96]; snprintf(tx, sizeof tx, "%s", text); const char *mark = v_pstr("regions.card.species.mark");
    int w = v_measure(tx, v_si(S, "regions.speciesLine.px", 16)); if (has(mark)) w += v_si(S, "regions.speciesLine.mark.gap", 4) + v_sk(S, "regions.speciesLine.mark.size", 0);
    box[0] = r[0]; box[1] = r[1] + v_fdiv(r[3] - 24, 2); box[2] = w; box[3] = 24; snprintf(target, sizeof target, "focus.targets.species");
  }
  else if (strncmp(cur, "plate.", 6) == 0) { box[1] -= v_si(S, "focus.targets.plate.lift", 2); snprintf(target, sizeof target, "focus.targets.plate"); }
  else { box[1] -= v_si(S, v_fmt("focus.targets.%s.lift", cur), 2); snprintf(target, sizeof target, "focus.targets.%s", cur); }
  if (box[2] > 0) word_focusRing("focus", S, target, box);
}

void habitat_words(void) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur());
  build_stage();
  if (v_pbool("regions.capsuleOnly", 0)) return;   /* the name screen after a hatch: her capsule (the namer draws it), no room, no residents, no strips */
  { anim_state_t t; char from[96] = ""; int level = 0;   /* a move (events.move): the near painting from the old room's, 16 levels over its 200 ms */
    if (v_pbool("motion", 1) && anim_get(ANIM_DITHER, "glass", &t) && t.from_id[0] && t.ms > 0) { snprintf(from, sizeof from, "%s", t.from_id); level = 16 * t.elapsed / t.ms; if (level > 16) level = 16; }
    word_livingWindow(S, "glass", "regions.bezel", "regions.glass", "colours.glass", v_pstr("regions.glass.picture"), 0, 0, from[0] ? from : NULL, level); }
  build_moving_shadow();
  build_ring_under(cur);
  build_resident(cur);
  build_greetHeart(cur);
  build_tag();
  build_card(); if (care_on()) build_care(); else { build_speciesLine(); build_story(); build_chapters(); build_stamp(); }
  build_chapterPlates(cur);
  build_modules(cur);
  { int rb[4], pb[4]; build_rooms(S, cur, rb); build_places(S, cur, pb);   /* the whole's two panes: the room chips and the eight places of the mibi's room */
    const int *fb = strncmp(cur, "room.", 5) == 0 ? rb : strncmp(cur, "tile.", 5) == 0 ? pb : NULL;   /* the ring on a chip or a place; none while a panel or the namer is open over it (its own ring) */
    if (fb && fb[2] > 0 && !anim_holding() && spec_len("props", "overlay") < 0) { v_region("focus", LAYER_CHROME); word_focusRing("focus", S, strncmp(cur, "room.", 5) == 0 ? "focus.targets.room" : "focus.targets.tile", fb); } }
  build_ring(cur);
}

/* a key on one mibi up close: ✓ ← and the room keys say an intent on the focused target; the pad moves the ring by habitat.json focus.graph (the host's selector `tile.shown` in focus.resolve) */
void habitat_key(int code) { screens_key_graph(code, S, "focus.graph", habitat_focus, "resident", &(screens_keys_t){ .resolve = 1 }); }
