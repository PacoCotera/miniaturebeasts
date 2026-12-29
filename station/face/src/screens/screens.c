#include "screens.h"
#include "../vocab/words.h"
#include "../vocab/vocab.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include "../anim/anim.h"
#include "../anim/hold.h"
#include "../layout/layout.h"
#include "moving.h"
#include "room.h"
#include <stdio.h>
#include <string.h>

/* The composition of a screen the face has no binding table for (frame.json notBuilt): the stage in colours.stageGround (Idle: the whole 1024x600 in notBuilt.colours.ground) and one line, centred. No picture, no target, no ring. */
static void not_built(void) {
  char c[24], s[V_STR];
  kit_stage("frame", "regions.stage.rect", v_scol("frame", "colours.stageGround"), "notBuilt.stage", "notBuilt.stage", NULL, NULL);
  if (spec_len("props", "frame.hold") >= 0) return;   /* a frame that holds draws the ring on clear ground: the line would run through it */
  spec_str("frame", "notBuilt.strings.line", s, sizeof s);
  int px = spec_int("frame", "notBuilt.regions.line.px", 20);
  spec_str("frame", "notBuilt.colours.line", c, sizeof c);
  { int cx = spec_int("frame", "notBuilt.regions.line.centre", 512), top = spec_int("frame", "notBuilt.regions.line.capTop", 288), w = v_measure(s, px); int b[4] = { cx - w / 2, top, w, px }; word_setRest(b); }   /* no ring: a phone's window rests on the line (its drawn width, as an empty room's message) */
  v_region("notBuilt.line", LAYER_TYPE); v_line_at("notBuilt.line", s, spec_int("frame", "notBuilt.regions.line.centre", 512), spec_int("frame", "notBuilt.regions.line.capTop", 288), V_ANCHOR_CAP, px, c, V_ALIGN_CENTRE);
}
/* Idle's line (frame.json idle, the frame's binding table: a composition, not a word): the strip (`ground`, a 1 px `void` rule on its top row) and the one line in `mist`, centred on x 512 with its middle on y 584, 16 px; the line is props.frame.idle.line,
   and none (an empty string) sets no type: the strip and its rule stay. */
static void build_idleLine(void) {
  char ground[24], rule[24], line[24]; int s[4], l[4];
  spec_str("frame", "idle.colours.strip", ground, sizeof ground); spec_str("frame", "idle.colours.rule", rule, sizeof rule); spec_str("frame", "idle.colours.line", line, sizeof line);
  if (!v_spec_rect("frame", "idle.regions.strip.rect", s) || !v_spec_rect("frame", "idle.regions.line.rect", l)) return;
  v_region("idle.strip", LAYER_CHROME); v_rect("idle.strip", s[0], s[1], s[2], s[3], ground); kit_hairline("idle.strip.rule", s[0], s[1], s[2], rule, 0, NULL);
  const char *text = v_pstr("frame.idle.line"); int px = spec_int("frame", "idle.regions.line.px", 16);
  if (*text) { v_region("idle.line", LAYER_TYPE); v_line_at("idle.line", text, spec_int("props", "windowW", spec_bool("props", "narrow", 0) ? 530 : 0) > 0 ? spec_int("props", "windowW", 530) / 2 : spec_int("frame", "idle.regions.line.centre", 512), spec_int("frame", "idle.regions.line.middle", 584), V_ANCHOR_MID, px, line, V_ALIGN_CENTRE); }
}
static int is_not_built(void) { char st[24]; spec_str("props", "state", st, sizeof st); return strcmp(st, "notBuilt") == 0; }
/* Which screens the face draws with words. */
static void frame_words(void) {
  hold_arm(spec_len("props", "frame.hold") >= 0 && !spec_bool("props", "idle", 0));   /* the frame carries a hold: the face keeps ✓ down for the ring (anim/hold.c) */
  if (spec_bool("props", "idle", 0)) return;                 /* Idle is the whole 1024x600: no top bar, no bottom line, no plate */
  if (spec_len("props", "frame.top") >= 0) word_topBar();
  line_hits_clear();
  if (spec_len("props", "frame.line") >= 0) { word_bottomLine(); word_touchAreas(); }
  else if (spec_len("props", "frame.touch") >= 0) word_touchLine();
  if (spec_len("props", "frame.plate") >= 0) word_messagePlate();
  if (spec_len("props", "frame.hold") >= 0) word_holdRing();
  if (spec_len("props", "frame.answer.keys") >= 0) word_answer();
}
/* The screen change (180 ms): a Bayer dither of `void` laid over the stage and cleared in 16 levels, whole pixels, no opacity (§2.7). Level L = 16 - floor(16 t / ms); a pixel is covered where BAYER[(y & 3) * 4 + (x & 3)] < L. */
static void stage_dither(void) {
  static const int BAYER[16] = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 };
  anim_state_t t; if (!anim_get(ANIM_DITHER, "stage", &t)) return;
  int level = t.to > t.from ? t.from + ((t.to - t.from) * t.elapsed) / t.ms : 16 - (16 * t.elapsed) / t.ms, r[4];   /* from < to: the dither closes over the stage (Home's rest to Idle) */ if (level <= 0) return;
  { char sc[32]; spec_str("props", "screen", sc, sizeof sc);   /* Home has no bottom line: its stage runs to the foot of the screen, and so does the dither (home.json regions.stage) */
    if (!(strcmp(sc, "home") == 0 && spec_has("home") && v_spec_rect("home", "regions.stage.rect", r)) && !v_spec_rect("frame", "regions.stage.rect", r)) return; }
  if (level > 16) level = 16;
  char ops[400]; int n = snprintf(ops, sizeof ops, "[[\"lattice\",0,0,%d,%d,4,[", r[2], r[3]);
  for (int k = 0, first = 1; k < 16; k++) if (BAYER[k] < level) { n += snprintf(ops + n, sizeof ops - (size_t)n, "%s[%d,%d]", first ? "" : ",", k % 4, k / 4); first = 0; }
  snprintf(ops + n, sizeof ops - (size_t)n, "],\"void\"]]");
  v_region("stage", LAYER_ART); v_composed("stage.dither", r[0], r[1], r[2], r[3], ops);
}
/* a target's ring shape (fix 14): "oval", "footprint", "tab", { "rect": r >= 0 [, "chip": n >= 0] }, { "circle": "box" } or { "circle": { "centre": [x, y], "r": r > 0 } }, and nothing else;
   its `ground`, when present, is "default" (the paper ground is retired); the old `ring` key is refused */
