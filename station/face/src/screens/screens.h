/* The screens' binding tables: for the screen the props name, which words draw which regions, in draw order. */
#ifndef SCREENS_H
#define SCREENS_H
#include <stdint.h>
#include "../focus/focus.h"
/* The loader's refusals for a spec that names words (§2.3): a name plate without its series, or whose min or max is not a multiple of round. Returns 0, or -1 with the reason in err. */
int screens_vet_spec(const char *screen, char *err, int cap);
void pods_words(void);   /* Pods: the words of the state the props name (screens/pods.c) */
/* The focus context of Pods as its words drew it: the targets in the props' order with the boxes the words gave them. Returns the targets; 0 when the screen has none. */
int pods_focus(focus_target_t *out, int cap);
/* ---- the keys and the focus table (screens/screens.c) ----
   screens_key_graph: the whole of a key (`code`, the face's key codes) on a screen with a focus table. ✓, ← (unless opts.no_back) and the room keys say an intent on the focused target (`default_cur` when the props focus none; NULL: none). A direction moves the ring by
   the graph at `graph_path` in `spec`, over the targets `focus_fn` lists (`cap` as many as it is given), and says `focus` on the frame of the key. The ring stays and nothing is said when the move lands where it is,
   unless the key is a stepper key and opts.steps is set (then `intent` step:<up|down|left|right> on the focused target). `graph_path` or `focus_fn` NULL: the pad does nothing (the screen has no graph).
   Reads: the props' `focus.cur`, or at opts->cur_path (or the ring the last key moved), and with opts.resolve the props' `focus.resolve` (the host's answers to the graph's selectors); with opts.room_at the rect at that path in `spec`
   (where the ring is drawn from the graph's roomKey). Says: `intent` and `focus` through screens_say. */
typedef struct {
  int no_back;            /* 1: ← says nothing (Home is the top) */
  int resolve;            /* 1: the props' focus.resolve goes to the move */
  const char *room_at;    /* the spec path of the rect a move from the graph's roomKey starts at, or NULL */
  int steps;              /* 1: a stepper key says step:<key> on the focused target; 0: it says nothing */
  const char *cur_path;   /* the props path of the focused target; NULL: "focus.cur" (an overlay's is "overlay.focus.cur") */
  int *stuck;             /* or NULL: set to the direction + 1 (FOCUS_UP .. FOCUS_RIGHT) when a direction lands where the ring is, else 0 (the Vivarium's nudge) */
  int no_bar;             /* 1: a direction stuck on ▲ is not said as bar:enter (the screen's host moves a list first: Settings' copies) */
  int (*own)(const focus_target_t *t, int n, const char *cur, focus_resolve_t *out, int cap);   /* or NULL: the screen's own answers to selectors, from the targets as the words drew them on the frame of the key; read before the host's */
} screens_keys_t;
typedef int (*screens_focus_fn)(focus_target_t *out, int cap);
/* `opts` is never NULL (pass a zero screens_keys_t for no options). At most FOCUS_TARGETS (64) targets from focus_fn and 16 focus.resolve entries are read. */
void screens_key_graph(int code, const char *spec, const char *graph_path, screens_focus_fn focus_fn, const char *default_cur, const screens_keys_t *opts);
/* focus_fill: the target `t` of the props' list at `path` (a path to the list, "focus.targets"), entry `i`: its id, group, enabled (default 1) and index (default i) from the props, and `box` ({x, y, w, h}, NULL: zeros).
   A target whose box depends on its id is filled with NULL, its box found from t->id, and filled again with the box. Reads: the props at <path>.<i>.{id,group,enabled,index}. */
void focus_fill(focus_target_t *t, const char *path, int i, const int box[4]);
/* The props message `json` (len bytes) is the new truth for its screen: keep it as the spec "props" and draw the screen's words, the frame's after the screen's own. 0, or -1 with an error queued. */
int screens_props(const char *json, int len);
/* Draw the screen again from the props it holds (an event moved on, the focus moved). */
void screens_redraw(void);
/* the cog ring's nudge, read by frame.c: -1 after ◀, 1 after ▶, else 0 */
int screens_bar_nudge(void);
/* A key pressed (the face's key codes): a direction moves the ring by the screen's graph and sends `focus`, or `intent` with step:<key> for a stepper key; ✓ ← and the room keys send `intent` on the
   focused target (lvgl-switch.md §2.6). Nothing when the screen has no words. */
void screens_key(int code);
/* A tap (touch) at (x, y) in face px: on Idle it only wakes; on a word of the bottom line it is that word's key; in a hold or under
   an overlay it does nothing; else the screen finds the target under the finger (the Vivarium's room so far, vivarium_tap). */