static int vet_ring(const char *screen, const char *name, char *err, int cap) {
  char R[96], C[112], Q[128], why[80] = "";
  snprintf(Q, sizeof Q, "targets.%s.ring", name); if (spec_raw(screen, Q, NULL)) { snprintf(err, (size_t)cap, "spec %s: targets.%s: `ring` is replaced by `shape`", screen, name); return -1; }
  snprintf(Q, sizeof Q, "targets.%s.ground", name); if (spec_raw(screen, Q, NULL)) { char g[12]; spec_str(screen, Q, g, sizeof g); if (strcmp(g, "default")) { snprintf(err, (size_t)cap, "spec %s: %s: the paper ground is retired (specs/station-library-spec.md)", screen, Q); return -1; } }
  snprintf(R, sizeof R, "targets.%s.shape", name); int rl; const char *raw = spec_raw(screen, R, &rl); if (!raw) return 0;
  if (raw[0] == '"') { char f[16]; spec_str(screen, R, f, sizeof f); if (strcmp(f, "oval") && strcmp(f, "footprint") && strcmp(f, "tab")) snprintf(why, sizeof why, "%.30s is not a ring shape", f); }
  else if (raw[0] == '{') {
    char k[16], d[2]; int n = spec_len(screen, R);
    if (n >= 1 && spec_member(screen, R, 0, k, sizeof k, d, sizeof d) && !strcmp(k, "rect")) {
      snprintf(Q, sizeof Q, "%s.rect", R); char k1[16];
      if (spec_int(screen, Q, -1) < 0) snprintf(why, sizeof why, "rect is a radius of 0 or more");
      else if (n == 2) { if (!spec_member(screen, R, 1, k1, sizeof k1, d, sizeof d) || strcmp(k1, "chip")) snprintf(why, sizeof why, "a rect shape has rect and chip"); else { snprintf(Q, sizeof Q, "%s.chip", R); if (spec_int(screen, Q, -1) < 0) snprintf(why, sizeof why, "chip is 0 or more"); } }
      else if (n != 1) snprintf(why, sizeof why, "a rect shape has rect and chip");
    } else if (n == 1 && spec_member(screen, R, 0, k, sizeof k, d, sizeof d) && !strcmp(k, "circle")) {
      snprintf(C, sizeof C, "%s.circle", R); const char *cr = spec_raw(screen, C, NULL);
      if (cr && cr[0] == '"') { char b[8]; spec_str(screen, C, b, sizeof b); if (strcmp(b, "box")) snprintf(why, sizeof why, "circle is \"box\" or an object"); }
      else if (cr && cr[0] == '{') {
        char c[120]; snprintf(Q, sizeof Q, "%s.r", C); snprintf(c, sizeof c, "%s.centre", C);
        if (spec_len(screen, C) != 2 || spec_int(screen, Q, 0) <= 0) snprintf(why, sizeof why, "a circle is { centre, r } with r above 0"); else if (spec_len(screen, c) != 2) snprintf(why, sizeof why, "circle.centre is [x, y]");
      } else snprintf(why, sizeof why, "circle is \"box\" or an object");
    } else snprintf(why, sizeof why, "an object shape is rect or circle");
  } else snprintf(why, sizeof why, "a shape is a name, rect or circle");
  if (*why) { snprintf(err, (size_t)cap, "spec %s: %s: %s", screen, R, why); return -1; }
  return 0;
}
int screens_overlay_known(const char *id) { return strcmp(id, "namer") == 0 || strcmp(id, "placer") == 0 || strcmp(id, "hatchcard") == 0 || strcmp(id, "panel") == 0; }
int screens_vet_spec(const char *screen, char *err, int cap) {
  if (strcmp(screen, "rooms") == 0) return room_load(err, cap);   /* the rooms (the rooms design, R3): guards 1 to 3 and 6 again, refused with the reason */
  if (strcmp(screen, "moving") == 0) return moving_load(err, cap);   /* the moving sets: checked whole, refused with the reason */
  { char kind[16]; if (spec_str(screen, "kind", kind, sizeof kind) > 0 && strcmp(kind, "overlay") == 0 && spec_len(screen, "over") <= 0) { snprintf(err, (size_t)cap, "spec %s: an overlay lists the screens it opens over (over)", screen); return -1; } }
  for (int i = 0, n = spec_len(screen, "targets"); i < n; i++) { char key[48], dummy[2]; if (spec_member(screen, "targets", i, key, sizeof key, dummy, sizeof dummy) && vet_ring(screen, key, err, cap) < 0) return -1; }
  /* a focus graph that cannot be walked is refused at load, with the parser's reason (§2.6.1): focus.graph when the spec has one, else (a spec with states) every focus.<state> */
  { char b[160]; int gl; const char *g = spec_raw(screen, "focus.graph", &gl), *fo = spec_raw(screen, "focus", NULL);
    if (g) { char why[160]; focus_graph_t *fg = focus_graph_parse(g, gl, why, sizeof why); if (!fg) { snprintf(err, (size_t)cap, "spec %s: focus.graph: %s", screen, why); return -1; } focus_graph_free(fg); }
    else if (fo && spec_len(screen, "states") > 0 && spec_len(screen, "focus") > 0)   /* a spec with states: each state's graph, Compare's too */
      for (int i = 0, n = spec_len(screen, "focus"); i < n; i++) {
        char key[48], dummy[2]; if (!spec_member(screen, "focus", i, key, sizeof key, dummy, sizeof dummy)) continue;
        snprintf(b, sizeof b, "focus.%s", key); int sl; const char *sg = spec_raw(screen, b, &sl); if (!sg || sg[0] != '{') continue;
        { char gp[176]; int gl; snprintf(gp, sizeof gp, "focus.%s.graph", key); const char *own = spec_raw(screen, gp, &gl); if (own && own[0] == '{') { sg = own; sl = gl; snprintf(b, sizeof b, "focus.%.140s.graph", key); } }   /* a state that keeps its graph beside its targets (Create, Incubator): that graph */
        char why[160]; focus_graph_t *fg = focus_graph_parse(sg, sl, why, sizeof why); if (!fg) { snprintf(err, (size_t)cap, "spec %s: %s: %s", screen, b, why); return -1; } focus_graph_free(fg);
      } }
  { static const char *const LEVELS[] = { "l1.focus.graph", "l2.focus.sheet", "l2.focus.lit" };   /* a spec whose screen has levels (the Library): each level's own graph is vetted too */
    for (int i = 0; i < 3; i++) { int gl; const char *sg = spec_raw(screen, LEVELS[i], &gl);
      if (sg) { char why[160]; focus_graph_t *fg = focus_graph_parse(sg, gl, why, sizeof why); if (!fg) { snprintf(err, (size_t)cap, "spec %s: %s: %s", screen, LEVELS[i], why); return -1; } focus_graph_free(fg); } } }
  for (int i = 0, n = spec_len(screen, "regions"); i < n; i++) {
    char key[48], base[96], p[160], dummy[2]; if (!spec_member(screen, "regions", i, key, sizeof key, dummy, sizeof dummy)) continue;
    snprintf(base, sizeof base, "regions.%s.forms", key);   /* a list's forms (listPitch): a form with no upTo, two with one upTo or a grid shorter than its upTo is refused at load */
    snprintf(p, sizeof p, "regions.%s.layout", key); int lp = 0; for (int j = 0, nl = spec_len(screen, p); j < nl; j++) { char q[200], w[24]; snprintf(q, sizeof q, "%s.%d", p, j); if (spec_str(screen, q, w, sizeof w) > 0 && strcmp(w, "listPitch") == 0) lp = 1; }
    if (lp && spec_len(screen, base) > 0) { snprintf(p, sizeof p, "regions.%s", key); if (layout_list_form(screen, p, 0, NULL, 0) < 0) { snprintf(err, (size_t)cap, "spec %s: %s.forms: a form with no upTo, two forms with one upTo or a grid shorter than its upTo", screen, p); return -1; } }
    snprintf(base, sizeof base, "regions.%s.name.plate", key); if (spec_len(screen, base) < 0) continue;
    char series[48]; snprintf(p, sizeof p, "%s.series", base);
    if (spec_str(screen, p, series, sizeof series) <= 0) { snprintf(err, (size_t)cap, "spec %s: the name plate of %s has no series", screen, key); return -1; }
    snprintf(p, sizeof p, "%s.round", base); int round = spec_int(screen, p, 0); snprintf(p, sizeof p, "%s.min", base); int mn = spec_int(screen, p, 0); snprintf(p, sizeof p, "%s.max", base); int mx = spec_int(screen, p, 0);
    if (round <= 0 || mn <= 0 || mx < mn || mn % round || mx % round) { snprintf(err, (size_t)cap, "spec %s: the name plate of %s has min %d and max %d, which are not multiples of round %d", screen, key, mn, mx, round); return -1; }
  }
  return 0;
}
/* the Hatch now | Wait panel is open over the Incubator: the Incubator's own words are not drawn; the panel composes both looks itself */
static int hatchnow_open(void) { char id[24], form[16]; if (spec_len("props", "overlay") < 0) return 0; spec_str("props", "overlay.id", id, sizeof id); spec_str("props", "overlay.form", form, sizeof form); return strcmp(id, "panel") == 0 && strcmp(form, "hatchnow") == 0; }
static void draw(void) {
  prim_begin(); v_set_focal(NULL); word_ringSceneBegin();
  { char screen[32]; spec_str("props", "screen", screen, sizeof screen); /* a screen draws its words when the props carry its regions */
    if (strcmp(screen, "habitat") != 0 || spec_bool("props", "idle", 0)) habitat_hidden();   /* one mibi up close's own tick starts again from its first frame when it shows again */
    if (strcmp(screen, "library") != 0 || spec_bool("props", "idle", 0)) library_hidden();   /* the Library's glints: their clock starts again when Level 1 shows again */
    if (spec_bool("props", "idle", 0) && spec_len("props", "regions") >= 0) idle_words();
    else if (strcmp(screen, "pods") == 0 && spec_has("pods") && spec_len("props", "regions") >= 0) pods_words();
    else if (strcmp(screen, "home") == 0 && spec_has("home") && spec_len("props", "regions") >= 0) home_words();   /* Home has a living window: its walk lives while Home shows (home_hidden runs when another screen does) */
    else if (strcmp(screen, "vivarium") == 0 && spec_has("vivarium") && spec_len("props", "regions") >= 0) vivarium_words();
    else if (strcmp(screen, "habitat") == 0 && spec_has("habitat") && spec_len("props", "regions") >= 0) { home_hidden(); habitat_words(); }
    else if (strcmp(screen, "library") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) { home_hidden(); library_words(); }
    else if (strcmp(screen, "library.species") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) { home_hidden(); library_species_words(); }
    else if (strcmp(screen, "library.family") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) { home_hidden(); library_family_words(); }
    else if (strcmp(screen, "bench") == 0 && spec_has("bench") && spec_len("props", "regions") >= 0) { home_hidden(); bench_words(); }
    else if (strcmp(screen, "map") == 0 && spec_has("map") && spec_len("props", "regions") >= 0) { home_hidden(); map_words(); }
    else if (strcmp(screen, "sitting") == 0 && spec_has("sitting") && spec_len("props", "regions") >= 0) { home_hidden(); sitting_words(); }
    else if (strcmp(screen, "settings") == 0 && spec_has("settings") && spec_len("props", "regions") >= 0) { home_hidden(); settings_words(); }
    else if (strcmp(screen, "crate") == 0 && spec_has("crate") && spec_len("props", "regions") >= 0) { home_hidden(); crate_words(); }
    else if (strcmp(screen, "incubator") == 0 && spec_has("incubator") && spec_len("props", "regions") >= 0) { home_hidden(); if (!hatchnow_open()) incubator_words(); }
    else home_hidden(); }   /* a screen other than Home: its walk starts again from the seeds when it shows */
  if (spec_bool("props", "idle", 0)) { if (spec_len("props", "regions") >= 0) build_idleLine(); }   /* Idle: the living window above, its line last */
  else if (is_not_built()) not_built();
  if (spec_len("props", "overlay") >= 0) { char id[24]; spec_str("props", "overlay.id", id, sizeof id); if (strcmp(id, "namer") == 0 && spec_has("namer")) namer_words(); else if (strcmp(id, "placer") == 0 && spec_has("placer")) placer_words(); else if (strcmp(id, "hatchcard") == 0 && spec_has("hatchcard")) hatchcard_words(); else if (strcmp(id, "panel") == 0 && spec_has("panel")) panel_words(); }   /* an overlay: after the screen's words, before the frame's (the plate stands over it): order, not a layer */
  frame_words();
  stage_dither();
  prim_end();
  wire_changed();
}
void screens_redraw(void) { if (spec_has("props") && spec_has("frame")) draw(); }
int screens_props(const char *json, int len) {
  if (spec_load("props", json, (size_t)len) < 0) { wire_error(spec_error()); return -1; }
  if (!spec_has("frame")) { wire_error("props: the frame spec has not been sent"); return -1; }
  v_focus_set(NULL);   /* the props carry the truth of the focus */
  { char scr[32]; spec_str("props", "screen", scr, sizeof scr); spec_variant("home", spec_bool("props", "narrow", 0) && strcmp(scr, "home") == 0 && !spec_bool("props", "idle", 0) ? "narrow" : ""); }   /* the host's upright phone window (530 lp wide): Home reads its narrow variant (home.json "narrow") */
  draw();
  return 0;
}

/* ---- keys ---- */
static const char *room_verb(int code) { return code == 2 ? "room:home" : code == 114 ? "room:research" : code == 108 ? "room:library" : code == 98 ? "room:habitat" : NULL; }
static const char *key_verb(int code, int back) { return code == 10 ? "confirm" : code == 27 && back ? "back" : room_verb(code); }   /* ✓ ← and the room keys: the verbs said on the focused target */
static int key_dir(int code) { return code == 17 ? FOCUS_UP : code == 18 ? FOCUS_DOWN : code == 20 ? FOCUS_LEFT : code == 19 ? FOCUS_RIGHT : -1; }
/* The top bar's one stop, the cog (frame.json regions.settings). Props frame.top.focus is "settings" while the ring is on it.
   The bar is on the screen when the props carry frame.top, and not under an overlay. */
static int bar_shown(void) { return spec_len("props", "frame.top") >= 0 && spec_len("props", "overlay") < 0; }
static int bar_focused(void) {
  char f[16];
  return bar_shown() && spec_str("props", "frame.top.focus", f, sizeof f) > 0 && !strcmp(f, "settings");
}
static int g_bar_nudge;   /* ◀ ▶ on the cog: the ring moves 4 px toward the key until the next key (frame.c reads it) */
int screens_bar_nudge(void) { return g_bar_nudge; }
static void bar_key(int code) {
  int was = g_bar_nudge; g_bar_nudge = 0;
  const char *rv = room_verb(code);
  if (code == 10) screens_say("intent", "frame", "settings");
  else if (code == 18 || code == 27 || code == 9) screens_say("intent", "frame", "bar:leave");
  else if (code == 20 || code == 19) { g_bar_nudge = code == 20 ? -1 : 1; screens_redraw(); return; }
  else if (rv) screens_say("intent", "frame", rv);
  if (was) screens_redraw();
}
/* Tab (the play page): onto the cog from anywhere the bar shows, with the focus it leaves; the same key on the cog leaves (bar_key) */
static void bar_tab(void) {
  char cur[48];
  if (!bar_shown()) return;
  snprintf(cur, sizeof cur, "%s", v_focus_cur());
  screens_say("intent", cur[0] ? cur : "screen", "bar:enter");
}
/* a finger on the cog opens Settings at once, no focus step; 1 when the finger was on it */
static int bar_tap(int x, int y) {
  int r[4];
  if (!bar_shown()) return 0;
  v_srect("frame", "regions.settings.rect", r);
  if (x < r[0] || y < r[1] || x >= r[0] + r[2] || y >= r[1] + r[3]) return 0;
  screens_say("intent", "frame", "settings");
  return 1;
}
static int g_line_tap;   /* a ✓ a finger said on the line's word: the host reads it as `tap:line` (the two-tap spend) */
void screens_say(const char *kind, const char *target, const char *verb) {
  if (g_line_tap && verb && strcmp(verb, "confirm") == 0) verb = "tap:line";
  char screen[32], b[300]; if (spec_len("props", "overlay") >= 0) spec_str("props", "overlay.id", screen, sizeof screen); else spec_str("props", "screen", screen, sizeof screen);   /* while an overlay is open the intent is its own */
  if (verb) snprintf(b, sizeof b, "{\"t\":\"intent\",\"seq\":%u,\"screen\":\"%s\",\"target\":\"%s\",\"verb\":\"%s\"}", wire_props_seq(), screen, target, verb);
  else snprintf(b, sizeof b, "{\"t\":\"%s\",\"seq\":%u,\"screen\":\"%s\",\"target\":\"%s\"}", kind, wire_props_seq(), screen, target);
  wire_emit(b);
}
void screens_key(int code) {
  { char st[48]; int room = room_verb(code) != NULL;   /* the dock arrival's show (target "show") is cut by any key but a room key (which is Later, then acts: the host's) */
    if ((code == 10 || (!room && anim_skippable(st, sizeof st) && strcmp(st, "show") == 0)) && anim_skippable(st, sizeof st)) { anim_skip(); screens_say("intent", st, "skip"); screens_redraw(); return; } }   /* ✓ in a skippable hold (§2.1): the event cuts to its end, says done, and ✓ is said as `skip` on its target; nothing else takes ✓ in a hold */
  if (anim_holding()) {   /* an event holds input: no key is acted on but a room key, which is said on the current focus target (or the screen); the host keeps the last one and dispatches it when the hold ends (§2.1) */
    char sc[32]; spec_str("props", "screen", sc, sizeof sc); const char *rv = room_verb(code);
    if (rv) { char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur()); screens_say("intent", cur[0] ? cur : strcmp(sc, "home") == 0 ? "room" : "screen", rv); }
    return;
  }
  anim_cut();   /* a press ends the events that carry `cut` (they say done on this frame), and then acts itself */
  char screen[32]; spec_str("props", "screen", screen, sizeof screen);
  if (spec_bool("props", "idle", 0)) { screens_say("intent", "idle", "wake"); return; }   /* the first press on Idle wakes and does nothing else */
  if (spec_len("props", "overlay") >= 0) { char oid[24]; spec_str("props", "overlay.id", oid, sizeof oid); if (strcmp(oid, "panel") == 0 && spec_has("panel")) { panel_key(code); return; } if (strcmp(oid, "placer") == 0 && spec_has("placer")) { placer_key(code); return; } if (strcmp(oid, "hatchcard") == 0 && spec_has("hatchcard")) { hatchcard_key(code); return; } if (spec_has("namer")) { namer_key(code); return; } }   /* an overlay open: its graph is the only one and the screen beneath takes no key */
  if (bar_focused()) { bar_key(code); return; }   /* the ring is on the bar's cog */
  if (code == 9) { bar_tab(); return; }
  if (is_not_built()) {   /* no targets, no ring: a room key opens its room; ← goes to the parent when the bottom line names one; the rest does nothing */
    const char *v = room_verb(code); char b[64];
    if (!v && code == 27 && spec_str("props", "frame.line.back", b, sizeof b) > 0) v = "back";
    if (v) screens_say("intent", "screen", v);
    return;
  }
  if (strcmp(screen, "home") == 0 && spec_has("home") && spec_len("props", "regions") >= 0) { home_key(code); return; }
  if (strcmp(screen, "vivarium") == 0 && spec_has("vivarium") && spec_len("props", "regions") >= 0) { vivarium_key(code); return; }
  if (strcmp(screen, "habitat") == 0 && spec_has("habitat") && spec_len("props", "regions") >= 0) { habitat_key(code); return; }
  if (strcmp(screen, "library") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) { library_key(code); return; }
  if (strcmp(screen, "library.species") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) { library_species_key(code); return; }
  if (strcmp(screen, "library.family") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) { library_family_key(code); return; }
  if (strcmp(screen, "bench") == 0 && spec_has("bench") && spec_len("props", "regions") >= 0) { bench_key(code); return; }
  if (strcmp(screen, "map") == 0 && spec_has("map") && spec_len("props", "regions") >= 0) { map_key(code); return; }
  if (strcmp(screen, "sitting") == 0 && spec_has("sitting") && spec_len("props", "regions") >= 0) { sitting_key(code); return; }
  if (strcmp(screen, "settings") == 0 && spec_has("settings") && spec_len("props", "regions") >= 0) { settings_key(code); return; }
  if (strcmp(screen, "crate") == 0 && spec_has("crate") && spec_len("props", "regions") >= 0) { crate_key(code); return; }
  if (strcmp(screen, "incubator") == 0 && spec_has("incubator") && spec_len("props", "regions") >= 0) { incubator_key(code); return; }
  if (strcmp(screen, "pods") != 0 || spec_len("props", "regions") < 0 || !spec_has("pods")) return;
  screens_keys_t o = { 0 }; o.resolve = 1; o.steps = 1; char path[48]; snprintf(path, sizeof path, "focus.%s", v_pstr("state"));
  screens_key_graph(code, "pods", path, pods_focus, NULL, &o);
}
void focus_fill(focus_target_t *t, const char *path, int i, const int box[4]) {
  memset(t, 0, sizeof *t);
  snprintf(t->id, sizeof t->id, "%s", v_pstr(v_fmt("%s.%d.id", path, i))); snprintf(t->group, sizeof t->group, "%s", v_pstr(v_fmt("%s.%d.group", path, i)));
  t->enabled = v_pbool(v_fmt("%s.%d.enabled", path, i), 1); t->index = v_pint(v_fmt("%s.%d.index", path, i), i);
  if (box) { t->x = box[0]; t->y = box[1]; t->w = box[2]; t->h = box[3]; }
}
void screens_key_graph(int code, const char *spec, const char *graph_path, screens_focus_fn focus_fn, const char *default_cur, const screens_keys_t *opts) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur_at(opts->cur_path ? opts->cur_path : "focus.cur")); if (!cur[0] && default_cur) snprintf(cur, sizeof cur, "%s", default_cur);
  const char *verb = key_verb(code, !opts->no_back);
  if (verb) { screens_say("intent", cur, verb); return; }
  int dir = key_dir(code); if (dir < 0 || !graph_path || !focus_fn) return;
  focus_target_t t[FOCUS_TARGETS]; int n = focus_fn(t, FOCUS_TARGETS); if (n <= 0) return;
  int glen; const char *graph = spec_raw(spec, graph_path, &glen); char err[200];
  focus_graph_t *g = graph ? focus_graph_parse(graph, glen, err, sizeof err) : NULL; if (!g) return;
  focus_resolve_t r[16]; int nr = 0;
  if (opts->own) nr = opts->own(t, n, cur, r, 8);
  if (opts->resolve) for (int i = 0, m = spec_len("props", "focus.resolve"); i < m && nr < 16; i++) { if (spec_member("props", "focus.resolve", i, r[nr].sel, sizeof r[nr].sel, r[nr].id, sizeof r[nr].id)) nr++; }
  int roomAt[4]; if (opts->room_at) v_srect(spec, opts->room_at, roomAt);
  char to[48]; int step = focus_move(g, t, n, cur, dir, r, nr, opts->room_at ? roomAt : NULL, to, sizeof to); focus_graph_free(g);
  if (!step && dir == FOCUS_UP && !strcmp(to, cur) && !opts->no_bar && bar_shown()) {   /* stuck on ▲ at a screen's top: up onto the cog */
    screens_say("intent", cur, "bar:enter"); return;
  }
  if (step) { if (opts->steps) screens_say("intent", cur, dir == FOCUS_UP ? "step:up" : dir == FOCUS_DOWN ? "step:down" : dir == FOCUS_LEFT ? "step:left" : "step:right"); return; }
  if (opts->stuck) *opts->stuck = strcmp(to, cur) == 0 ? dir + 1 : 0;
  if (strcmp(to, cur) == 0) return;
  v_focus_set(to); screens_redraw(); screens_say("focus", to, NULL);   /* the ring moves on the frame of the key: the words are drawn again at once */
}
/* The target under a finger at (x, y), from the boxes a screen's keys walk (`fn`). A box holding the point wins, the smallest first (`figure` names a figure drawn
   above a target's feet, the Vivarium's mibis); else, when `min` is set, each box is taken at least `min` px wide and tall about its centre and the target whose
   centre is nearest wins (a line of words is drawn thinner than a finger). `ok` limits the ids a finger presses. Returns 1 and copies the id, or 0. */