void screens_tap(int x, int y);
void screens_drag(int x, int y, int gesture, int dy, int dx);   /* a drag begun at (x, y), dy px down and dx px right so far: a scroll area scrolls */
/* Home (screens/home.c): its words, the targets as they drew them, its keys, and whether a step of the residents' walk is due at `now` */
void home_words(void);
void home_window(void);   /* Home's Vivarium window: the painting, the residents, the tag and the away frame (home.c) */
int home_window_painted(void);
void library_reset(void);   /* Home's Library module: its clock starts again when Home shows again (home_frame.c) */
int library_swap_pending(uint32_t now);   /* a breathing swap is due this frame: the residents do not step on it (home.c walk_clock) */
int library_tick(uint32_t now);   /* a breathing swap or a glint step is due: Home is drawn again (home.c home_tick) */
void vivarium_words(void);   /* the Vivarium (the collection v2 design): the field (the room view, the house view or the Tucked away page), the chip row and the card (screens/vivarium.c) */
int vivarium_focus(focus_target_t *out, int cap);
void vivarium_key(int code);
#define TAP_MIN 48   /* the least a finger's target is, in face px, wide and tall (touch) */
typedef int (*tap_ok_fn)(const char *id);   /* the ids a finger presses */
typedef int (*tap_figure_fn)(const char *id, int r[4]);   /* a target's figure drawn above its box */
int screens_hit(screens_focus_fn fn, int x, int y, int min, tap_ok_fn ok, tap_figure_fn figure, char *id, int cap);   /* the target under a finger; see screens.c */
void screens_tap_on(const char *cur_path, const char *id);   /* the ring there first, then ✓ on it */
void screens_tap_target(screens_focus_fn fn, const char *cur_path, int min, tap_ok_fn ok, tap_figure_fn figure, int x, int y);
void hatchcard_tap(int x, int y);   /* a finger on the hatch card: ✓ Name her when it is on her capsule */
void vivarium_tap(int x, int y);   /* a finger on the glass at (x, y) in face px (screens_tap) */
void wall_words_all(const char *cur);   /* the Wall: the room rail, the toolbar, the wall of portraits and the card (screens/wall.c) */
int wall_target_box(const char *id, int r[4]);   /* a Wall target's box as the words place it: 0 when there is none */
void home_viv_room(const char *cur);   /* the room view's field: the window at the room's crop, its mibis at one scale, the drop spots, the reserved silhouettes, the hand and the marks (screens/home.c) */
int home_viv_box(const char *id, int r[4]);   /* a room-view target's box as the last draw put it (a resident, a reserved silhouette, a drop spot, a flip): 1, or 0 when there is none */
int home_viv_figure(const char *id, int r[4]);   /* a resident's picture rectangle as drawn (the finger's target; the ring's box is its feet): 1, or 0 when it is not drawn */
int home_viv_care_at(int x, int y, char *id, int cap);   /* her care moment is offered and (x, y) is on her figure or her ring: 1 and her target id (a tap there is her care moment, whichever picture lies under it), else 0 */
void home_viv_nudge(int dx, int dy);   /* the room view's ring nudged by (dx, dy) (a press with nothing beyond) */
#define VIV_TAGS_MAX 18   /* eight mibis, a tag and a figure each, and two more */
/* the boxes of the name tags the room view drew this frame, so a feature's plate keeps clear of them (screens/home.c) */
int home_viv_tags(int out[][4], int max);
/* One mibi up close (screens/habitat.c): its words, the targets as they drew them, its keys */
void habitat_words(void);
int habitat_focus(focus_target_t *out, int cap);
void habitat_key(int code);
void habitat_hidden(void); int habitat_tick(uint32_t now); int habitat_test_cell(void); int habitat_test_lift(void);   /* up close with a moving set: its own 80 ms tick */
/* The namer (screens/namer.c), an overlay: its words, its targets as they drew them (the props' list), its keys. `screens_overlay_known`: whether the face has a binding table for the overlay id */
void namer_words(void);
int namer_focus(focus_target_t *out, int cap);
void namer_key(int code);
/* The placer (screens/placer.c), an overlay the same way: where a hatched young will live */
void placer_words(void);
int placer_focus(focus_target_t *out, int cap);
void placer_key(int code);
/* The hatch card (screens/hatchcard.c), an overlay the same way: she is in her capsule, and where she landed */
void hatchcard_words(void);
void hatchcard_capsule(void);   /* her capsule: the interior, her, the shell, the open door (hatchcard.c; the name screen after a hatch draws it too) */
int hatchcard_focus(focus_target_t *out, int cap);
void hatchcard_key(int code);
/* The decision panel (screens/panel.c), an overlay the same way: its words, its targets as they drew them, its keys */
void panel_words(void);
int panel_focus(focus_target_t *out, int cap);
void panel_key(int code);
int screens_overlay_known(const char *id);
/* The Library's Level 1 (screens/library.c): its words, the cells as they drew them (the met and found ones), its keys; its glints' clock (again from the start when another screen shows) and its tick (a glint step is due) */
void library_words(void);
int library_focus(focus_target_t *out, int cap);
void library_key(int code);
void library_hidden(void);
int library_l1_tick(uint32_t now);
/* The sitting (screens/sitting.c): its words by the state the props name, the cards as they drew them (the pose and place steps), its keys */
void sitting_words(void);
int sitting_focus(focus_target_t *out, int cap);
void sitting_key(int code);
/* The crate (screens/crate.c): the sealed crate an ended expedition brought, and its look inside, one thing lifted a press */
void crate_words(void);
void crate_key(int code);
void crate_tap(int x, int y);
/* Settings (screens/settings.c): its words, the targets as they drew them, its keys */
void settings_words(void);
int settings_focus(focus_target_t *out, int cap);
void settings_key(int code);
void settings_tap(int x, int y);