static int box_has(const int r[4], int x, int y) { return x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]; }
int screens_hit(screens_focus_fn fn, int x, int y, int min, tap_ok_fn ok, tap_figure_fn figure, char *id, int cap) {
  focus_target_t t[FOCUS_TARGETS]; int n = fn(t, FOCUS_TARGETS), hit = -1, near = -1; long best = 0, d2best = 0;
  for (int i = 0; i < n; i++) {
    if (!t[i].enabled || (ok && !ok(t[i].id))) continue;
    int own[4] = { t[i].x, t[i].y, t[i].w, t[i].h }, fig[4], has_box = own[2] > 0 && own[3] > 0, in = has_box && box_has(own, x, y); long area = (long)own[2] * own[3];
    if (!in && figure && figure(t[i].id, fig) && box_has(fig, x, y)) { in = 1; area = (long)fig[2] * fig[3]; }
    if (in && (hit < 0 || area < best)) { hit = i; best = area; }
    if (min > 0 && has_box) {
      int w = own[2] < min ? min : own[2], h = own[3] < min ? min : own[3], cx = own[0] + own[2] / 2, cy = own[1] + own[3] / 2, grown[4] = { cx - w / 2, cy - h / 2, w, h };
      long d2 = (long)(x - cx) * (x - cx) + (long)(y - cy) * (y - cy);
      if (box_has(grown, x, y) && (near < 0 || d2 < d2best)) { near = i; d2best = d2; }
    }
  }
  if (hit < 0) hit = near;
  if (hit < 0) return 0;
  snprintf(id, (size_t)cap, "%s", t[hit].id); return 1;
}
/* A finger on target `id`: the ring goes there first (a `focus`), then ✓ is said on it as `tap:first` when the ring had to move and `tap` when it was already
   there (the host's two-tap spend reads the difference). */