/* The Library's Level 2 (screens/library_species.c): its words, its targets as they drew them (the open plates, the shelf or the lit chapter's looks), its keys; its glints' clock (again from the start when another screen shows) and its tick */
void library_species_words(void);
int species_focus(focus_target_t *out, int cap);
void library_species_key(int code);
/* The Library's Level 3 (screens/library_family.c), in far: its words, its targets as they drew them (the mibis and the bud at their dot boxes), its keys */
void library_family_words(void);
int family_focus(focus_target_t *out, int cap);
void library_family_key(int code);
/* The Probe bench (screens/bench.c): its words, the targets as they drew them, its keys */
void bench_words(void);
int bench_focus(focus_target_t *out, int cap);
void bench_key(int code);
/* The Map room (screens/map.c): its words, the target as they drew it, its keys */
void map_words(void);
int map_focus(focus_target_t *out, int cap);
void map_key(int code);
void idle_words(void);   /* Idle: the living window's code on frame.json idle, and its line (screens/home.c) */
int home_focus(focus_target_t *out, int cap);
void home_key(int code);
int home_tick(uint32_t now);
int home_test_cell(int i); int home_test_state(int i); int home_test_mv(int i, int field); int home_test_nap(int i);   /* test hooks on the moving residents */
int home_test_rest(int i, int field);   /* R4b: the rest state of a resident by its props index */
/* Home's compositions (screens/home_builds.c): a module, the name tag, the rounded panel and a resident's waiting lamp */
void build_module(const char *spec, const char *key, int dy, const char *lamp);   /* the module of `spec`'s region `key` (a spec with "lamp": null has no lamp node) */
void build_module_held(const char *spec, const char *key, int dy, const char *lamp, int held);   /* the same, its word in the dimmed role while held (a carried mibi up close) */
const char *home_lamp_pic(const char *state);   /* frame.json regions.marks.lamp12.<state>, the signed 12 × 12 lamp picture of a state */
void build_bayStrip(const char *spec, const char *cur, int box[4]);   /* the Vivarium's strip of bays (vivarium.json regions.strip, tiles); box: the focused tile's box, or zeros */
void build_waitingLamp(const char *id, int x, int y, int shown);
void build_rooms(const char *spec, const char *cur, int box[4]);    /* the Vivarium whole's rooms pane: the slate pane and a chip a room, then the new-room chip (vivarium.json regions.rooms, chips); box: the focused chip's box (lifted), or zeros */
void build_places(const char *spec, const char *cur, int box[4]);   /* the whole's places pane: the slate pane and the eight places (vivarium.json regions.places, tiles); box: the focused place's box (lifted), or zeros */

/* The Incubator (screens/incubator.c): its words by the state the props name, and its keys (one subject: the room, no ring, no pad) */
void incubator_words(void);
void incubator_key(int code);
int incubator_tick(uint32_t now); int incubator_test_cell(void);   /* the hatch with a moving set */
/* Home's walk starts again from the seeds the next time it shows (called when the screen drawn is another) */
void home_hidden(void);
void home_frame_left(void);   /* Home is left: its window rests on the cards again when it is entered */
/* An intent or a focus message for the screen of the props (kind "intent" with a verb, or "focus"). */
void screens_say(const char *kind, const char *target, const char *verb);
/* The clock moved to `now` (ms): 1 when the screen is to be drawn again for a step of its own (Home's residents walking). */
int screens_tick(uint32_t now);
#endif