void screens_tap_on(const char *cur_path, const char *id) {
  char cur[48]; snprintf(cur, sizeof cur, "%s", v_focus_cur_at(cur_path)); int first = strcmp(cur, id) != 0;
  if (first) { v_focus_set(id); screens_redraw(); screens_say("focus", id, NULL); }
  screens_say("intent", id, first ? "tap:first" : "tap");
}
void screens_tap_target(screens_focus_fn fn, const char *cur_path, int min, tap_ok_fn ok, tap_figure_fn figure, int x, int y) {
  char id[48]; if (screens_hit(fn, x, y, min, ok, figure, id, sizeof id)) screens_tap_on(cur_path, id);
}
/* up close, a finger presses her name, the kind and family lines, the chapter marks, the four modules (Companion, Portrait, Pair, Wild) and the rooms' chips (✓ on each); her body and the strip are not touched */
static int habitat_touch(const char *id) {
  return strcmp(id, "name") == 0 || strcmp(id, "species") == 0 || strcmp(id, "family") == 0 || strncmp(id, "plate.", 6) == 0 || strcmp(id, "door") == 0 || strcmp(id, "portrait") == 0 || strcmp(id, "cross") == 0 || strcmp(id, "wild") == 0 || (strncmp(id, "room.", 5) == 0 && strcmp(id, "room.new") != 0);
}
/* the Library's board: a finger presses the faces of the people (✓ See the family), never a trait's row */
static int family_touch(const char *id) { return strncmp(id, "family.", 7) == 0; }
/* the Sitting's cards: a finger on a card the ring is not on only moves the ring (`focus`); a finger on the ringed card is ✓ (`tap`) */
static void sitting_tap(int x, int y) {
  char id[48]; if (!screens_hit(sitting_focus, x, y, TAP_MIN, NULL, NULL, id, sizeof id)) return;
  if (strcmp(v_focus_cur_at("focus.cur"), id) == 0) { screens_say("intent", id, "tap"); return; }
  v_focus_set(id); screens_redraw(); screens_say("focus", id, NULL);
}
void screens_tap(int x, int y) {
  if (anim_holding()) return;
  anim_cut();
  char screen[32]; spec_str("props", "screen", screen, sizeof screen);
  if (spec_bool("props", "idle", 0)) { screens_say("intent", "idle", "wake"); return; }   /* any touch on Idle wakes and does nothing else */
  int code = line_hit(x, y);   /* a word of the bottom line: a finger acts as its key (✓, a colour key, ←) */
  if (code) { g_line_tap = code == 10; screens_key(code); g_line_tap = 0; return; }
  if (bar_tap(x, y)) return;
  if (is_not_built()) return;
  if (spec_len("props", "overlay") >= 0) {   /* an overlay's own targets (the same test order as its keys): the namer's keys, her in the hatch card */
    char oid[24]; spec_str("props", "overlay.id", oid, sizeof oid);
    if (strcmp(oid, "hatchcard") == 0 && spec_has("hatchcard")) hatchcard_tap(x, y);
    else if (strcmp(oid, "panel") == 0 && spec_has("panel")) screens_tap_target(panel_focus, "overlay.focus.cur", TAP_MIN, NULL, NULL, x, y);
    else if (strcmp(oid, "placer") == 0 && spec_has("placer")) screens_tap_target(placer_focus, "overlay.focus.cur", TAP_MIN, NULL, NULL, x, y);
    else if (spec_has("namer")) screens_tap_target(namer_focus, "overlay.focus.cur", TAP_MIN, NULL, NULL, x, y);
    return;
  }
  const char *area = area_hit(x, y, 0);   /* a box the page named (the Nursery's capsules, rows, chip; a pod's buttons): the host acts */
  if (area) { screens_say("intent", area, "tap"); return; }
  if (strcmp(screen, "vivarium") == 0 && spec_has("vivarium") && spec_len("props", "regions") >= 0) vivarium_tap(x, y);
  else if (strcmp(screen, "habitat") == 0 && spec_has("habitat") && spec_len("props", "regions") >= 0)
    screens_tap_target(habitat_focus, "focus.cur", TAP_MIN, habitat_touch, NULL, x, y);
  else if (strcmp(screen, "library") == 0 && spec_has("library") && spec_len("props", "regions") >= 0)
    screens_tap_target(library_focus, "focus.cur", TAP_MIN, NULL, NULL, x, y);   /* a kind: the ring moves, ✓ opens it */
  else if (strcmp(screen, "library.species") == 0 && spec_has("library") && spec_len("props", "regions") >= 0) {
    char st[16]; spec_str("props", "state", st, sizeof st);   /* the board's rows are 27 px apart: a finger presses the chapter names (page areas) and the faces of the people; an opened chapter's bars read only */
    if (strcmp(st, "open") != 0) screens_tap_target(species_focus, "focus.cur", TAP_MIN, family_touch, NULL, x, y);
  }
  else if (strcmp(screen, "crate") == 0 && spec_has("crate") && spec_len("props", "regions") >= 0)
    crate_tap(x, y);   /* a finger on the stage is ✓ */
  else if (strcmp(screen, "settings") == 0 && spec_has("settings") && spec_len("props", "regions") >= 0)
    settings_tap(x, y);   /* a row: the ring moves, ✓ does what it does there */
  else if (strcmp(screen, "sitting") == 0 && spec_has("sitting") && spec_len("props", "regions") >= 0)
    sitting_tap(x, y);   /* a pose or place card: the ring moves there and nothing is picked; a tap on the ringed card is ✓ */
  else if (strcmp(screen, "library.family") == 0 && spec_has("library") && spec_len("props", "regions") >= 0)
    screens_tap_target(family_focus, "focus.cur", TAP_MIN, NULL, NULL, x, y);   /* a mibi of the tree: the ring moves, ✓ does what it does there */
}
/* A finger dragging from (x, y), `dy` px down and `dx` px right since the touch began (gesture `gesture`): on a scroll area it is said as
   `scroll:<gesture>:<dy>:<dx>`; elsewhere it presses nothing. */
void screens_drag(int x, int y, int gesture, int dy, int dx) {
  if (anim_holding() || spec_bool("props", "idle", 0) || spec_len("props", "overlay") >= 0 || is_not_built()) return;
  const char *area = area_hit(x, y, 1); if (!area) return;
  char verb[48]; snprintf(verb, sizeof verb, "scroll:%d:%d:%d", gesture, dy, dx);
  screens_say("intent", area, verb);
}
int screens_tick(uint32_t now) { return spec_has("props") && spec_has("frame") && (home_tick(now) || habitat_tick(now) || incubator_tick(now) || library_l1_tick(now)); }
