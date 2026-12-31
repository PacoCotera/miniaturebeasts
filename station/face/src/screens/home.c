/* The living window's code: the residents walking (a pure function of their seed and the face's clock, stepped so that no more than half of them change in one step), the with-you bed and its sleepers
   and the name tag of the focused one, on the rectangles of the spec it is drawing for: Idle's painting (frame.json idle) and the Vivarium's whole (vivarium.json). Home's own words are screens/home_frame.c. */
#include "screens.h"
#include "../vocab/vocab.h"
#include "../vocab/words.h"
#include "../prim/prim.h"
#include "../spec/spec.h"
#include "../bridge/wire.h"
#include "../anim/anim.h"
#include "../layout/layout.h"
#include "moving.h"
#include "room.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define H "home"
#define MAXR 12
#define MAXS 3
/* The living window is Idle's painting (frame.json idle) and the Vivarium's whole: the same code reads the regions of the spec it is drawing for. On Idle (g_idle) `regions.glass` is `idle.regions.vivarium` and every other `regions.` is
   `idle.regions.`, in the frame spec: the residents, the bed and the walk are the same rules on the other rectangles. */
static int g_idle, g_viv, g_home;   /* g_home: Home's Vivarium window (home.json regions.glass and regions.resident): the same code on a 604 x 362 crop of Idle's painting */   /* g_viv: the Vivarium's whole (vivarium.json): `regions.glass` is `regions.window`; every other region keeps its name */
static const char *hp(const char *p) { if (g_home) return strncmp(p, "regions.glass", 13) == 0 ? v_fmt("regions.window%s", p + 13) : p; if (g_viv) return strncmp(p, "regions.glass", 13) == 0 ? v_fmt("regions.window%s", p + 13) : p; if (!g_idle) return p; if (strncmp(p, "regions.glass", 13) == 0) return v_fmt("idle.regions.vivarium%s", p + 13); if (strncmp(p, "regions.", 8) == 0) return v_fmt("idle.regions.%s", p + 8); return p; }
static const char *sp(void) { return g_viv ? "vivarium" : g_idle ? "frame" : H; }
static int has(const char *asset) { return asset && *asset && wire_has_asset(asset); }

#define STEP_MS 40
/* ---- the residents' walk (home.json regions.resident.walk, the UI/UX designer's ruling) on the rooms' levels (the rooms design §2): integers only ----
   Resident k (props order, sleepers left out) is in group g = k mod 2 and steps at t = 80 m + 40 g ms of the face's time since the screen's first frame, at the speed of its stage (vivarium.json rules.walk.speed, px along the major axis per own
   ticks; the minor axis by Bresenham), and at most one group tick is applied a frame (a later frame drops the time past it by moving the walk's origin later in whole ticks), so at most half of the boxes change in any frame. The residents step in
   the order of their times (one tick of the household at a time), so what a walker reads of the others (the travelling ceiling, the raised cap) is the household's state at that tick, never a frame's. Its own 32-bit LCG runs from its seed. A focused
   resident stands on its pixel and its idle and walk freeze; with motion off it stands at its start. The walk state lives while the screen shows and starts again from the seeds when Home is shown again; a new id starts from its own seed, a props change with the same seed keeps the state. */
static int g_kx, g_ky, g_kw, g_xlo, g_xhi, g_flo, g_fn;   /* g_kw: the room view's keep-out width (a foot-point rect; Home and Idle keep the box rule, their keep-outs reach the walk's right end) */   /* home.json regions.resident.walk, read at each draw: the keep-out zone's corner, the box.x range 8 px inside the glass, the feet's rows of the spec's own ground band */
static int g_rlo, g_rhi;   /* the rows the feet may take: Home's own band, or the spec's ground band when no room is chosen; none on the whole and Idle (the room's levels are the feet band there) */
static int g_stand[8][8], g_nstand, g_wade_in, g_wade_idle[2], g_wade_ankle, g_wade_slow[2]; static char g_wade_rip[24];   /* the stands in the window's coordinates (fx, feet, spot, kind id, span left x, span right x, feet at the left end, feet at the right end), read at each draw */
static int g_lx;   /* the window's left edge (the clip): a rester walks off past it (R4b) */
static int g_stw;   /* regions.resident.walk.startWiden (Home's home.json, Idle's frame.json idle and the Vivarium's vivarium.json): a start whose ink box meets a shown resident's ink box widened this many px each side is drawn again (up to eight draws); R4b-1b */
static int g_trmax, g_rdiv, g_lvin, g_restmore, g_spd[3][2], g_nres;   /* vivarium.json rules.travel.max, rules.walk.raisedDiv and .levelOneIn and .speed[stage] = [px, ticks]; the residents shown (the raised cap's N) */
#define FEAT (g_viv || g_idle)   /* residents use the built features in the room view and on Idle; both tell the host */
#define NARROW_W 530   /* the upright phone's window, lp (play/src/layout.mjs NARROW_W) */
static void fb_remap_all(void);   /* (below the residents' types) */
/* the room's offset in this window's coordinates (walk_load), and the same for the last context that was loaded */
static int g_wdx, g_wdy, g_pctx = -1, g_pdx, g_pdy;
/* A sleeper lies where she lay in her room when Idle shows: her foot point in Idle's coordinates,
   kept for the one load that starts its walk. */
typedef struct { char id[24]; unsigned seed; int fx, feet, lv, facing; } carry_t;
static carry_t g_carry[MAXR]; static int g_ncarry;
static void walk_load(void) {
  int bed = *v_pstr("regions.bed.state") != 0;   /* the room has a bed (Roots only, the rooms design): the sleepers' keep-out applies only then */
  if (g_viv) {   /* the room view (vivarium.json regions.resident.walk): the box.x range is the walk ground's, 8..680 (the clamp: the ink 8 px inside the window), and the keep-out is the spec's, a foot-point rect over the bed */
    g_kx = bed ? v_sk(sp(), hp("regions.resident.walk.keepOut"), 0) : 1 << 20; g_ky = v_sk(sp(), hp("regions.resident.walk.keepOut"), 1); g_kw = v_sk(sp(), hp("regions.resident.walk.keepOut"), 2);
    g_xlo = v_sk(sp(), hp("regions.resident.walk.ground"), 0); g_xhi = g_xlo + v_sk(sp(), hp("regions.resident.walk.ground"), 2);
  } else if (g_idle) {   /* Idle (frame.json idle.regions.resident.walk): the box.x range is the walk ground's own, 16..1008, and the keep-out is the spec's, a foot-point rect over the bed (the bed at the room's centre), never derived from the window's rectangle */
    g_kx = bed ? v_sk(sp(), hp("regions.resident.walk.keepOut"), 0) : 1 << 20; g_ky = v_sk(sp(), hp("regions.resident.walk.keepOut"), 1); g_kw = v_sk(sp(), hp("regions.resident.walk.keepOut"), 2);
    g_xlo = v_sk(sp(), hp("regions.resident.walk.ground"), 0); g_xhi = g_xlo + v_sk(sp(), hp("regions.resident.walk.ground"), 2);
  }
  else if (g_home) {   /* Home's window (home.json regions.resident.walk): the box.x range 32 .. 620, the keep-out only while the away frame shows (the corner's feet row is the rect's top less one: the feet reach it) */
    int away = *v_pstr("regions.glass.away.picture") != 0;
    g_kx = away ? v_sk(sp(), hp("regions.resident.walk.keepOut"), 0) : 1 << 20; g_ky = v_sk(sp(), hp("regions.resident.walk.keepOut"), 1) - 1;
    g_xlo = v_sk(sp(), hp("regions.resident.walk.ground"), 0); g_xhi = g_xlo + v_sk(sp(), hp("regions.resident.walk.ground"), 2);
  }
  if (g_viv || g_idle) { int ww = v_pint("windowW", v_pbool("narrow", 0) ? NARROW_W : 0); if (ww > 0 && g_xhi > ww - 8) g_xhi = ww - 8; }   /* the phone's window shows windowW lp of the room (530 upright): every mibi walks inside it, none is cut by its edge */
  g_stw = g_home || g_idle || g_viv ? v_si(sp(), hp("regions.resident.walk.startWiden"), 0) : 0;
  g_flo = v_sk(sp(), hp("regions.resident.walk.ground"), 1); g_fn = v_sk(sp(), hp("regions.resident.walk.ground"), 3); g_lx = v_sk(sp(), hp("regions.glass.rect"), 0);
  /* the room of this window: the window's offset from the painting, derived from the specs' own values (the whole: window.rect.y less painting.rows[0]; Home: window.rect.x less painting.cx and window.rect.y less painting.rows[0]; Idle: none) */
  { int dx = 0, dy = 0;
    if (g_viv) { int c[2]; room_crop(v_pstr("regions.room.id"), c); dx = v_sk(sp(), hp("regions.glass.rect"), 0) - c[0]; dy = v_sk(sp(), hp("regions.glass.rect"), 1) - c[1]; }   /* the room view: screen = painting − (cx, cy) + the window's origin (rooms.json crop) */
    else if (g_home) { dx = v_sk(sp(), hp("regions.glass.rect"), 0) - spec_int(H, "regions.window.painting.cx", 0); dy = v_sk(sp(), hp("regions.glass.rect"), 1) - spec_int(H, "regions.window.painting.rows.0", 0); }
    g_wdx = dx; g_wdy = dy;
    room_view_mode(g_viv); room_select(v_pstr("regions.room.id"), dx, dy, g_home); }
  g_nstand = FEAT && spec_has("features") ? room_stands(g_stand, 8) : 0;   /* the built features' stands (the room view and Idle) */
  fb_remap_all();
  g_wade_in = spec_int("features", "wade.oneIn", 0); g_wade_idle[0] = spec_int("features", "wade.idle.0", 0); g_wade_idle[1] = spec_int("features", "wade.idle.1", 0); g_wade_ankle = spec_int("features", "wade.ankle", 89); g_wade_slow[0] = spec_int("features", "wade.along.0", 1); g_wade_slow[1] = spec_int("features", "wade.along.1", 1); if (spec_str("features", "wade.ripple", g_wade_rip, sizeof g_wade_rip) <= 0) snprintf(g_wade_rip, sizeof g_wade_rip, "fog");
  /* the feet band: the union of the room's levels in the window's coordinates (the levels set it); Home keeps its own band, and so does a window with no room */
  if (g_home || !room_have()) { g_rlo = g_flo; g_rhi = g_flo + g_fn - 1; } else { g_rlo = -(1 << 20); g_rhi = 1 << 20; }
  if (g_viv || g_idle) { int wh = v_pint("windowH", 0); int low = wh - (v_pbool("bare", 0) ? 42 : 6); if (wh > 0 && g_rhi > low) g_rhi = low; }
  if (g_viv && v_pbool("bare", 0)) {   /* the picked one's orange circle (viv_circle: 1.3 x the figure's longer side + 8, up to 31 lp past the widest figure's sides and 27 past its feet and head) and its plate (24 under the feet, 4 clear) stay wholly inside the room: the places keep that much of the room's edge (left, right, top, bottom) */
    int gy = v_sk("vivarium", "regions.window.rect", 1), gh = v_sk("vivarium", "regions.window.rect", 3), wh = v_pint("windowH", 0), ww = v_pint("windowW", v_pbool("narrow", 0) ? NARROW_W : 0), bot = wh > 0 && wh < gy + gh ? wh : gy + gh;
    if (g_xlo < 8 + 32) g_xlo = 8 + 32; if (ww > 0 && g_xhi > ww - 8 - 32) g_xhi = ww - 8 - 32;
    if (g_rhi > bot - 32) g_rhi = bot - 32; if (g_rlo < gy + 152 + 30) g_rlo = gy + 152 + 30; }   /* in the bare room view room is left under the feet for the name label (24) and the circle */   /* the phone's window shows windowH lp of the room's height (a sideways phone's is shorter than the room): the feet stay above its bottom edge, every mibi whole */
  g_trmax = v_pint("regions.travel.max", v_si("vivarium", "rules.travel.max", 3)); g_rdiv = v_si("vivarium", "rules.walk.raisedDiv", 3); g_lvin = v_si("vivarium", "rules.walk.levelOneIn", 4); g_restmore = v_si("vivarium", "rules.walk.restMore", 100); if (g_rdiv < 1) g_rdiv = 1; if (g_lvin < 1) g_lvin = 1;
  for (int s = 0; s < 3; s++) { static const char *nm[3] = { "juvenile", "adult", "elder" }; g_spd[s][0] = v_si("vivarium", v_fmt("rules.walk.speed.%s.0", nm[s]), 1); g_spd[s][1] = v_si("vivarium", v_fmt("rules.walk.speed.%s.1", nm[s]), 1); if (g_spd[s][0] < 1) g_spd[s][0] = 1; if (g_spd[s][1] < 1) g_spd[s][1] = 1; }
}
/* R4b: a resident the room does not show (props shown false) is a rester. It finishes its trip (a leg 2 included), then rests where the props say (restAt): RK_BED (its sleeper on the bed draws, the walker hides where it stands), RK_CURL (it walks to a nice spot and curls
   there, counted by neither N nor the five) or RK_OUT (it walks off main's left end past the window's clip and hides). RS_FINISH: flagged, still on its trip or waiting out its idle; RS_GOING: on its rest trip; RS_REST: at rest. A shown one comes back from where it rests. */
enum { RK_NONE, RK_BED, RK_CURL, RK_OUT };
enum { FM_IN, FM_ON, FM_ALONG, FM_TURN };   /* a behaviour's mode: in a feature, on it, along it, or along it to the end and back (turning) */
enum { RS_SHOWN, RS_FINISH, RS_GOING, RS_REST };
typedef struct { int n, d[8], pool, spot, bi, mode, alo, fe, ff, sx, sf, wsent; } fb_t;   /* a resident's behaviours at the room's features (props residents.<i>.does: kind id | i << 4 | mode << 8, mode 0 in, 1 on, 2 along) and the one she is bound to: pool = its stand + 1 (0 none), spot the room spot it stands on (the stand's index moves when a feature finishes; the spot does not), bi its index in her kind's list, alo 1 on her way to a walk across, 2 crossing or at its far end, fe the far end's x */
typedef struct { char id[24]; unsigned seed, s; int w, h, x, feet, facing, walking, idle, vg, wx, wy, x0, y0, step, stage, pi, lv, leg, jn, tlv, ax, af, bx, bf, tx, tf, hold, rk, rs, sh, ex, cw; long done; int live; fb_t fb; } wk_t;   /* lv: the level it stands on (0 main; on leg 2 the level it leaves); leg: 0 none, 1 to the join, 2 across it, 3 to the target; jn: the join; tlv: the level it is going to; (ax, af), (bx, bf): the join's ends on the two levels and (tx, tf) the target, box x and feet; pi: its index among the props' residents; hold: frozen this frame; rk, rs, sh, ex: where it rests (RK_*), its rest phase (RS_*), shown, and on its way off the window's edge (R4b) */
static wk_t g_w[MAXR]; static int g_nw; static uint32_t g_t0; static int g_have_t0;
static long g_wticks;   /* the walk's group ticks applied since its origin g_t0: tick j is at 40 j ms and steps group j mod 2 */
static int g_ctx = -1;   /* the walk's last context (0 none, 1 Idle, 2 the Vivarium's whole): it starts again from the seeds when the other shows */
static char g_room[24];   /* the shown room (regions.room.id) the walk was last loaded for: another room restarts the walks (R4c) */
void home_hidden(void) { g_have_t0 = 0; g_ctx = -1; library_reset(); home_frame_left(); }   /* the moving household starts again from the seeds too (No replay) */
static unsigned wr(wk_t *k) { k->s = k->s * 1664525u + 1013904223u; return k->s >> 16; }
/* a mibi of lower vigour rests more (S5): vg is how far below full she is, 1 to 100. At the lowest, rules.walk.restMore per cent is the
   count of her rests before a trip, against 100 for a full one (200: twice). After a rest she rests again with the chance that makes the
   average so; r is a draw. Full vigour (vg 0) draws nothing. */
static int rest_again(int vg, unsigned r) {
  int f = 100 + (g_restmore - 100) * vg / 100;
  return f > 100 && (int)(r % 1000u) < 1000 - 100000 / f;
}
static int iabs(int v) { return v < 0 ? -v : v; }
/* a left edge kept inside this view's walk range, g_xlo to g_xhi less the figure's width (Idle's range starts further in than the room's) */
static int in_walk_range(int left, int width) { if (left > g_xhi - width) left = g_xhi - width; return left < g_xlo ? g_xlo : left; }
static int bed_k(int x, int feet, int w) { if (g_viv || g_idle) { int fx = x + w / 2; return fx >= g_kx && fx < g_kx + g_kw && feet > g_ky; } return x + w > g_kx && feet > g_ky; }   /* the bed's keep-out keeps its box rule (and Home's away corner); a piece's keep-out is room.c's: the ground point (F.x, feet) inside its rect, by level */
/* a figure box at x (its left) with width w and its feet row stands on level lv: inside the walk ground, off the bed's keep-out, on the level (room_on; with `relaxed` the level itself, w = 0, for the legs that run to and from a join's end, which lies on the level's edge) */
static int gok_ground(int lv, int x, int feet, int w, int relaxed) {
  if (x < g_xlo || x + w > g_xhi || feet < g_rlo || feet > g_rhi || bed_k(x, feet, w)) return 0;
  return room_have() ? room_on(lv, x + w / 2, feet, relaxed ? 0 : w) : lv == 0;
}
/* a stop: the ground, and not on a built feature's footprint or its near lip (a mibi not using it only walks across; the pool's own stand is gok_ground) */
static int gok(int lv, int x, int feet, int w, int relaxed) { return gok_ground(lv, x, feet, w, relaxed) && (relaxed || !room_feat_hold(x + w / 2, feet)); }
/* a point on level lv from two draws: box x in [xa, xb] and feet in [fa, fb] held to the ground (the whole level when the window is wide) */
static void lvl_draw(int lv, unsigned r1, unsigned r2, int w, int xa, int xb, int fa, int fb, int *x, int *feet) {
  if (xa < g_xlo) xa = g_xlo; if (xb > g_xhi - w) xb = g_xhi - w; if (fa < g_rlo) fa = g_rlo; if (fb > g_rhi) fb = g_rhi;
  if (room_have()) { int fx; room_point_in(lv, r1, r2, w, xa + w / 2, xb + w / 2, fa, fb, &fx, feet); *x = fx - w / 2; return; }
  if (xb < xa) xb = xa; if (fb < fa) fb = fa;
  *x = xa + (int)(r1 % (unsigned)(xb - xa + 1)); *feet = fa + (int)(r2 % (unsigned)(fb - fa + 1));
}
#define WIDE (-(1 << 20)), (1 << 20)
/* the room view (the collection v2 design §3, the build's sign-off on Boulders): a raised level is the walk's only when a join links it to main with both ends inside the walk's range for this width; a level no one can climb to
   (Boulders' terrace, its ramp's upper end outside the window's range) is no start, no waypoint and no rest for anyone. Home and Idle climb as built. */
static int lv_open(int lv, int w) {
  if (!g_viv || lv == 0 || !room_have()) return 1;
  int rt[2][2][2] = { { { 0 } } }; if (room_route(0, lv, rt) < 0) return 0;
  return gok(0, rt[0][0][0] - w / 2, rt[0][0][1], w, 1) && gok(lv, rt[0][1][0] - w / 2, rt[0][1][1], w, 1);
}
/* every box along the straight path from (x0, f0) to (x1, f1), at each px of its major axis (the speeds are 1 to 2 px a tick), stays out of the keep-outs and on level lv */
static int path_ok(int lv, int x0, int f0, int x1, int f1, int w, int relaxed) {
  int dx = x1 - x0, dy = f1 - f0, M = iabs(dx) > iabs(dy) ? iabs(dx) : iabs(dy);
  for (int d = 1; d <= M; d++) { int ma = iabs(dx), mb = iabs(dy), px, py;
    if (ma >= mb) { px = x0 + (dx < 0 ? -d : d); py = f0 + (dy < 0 ? -1 : 1) * ((d * mb * 2 + M) / (2 * M)); } else { py = f0 + (dy < 0 ? -d : d); px = x0 + (dx < 0 ? -1 : 1) * ((d * ma * 2 + M) / (2 * M)); }
    if (bed_k(px, py, w) || room_keep(lv, px + w / 2, py)) return 0;
    if (!gok_ground(lv, px, py, w, relaxed)) return 0; }
  return 1;
}
/* the raised cap and the travelling ceiling read the household (census_*, below the moving residents' type) */
static int census_raised(const char *skip);   /* the walkers (but `skip`) on a raised level or bound for one */
static int census_travelling(void);           /* the walkers on a trip */
static int heap_gap(const char *self, int x, int feet, int fw, int fh);   /* the clear x gap to the nearest shown resident in depth (below the census) */
static int heap_hide(const char *self, int x, int feet, int fw, int fh);   /* L4b2: the most of one figure a box at (x, feet) covers or lies under, in thousandths */
static int start_heap(int x, int feet, int fw, int fh);   /* a start at (box x, feet) whose ink box meets a shown resident's widened ink box (home.json regions.resident.walk.start) */
static int raised_ok(const char *id) { int cap = g_nres / g_rdiv; return census_raised(id) < (cap < 1 ? 1 : cap); }   /* at most max(1, ⌊N / raisedDiv⌋) on the raised levels, N the residents shown */
static int speed_d(int stage, int n) { return n * g_spd[stage][0] / g_spd[stage][1]; }
static int speed_dw(int stage, int n, int alo) { return alo >= 2 ? speed_d(stage, n) * g_wade_slow[0] / g_wade_slow[1] : speed_d(stage, n); }   /* the walk along a feature is slower (features.json wade.along) */   /* the distance of n own ticks at the stage's speed */
/* the rule is on (Home, Idle, the Vivarium): of twenty-four draws the start with the most room round it, so the household spreads as it is placed and never opens on a heap (the figure's own width on the ground line); 1 with the start in *ox, *of and its level in *olv */
static int pick_start(wk_t *k, const char *id, int w, int h, int lv, int *ox, int *of, int *olv) {
  int have = 0, bg = 0, be = 0, bx = 0, bf = 0, blv = lv;
  int rows = g_rlo > -(1 << 19) && g_rhi > g_rlo ? 64 : 0;   /* with a known feet band (Home) sixty-four more draws on four evenly spaced rows, the band's two edges among them: two depth rows are room for five where one row is not */
  int lv0 = lv;
  for (int pass = 0; pass < 3; pass++) {   /* L4b2: when every start lies on another figure, the search again with fresh draws, then (from a raised level, a small terrace) on main */
    if (pass > 0) { if (!have || bg > -1000) break; if (pass == 2) { if (lv0 == 0) break; lv = 0; } }
    for (int i = 0; i < 24 + rows; i++) { unsigned a = wr(k), b = wr(k); int cx, cf; if (i < 24) lvl_draw(lv, a, b, w, WIDE, WIDE, &cx, &cf); else { int row = g_rlo + (g_rhi - g_rlo) * ((i - 24) % 4) / 3; lvl_draw(lv, a, b, w, WIDE, row, row, &cx, &cf); } if (!gok(lv, cx, cf, w, 0)) continue; int g = heap_gap(id, cx, cf, w, h), e = rows ? iabs(cf - (g_rlo + g_rhi) / 2) : 0; if (g > 60) g = 60; { int hv = heap_hide(id, cx, cf, w, h); if (hv > 20) g = -1000 - hv; }   /* L4b2: a start whose body box meets another figure's (the picture's ink is wider and taller than the body box) is the last choice, the least covered of those first; room beyond 60 px is plenty: among those the start nearer the band's front or back edge, so the household stands in two depth rows */
      if (!have || g > bg || (g == bg && e > be)) { have = 1; bg = g; be = e; bx = cx; bf = cf; blv = lv; } }
  }
  if (have) { *ox = bx; *of = bf; *olv = blv; }
  return have;
}
/* the last resort when no draw is a stop: the seed's own pick among the free stops on main's floor (every 4 px along, every 6 rows),
   so the household spreads and no one starts on the edge; the rows are the feet band cut to the glass; 0 when the floor has none */
static int free_start(unsigned seed, int w, int *ox, int *of) {
  int n = 0, pick = 0;
  int gy = v_sk(sp(), hp("regions.glass.rect"), 1), gh = v_sk(sp(), hp("regions.glass.rect"), 3);
  int lo = g_rlo > gy ? g_rlo : gy, hi = g_rhi < gy + gh - 1 ? g_rhi : gy + gh - 1;   /* the room view's band is open (home.c's setup): the rows are the glass's own */
  if (hi < lo) return 0;
  for (int pass = 0; pass < 2; pass++) {
    int i = 0;
    for (int f = lo; f <= hi; f += 6) {
      for (int x = g_xlo; x + w <= g_xhi; x += 4) {
        if (!gok(0, x, f, w, 0)) continue;
        if (pass && i++ == pick) { *ox = x; *of = f; return 1; }
        n += !pass;
      }
    }
    if (!pass) { if (!n) return 0; pick = (int)(seed % (unsigned)n); }
  }
  return 0;
}
static void wk_init(wk_t *k, const char *id, unsigned seed, int w, int h, int stage, int pi) {
  memset(k, 0, sizeof *k); snprintf(k->id, sizeof k->id, "%s", id); k->seed = seed; k->s = seed; k->w = w; k->h = h; k->live = 1; k->done = 0; k->stage = stage; k->pi = pi;
  unsigned r = wr(k); int nl = room_levels(), lv = nl > 1 && r % (unsigned)g_lvin == 0 && raised_ok(id) ? 1 + (int)((r / (unsigned)g_lvin) % (unsigned)(nl - 1)) : 0;   /* one draw: the level (1 start in lvin, while the raised cap allows) */
  if (!lv_open(lv, w)) lv = 0;   /* a level no one can climb to in the room view: main */
  int x = 32, feet = 300, ok = 0;
  if (g_stw > 0) ok = pick_start(k, id, w, h, lv, &x, &feet, &lv);
  else for (int i = 0; i < 8 && !ok; i++) { unsigned a = wr(k), b = wr(k); lvl_draw(lv, a, b, w, WIDE, WIDE, &x, &feet); ok = gok(lv, x, feet, w, 0) && !start_heap(x, feet, w, h); }
  if (!ok) { lv = 0; if (!free_start(seed, w, &x, &feet)) lvl_draw(0, 0, 0, w, g_xlo, g_xlo, g_rlo, g_rhi, &x, &feet); }   /* no draw found a stop: one of main's free stops by the seed, else main's leftmost point at its top */
  k->lv = k->tlv = lv; k->x = x; k->feet = feet; k->facing = (int)(wr(k) & 1u); k->idle = 25 + (int)(wr(k) % 38u); k->walking = 0;
}
/* a straight segment from where it stands to (tx, tf) */
static void wk_seg(wk_t *k, int tx, int tf) { k->wx = tx; k->wy = tf; k->x0 = k->x; k->y0 = k->feet; k->step = 0; if (tx != k->x) k->facing = tx > k->x; }
static int wk_len(const wk_t *k) { return iabs(k->wx - k->x0) > iabs(k->wy - k->y0) ? iabs(k->wx - k->x0) : iabs(k->wy - k->y0); }
static int pool_taken(const void *self, int i);   /* the features' stands (below the moving residents' type) */
static int pool_trip_w(wk_t *k);
/* a call (props regions.room.call { id, spot, seq }: ✓ on a built feature in the room view): the one named takes the trip to that
   feature's stand at once, with no draw of one in wade.oneIn */
static struct { char id[24]; int spot, on, seq; long at; } g_call;
static int call_mine(const char *id) { return g_call.on && !strcmp(g_call.id, id); }
static int wk_call(wk_t *k);
static int fb_here(const fb_t *b, int cx, int feet);
static void fb_free(fb_t *b);
static void wk_next(wk_t *k) {   /* the segment ended: the next of the three legs (a leg of no length is skipped), or the trip's end */
  for (;;) {
    if (k->leg == 1) { k->leg = 2; wk_seg(k, k->bx, k->bf); }   /* across the join, from end to end: lv stays the level it leaves */
    else if (k->leg == 2) { k->lv = k->tlv; k->leg = 3; wk_seg(k, k->tx, k->tf); }   /* its last step: lv becomes the target's */
    else if (k->fb.alo == 1) { k->fb.alo = 2; wk_seg(k, k->fb.fe - k->w / 2, k->fb.ff); }   /* a walk along a feature: the far end is the next leg */
    else if (k->fb.alo == 2 && k->fb.mode == FM_TURN) { k->fb.alo = 3; wk_seg(k, k->fb.sx - k->w / 2, k->fb.sf); }   /* turning at the end: back to where it began */
    else { k->leg = 0; k->lv = k->tlv;
      if (k->rs == RS_GOING) {   /* a rest trip's end: the way out goes on off the window's edge; the others rest where they stand */
        if (k->rk == RK_OUT && !k->ex) { k->ex = 1; wk_seg(k, g_lx - k->w - 2, k->feet); return; }
        k->rs = RS_REST; k->hold = 1; }
      k->walking = 0; k->idle = 25 + (int)(wr(k) % 38u);
      if (fb_here(&k->fb, k->x + k->w / 2, k->feet) && g_wade_idle[1] >= g_wade_idle[0]) k->idle = g_wade_idle[0] + (int)(wr(k) % (unsigned)(g_wade_idle[1] - g_wade_idle[0] + 1));   /* arrived at a feature: it stays for a while */
      return; }
    if (wk_len(k)) return;
  }
}
static int curl_clear(const char *self, int fx, int cw, int gap);   /* below the moving residents' type */
/* the room view: a curl at foot (fx, feet), its ink cw wide and at most 32 high, would lie over a back piece of the room (the shishi, the arm, the lantern, the mister: every piece stays unoccluded by a resting figure) */
static int curl_on_piece(int fx, int feet, int cw) {
  if (room_feat_over(fx - (cw + 1) / 2, feet - 32, fx + (cw + 1) / 2, feet)) return 1;   /* a sleeper never lies against a feature's lip */
  if (!g_viv) return 0; const rp_t *bk; int nbk = room_pieces(RP_BACK, &bk), x0 = fx - (cw + 1) / 2, x1 = fx + (cw + 1) / 2, y0 = feet - 32;
  for (int i = 0; i < nbk; i++) if (x0 < bk[i].x + bk[i].w && x1 > bk[i].x && y0 < bk[i].y + bk[i].h && feet > bk[i].y) return 1;
  return 0;
}
/* while the props load: the walkers and movers placed so far this load (a fresh show places its resters one by one, each clear of those before it) */
static const void *g_lw, *g_lm; static const int *g_nlw, *g_nlm;
/* a nice spot for a curl (vivarium.json rules.show.curl; the game designer's cats): a foot point (fx, feet) on level lv that is a valid stand (the walk's own test), at least `gap` from every other curl and from the bed, beside an occluder of lv (fx = its rect.x - beside or
   rect.x + rect.w + beside, feet = its foot - occDy) or on the level's back edge (feet = top(fx) + backDy at a profile breakpoint); chosen by a draw on the mibi's seed among those within rules.night.reach of where its trip ended, else the nearest, else where it stands if
   that is valid. 1 with the foot point in *ox, *of; 0 when there is none (it walks out). */
static int curl_spot(const char *self, unsigned seed, int lv, int w, int h, int cw, int x, int feet, int *ox, int *of) {
  int beside = v_si("vivarium", "rules.show.curl.beside", 56), backDy = v_si("vivarium", "rules.show.curl.backDy", 8), occDy = v_si("vivarium", "rules.show.curl.occDy", 4), gap = v_si("vivarium", "rules.show.curl.gap", 48), reach = v_si("vivarium", "rules.night.reach", 200);
  int cx[24], cf[24], n = 0, here = x + w / 2; const rp_t *oc; int noc = room_pieces(RP_OCCLUDER, &oc);
  for (int k = 0; k < noc && n + 2 <= 20; k++) if (oc[k].level == lv) { cx[n] = oc[k].x - beside; cf[n++] = oc[k].foot - occDy; cx[n] = oc[k].x + oc[k].w + beside; cf[n++] = oc[k].foot - occDy; }
  { int xs[8], nx = room_xs(lv, xs, 8), q = (w + 3) / 4; for (int i = 0; i < nx && n < 24; i++) { int fx = xs[i]; if (fx < xs[0] + q) fx = xs[0] + q; if (fx > xs[nx - 1] - q) fx = xs[nx - 1] - q; cx[n] = fx; cf[n++] = room_top(lv, fx) + backDy; } }
  int ok[24], okh[24], nok = 0, nokh = 0, best = -1, bd = 1 << 30, near[24], nn = 0;
  for (int i = 0; i < n; i++) { ok[i] = gok(lv, cx[i] - w / 2, cf[i], w, 0) && curl_clear(self, cx[i], cw, gap) && lv_open(lv, w) && !curl_on_piece(cx[i], cf[i], cw); okh[i] = ok[i] && heap_hide(self, cx[i] - (cw > w ? cw : w) / 2, cf[i], cw > w ? cw : w, h) <= 20; nok += ok[i]; nokh += okh[i]; }   /* L4b2: a spot that would lie over another mibi (the curl's box over a standing one's by more than a sixth of its width) is the last choice: no mibi is hidden by a curl placed on it */
  { const int *use = nokh ? okh : ok;
    for (int i = 0; i < n; i++) { if (!use[i]) continue;
      int d = iabs(cx[i] - here) > iabs(cf[i] - feet) ? iabs(cx[i] - here) : iabs(cf[i] - feet); if (d < bd) { bd = d; best = i; } if (d <= reach) near[nn++] = i; } }
  if (nn) { unsigned r = (seed ^ 0x9e3779b9u) * 2654435761u >> 16; int i = near[r % (unsigned)nn]; *ox = cx[i]; *of = cf[i]; return 1; }
  if (nok) { *ox = cx[best]; *of = cf[best]; return 1; }
  if (gok(lv, x, feet, w, 0) && curl_clear(self, here, cw, gap) && lv_open(lv, w) && !curl_on_piece(here, feet, cw)) { *ox = here; *of = feet; return 1; }
  return 0;
}
/* a mibi standing on a built feature's footprint or its near lip (not wading in it): the nearest free floor on main to walk to, by the walk's own distance (the larger of the two axes); 1 with the box x in *ox and the feet in *of */
static int hold_free(const char *self, int w, int h, int x, int feet, int *ox, int *of) {
  if (!room_feat_hold(x + w / 2, feet)) return 0;
  int bd = 1 << 30;
  for (int dy = -160; dy <= 160; dy += 8) for (int dx = -400; dx <= 400; dx += 8) {
    int tx = x + dx, tf = feet + dy, d = iabs(dx) > iabs(dy) ? iabs(dx) : iabs(dy);
    if (d < 32 || d >= bd || !gok(0, tx, tf, w, 0) || heap_hide(self, tx, tf, w, h) > 200 || !path_ok(0, x, feet, tx, tf, w, 0)) continue;
    bd = d; *ox = tx; *of = tf; }
  return bd < (1 << 30);
}
/* a trip to a given point, as wk_step's own, with no draws: on lv, or by the join to tlv; 0 when no join links the two */
static int wk_go(wk_t *k, int tlv, int wx, int wf) {
  int jn = -1, rt[2][2][2] = { { { 0 } } };
  if (tlv != k->lv && (jn = room_route(k->lv, tlv, rt)) < 0) return 0;
  k->walking = 1; k->tlv = tlv; k->jn = jn; k->tx = wx; k->tf = wf; k->ex = 0;
  if (tlv == k->lv) { k->leg = 0; wk_seg(k, wx, wf); if (!wk_len(k)) { wk_next(k); } }
  else { k->leg = 1; k->ax = rt[0][0][0] - k->w / 2; k->af = rt[0][0][1]; k->bx = rt[1][0][0] - k->w / 2; k->bf = rt[1][0][1]; wk_seg(k, k->ax, k->af); if (!wk_len(k)) wk_next(k); }
  return 1;
}
/* main's leftmost point at its top: where a rester leaves by and a traveller comes in (rooms.json rest.edge: left, level main) */
static void edge_point(int w, int *x, int *feet) { lvl_draw(0, 0, 0, w, g_xlo, g_xlo, g_rlo, g_rhi, x, feet); }
/* a rester's rest trip from where its own trip ended: its curl spot (else out), or off main's left end */
static int wk_rest_plan(wk_t *k) {
  if (k->rk == RK_CURL) { int ox, of; if (curl_spot(k->id, k->seed, k->lv, k->w, k->h, k->cw, k->x, k->feet, &ox, &of)) {
      int bx = ox - k->w / 2; if (bx == k->x && of == k->feet) { k->rs = RS_REST; k->hold = 1; return 1; }
      k->rs = RS_GOING; if (wk_go(k, k->lv, bx, of)) return 1; k->rs = RS_FINISH; }
    k->rk = RK_OUT; }
  int tx, tf; edge_point(k->w, &tx, &tf);
  if (k->lv == 0 && k->x == tx && k->feet == tf) { k->ex = 1; k->walking = 1; k->tlv = 0; k->leg = 0; wk_seg(k, g_lx - k->w - 2, k->feet); k->rs = RS_GOING; return 1; }
  k->rs = RS_GOING; if (wk_go(k, 0, tx, tf)) return 1;
  k->x = g_lx - k->w - 2; k->rs = RS_REST; k->hold = 1; return 1;   /* no way to main: it is simply out of sight */
}
/* a rester placed where it rests, the walk shown from its seed (a new walker that is not shown): out past the edge, or at its curl spot, or where it stands */
static void wk_rest_at(wk_t *k) {
  if (k->rk == RK_CURL) { int ox, of; if (curl_spot(k->id, k->seed, k->lv, k->w, k->h, k->cw, k->x, k->feet, &ox, &of)) { k->x = ox - k->w / 2; k->feet = of; k->rs = RS_REST; k->hold = 1; return; } k->rk = RK_OUT; }
  if (k->rk == RK_OUT) { int tx, tf; edge_point(k->w, &tx, &tf); k->lv = k->tlv = 0; k->x = g_lx - k->w - 2; k->feet = tf; }
  k->rs = RS_REST; k->hold = 1;
}
/* a rester shown again, or a traveller home: it comes in from the edge, or stands where it rested */
static void wk_enter(wk_t *k) {
  int tx, tf; edge_point(k->w, &tx, &tf); k->lv = k->tlv = 0; k->x = g_lx - k->w - 2; k->feet = tf; k->leg = 0; k->jn = -1; k->walking = 1; k->tx = tx; k->tf = tf; wk_seg(k, tx, tf); k->rs = RS_SHOWN; k->ex = 0; k->hold = 0;
}
static void wk_return(wk_t *k) {
  int was = k->rs, out = k->rk == RK_OUT || k->ex; k->rs = RS_SHOWN;
  if ((was == RS_REST && out) || (was == RS_GOING && k->ex)) { wk_enter(k); return; }
  k->ex = 0; k->hold = 0;
  if (g_stw > 0) { int hv = heap_hide(k->id, k->x, k->feet, k->w, k->h);   /* L4b2: it stands where it rested, which another figure may have taken since: not over, or under, one */
    if (hv > 20) { int x, f, l; if (pick_start(k, k->id, k->w, k->h, k->lv, &x, &f, &l) && heap_hide(k->id, x, f, k->w, k->h) < hv) { k->x = x; k->feet = f; k->lv = k->tlv = l; } } }
}
static void wk_step(wk_t *k) {   /* one step of this resident's own time */
  if (k->sh && k->leg <= 1 && call_mine(k->id) && wk_call(k)) return;   /* called over: she turns at once, whatever she was doing */
  if (!k->walking) {
    if (k->sh && k->fb.pool <= 0 && room_feat_hold(k->x + k->w / 2, k->feet)) k->idle = 0;   /* standing on a built feature: no idle there */
    if (k->idle > 0) { k->idle--; }
    if (k->idle > 0) return;
    if (census_travelling() >= g_trmax) return;   /* the ceiling: no trip starts while the most that may travel are travelling; it asks again on its next tick */
    if (!k->sh && k->rs == RS_FINISH) { if (k->rk == RK_BED) { k->rs = RS_REST; k->hold = 1; return; } wk_rest_plan(k); return; }   /* a rester: its trip is over, it goes to rest (a rest trip is a trip under the ceiling) */
    { int fx, ff; if (k->fb.pool <= 0 && hold_free(k->id, k->w, k->h, k->x, k->feet, &fx, &ff) && wk_go(k, 0, fx, ff)) return; }   /* standing on a built feature: it moves to the nearest free floor */
    /* a mibi of lower vigour rests again before her trip */
    if (k->vg > 0 && k->sh && k->fb.pool <= 0 && rest_again(k->vg, wr(k))) { k->idle = 25 + (int)(wr(k) % 38u); return; }
    fb_free(&k->fb);   /* a new trip leaves the feature she did something at */
    if (pool_trip_w(k)) return;
    unsigned r = wr(k); int nl = room_levels(), tlv = k->lv, jn = -1, rt[2][2][2] = { { { 0 } } };   /* one draw: the target level (1 trip in lvin changes level, when a join links the two and the raised cap allows) */
    if (nl > 1 && r % (unsigned)g_lvin == 0) { int to = k->lv ? 0 : 1 + (int)((r / (unsigned)g_lvin) % (unsigned)(nl - 1)); if ((to == 0 || raised_ok(k->id)) && lv_open(to, k->w) && (jn = room_route(k->lv, to, rt)) >= 0) tlv = to; }
    int ax = rt[0][0][0] - k->w / 2, af = rt[0][0][1], bx = rt[1][0][0] - k->w / 2, bf = rt[1][0][1];
    int wx = k->x, wf = k->feet, ok = 0, room = g_stw > 0 ? heap_gap(k->id, k->x, k->feet, k->w, k->h) : 0;   /* idle is over: a waypoint, up to eight tries */
    if (room > g_stw) room = g_stw;   /* a waypoint keeps a body's width (startWiden) from the others standing, or no nearer than now */
    for (int i = 0; i < 8 && !ok; i++) {
      unsigned a = wr(k), b = wr(k); lvl_draw(tlv, a, b, k->w, WIDE, WIDE, &wx, &wf);
      if (g_stw > 0 && (heap_gap(k->id, wx, wf, k->w, k->h) < room || heap_hide(k->id, wx, wf, k->w, k->h) > 200)) continue;   /* L4b2: nor a waypoint over, or under, another figure by more than a fifth */
      if (tlv == k->lv) ok = (iabs(wx - k->x) > iabs(wf - k->feet) ? iabs(wx - k->x) : iabs(wf - k->feet)) >= 32 && gok(tlv, wx, wf, k->w, 0) && path_ok(tlv, k->x, k->feet, wx, wf, k->w, 0);
      else ok = gok(tlv, wx, wf, k->w, 0) && path_ok(k->lv, k->x, k->feet, ax, af, k->w, 1) && path_ok(tlv, bx, bf, wx, wf, k->w, 1);   /* leg 2 skips the profile and keep-out samples: a join is walkable by definition */
    }
    if (!ok) { k->idle = 25 + (int)(wr(k) % 38u); return; }
    k->walking = 1; k->tlv = tlv; k->jn = jn; k->tx = wx; k->tf = wf;
    if (tlv == k->lv) { k->leg = 0; wk_seg(k, wx, wf); }
    else { k->leg = 1; k->ax = ax; k->af = af; k->bx = bx; k->bf = bf; wk_seg(k, ax, af); if (!wk_len(k)) wk_next(k); }
    return;
  }
  k->step++;
  { int dx = k->wx - k->x0, dy = k->wy - k->y0, ma = iabs(dx), mb = iabs(dy), M = ma > mb ? ma : mb, d = speed_dw(k->stage, k->step, k->fb.alo); if (d > M) d = M;
    if (ma >= mb) { k->x = k->x0 + (dx < 0 ? -d : d); k->feet = k->y0 + (dy < 0 ? -1 : 1) * ((d * mb * 2 + M) / (2 * M)); } else { k->feet = k->y0 + (dy < 0 ? -d : d); k->x = k->x0 + (dx < 0 ? -1 : 1) * ((d * ma * 2 + M) / (2 * M)); }
    if (d >= M) { k->x = k->wx; k->feet = k->wy; wk_next(k); } }
}

/* ---- residents with a moving set: every change on the resident's own 80 ms group tick, in the household tick of its group (40 ms, group j mod 2), the floor and caps of G10, the night of G7, the per-tick
   budget (architecture.md rule 2), the asleep form (UI/UX "Asleep in place") and the focus hold (game designer R4). Integers only, a pure function of the seeds, the props and the clock. A resident whose `moving` is "" is a still
   and walks exactly as above (wk_step). ---- */
extern int g_home_steps;
enum { C_REST, C_HOP, C_WALK, C_CURL, C_ASLEEP, C_WAKE, C_STIR, C_ACK };
enum { P_CROUCH, P_AIR, P_LAND, P_STAND };
typedef struct {
  char id[24], set[8], walk[96], shadow[96]; int stage; unsigned seed, s; int w, h, native, group, idx, fw, fh, fdx, fdy, bo, hasfig;   /* w, h: the atlas cell; the figure (the rule, measured once per atlas): its width fw and height fh, left fdx and top fdy in the cell, bo the cell row of its feet (no figure: fw = w, fdx = fdy = 0, bo = h) */
  const mv_stage_t *S;
  int x, feet, facing, clip, ct, phase, pt, cell, lift, dy, sh75;     /* the drawn box: (x, feet − h − lift + dy) */
  int dl, dfrom, dto, ddf, ddt;                                       /* a dither: its level (0 none), its from and to base cells and their dy */
  int rest, rested, vg, wx, wf, x0, f0, M, nh, hop, tripd, td0, arrived, settle_tried;
  int lv, leg, jn, tlv, ax, af, bx, bf, tx, tf;                       /* the level it stands on (on leg 2 the one it leaves), the leg (0 none, 1 to the join, 2 across it, 3 to the target), the join, the level it is going to, the join's ends (box x, feet) and the target */
  int want, focus, leave, focus_t, acked, deferred, stir_hold, pending_stir, wander, wander_left, wander_until, wander_wps;
  int rk, rs, sh, ex, cw;                                             /* cw: the curl's measured ink width (R4b-1b). R4b: where it rests (RK_*), its rest phase (RS_*), shown, on its way off the window's edge */
  fb_t fb;                                                            /* the behaviours at features (features.json) she may do and the one she is bound to; fb.wsent: whether the host was told she is doing it */
  long flip_due, curl_end, trip_start;
} mv_t;
static mv_t g_m[MAXR]; static int g_nm;
/* ---- the room's features (features.json): a mibi the props give behaviours (residents.<i>.does: a kind, the behaviour's index, its mode in, on or along) sometimes takes a free stand of that kind as the waypoint of a trip (one trip in wade.oneIn),
   does it (in or on: stands at the stand for wade.idle ticks of her own; along: walks across the span's row and stays at its far end for the same time) and walks on; never two at one feature. The room view only. In water she is drawn cut at the ankle by the water line,
   with small ripples; the host is told when she begins a behaviour and when she leaves it. ---- */

/* a curl's foot x `fx` with ink width `cw` is clear of every other curl at rest, ink to ink (the game designer: |xA - xB| >= ceil(inkA.w / 2) + ceil(inkB.w / 2) + gap, the measured curl ink, at most 96 wide), and of the bed's rect by the same test (R4b-1b) */
static int curl_clear(const char *self, int fx, int cw, int gap) {
  /* a curl at rest where it lies; one on its way to a spot at that spot (two cannot pick spots in the gap of each other) */
  for (int i = 0; i < g_nw; i++) { const wk_t *o = &g_w[i]; int go = o->rs == RS_GOING && !o->ex; if (!strcmp(o->id, self) || (o->rs != RS_REST && !go) || o->rk != RK_CURL) continue; if (iabs((go ? o->tx : o->x) + o->w / 2 - fx) < (cw + 1) / 2 + (o->cw + 1) / 2 + gap) return 0; }
  for (int i = 0; i < g_nm; i++) { const mv_t *o = &g_m[i]; int go = o->rs == RS_GOING && !o->ex; if (!strcmp(o->id, self) || (o->rs != RS_REST && !go) || o->rk != RK_CURL) continue; if (iabs((go ? o->tx : o->x) + o->fw / 2 - fx) < (cw + 1) / 2 + (o->cw + 1) / 2 + gap) return 0; }
  if (g_lw) for (int i = 0; i < *g_nlw; i++) { const wk_t *o = (const wk_t *)g_lw + i; if (!strcmp(o->id, self) || o->rs != RS_REST || o->rk != RK_CURL) continue; if (iabs(o->x + o->w / 2 - fx) < (cw + 1) / 2 + (o->cw + 1) / 2 + gap) return 0; }
  if (g_lm) for (int i = 0; i < *g_nlm; i++) { const mv_t *o = (const mv_t *)g_lm + i; if (!strcmp(o->id, self) || o->rs != RS_REST || o->rk != RK_CURL) continue; if (iabs(o->x + o->fw / 2 - fx) < (cw + 1) / 2 + (o->cw + 1) / 2 + gap) return 0; }
  if (*v_pstr("regions.bed.state")) { int b[4]; v_srect(sp(), hp("regions.bed.rect"), b); if (iabs(b[0] + b[2] / 2 - fx) < (cw + 1) / 2 + (b[2] + 1) / 2 + gap) return 0; }
  return 1;
}
/* the household the raised cap and the travelling ceiling read: pointers to every walker's state as it stands for the planner (the proposals of a household tick, the ones not yet kept of a screen's first frame, the kept ones) */
static const wk_t *cen_w[2 * MAXR]; static int cen_nw; static const mv_t *cen_m[2 * MAXR]; static int cen_nm;
static int census_raised(const char *skip) { int n = 0;
  for (int i = 0; i < cen_nw; i++) if (strcmp(cen_w[i]->id, skip) && cen_w[i]->rs != RS_REST && (cen_w[i]->lv > 0 || cen_w[i]->tlv > 0)) n++;
  for (int i = 0; i < cen_nm; i++) if (strcmp(cen_m[i]->id, skip) && cen_m[i]->rs != RS_REST && (cen_m[i]->lv > 0 || cen_m[i]->tlv > 0)) n++;
  return n; }   /* raised from the moment a walker commits to a climb until it ends leg 2 downward (a walker bound for a raised level counts at once, so that two never climb past the cap on one tick) */
static int mv_travelling(const mv_t *m);
static int census_travelling(void) { int n = 0; for (int i = 0; i < cen_nw; i++) n += cen_w[i]->walking; for (int i = 0; i < cen_nm; i++) n += mv_travelling(cen_m[i]); return n; }
/* the clear space on the ground line between a figure at (box x, feet) and the nearest shown resident it could overlap in depth (their boxes' feet ranges meet): the gap of the boxes' x ranges, negative when they overlap, 1<<20 with none.
   A walker is counted where it stands and, on a trip, where it is going. `self` is left out (its own id). Release 21e: the figure's own width at its scale, never a fixed span. */
static int heap_gap(const char *self, int x, int feet, int fw, int fh) {
  int best = 1 << 20, ay = feet + 1 - fh;
#define HEAP_ONE(ox, ofeet, ow, oh) do { int by_ = (ofeet) + 1 - (oh); if (ay < by_ + (oh) && by_ < ay + fh) { int g_ = x < (ox) ? (ox) - (x + fw) : x - ((ox) + (ow)); if (g_ < best) best = g_; } } while (0)
  for (int i = 0; i < cen_nw; i++) { const wk_t *o = cen_w[i]; if (!o->sh || !strcmp(o->id, self)) continue; HEAP_ONE(o->x, o->feet, o->w, o->h); if (o->walking) HEAP_ONE(o->tx, o->tf, o->w, o->h); }   /* the shown only: a curl at rest is counted by heap_hide (L4b2), not here, where the 25 px start margin over the curled leaves Home's narrow band no start for five shown (home.test R4b-1b: movers fell back to the leftmost point and overlapped) */
  for (int i = 0; i < cen_nm; i++) { const mv_t *o = cen_m[i]; if (!o->sh || !strcmp(o->id, self)) continue; HEAP_ONE(o->x, o->feet, o->fw, o->fh); }
#undef HEAP_ONE
  return best;
}
/* L4b2: how much a figure at (box x, feet) would cover or be covered by the others, summed, each in thousandths of the smaller of the two boxes (the boxes' overlap in x and in y); a curl at rest counts at its ink width, and the bed's sleepers as one figure. 0 with no overlap. `self` is left out */
static int heap_hide(const char *self, int x, int feet, int fw, int fh) {
  int worst = 0, ay = feet + 1 - fh;
  { int ns = strcmp(v_pstr("regions.bed.state"), "resting") == 0 ? v_plen("regions.bed.sleepers") : 0;   /* the bed's sleepers lie on the ground as figures too: nothing starts, or lies down, behind them */
    if (ns > 0 && ns <= MAXS) { int bw = v_sk(sp(), hp("regions.bed.sleepers.ink.max"), 0), bh = v_sk(sp(), hp("regions.bed.sleepers.ink.max"), 1), footY = v_si(sp(), hp("regions.bed.sleepers.footY"), 512), f0 = 1 << 20, f1 = -(1 << 20);
      for (int i = 0; i < ns; i++) { int f = v_sk(sp(), hp(v_fmt("regions.bed.sleepers.places.%d", ns)), i); if (f < f0) f0 = f; if (f > f1) f1 = f; }
      int zx = f0 - bw / 2, zw = f1 - f0 + bw, zh = bh * 5 / 6, by_ = footY - zh, vx_ = (x + fw < zx + zw ? x + fw : zx + zw) - (x > zx ? x : zx), vy_ = (ay + fh < footY ? ay + fh : footY) - (ay > by_ ? ay : by_);
      if (vx_ > 0 && vy_ > 0) { int a_ = fw * fh < zw * zh ? fw * fh : zw * zh, p_ = (int)((long)vx_ * vy_ * 1000 / a_); worst += p_; } } }
#define HIDE_ONE(ox, ofeet, ow, oh) do { int by_ = (ofeet) + 1 - (oh), vx_ = (x + fw < (ox) + (ow) ? x + fw : (ox) + (ow)) - (x > (ox) ? x : (ox)), vy_ = (ay + fh < by_ + (oh) ? ay + fh : by_ + (oh)) - (ay > by_ ? ay : by_); \
    if (vx_ > 0 && vy_ > 0) { int a_ = fw * fh < (ow) * (oh) ? fw * fh : (ow) * (oh), p_ = a_ > 0 ? (int)((long)vx_ * vy_ * 1000 / a_) : 0; worst += p_; } } while (0)
  for (int i = 0; i < cen_nw; i++) { const wk_t *o = cen_w[i]; int cu = o->rs == RS_REST && o->rk == RK_CURL; if ((!o->sh && !cu) || !strcmp(o->id, self)) continue;
    int ow = cu && o->cw > o->w ? o->cw : o->w, ox = o->x + o->w / 2 - ow / 2; HIDE_ONE(ox, o->feet, ow, o->h); if (o->walking) HIDE_ONE(o->tx, o->tf, o->w, o->h); }
  for (int i = 0; i < cen_nm; i++) { const mv_t *o = cen_m[i]; int cu = o->rs == RS_REST && o->rk == RK_CURL; if ((!o->sh && !cu) || !strcmp(o->id, self)) continue;
    int ow = cu && o->cw > o->fw ? o->cw : o->fw, ox = o->x + o->fw / 2 - ow / 2; HIDE_ONE(ox, o->feet, ow, o->fh); }
#undef HIDE_ONE
  return worst;
}
static int start_heap(int x, int feet, int fw, int fh) { return g_stw > 0 && heap_gap("", x, feet, fw, fh) < g_stw; }
typedef struct { int fig[4], cf[4], cp[2], qf[4], qp[2], asleep, care, ent, w, h; } sg_t;   /* a still's geometry from the props, kept until its walk has stepped */
static int in_props(const char *id, int nres) { for (int i = 0; i < nres; i++) if (!strcmp(v_pstr(v_fmt("regions.residents.%d.id", i)), id)) return 1; return 0; }
/* a screen's frame while the residents are built: the household is those kept so far and the ones of the last frame not yet reached (in the props still), so that a resident new to the props reads them all */
static void census_load(const wk_t *kw, int nkw, const mv_t *km, int nkm, int nres) {
  cen_nw = cen_nm = 0;
  for (int i = 0; i < nkw; i++) cen_w[cen_nw++] = &kw[i];
  for (int i = 0; i < nkm; i++) cen_m[cen_nm++] = &km[i];
  for (int i = 0; i < g_nw; i++) { int seen = 0; for (int j = 0; j < nkw; j++) if (!strcmp(kw[j].id, g_w[i].id)) seen = 1; if (!seen && in_props(g_w[i].id, nres)) cen_w[cen_nw++] = &g_w[i]; }
  for (int i = 0; i < g_nm; i++) { int seen = 0; for (int j = 0; j < nkm; j++) if (!strcmp(km[j].id, g_m[i].id)) seen = 1; if (!seen && in_props(g_m[i].id, nres)) cen_m[cen_nm++] = &g_m[i]; }
}
static void census_state(void) { cen_nw = g_nw; cen_nm = g_nm; for (int i = 0; i < g_nw; i++) cen_w[i] = &g_w[i]; for (int i = 0; i < g_nm; i++) cen_m[i] = &g_m[i]; }
typedef struct { char id[24], set[8], nap[96]; unsigned seed; int ct, cell, group, w, h, x, y; const mv_stage_t *S; } nap_t;   /* a bed sleeper with a nap set: curl and curl·b1 breathing on its group tick */
static nap_t g_nap[MAXS]; static int g_nnap;
static struct { unsigned s; uint32_t ids; long next_stir, wander_at, last_curl_end; char last_stir[24], last_wander[24]; int all_asleep, settle_open; } g_hh;
int g_mv_offgroup, g_mv_deferred, g_mv_tick_area, g_mv_worst_tick;   /* test hooks (face_test_offgroup, face_test_deferred, face_test_tick_area) */
static int g_mv_motion = 1;
static unsigned mr(mv_t *m) { m->s = m->s * 1664525u + 1013904223u; return m->s >> 16; }
static unsigned hr(void) { g_hh.s = g_hh.s * 1664525u + 1013904223u; return g_hh.s >> 16; }
/* the numbers live in vivarium.json rules.travel, rules.night, rules.tickBudget: one place for the three screens */
static int t80(int ms) { return ms / 80 > 0 ? ms / 80 : 1; }
static int loop_period(const mv_loop_t *l) { int p = 0; for (int i = 0; i < l->n; i++) p += t80(l->ms[i]); return p > 0 ? p : 1; }
static int loop_cell(const mv_loop_t *l, int ct) { int p = loop_period(l), t = ct % p; for (int i = 0; i < l->n; i++) { int d = t80(l->ms[i]); if (t < d) return l->cell[i]; t -= d; } return l->cell[0]; }
static int mv_in_asleep_form(const mv_t *m) { return m->clip == C_CURL || m->clip == C_ASLEEP || m->clip == C_STIR; }   /* the asleep form: curl, asleep or stir (the stir's crouch included); walker form in wake, breathe, hop and walk */
static int mv_frozen_ground(const mv_t *m) { return m->clip == C_CURL || m->clip == C_ASLEEP || m->clip == C_STIR || m->clip == C_WAKE; }   /* the ground point holds from the curl's first tick to the wake's last: its spot is held */
static int mv_travelling(const mv_t *m) { return (m->clip == C_HOP || m->clip == C_WALK) && !m->wander; }
static int mv_airborne(const mv_t *m) { return m->clip == C_HOP && m->phase == P_AIR; }
static int mv_awake(const mv_t *m) { return m->clip == C_REST || m->clip == C_HOP || m->clip == C_WALK || m->clip == C_ACK; }
/* a sleeper's spot (UI/UX item 11): [x + w/2 − 56, feet − 12, 112, 24] */
static int in_spot(const mv_t *o, int gx, int gf) { int fx = o->x + o->fw / 2; return gx >= fx - 56 && gx < fx + 56 && gf >= o->feet - 12 && gf < o->feet + 12; }
static int spot_taken(const mv_t *self, int x, int feet, int w) { for (int i = 0; i < g_nm; i++) { const mv_t *o = &g_m[i]; if (o != self && strcmp(o->id, self->id) && mv_frozen_ground(o) && in_spot(o, x + w / 2, feet)) return 1; } return 0; }
static int mv_rest_len(mv_t *m) { return 25 + (int)(mr(m) % 38u); }
static void mv_place(mv_t *m, int x, int f) { m->x = x; m->feet = f; }
/* along the trip's line, d of M (the major axis by d, the minor by Bresenham, as the stills' walk) */
static void mv_along(mv_t *m, int d) {
  int dx = m->wx - m->x0, dy = m->wf - m->f0, ma = dx < 0 ? -dx : dx, mb = dy < 0 ? -dy : dy, M = ma > mb ? ma : mb; if (!M) { mv_place(m, m->wx, m->wf); return; } if (d > M) d = M;
  if (ma >= mb) mv_place(m, m->x0 + (dx < 0 ? -d : d), m->f0 + (dy < 0 ? -1 : 1) * ((d * mb * 2 + M) / (2 * M)));
  else mv_place(m, m->x0 + (dx < 0 ? -1 : 1) * ((d * ma * 2 + M) / (2 * M)), m->f0 + (dy < 0 ? -d : d));
}
/* the segment of the trip that begins where the resident stands: toward (tx, tf) */
static void mv_seg(mv_t *m, int tx, int tf) {
  int dx = tx - m->x, dy = tf - m->feet; m->wx = tx; m->wf = tf; m->x0 = m->x; m->f0 = m->feet; m->M = iabs(dx) > iabs(dy) ? iabs(dx) : iabs(dy); if (dx) m->facing = dx > 0;
}
/* the clip of a segment that begins from rest: a hopper's crouch (a hop join's leg 2 is one hop), a walker's first cycle cell */
static void mv_clip_start(mv_t *m) {
  m->lift = 0; m->dy = 0; m->sh75 = 0; m->arrived = 0; m->pt = 1;
  if (m->S->hopper) { m->clip = C_HOP; m->phase = P_CROUCH; m->hop = 1; m->nh = m->leg == 2 && room_join_hop(m->jn) ? 1 : (m->M + m->S->hop_travel - 1) / m->S->hop_travel; if (m->nh < 1) m->nh = 1; m->cell = moving_walk_cell(m->S, "crouch"); }
  else { m->clip = C_WALK; m->tripd = 0; m->td0 = 0; m->cell = m->S->cycle_cell[0]; m->lift = m->cell == moving_walk_cell(m->S, "pass") ? m->S->pass_rise : 0; }
}
/* ---- her behaviours at the features: where she does one, the stand she goes to (one in wade.oneIn of her trips) and what is shown ---- */
static int fb_here(const fb_t *b, int cx, int feet) {   /* standing where she does the behaviour bound to her: its stand (a walk across: its far end) */
  if (b->pool <= 0 || b->pool > g_nstand) return 0;
  if (b->mode == FM_ALONG) return b->alo == 2 && cx == b->fe && feet == b->ff;   /* a walk along: its far end */
  if (b->mode == FM_TURN) return b->alo == 3 && cx == b->sx && feet == b->sf;   /* turning: back where it began */
  return feet == g_stand[b->pool - 1][1] && cx == g_stand[b->pool - 1][0];
}
/* doing it now: at the stand and standing still (in, on), or crossing or at the far end (along); `still`: she is not walking */
static int fb_doing(const fb_t *b, int cx, int feet, int still) { return b->pool > 0 && (b->mode >= FM_ALONG ? b->alo >= 2 : still && fb_here(b, cx, feet)); }
static void fb_free(fb_t *b) { b->pool = 0; b->alo = 0; }
static void fb_remap(fb_t *b) {   /* the stands are read again at each draw and their order moves when a feature finishes: she keeps her spot, not the index; a spot that is gone frees her */
  if (b->pool <= 0) return;
  for (int i = 0; i < g_nstand; i++) if (g_stand[i][2] == b->spot) { b->pool = i + 1; return; }
  fb_free(b);
}
static void fb_load(fb_t *b, const char *P) {   /* her behaviours here, from the props (residents.<i>.does) */
  b->n = 0; if (!FEAT) return;
  for (int j = 0, n = v_plen(v_fmt("%s.does", P)); j < n && b->n < 8; j++) {
    char q[64], mode[8]; snprintf(q, sizeof q, "%s.does.%d", P, j); snprintf(mode, sizeof mode, "%s", v_pstr(v_fmt("%s.mode", q)));
    int kid = room_kind_id(v_pstr(v_fmt("%s.kind", q)));
    if (kid >= 0) b->d[b->n++] = kid | v_pint(v_fmt("%s.idx", q), 0) << 4 | (!strcmp(mode, "turn") ? FM_TURN : !strcmp(mode, "along") ? FM_ALONG : !strcmp(mode, "on") ? 1 : 0) << 8; }
}
/* a free stand with a behaviour of hers at it: one of them, by the draw q; 1 with the stand in *oi and the behaviour in *ob */
static int fb_pick(const fb_t *b, const void *self, unsigned q, int cx, int feet, int *oi, int *ob) {
  int ci[32], cb[32], n = 0;
  for (int i = 0; i < g_nstand; i++) { if (pool_taken(self, i) || (cx == g_stand[i][0] && feet == g_stand[i][1])) continue;
    for (int j = 0; j < b->n && n < 32; j++) if ((b->d[j] & 15) == g_stand[i][3]) { ci[n] = i; cb[n++] = j; } }
  if (!n) return 0;
  int k = (int)((q / (unsigned)g_wade_in) % (unsigned)n); *oi = ci[k]; *ob = cb[k]; return 1;
}
/* binds her to the stand and the behaviour; the waypoint to go to first: the stand, or for a walk across the end of the span the draw q picks (fe: the other end) */
static void fb_bind(fb_t *b, int i, int j, unsigned q, int *sx, int *sf) {
  int md = b->d[j] >> 8, dir = (int)((q >> 9) & 1);
  b->pool = i + 1; b->spot = g_stand[i][2]; b->bi = (b->d[j] >> 4) & 15; b->mode = md; b->alo = md >= FM_ALONG;
  int walk = md >= FM_ALONG;   /* a walk along or turning: its two ends (x and feet each), the start by the draw */
  *sf = walk ? g_stand[i][6 + dir] : g_stand[i][1]; *sx = walk ? g_stand[i][4 + dir] : g_stand[i][0];
  b->fe = walk ? g_stand[i][5 - dir] : *sx; b->ff = walk ? g_stand[i][7 - dir] : *sf; b->sx = *sx; b->sf = *sf;
}
/* a walk along that would begin where she already stands (she ended the last at this end) begins at the other end instead: a leg of no length is never planned */
static void fb_other_end(fb_t *b, int *sx, int *sf, int w, int x, int feet) {
  if (b->mode < FM_ALONG || *sx != x || *sf != feet) return;
  int cx = b->sx, cf = b->sf; b->sx = b->fe; b->sf = b->ff; b->fe = cx; b->ff = cf; *sx = b->sx - w / 2; *sf = b->sf;
}
static int mv_doing(const mv_t *m) { return fb_doing(&m->fb, m->x + m->fw / 2, m->feet, m->clip == C_REST || m->clip == C_ACK); }   /* doing her behaviour now */
static int mv_wading(const mv_t *m) { return !(m->clip == C_HOP && m->lift > 0) && room_in_water(m->x + m->fw / 2, m->feet); }   /* her feet are in the water of a feature (at rest, walking in, out or across): cut at the ankle; not while a hop holds her above it */
static int pool_taken(const void *self, int i) { for (int k = 0; k < g_nw; k++) if ((const void *)&g_w[k] != self && g_w[k].sh && g_w[k].fb.pool == i + 1) return 1; for (int k = 0; k < g_nm; k++) if ((const void *)&g_m[k] != self && g_m[k].sh && g_m[k].fb.pool == i + 1) return 1; return 0; }   /* a stand somebody is at or bound for */
static void fb_remap_all(void) { for (int k = 0; k < g_nw; k++) fb_remap(&g_w[k].fb); for (int k = 0; k < g_nm; k++) fb_remap(&g_m[k].fb); }
static int fb_ground_r(int w, int x0, int f0, int sx, int sf, int fe, int ff, int relaxed) {   /* the walk to the start waypoint (box x sx) is open, and along to the far end; relaxed: from a join's end (as a trip's last leg) */
  return gok_ground(0, sx, sf, w, 0) && path_ok(0, x0, f0, sx, sf, w, relaxed) && ((fe == sx + w / 2 && ff == sf) || (gok_ground(0, fe - w / 2, ff, w, 0) && path_ok(0, sx, sf, fe - w / 2, ff, w, 0)));
}
static int fb_ground(int w, int x0, int f0, int sx, int sf, int fe, int ff) { return fb_ground_r(w, x0, f0, sx, sf, fe, ff, 0); }
/* a trip to a feature: one trip in wade.oneIn of a resident with a behaviour at a free built feature, on main (the feature is no obstacle: the walk's own ground and path tests); 1 with the trip begun */
static int pool_trip(mv_t *m) {
  if (m->fb.n <= 0 || g_nstand <= 0 || g_wade_in <= 0 || m->lv != 0) return 0;
  unsigned q = mr(m); if (q % (unsigned)g_wade_in) return 0;
  int i, b, sx, sf; if (!fb_pick(&m->fb, m, q, m->x + m->fw / 2, m->feet, &i, &b)) return 0;
  fb_t t = m->fb; fb_bind(&t, i, b, q, &sx, &sf); sx -= m->fw / 2; fb_other_end(&t, &sx, &sf, m->fw, m->x, m->feet);
  if (!fb_ground(m->fw, m->x, m->feet, sx, sf, t.fe, t.ff)) return 0;
  m->fb = t; m->tlv = 0; m->jn = -1; m->tx = sx; m->tf = sf; m->leg = 0; mv_seg(m, sx, sf); mv_clip_start(m); return 1;
}
static int pool_trip_w(wk_t *k) {   /* the stills' trip to a feature (pool_trip) */
  if (k->fb.n <= 0 || !k->sh || g_nstand <= 0 || g_wade_in <= 0 || k->lv != 0) return 0;
  unsigned q = wr(k); if (q % (unsigned)g_wade_in) return 0;
  int i, b, sx, sf; if (!fb_pick(&k->fb, k, q, k->x + k->w / 2, k->feet, &i, &b)) return 0;
  fb_t t = k->fb; fb_bind(&t, i, b, q, &sx, &sf); sx -= k->w / 2; fb_other_end(&t, &sx, &sf, k->w, k->x, k->feet);
  if (!fb_ground(k->w, k->x, k->feet, sx, sf, t.fe, t.ff)) return 0;
  k->fb = t; k->tlv = 0; k->jn = -1; k->tx = sx; k->tf = sf; k->leg = 0; k->walking = 1; wk_seg(k, sx, sf); return 1;
}
/* a call's trip to the stand of `spot`: the same bind and ground as pool_trip, with no draw of one in wade.oneIn;
   1 with the trip in t and its first waypoint (box x sx, feet sf). From a raised level (lv != 0) she goes down by her own join first:
   jv gets the join's two ends (box x, feet each) and its index; the way on starts at the join's lower end. */
static int call_plan(const fb_t *b0, const void *self, int w, int x, int feet, unsigned q, int spot, int lv, int jv[5], fb_t *t, int *sx, int *sf) {
  int i = -1, n = 0; for (int k = 0; k < g_nstand; k++) if (g_stand[k][2] == spot) i = k;
  int ox = x, of = feet;
  if (lv != 0) { int rt[2][2][2] = { { { 0 } } }; if ((jv[4] = room_route(lv, 0, rt)) < 0) return 0;
    jv[0] = rt[0][0][0] - w / 2; jv[1] = rt[0][0][1]; jv[2] = rt[1][0][0] - w / 2; jv[3] = rt[1][0][1];
    if (!path_ok(lv, x, feet, jv[0], jv[1], w, 1)) return 0; ox = jv[2]; of = jv[3]; }
  if (i < 0 || pool_taken(self, i) || (b0->pool == i + 1 && x + w / 2 == g_stand[i][0] && feet == g_stand[i][1])) return 0;
  for (int k = 0; k < b0->n; k++) n += (b0->d[k] & 15) == g_stand[i][3];
  if (!n) return 0;
  int pick = (int)((q >> 4) % (unsigned)n), j = 0;
  for (int k = 0; k < b0->n; k++) if ((b0->d[k] & 15) == g_stand[i][3] && pick-- == 0) { j = k; break; }
  *t = *b0; fb_bind(t, i, j, q, sx, sf); *sx -= w / 2; fb_other_end(t, sx, sf, w, ox, of);
  return fb_ground_r(w, ox, of, *sx, *sf, t->fe, t->ff, lv != 0);
}
/* no way open to the feature now: the host says so under the ring */
static void call_fail(void) { g_call.on = 0; wire_emit("{\"t\":\"callfail\"}"); }
static void fb_gone(const char *id) { char wb[160]; if (call_mine(id)) g_call.on = 0; snprintf(wb, sizeof wb, "{\"t\":\"wade\",\"id\":\"%.24s\",\"on\":0,\"gone\":1}", id); wire_emit(wb); }   /* she is no longer in the room the face draws (it starts anew, or she left it): the host drops her from its list of those at a feature and from the call */
static int mv_legs(mv_t *m);
static void mv_to_rest(mv_t *m, int fresh);
static int mv_call(mv_t *m) {
  fb_t t; int sx, sf, jv[5];
  if (!call_plan(&m->fb, m, m->fw, m->x, m->feet, mr(m), g_call.spot, m->lv, jv, &t, &sx, &sf)) { call_fail(); return 0; }
  g_call.on = 0; if (m->fb.pool > 0) m->leave = 1;   /* she leaves the feature she was at */
  m->fb = t; m->tlv = 0; m->tx = sx; m->tf = sf;
  if (m->lv == 0) { m->jn = -1; m->leg = 0; mv_seg(m, sx, sf); }
  else { m->jn = jv[4]; m->leg = 1; m->ax = jv[0]; m->af = jv[1]; m->bx = jv[2]; m->bf = jv[3]; mv_seg(m, m->ax, m->af); }
  if (!m->M && !mv_legs(m)) { mv_to_rest(m, 1); return 1; }   /* on the stand already: she rests there, no walk of no length */
  mv_clip_start(m); return 1;
}
static int wk_call(wk_t *k) {   /* the stills' call */
  fb_t t; int sx, sf, jv[5];
  if (!call_plan(&k->fb, k, k->w, k->x, k->feet, wr(k), g_call.spot, k->lv, jv, &t, &sx, &sf)) { call_fail(); return 0; }
  g_call.on = 0; k->fb = t; k->tlv = 0; k->tx = sx; k->tf = sf; k->walking = 1;
  if (k->lv == 0) { k->jn = -1; k->leg = 0; wk_seg(k, sx, sf); }
  else { k->jn = jv[4]; k->leg = 1; k->ax = jv[0]; k->af = jv[1]; k->bx = jv[2]; k->bf = jv[3]; wk_seg(k, k->ax, k->af); }
  if (!wk_len(k)) wk_next(k);   /* on the stand already: no walk of no length (wk_step divides by it) */
  return 1;
}
/* the segment ended on its waypoint: the next of the three legs (a leg of no length is skipped), 1; or the trip is over, 0 (lv is the target's) */
static int mv_legs(mv_t *m) {
  for (;;) {
    if (m->leg == 1) { m->leg = 2; mv_seg(m, m->bx, m->bf); }
    else if (m->leg == 2) { m->lv = m->tlv; m->leg = 3; mv_seg(m, m->tx, m->tf); }
    else if (m->fb.alo == 1) { m->fb.alo = 2; mv_seg(m, m->fb.fe - m->fw / 2, m->fb.ff); }   /* a walk along a feature: the far end is the next leg */
    else if (m->fb.alo == 2 && m->fb.mode == FM_TURN) { m->fb.alo = 3; mv_seg(m, m->fb.sx - m->fw / 2, m->fb.sf); }   /* turning at the end: back to where it began */
    else { m->leg = 0; m->lv = m->tlv;
      if (m->rs == RS_GOING) {   /* a rest trip's end: the way out goes on off the window's edge; a curler settles where it stands */
        if (m->rk == RK_OUT && !m->ex) { m->ex = 1; mv_seg(m, g_lx - m->fw - 2, m->feet); if (m->M) return 1; }
        m->rs = RS_REST; if (m->rk == RK_CURL) { m->want = 1; m->flip_due = g_wticks; m->settle_tried = 0; } }
      return 0; }
    if (m->M) return 1;
  }
}
/* the trip stops where it stands (focus): a change of level is given up, except on its leg 2, which it resumes on the ramp */
static void mv_stop(mv_t *m) { if (m->leg != 2) { fb_free(&m->fb); m->leg = 0; m->tlv = m->lv; if (m->rs == RS_GOING && !m->ex) m->rs = RS_FINISH; } }
/* a walker reached the end of a segment: it is placed on its waypoint, and the next leg begins at once (1) or the trip is over (0) */
static int mv_legs_after(mv_t *m) { mv_along(m, m->M); return mv_legs(m); }
/* a trip: one draw for the level and then a waypoint (8 tries: ≥ 32 px, off the keep-out, a clear path, not in another sleeper's spot), within ±3·travel for a hopper or ±reach for a wanderer, on its own level; with `lvl`, 1 trip in lvin
   is a change of level (a join links the two and the raised cap allows) by the three legs of (the rooms design §2.2); facing on the cut. A stop on leg 2 resumes there. */
static int mv_trip(mv_t *m, int reach, int lvl) {
  if (m->leg == 2) { mv_seg(m, m->bx, m->bf); if (!m->M && !mv_legs(m)) return 0; mv_clip_start(m); return 1; }
  if (m->fb.pool > 0) m->leave = 1;   /* she leaves it, ring or none */
  fb_free(&m->fb);   /* a new trip leaves the feature she did something at */
  if (lvl && reach <= 0 && pool_trip(m)) return 1;
  int ok = 0, wx = m->x, wf = m->feet, r = reach > 0 ? reach : m->S->hopper ? 3 * m->S->hop_travel : 0;
  unsigned q = mr(m); int nl = room_levels(), tlv = m->lv, jn = -1, rt[2][2][2] = { { { 0 } } };
  if (lvl && nl > 1 && q % (unsigned)g_lvin == 0) { int to = m->lv ? 0 : 1 + (int)((q / (unsigned)g_lvin) % (unsigned)(nl - 1)); if ((to == 0 || raised_ok(m->id)) && (jn = room_route(m->lv, to, rt)) >= 0) tlv = to; }
  int ax = rt[0][0][0] - m->fw / 2, af = rt[0][0][1], bx = rt[1][0][0] - m->fw / 2, bf = rt[1][0][1];
  int ok0 = 0, fb = 0, fwx = 0, fwf = 0;
  for (int i = 0; i < 8 && !ok; i++) {
    unsigned a = mr(m), b = mr(m);
    if (tlv == m->lv) {
      if (r > 0) lvl_draw(tlv, a, b, m->fw, m->x - r, m->x + r, m->feet - r, m->feet + r, &wx, &wf); else lvl_draw(tlv, a, b, m->fw, WIDE, WIDE, &wx, &wf);
      int dx = wx - m->x, dy = wf - m->feet, M = iabs(dx) > iabs(dy) ? iabs(dx) : iabs(dy);
      ok0 = M >= 32 && (reach <= 0 || M <= reach) && gok(tlv, wx, wf, m->fw, 0) && path_ok(tlv, m->x, m->feet, wx, wf, m->fw, 0) && !spot_taken(m, wx, wf, m->fw);
    } else {
      lvl_draw(tlv, a, b, m->fw, WIDE, WIDE, &wx, &wf);
      ok0 = gok(tlv, wx, wf, m->fw, 0) && path_ok(m->lv, m->x, m->feet, ax, af, m->fw, 1) && path_ok(tlv, bx, bf, wx, wf, m->fw, 1) && !spot_taken(m, wx, wf, m->fw);
    }
    /* L4b2: a waypoint that stands over, or under, another figure by more than a fifth is the last choice: the first valid draw is kept and used only when no draw is clear (a trip that is refused leaves the travelling count under its floor, G10) */
    ok = ok0 && (g_stw <= 0 || heap_hide(m->id, wx, wf, m->fw, m->fh) <= 200);
    if (ok0 && !fb) { fb = 1; fwx = wx; fwf = wf; }
  }
  if (!ok && fb) { ok = 1; wx = fwx; wf = fwf; }
  if (!ok) return 0;
  m->tlv = tlv; m->jn = jn; m->tx = wx; m->tf = wf; m->leg = 0;
  if (tlv == m->lv) mv_seg(m, wx, wf);
  else { m->leg = 1; m->ax = ax; m->af = af; m->bx = bx; m->bf = bf; mv_seg(m, ax, af); if (!m->M) mv_legs(m); }
  mv_clip_start(m);
  return 1;
}
/* R4b: a mover's rest, the stills' (wk_rest_plan and the rest): a trip to a given point, its curl spot or off main's left end, a placement where it rests, and the way back */
static int mv_go(mv_t *m, int tlv, int wx, int wf) {
  int jn = -1, rt[2][2][2] = { { { 0 } } };
  if (tlv != m->lv && (jn = room_route(m->lv, tlv, rt)) < 0) return 0;
  m->tlv = tlv; m->jn = jn; m->tx = wx; m->tf = wf; m->leg = 0; m->ex = 0;
  if (tlv == m->lv) mv_seg(m, wx, wf);
  else { m->leg = 1; m->ax = rt[0][0][0] - m->fw / 2; m->af = rt[0][0][1]; m->bx = rt[1][0][0] - m->fw / 2; m->bf = rt[1][0][1]; mv_seg(m, m->ax, m->af); if (!m->M && !mv_legs(m)) return 1; }
  mv_clip_start(m); return 1;
}
static int mv_rest_trip(mv_t *m) {
  if (m->rk == RK_CURL) { int ox, of; if (curl_spot(m->id, m->seed, m->lv, m->fw, m->fh, m->cw, m->x, m->feet, &ox, &of)) {
      int bx = ox - m->fw / 2; if (bx == m->x && of == m->feet) { m->rs = RS_REST; m->want = 1; m->flip_due = g_wticks; m->settle_tried = 0; return 1; }
      m->rs = RS_GOING; if (mv_go(m, m->lv, bx, of)) return 1; m->rs = RS_FINISH; }
    m->rk = RK_OUT; }
  int tx, tf; edge_point(m->fw, &tx, &tf);
  if (m->lv == 0 && m->x == tx && m->feet == tf) { m->ex = 1; m->tlv = 0; m->leg = 0; mv_seg(m, g_lx - m->fw - 2, m->feet); m->rs = RS_GOING; mv_clip_start(m); return 1; }
  m->rs = RS_GOING; if (mv_go(m, 0, tx, tf)) return 1;
  m->x = g_lx - m->fw - 2; m->rs = RS_REST; return 1;
}
static void mv_to_asleep(mv_t *m, int ct);
static int loop_period(const mv_loop_t *l);
static void mv_rest_at(mv_t *m) {   /* a new mover that is not shown: at rest already */
  if (m->rk == RK_CURL) { int ox, of; if (curl_spot(m->id, m->seed, m->lv, m->fw, m->fh, m->cw, m->x, m->feet, &ox, &of)) { m->x = ox - m->fw / 2; m->feet = of; m->rs = RS_REST; m->want = 1; mv_to_asleep(m, (int)(m->seed % (unsigned)loop_period(&m->S->asleep))); return; } m->rk = RK_OUT; }
  if (m->rk == RK_OUT) { int tx, tf; edge_point(m->fw, &tx, &tf); m->lv = m->tlv = 0; m->x = g_lx - m->fw - 2; m->feet = tf; }
  m->rs = RS_REST;
}
static void mv_enter(mv_t *m) {
  int tx, tf; edge_point(m->fw, &tx, &tf); m->lv = m->tlv = 0; m->x = g_lx - m->fw - 2; m->feet = tf; m->facing = 1; m->rs = RS_SHOWN; m->ex = 0; m->want = 0; m->wander = 0; mv_to_rest(m, 1); mv_go(m, 0, tx, tf);
}
static void mv_return(mv_t *m) {
  int was = m->rs, out = m->rk == RK_OUT || m->ex; m->rs = RS_SHOWN;
  if ((was == RS_REST && out) || (was == RS_GOING && m->ex)) { mv_enter(m); return; }
  m->ex = 0;
}
static void mv_to_rest(mv_t *m, int fresh) { if (fresh) m->leave = 0; m->clip = C_REST; m->ct = 0; m->phase = 0; m->pt = 0; m->lift = 0; m->dy = 0; m->sh75 = 0; m->dl = 0; m->cell = loop_cell(&m->S->breathe, 0); if (fresh) { m->rest = mv_rest_len(m); m->rested = 0; if (fb_here(&m->fb, m->x + m->fw / 2, m->feet) && g_wade_idle[1] >= g_wade_idle[0]) m->rest = g_wade_idle[0] + (int)(mr(m) % (unsigned)(g_wade_idle[1] - g_wade_idle[0] + 1)); } }   /* arrived at a feature: it stays for a while */
static void mv_to_asleep(mv_t *m, int ct) { m->clip = C_ASLEEP; m->ct = ct; m->lift = 0; m->dy = 0; m->sh75 = 0; m->dl = 0; m->cell = loop_cell(&m->S->asleep, ct); }
static void mv_dither(mv_t *m, int level, int from, int dyf, int to, int dyt) { m->dl = level; m->dfrom = from; m->dto = to; m->ddf = dyf; m->ddt = dyt; }
static void mv_curl_begin(mv_t *m) { m->clip = C_CURL; m->phase = 0; m->pt = 1; m->dl = 0; m->lift = 0; m->sh75 = 0; m->cell = moving_walk_cell(m->S, "crouch"); m->dy = m->S->curl_nlower > 0 ? m->S->curl_lower[0] : 0; }
static void mv_wake_begin(mv_t *m) { int cu = moving_walk_cell(m->S, "curl"), cr = moving_walk_cell(m->S, "crouch"); m->clip = C_WAKE; m->phase = 0; m->pt = 1; m->cell = cr; m->dy = 2; mv_dither(m, 4, cu, 0, cr, 2); }
static void mv_stir_begin(mv_t *m) { int cu = moving_walk_cell(m->S, "curl"), cr = moving_walk_cell(m->S, "crouch"); m->clip = C_STIR; m->phase = 0; m->pt = 1; m->cell = cr; m->dy = 2; m->pending_stir = 0; m->stir_hold = t80(m->S->stir_lo) + (int)(mr(m) % (unsigned)(t80(m->S->stir_hi) - t80(m->S->stir_lo) + 1)); mv_dither(m, 4, cu, 0, cr, 2); }
/* may a rest change begin now (R4): not under the ring, unless it has waited 60 s past its due time */
static int mv_may_flip(const mv_t *m, long j) { return !m->focus || (m->flip_due >= 0 && j - m->flip_due >= 1500); }
/* one own tick of a resident (the household tick of its group); `start` set when the scheduler started its trip; `air_ok` whether a crouch may lift off (≤ 2 airborne) */
static void mv_step(mv_t *m, long j, int air_ok) {
  const mv_stage_t *S = m->S; int cr = moving_walk_cell(S, "crouch"), cu = moving_walk_cell(S, "curl"), st = moving_walk_cell(S, "stand");
  if (m->focus) m->focus_t++;
  int callable = m->clip == C_REST || (m->clip == C_WALK && !S->hopper);   /* called over: she turns at once, from her rest or her walk */
  if (m->sh && call_mine(m->id) && m->leg <= 1 && callable && !m->want && !m->wander && !m->focus && mv_call(m)) return;
  switch (m->clip) {
  case C_REST:
    if (m->want && !m->wander && mv_may_flip(m, j)) {   /* a settle flip: curl where it stands (after one trip off another sleeper's spot) */
      if (m->leg == 2 && mv_trip(m, 0, 0)) return;   /* a stop on a ramp finishes its crossing before it curls */
      if (!m->settle_tried && spot_taken(m, m->x, m->feet, m->fw)) { m->settle_tried = 1; if (mv_trip(m, 0, 0)) return; }
      mv_curl_begin(m); return;
    }
    if (m->wander && j >= m->wander_until && m->ct >= 2 * loop_period(&S->breathe) && mv_may_flip(m, j)) { if (m->leg == 2 && mv_trip(m, 0, 0)) return; mv_curl_begin(m); return; }   /* at least two breaths */   /* the wanderer's rest is over: it curls where it stands */
    if (m->focus && m->focus_t >= 3 && !m->acked && !mv_in_asleep_form(m)) { m->acked = 1; m->clip = C_ACK; m->pt = 1; m->cell = cr; m->ct = 0; return; }   /* G4: the ring still on it 3 ticks after focus: crouch, then stand */
    m->ct++; if (!m->focus) { m->rested++; if (m->rest > 0) m->rest--; }
    m->cell = loop_cell(&S->breathe, m->ct); return;
  case C_ACK:
    if (++m->pt > t80(S->ack_crouch)) mv_to_rest(m, 0); return;
  case C_HOP: {
    int nA = S->hop_nlift > 0 ? S->hop_nlift : 1;
    if (m->phase == P_CROUCH) {
      if (m->focus && m->hop >= 1 && !m->arrived) { m->cell = st; mv_stop(m); mv_to_rest(m, 1); return; }   /* focus: it stops on its next beat */
      if (++m->pt > t80(S->hop_crouch)) { if (!air_ok) { m->pt--; return; } m->phase = P_AIR; m->pt = 1; }
      else return;
    } else if (m->phase == P_AIR) { if (++m->pt > nA) { m->phase = P_LAND; m->pt = 1; m->lift = 0; m->sh75 = 0; m->cell = cr; return; } }
    else if (m->phase == P_LAND) { if (++m->pt > t80(S->hop_land)) {
        if (m->focus) { mv_stop(m); mv_to_rest(m, 1); return; }   /* under the ring it stops where the arc landed */
        m->phase = P_STAND; m->pt = 1; m->cell = st; } return; }
    else { if (++m->pt > t80(S->hop_stand)) {
        if (m->focus) { mv_stop(m); mv_to_rest(m, 1); return; }
        if (m->hop >= m->nh) { if (mv_legs(m)) { m->hop = 1; m->nh = m->leg == 2 && room_join_hop(m->jn) ? 1 : (m->M + S->hop_travel - 1) / S->hop_travel; if (m->nh < 1) m->nh = 1; m->phase = P_CROUCH; m->pt = 1; m->cell = cr; return; }   /* the next leg's first hop: no rest between legs */
          mv_to_rest(m, 1); return; }   /* the trip ends on its waypoint after the last stand */
        m->hop++; m->phase = P_CROUCH; m->pt = 1; m->cell = cr; } return; }   /* each hop is crouch, air, land, stand */
    /* an air tick: the lift from the table, the travel spread over the air ticks, d = M·((h − 1)·5 + j) / (nh·5) */
    m->cell = moving_walk_cell(S, "air"); m->lift = S->hop_lift[m->pt - 1]; m->sh75 = S->sh75[m->pt - 1];
    mv_along(m, m->M * ((m->hop - 1) * nA + m->pt) / (m->nh * nA)); return; }
  case C_WALK: {
    int pass = moving_walk_cell(S, "pass"), period = 0; for (int i = 0; i < S->cycle_n; i++) period += t80(S->cycle_ms[i]);
    if (m->arrived) { if (m->cell == pass) { m->lift = 0; mv_to_rest(m, 1); } else { m->cell = pass; m->lift = S->pass_rise; } return; }   /* arrival on a step cuts to pass, holds 80, then stand */
    if (m->focus) { mv_stop(m); m->arrived = 1; if (m->cell != pass) { m->cell = pass; m->lift = S->pass_rise; } else { mv_to_rest(m, 1); } return; }
    m->tripd++;
    { int d = speed_dw(m->stage, m->tripd - m->td0, m->fb.alo); if (d >= m->M) { d = m->M; if (mv_legs_after(m)) { m->td0 = m->tripd; } else m->arrived = 1; } else mv_along(m, d); }   /* the speed of its stage (rules.walk.speed); at the end of a leg that is not the last, the next begins on the same step */
    { int t = m->tripd % period, c = S->cycle_cell[0]; for (int i = 0; i < S->cycle_n; i++) { int dd = t80(S->cycle_ms[i]); if (t < dd) { c = S->cycle_cell[i]; break; } t -= dd; } m->cell = c; }
    m->lift = m->cell == pass ? S->pass_rise : 0;
    return; }
  case C_CURL:
    if (m->phase == 0) { if (++m->pt > t80(S->curl_crouch)) { m->phase = 1; m->pt = 1; mv_dither(m, 4, cr, m->dy, cu, 0); return; } if (m->pt - 1 < S->curl_nlower) m->dy += S->curl_lower[m->pt - 1]; return; }
    if (m->phase == 1) { if (++m->pt > 4) { m->phase = 2; m->pt = 1; m->dl = 0; m->dy = 0; m->cell = cu; m->curl_end = j; g_hh.last_curl_end = j; if (m->wander) { m->wander = 0; g_hh.all_asleep = 0; } return; } m->dl = 4 * m->pt; return; }
    if (++m->pt > t80(S->curl_after)) mv_to_asleep(m, 0);
    return;
  case C_ASLEEP:
    if (!m->want && !m->wander && mv_may_flip(m, j)) { mv_wake_begin(m); return; }   /* a wake flip */
    if (m->pending_stir && !m->focus) { mv_stir_begin(m); return; }
    m->ct++; m->cell = loop_cell(&S->asleep, m->ct); return;
  case C_WAKE:
    if (m->phase == 0) { if (++m->pt > 4) { m->phase = 1; m->pt = 1; m->dl = 0; m->cell = cr; m->dy = 2; } else m->dl = 4 * m->pt; return; }
    if (++m->pt > t80(S->wake_crouch)) {   /* stand, risen to its line; then breathe from b0 */
      mv_to_rest(m, 1);
      if (m->wander) { m->wander_wps = 1 + (int)(mr(m) % 2u); if (!mv_trip(m, v_si("vivarium", "rules.night.reach", 200), 0)) m->wander_wps = 0; else m->wander_wps--; }
    }
    return;
  case C_STIR:
    if (m->phase == 0) { if (++m->pt > 4) { m->phase = 1; m->pt = 1; m->dl = 0; m->cell = cr; m->dy = 2; } else m->dl = 4 * m->pt; return; }
    if (m->phase == 1) { if (++m->pt > m->stir_hold) { m->phase = 2; m->pt = 1; mv_dither(m, 4, cr, 2, cu, 0); } return; }
    if (++m->pt > 4) { mv_to_asleep(m, 0); m->dy = 0; } else m->dl = 4 * m->pt; return;
  }
}
/* the box the picture takes, and its shadow's, for the budget: a change's area is the union of the old and new boxes plus the shadow's when it changes */
static void mv_box(const mv_t *m, int b[4]) { b[0] = m->x - m->fdx; b[1] = m->feet - m->bo - m->lift + m->dy; b[2] = m->w; b[3] = m->h; }
static int mv_shown_cell(const mv_t *m) { return moving_shown(m->S, m->cell, m->facing, m->native); }
static int uarea(const int a[4], const int b[4]) { int x0 = a[0] < b[0] ? a[0] : b[0], y0 = a[1] < b[1] ? a[1] : b[1], x1 = a[0] + a[2] > b[0] + b[2] ? a[0] + a[2] : b[0] + b[2], y1 = a[1] + a[3] > b[1] + b[3] ? a[1] + a[3] : b[1] + b[3]; return (x1 - x0) * (y1 - y0); }
static int mv_change_area(const mv_t *o, const mv_t *n) {
  int a[4], b[4]; mv_box(o, a); mv_box(n, b);
  int pic = (a[0] != b[0] || a[1] != b[1] || mv_shown_cell(o) != mv_shown_cell(n) || o->dl != n->dl || (n->dl && (o->dfrom != n->dfrom || o->dto != n->dto))) ? uarea(a, b) : 0;
  int sa[4] = { o->x - o->fdx, o->feet - 16, o->w, 16 }, sb[4] = { n->x - n->fdx, n->feet - 16, n->w, 16 };
  int sh = (o->x != n->x || o->feet != n->feet || o->sh75 != n->sh75) ? uarea(sa, sb) : 0;
  return pic + sh;
}
/* the change's class (§2.3 item 7): 1 mid-trip moves, 2 breaths and sleepers' cells, 3 trip starts, 4 one-shots */
static int mv_class(const mv_t *o, const mv_t *n) {
  if ((o->clip == C_HOP || o->clip == C_WALK)) return 1;
  if (o->clip == C_REST && (n->clip == C_HOP || n->clip == C_WALK)) return 3;
  if (o->clip == n->clip && (o->clip == C_REST || o->clip == C_ASLEEP)) return 2;
  return 4;
}
/* the household tick j (group j mod 2): the night's choices, the trip starts (G10), every changed resident by class inside the budget; returns the changes applied */
static int mv_household(long j) {
  int grp = (int)(j & 1), budget = v_si("vivarium", "rules.tickBudget", 148000), fdiv = v_si("vivarium", "rules.travel.floorDiv", 3), cmin = v_si("vivarium", "rules.travel.capMin", 4), cdiv = v_si("vivarium", "rules.travel.capDiv", 2), amax = v_si("vivarium", "rules.travel.airborne", 2), minrest = v_si("vivarium", "rules.travel.minRest", 25);
  int N = 0, trav = 0, air = 0, asleepN = 0, wanderUp = 0, allAsleep = g_nm > 0, settling = 0, stillsWalking = 0;
  for (int i = 0; i < g_nw; i++) stillsWalking += g_w[i].walking;   /* the stills' trips count toward the ceiling too */
  census_state();
  for (int i = 0; i < g_nm; i++) { mv_t *m = &g_m[i]; if (m->wander && !m->want && (m->clip == C_REST || m->clip == C_HOP || m->clip == C_WALK)) m->wander = 0;   /* a wanderer whose own rest flips to awake joins N where it stands */
    if (m->pending_stir && m->focus) { m->pending_stir = 0; g_hh.next_stir = j; }   /* a due stir never lands on a focused sleeper: it goes to another */ }
  for (int i = 0; i < g_nm; i++) { mv_t *m = &g_m[i]; if (m->sh && mv_awake(m) && !m->focus && !m->wander) N++; if (mv_travelling(m)) trav++; if (mv_airborne(m)) air++; if (m->sh && m->clip == C_ASLEEP) asleepN++; if (m->wander) wanderUp = 1; if (m->sh && !m->want) allAsleep = 0; if (m->clip != C_ASLEEP && m->want && m->sh) settling = 1; }
  for (int i = 0, n = v_plen("regions.residents"); i < n; i++) if (v_pbool(v_fmt("regions.residents.%d.shown", i), 1) && strcmp(v_pstr(v_fmt("regions.residents.%d.rest", i)), "asleep") != 0) allAsleep = 0;   /* only the shown count: a rester is out of the night's stirs and wanders (R4b) */
  for (int i = 0; i < g_nm; i++) { mv_t *m = &g_m[i]; if (!m->sh && m->rs == RS_FINISH && m->rk == RK_BED && m->clip == C_REST && !m->focus) m->rs = RS_REST; }   /* a rester bound for the bed rests where it stands once its trip is over (its sleeper on the bed draws) */   /* every resident at home asleep (a still has no rest: it is awake) */
  /* G7: the stir, one every 250–500 ticks across the household while one is asleep (none while one wanders, never a focused sleeper, never in the 20 s after its own curl, never the last one twice) */
  int s_lo = v_si("vivarium", "rules.night.stir.0", 250), s_hi = v_si("vivarium", "rules.night.stir.1", 500), w_lo = v_si("vivarium", "rules.night.wander.0", 3000), w_hi = v_si("vivarium", "rules.night.wander.1", 4500), after = v_si("vivarium", "rules.night.afterCurl", 250);
  if (!asleepN || wanderUp) { if (!asleepN) g_hh.next_stir = -1; }
  else {
    if (g_hh.next_stir < 0) g_hh.next_stir = j + 2L * (s_lo + (long)(hr() % (unsigned)(s_hi - s_lo + 1)));
    if (j >= g_hh.next_stir) {
      int el[MAXR], ne = 0;
      for (int i = 0; i < g_nm; i++) { mv_t *m = &g_m[i]; if (m->sh && m->clip == C_ASLEEP && !m->focus && !m->pending_stir && j - m->curl_end >= 2L * after && !(asleepN >= 2 && !strcmp(m->id, g_hh.last_stir))) el[ne++] = i; }
      if (ne) { mv_t *m = &g_m[el[hr() % (unsigned)ne]]; m->pending_stir = 1; snprintf(g_hh.last_stir, sizeof g_hh.last_stir, "%s", m->id); g_hh.next_stir = j + 2L * (s_lo + (long)(hr() % (unsigned)(s_hi - s_lo + 1))); }
    }
  }
  /* G7: the wanderer, when every resident is asleep and settled: every 3,000–4,500 ticks one wakes (juveniles first, then adults, never an elder, never the last one twice), from the end of the last curl */
  if (allAsleep && !settling && !wanderUp) {
    if (!g_hh.all_asleep) { g_hh.all_asleep = 1; g_hh.wander_at = (g_hh.last_curl_end > 0 ? g_hh.last_curl_end : j) + 2L * (w_lo + (long)(hr() % (unsigned)(w_hi - w_lo + 1))); }
    if (j >= g_hh.wander_at) {
      int el[MAXR], ne = 0, n2 = 0;
      for (int pass = 0; pass < 2 && !ne; pass++) { n2 = 0; for (int i = 0; i < g_nm; i++) if (g_m[i].sh && g_m[i].stage == pass && g_m[i].clip == C_ASLEEP) n2++;
        for (int i = 0; i < g_nm; i++) { mv_t *m = &g_m[i]; if (m->sh && m->stage == pass && m->clip == C_ASLEEP && !m->focus && !(n2 >= 2 && !strcmp(m->id, g_hh.last_wander))) el[ne++] = i; } }
      if (ne) { mv_t *m = &g_m[el[hr() % (unsigned)ne]]; m->wander = 1; m->pending_stir = 0; snprintf(g_hh.last_wander, sizeof g_hh.last_wander, "%s", m->id);
        m->wander_until = j + 2L * (v_si("vivarium", "rules.night.awake.0", 250) + (long)(mr(m) % (unsigned)(v_si("vivarium", "rules.night.awake.1", 750) - v_si("vivarium", "rules.night.awake.0", 250) + 1)));
        mv_wake_begin(m); g_hh.all_asleep = 0; }
    }
  } else if (!allAsleep) g_hh.all_asleep = 0;
  /* the proposals: each resident of this group stepped on a copy */
  typedef struct { int i, cls, area; mv_t n; } prop_t;
  prop_t pr[MAXR]; int np = 0, at[MAXR];
  for (int i = 0; i < g_nm; i++) at[i] = -1;
  /* every resident of this group steps first (a trip that ends on this tick ends before the scheduler counts), then the scheduler starts trips from those still at rest */
  for (int i = 0; i < g_nm; i++) {
    mv_t *m = &g_m[i]; if (m->group != grp) continue;
    if (m->rs == RS_REST && m->rk != RK_CURL) continue;   /* a rester out of sight (off the edge, or on the bed) does not step */
    mv_t c = *m; int leaving = mv_airborne(m) && m->pt >= m->S->hop_nlift; if (leaving) air--;
    int ok = air < amax; int wasAir = mv_airborne(&c); mv_step(&c, j, ok); if (!wasAir && mv_airborne(&c)) air++;
    if (c.clip == C_REST && m->wander && c.wander && m->clip != C_REST) { /* arrived on a wanderer's waypoint: the next, or rest */ if (c.wander_wps > 0 && mv_trip(&c, v_si("vivarium", "rules.night.reach", 200), 0)) c.wander_wps--; }
    at[i] = np; pr[np].i = i; pr[np].n = c; cen_m[i] = &pr[np].n; np++;   /* what the planner reads of this resident now: its proposal */
  }
  trav = stillsWalking; for (int i = 0; i < g_nm; i++) if (at[i] >= 0 ? mv_travelling(&pr[at[i]].n) : mv_travelling(&g_m[i])) trav++;
  int cap = (N + cdiv - 1) / cdiv; if (cap < cmin) cap = cmin; if (cap > g_trmax) cap = g_trmax;   /* G10: min(rules.travel.max, max(capMin, ⌈N/capDiv⌉)) */ int fl = (N + fdiv - 1) / fdiv, tried[MAXR] = { 0 };
  /* the floor holds on every frame: a trip of the other group that ends on that group's next tick (40 ms on) is not counted toward the floor here, so its successor starts on this tick, never a tick late */
  int ending = 0; for (int i = 0; i < g_nm; i++) { const mv_t *m = &g_m[i]; if (m->group == grp || !mv_travelling(m)) continue;
    if ((m->clip == C_HOP && m->phase == P_STAND && m->pt + 1 > t80(m->S->hop_stand) && m->hop >= m->nh) || (m->clip == C_WALK && m->arrived && m->cell == moving_walk_cell(m->S, "pass"))) ending++; }
  for (int i = 0; i < g_nm && cap > trav; i++) {   /* a mibi at rest on a built feature's footprint or near lip (not wading in it): a trip to the nearest free floor, ahead of the draws */
    mv_t *m = &g_m[i]; if (m->group != grp || m->clip != C_REST || at[i] < 0 || pr[at[i]].n.clip != C_REST || m->focus || m->want || m->wander || m->fb.pool > 0 || !m->sh || m->lv != 0 || !g_mv_motion) continue;
    int fx, ff; mv_t c = pr[at[i]].n; if (!hold_free(c.id, c.fw, c.fh, c.x, c.feet, &fx, &ff)) continue;
    if (mv_go(&c, 0, fx, ff)) { pr[at[i]].n = c; tried[i] = 1; trav++; } }
  for (int pass = 0; pass < 2; pass++) {   /* G10: rest run out, longest first, while travelling < cap; then rested ≥ minRest, longest first, while travelling < floor */
    for (;;) {
      if (pass == 0 ? trav >= cap : trav - ending >= fl || trav >= cap) break;
      int best = -1;
      for (int i = 0; i < g_nm; i++) { mv_t *m = &g_m[i]; if (m->group != grp || tried[i] || m->clip != C_REST || at[i] < 0 || pr[at[i]].n.clip != C_REST || m->focus || m->want || m->wander || !g_mv_motion) continue;
        const mv_t *q = &pr[at[i]].n; if (q->rs == RS_REST) continue; if (!q->sh && q->rs == RS_FINISH) { if (q->rk == RK_BED) continue; } else if (pass == 0 ? q->rest > 0 : q->rested < minrest) continue;   /* its rest as of this tick; a rester's trip to rest does not wait for it (R4b) */
        if (best < 0 || q->rested > pr[at[best]].n.rested) best = i; }
      if (best < 0) break;
      tried[best] = 1; mv_t c = pr[at[best]].n;
      /* a mibi of lower vigour rests again before her trip (S5) */
      if (c.vg > 0 && c.sh && c.fb.pool <= 0 && rest_again(c.vg, mr(&c))) {
        mv_t *q = &pr[at[best]].n; q->s = c.s; q->rest = mv_rest_len(q); q->rested = 0; continue; }
      if (!c.sh && c.rs == RS_FINISH ? mv_rest_trip(&c) : mv_trip(&c, 0, 1)) { pr[at[best]].n = c; trav++; }
      else { mv_t *q = &pr[at[best]].n; q->s = c.s; q->rest = mv_rest_len(q); q->rested = 0; }   /* eight draws failed: it rests again, and the next is tried */
    }
  }
  for (int k = 0; k < np; k++) { mv_t *o = &g_m[pr[k].i]; pr[k].area = mv_change_area(o, &pr[k].n); pr[k].cls = mv_class(o, &pr[k].n); }
  /* nap sleepers: class 2 */
  int used = 0, applied = 0;
  /* order: class, then a deferred change first, then props order */
  for (int a = 1; a < np; a++) { prop_t t = pr[a]; int b = a - 1;
    while (b >= 0) { int ka = t.cls * 4 - g_m[t.i].deferred, kb = pr[b].cls * 4 - g_m[pr[b].i].deferred; if (kb < ka || (kb == ka && pr[b].i < t.i)) break; pr[b + 1] = pr[b]; b--; }
    pr[b + 1] = t; }
  for (int k = 0; k < np; k++) {
    mv_t *o = &g_m[pr[k].i];
    if (pr[k].area && used + pr[k].area > budget) { o->deferred = 1; g_mv_deferred++; continue; }   /* deferred: its clip does not advance this tick and goes first in its class next own tick */
    used += pr[k].area; if (pr[k].area) { applied++; g_home_steps++; }
    if (mv_travelling(&pr[k].n) && !mv_travelling(o)) pr[k].n.trip_start = j;
    *o = pr[k].n; o->deferred = 0;
  }
  for (int i = 0; i < g_nnap; i++) { nap_t *z = &g_nap[i]; if (z->group != grp) continue; z->ct++; int c = loop_cell(&z->S->asleep, z->ct); if (c != z->cell) { int area = z->w * z->h; if (used + area > budget) { z->ct--; g_mv_deferred++; continue; } used += area; z->cell = c; applied++; g_home_steps++; } }
  g_mv_tick_area = used; if (used > g_mv_worst_tick) g_mv_worst_tick = used;
  return applied;
}

/* ---- what the last draw put where (the focus reads these boxes) ---- */
typedef struct { char id[24]; char name[40]; char pic[96], stand[96]; int juvenile, waiting, sleeper, box[4], draw[4], mv, nap, asleep, ink[4], rank, hasfig, curled, curlst, sbox[4], hidden, carried, care, ringDx, ringDy; char ring[48], mark[64], emark[64], picm[96]; int fleft; unsigned seed; } ent_t;   /* hasfig: box is the figure's, draw the picture's; sbox: the slot a stand picture takes; hidden: a rester out of sight (off the window's edge, or resting on the bed: its sleeper draws) is neither drawn nor a target (R4b) */   /* box: the focus target's; draw: where the picture goes; mv / nap: the moving resident or nap sleeper (-1: a still); asleep: the asleep form, ink its ink box */
static ent_t g_e[MAXR + MAXS]; static int g_ne;
int g_home_steps;   /* test hook: the residents that stepped since face_frame began (face_test_steps) */

/* the walk's clock: at most one group tick a frame (a late frame steps the next group only and the time past that tick is dropped by moving the walk's origin later in whole ticks); the moving household runs on the tick it applies */
static int walk_clock(uint32_t now) {
  if (library_swap_pending(now)) return 0;   /* the Library's breathing swap is 124,528 px: the residents do not step on its frame (build spec 4.2), and take their tick on the next */
  long due = (long)((now - g_t0) / STEP_MS) + 1;
  if (due > g_wticks + 1) { g_t0 += (uint32_t)(due - g_wticks - 1) * STEP_MS; due = g_wticks + 1; }
  if (due <= g_wticks) return 0;
  g_wticks = due;
  return (g_nm || g_nnap) ? mv_household(g_wticks - 1) : 0;
}
/* a moving resident new to the props: at its seed's start point on the current tick (no replay), in its rest: asleep in the asleep loop at phase seed mod 60, awake breathing at phase seed mod the breath's period */
static void mv_init(mv_t *m, const char *id, unsigned seed, const char *set, int stage, const mv_stage_t *S, int w, int h, const int fig[4], int want, const mv_t *earlier, int ne) {
  memset(m, 0, sizeof *m); snprintf(m->id, sizeof m->id, "%s", id); snprintf(m->set, sizeof m->set, "%s", set); m->seed = seed; m->s = seed; m->stage = stage; m->S = S; m->w = w; m->h = h; m->hasfig = fig != NULL; m->fw = fig ? fig[2] : w; m->fh = fig ? fig[3] : h; m->fdx = fig ? fig[0] : 0; m->fdy = fig ? fig[1] : 0; m->bo = fig ? fig[1] + fig[3] - 1 : h; m->want = want; m->flip_due = -1; m->curl_end = -100000; m->trip_start = 0;
  { const mv_set_t *ms = moving_set(set); m->native = ms ? ms->native_right : 1; }
  unsigned r = mr(m); int nl = room_levels(), lv = nl > 1 && r % (unsigned)g_lvin == 0 && raised_ok(id) ? 1 + (int)((r / (unsigned)g_lvin) % (unsigned)(nl - 1)) : 0;   /* one draw: the level (1 start in lvin, while the raised cap allows) */
  int x = 32, feet = 300, ok = 0;
  for (int i = 0; i < 8 && !ok; i++) { unsigned a = mr(m), b = mr(m); lvl_draw(lv, a, b, m->fw, WIDE, WIDE, &x, &feet); ok = gok(lv, x, feet, m->fw, 0) && !start_heap(x, feet, m->fw, m->fh);   /* L4b2: a start lies on no other figure (more tries: the search is wider) */
    if (ok && want) for (int k = 0; k < ne; k++) if (earlier[k].want && in_spot(&earlier[k], x + m->fw / 2, feet)) ok = 0; }   /* at screen show, asleep: not in an earlier sleeper's spot */
  if (!ok) { lv = 0; if (!free_start(seed, m->fw, &x, &feet)) lvl_draw(0, 0, 0, m->fw, g_xlo, g_xlo, g_rlo, g_rhi, &x, &feet); }   /* all eight failed: one of main's free stops by the seed, else main's leftmost point at its top */
  m->lv = m->tlv = lv; m->x = x; m->feet = feet; m->facing = (int)(mr(m) & 1u); m->rest = mv_rest_len(m); m->rested = 0;
  if (want) mv_to_asleep(m, (int)(seed % (unsigned)loop_period(&S->asleep))); else { mv_to_rest(m, 0); m->ct = (int)(seed % (unsigned)loop_period(&S->breathe)); m->cell = loop_cell(&S->breathe, m->ct); }
}

/* the stills' ticks up to the screen's time `rel`, in the order of their times (one household tick at a time; ties by props order): a still reads the household as it stood at its own tick */
static void stills_step(uint32_t rel) {
  long due[MAXR]; int px[MAXR], pf[MAXR];
  for (int i = 0; i < g_nw; i++) { wk_t *k = &g_w[i]; unsigned off = 40u * (unsigned)(k->pi & 1); due[i] = rel >= off ? (long)((rel - off) / 80u) + 1 : 0; if (due[i] - k->done > 4000) k->done = due[i] - 4000;   /* a long gap: catch up no further than the route repeats */
    px[i] = k->x; pf[i] = k->feet; }
  census_state();
  for (;;) {
    int best = -1; long bt = 0;
    for (int i = 0; i < g_nw; i++) if (g_w[i].done < due[i]) { long t = 80L * g_w[i].done + 40L * (g_w[i].pi & 1); if (best < 0 || t < bt) { best = i; bt = t; } }
    if (best < 0) break;
    wk_t *k = &g_w[best]; if (!k->hold) wk_step(k); k->done++;
  }
  for (int i = 0; i < g_nw; i++) if (g_w[i].x != px[i] || g_w[i].feet != pf[i]) g_home_steps++;
}
static int ent_focused(const ent_t *e, const char *cur);
static int rk_of(const char *s) { return !strcmp(s, "bed") ? RK_BED : !strcmp(s, "curl") ? RK_CURL : !strcmp(s, "out") ? RK_OUT : RK_NONE; }
/* the sleeper of a rester on the bed is drawn once its walker rests there (R4b): until then (its trip, its idle) the walker is the one drawn */
static int bed_pending(const char *id) {
  for (int i = 0; i < g_nw; i++) if (!strcmp(g_w[i].id, id)) return !(g_w[i].rs == RS_REST && g_w[i].rk == RK_BED);
  for (int i = 0; i < g_nm; i++) if (!strcmp(g_m[i].id, id)) return !(g_m[i].rs == RS_REST && g_m[i].rk == RK_BED);
  return 0;
}
/* a resident's curl ink width: the host's measured curl figure (props curlFigure, [dx, dy, W, H]), else the nap pose's widest ink (regions.bed.sleepers.ink.max, 96) */
static int curl_ink(const char *P) {
  if (v_plen(v_fmt("%s.curlFigure", P)) == 4) { int w = v_pint(v_fmt("%s.curlFigure.2", P), 0); if (w > 0) return w; }
  int d = v_sk(sp(), hp("regions.bed.sleepers.ink.max"), 0); return d > 0 ? d : 96;
}
/* Idle starts the walk from the seeds, so its sleepers would lie elsewhere than in the room just shown. Each resident who sleeps in
   the props and has a walker from the room view keeps her foot point, moved from the room window's coordinates to Idle's. */
static int carry_spot(const char *id, unsigned seed, carry_t *spot) {
  for (int idx = 0; idx < g_nw; idx++) if (!strcmp(g_w[idx].id, id) && g_w[idx].seed == seed) {
    const wk_t *walker = &g_w[idx]; spot->fx = walker->x + walker->w / 2; spot->feet = walker->feet;
    spot->lv = walker->lv; spot->facing = walker->facing; return 1; }
  for (int idx = 0; idx < g_nm; idx++) if (!strcmp(g_m[idx].id, id) && g_m[idx].seed == seed) {
    const mv_t *mover = &g_m[idx]; spot->fx = mover->x + mover->fw / 2; spot->feet = mover->feet;
    spot->lv = mover->lv; spot->facing = mover->facing; return 1; }
  return 0;
}
static void carry_take(int ctx, int sameRoom) {
  g_ncarry = 0;
  if (ctx != 1 || g_pctx != 2 || !sameRoom) return;
  for (int idx = 0, count = v_plen("regions.residents"); idx < count && g_ncarry < MAXR; idx++) {
    char path[64]; snprintf(path, sizeof path, "regions.residents.%d", idx);
    if (strcmp(v_pstr(v_fmt("%s.rest", path)), "asleep") != 0 || !v_pbool(v_fmt("%s.shown", path), 1)) continue;
    carry_t spot; snprintf(spot.id, sizeof spot.id, "%s", v_pstr(v_fmt("%s.id", path)));
    spot.seed = (unsigned)v_pint(v_fmt("%s.seed", path), 0);
    if (!carry_spot(spot.id, spot.seed, &spot)) continue;
    spot.fx += g_wdx - g_pdx; spot.feet += g_wdy - g_pdy; g_carry[g_ncarry++] = spot;
  }
}
static int carry_at(const char *id, unsigned seed, carry_t *spot) {
  for (int idx = 0; idx < g_ncarry; idx++)
    if (g_carry[idx].seed == seed && !strcmp(g_carry[idx].id, id)) { *spot = g_carry[idx]; return 1; }
  return 0;
}
static int ent_load(const char *cur) {
  g_ne = 0; walk_load();
  int motion = v_pbool("motion", 1); uint32_t now = anim_now(); g_mv_motion = motion;
  { int ctx = g_viv ? 2 : g_idle ? 1 : g_home ? 3 : 0; const char *rid = v_pstr("regions.room.id");   /* a new screen context or a new shown room: the walks start from their seeds on the room's own levels (R4c) */
    if (g_ctx != ctx || strcmp(g_room, rid)) {
      carry_take(ctx, !strcmp(g_room, rid)); g_have_t0 = 0; g_ctx = ctx; snprintf(g_room, sizeof g_room, "%s", rid); }
    g_pctx = ctx; g_pdx = g_wdx; g_pdy = g_wdy; }
  int firstLoad = !g_have_t0;   /* the walk starts from the seeds on this frame: a traveller's walk-in (props enter) is for a walk that is already running (R4b) */
  if (!g_have_t0) { for (int i = 0; i < g_nw; i++) fb_gone(g_w[i].id); for (int i = 0; i < g_nm; i++) fb_gone(g_m[i].id); g_call.on = 0; g_nw = 0; g_nm = 0; g_nnap = 0; g_t0 = now; g_wticks = 0; g_have_t0 = 1; memset(&g_hh, 0, sizeof g_hh); g_hh.next_stir = -1; }   /* Home shown again (home_hidden ran in between): the walks start from their seeds */
  if (motion) walk_clock(now);
  int nres = v_plen("regions.residents"); if (nres > MAXR) nres = MAXR; g_nres = 0;
  for (int i = 0; i < nres; i++) g_nres += v_pbool(v_fmt("regions.residents.%d.shown", i), 1);   /* N for the raised cap and for G10 counts the shown only (R4b) */
  uint32_t rel = now - g_t0; wk_t kept[MAXR]; int nk = 0; mv_t mk[MAXR]; int nmk = 0; sg_t sg[MAXR]; g_lw = kept; g_nlw = &nk; g_lm = mk; g_nlm = &nmk;   /* the walk state is kept per resident id: found by id, a new id or a new seed starts from its seed, one that is gone is dropped */
  uint32_t ids = 2166136261u;
  for (int i = 0; i < nres; i++) {
    ent_t *e = &g_e[g_ne]; char P[64]; snprintf(P, sizeof P, "regions.residents.%d", i);
    snprintf(e->id, sizeof e->id, "%s", v_pstr(v_fmt("%s.id", P))); snprintf(e->name, sizeof e->name, "%s", v_pstr(v_fmt("%s.name", P))); snprintf(e->pic, sizeof e->pic, "%s", v_pstr(v_fmt("%s.picture", P))); snprintf(e->picm, sizeof e->picm, "%s", v_pstr(v_fmt("%s.pictureM", P))); e->fleft = v_pbool(v_fmt("%s.facesLeft", P), 0);   /* a still's picture turned over (pictureM), and whether her picture is painted facing left */
    e->juvenile = strcmp(v_pstr(v_fmt("%s.stage", P)), "juvenile") == 0; e->waiting = v_pbool(v_fmt("%s.waiting", P), 0); e->sleeper = 0; e->seed = (unsigned)v_pint(v_fmt("%s.seed", P), 0); e->mv = -1; e->nap = -1; e->asleep = 0;
    snprintf(e->mark, sizeof e->mark, "%s", v_pstr(v_fmt("%s.mark", P))); snprintf(e->emark, sizeof e->emark, "%s", v_pstr(v_fmt("%s.tagMark", P))); e->carried = v_pbool(v_fmt("%s.carried", P), 0);   /* the collection's mark (its master id) and the one in hand (it pauses where it stands) */
    const char *sz = e->juvenile ? "regions.resident.juvenile" : "regions.resident.adult"; int w = v_sk(sp(), hp(sz), 0), h = v_sk(sp(), hp(sz), 1);
    { int ps0[2], sl0 = wire_asset_slot(e->pic); if (sl0 >= 0 && prim_asset_size(sl0, ps0) == 0 && ps0[0] > 0 && ps0[1] > 0) { w = ps0[0]; h = ps0[1]; } }   /* release 21h2 (R21-SCALE): a picture is its own size, the kind's one scale can need more than the spec's box (a large kind in a many-mibi scene); the spec's box is the size when none is sent */
    /* a moving set: { set, walk, shadow } with the set loaded, its stage present at this size and its walk atlas sent; else a still */
    char mset[8], mwalk[96], mshadow[96]; snprintf(mset, sizeof mset, "%s", v_pstr(v_fmt("%s.moving.set", P))); snprintf(mwalk, sizeof mwalk, "%s", v_pstr(v_fmt("%s.moving.walk", P))); snprintf(mshadow, sizeof mshadow, "%s", v_pstr(v_fmt("%s.moving.shadow", P)));
    const char *stg = v_pstr(v_fmt("%s.stage", P)); int stage = !strcmp(stg, "juvenile") ? MV_JUV : !strcmp(stg, "elder") ? MV_ELDER : MV_ADULT;
    const mv_stage_t *MS = mset[0] ? moving_stage(mset, stage) : NULL;
    if (MS && has(mwalk) && MS->ww == w && MS->wh == h && nmk < MAXR) {
      int want = strcmp(v_pstr(v_fmt("%s.rest", P)), "asleep") == 0, ssh = v_pbool(v_fmt("%s.shown", P), 1), srk = rk_of(v_pstr(v_fmt("%s.restAt", P)));
      mv_t *old = NULL; for (int j = 0; j < g_nm; j++) if (!strcmp(g_m[j].id, e->id) && g_m[j].seed == e->seed && !strcmp(g_m[j].set, mset) && g_m[j].stage == stage) old = &g_m[j];
      mv_t *m = &mk[nmk]; int fig[4], hf = 0;   /* the atlas's figure, when the props give one inside the cell */
      if (v_plen(v_fmt("%s.figure", P)) == 4) { for (int q = 0; q < 4; q++) fig[q] = v_pint(v_fmt("%s.figure.%d", P, q), -1); hf = fig[0] >= 0 && fig[1] >= 0 && fig[2] > 0 && fig[3] > 0 && fig[0] + fig[2] <= w && fig[1] + fig[3] <= h; }
      if (old) { *m = *old; if (!ssh) want = (old->rs == RS_REST && old->rk == RK_CURL) ? 1 : (old->rs == RS_REST ? want : 0);   /* a rester is awake until it rests, and curled at its spot */
        if (m->want != want) { m->want = want; m->flip_due = (long)g_wticks; m->settle_tried = 0; } }
      else { census_load(kept, nk, mk, nmk, nres); mv_init(m, e->id, e->seed, mset, stage, MS, w, h, hf ? fig : NULL, want, mk, nmk);
        carry_t lay; if (want && carry_at(e->id, e->seed, &lay)) {   /* Idle: she lies where she lay in her room */
          m->x = in_walk_range(lay.fx - m->fw / 2, m->fw); m->feet = lay.feet; m->lv = m->tlv = lay.lv; m->facing = lay.facing; } }
      if (old) { m->hasfig = hf; m->fw = hf ? fig[2] : w; m->fh = hf ? fig[3] : h; m->fdx = hf ? fig[0] : 0; m->fdy = hf ? fig[1] : 0; m->bo = hf ? fig[1] + fig[3] - 1 : h; }
      fb_load(&m->fb, P); m->vg = v_pint(v_fmt("%s.restLow", P), 0);
      m->S = MS; m->idx = i; m->cw = curl_ink(P); snprintf(m->walk, sizeof m->walk, "%s", mwalk); snprintf(m->shadow, sizeof m->shadow, "%s", mshadow);
      { int f = ent_focused(e, cur) && !(m->fb.pool > 0 || m->leave);   /* the ring never holds her at a feature or on her way off it: her stay ends, she leaves, the feature is free for the next */
        if (f && !m->focus) { m->focus_t = 0; m->acked = 0; } m->focus = f; }
      m->sh = ssh; if (!ssh) m->rk = srk ? srk : RK_OUT;   /* R4b: a rester finishes its trip, then rests where restAt says; a shown one comes back; a new rester starts at rest */
      if (!old) { if (!ssh) mv_rest_at(m); else if (motion && !firstLoad && !strcmp(v_pstr(v_fmt("%s.enter", P)), "edge")) mv_enter(m); }   /* a traveller home walks in from the edge (reduced motion: a cut to its walk start) */
      else if (!ssh && m->rs == RS_SHOWN) m->rs = RS_FINISH;
      else if (ssh && m->rs != RS_SHOWN) { mv_return(m); if (!motion && m->x < g_xlo) { int tx, tf; edge_point(m->fw, &tx, &tf); m->x = tx; m->feet = tf; } }
      if (!motion && !ssh && (m->rs == RS_FINISH || m->rs == RS_GOING)) mv_rest_at(m);   /* with motion off a flip is a cut */
      e->hidden = (m->rs == RS_REST && m->rk != RK_CURL) || m->x < g_xlo;
      if (!motion) {   /* motion off: stand, or curl when asleep, in the facing it has; no travel, no step, no dither; flips are cuts */
        int x = m->x, f = m->feet, fc = m->facing; if (m->want) mv_to_asleep(m, 0); else mv_to_rest(m, 0);
        m->x = x; m->feet = f; m->facing = fc; m->cell = moving_walk_cell(MS, m->want ? "curl" : "stand"); m->wander = 0; m->pending_stir = 0;
      }
      e->mv = nmk++; e->asleep = mv_in_asleep_form(m);
      e->hasfig = m->hasfig;   /* the focus target: the figure's ground box (no figure: the slot's), never lifted (UI/UX §2) */
      if (m->hasfig) { e->box[0] = m->x; e->box[1] = m->feet + 1 - m->fh; e->box[2] = m->fw; e->box[3] = m->fh; } else { e->box[0] = m->x; e->box[1] = m->feet - h; e->box[2] = w; e->box[3] = h; }
      mv_box(m, e->draw); memcpy(e->sbox, e->box, sizeof e->sbox);
      { int fx = m->x + m->fw / 2; e->ink[0] = fx - 48; e->ink[1] = m->feet - 88; e->ink[2] = 96; e->ink[3] = 88; }
      for (const char *c = e->id; *c; c++) { ids ^= (uint8_t)*c; ids *= 16777619u; }
      g_ne++; continue;
    }
    /* a still: the walk is the figure's: its box x is the figure's left, its feet the last ink row; the picture is placed so that its drawn bbox [dx, dy, W, H] lands there. No figure: the picture is the figure */
    int fig[4] = { 0, 0, w, h }; e->hasfig = 0; e->curled = 0; e->curlst = 0;
    int cf[4] = { 0 }, cp[2] = { 0 }, asleepStill = 0, curlOk = 0; char cpic[96] = "";   /* asleep (or curled at its rest spot) and with a curl (its picture sent): the curl is drawn in place, its foot on the stand's feet line */
    if (v_plen(v_fmt("%s.curlFigure", P)) == 4) { snprintf(cpic, sizeof cpic, "%s", v_pstr(v_fmt("%s.curl", P))); int sl = wire_asset_slot(cpic);
      if (sl >= 0 && prim_asset_size(sl, cp) == 0) { for (int q = 0; q < 4; q++) cf[q] = v_pint(v_fmt("%s.curlFigure.%d", P, q), -1);
        if (cf[0] >= 0 && cf[1] >= 0 && cf[2] > 0 && cf[3] > 0 && cf[0] + cf[2] <= cp[0] && cf[1] + cf[3] <= cp[1]) curlOk = 1; } }
    int careOk = 0, qf[4] = { 0 }, qp[2] = { 0 }; char qpic[96] = "";   /* S5 step 4 (props residents.<i>.care): her kind's care pose, drawn in place of her stand on the same feet line while the ring is on her; she is held where she stands */
    if (v_plen(v_fmt("%s.care.figure", P)) == 4) { snprintf(qpic, sizeof qpic, "%s", v_pstr(v_fmt("%s.care.picture", P))); int sl = wire_asset_slot(qpic);
      if (sl >= 0 && prim_asset_size(sl, qp) == 0) { for (int q = 0; q < 4; q++) qf[q] = v_pint(v_fmt("%s.care.figure.%d", P, q), -1);
        if (qf[0] >= 0 && qf[1] >= 0 && qf[2] > 0 && qf[3] > 0 && qf[0] + qf[2] <= qp[0] && qf[1] + qf[3] <= qp[1]) careOk = 1; } }
    int propAsleep = !strcmp(v_pstr(v_fmt("%s.rest", P)), "asleep"), ssh = v_pbool(v_fmt("%s.shown", P), 1), srk = rk_of(v_pstr(v_fmt("%s.restAt", P)));
    if (v_plen(v_fmt("%s.figure", P)) == 4) { int f[4]; for (int q = 0; q < 4; q++) f[q] = v_pint(v_fmt("%s.figure.%d", P, q), -1);
      if (f[0] >= 0 && f[1] >= 0 && f[2] > 0 && f[3] > 0 && f[0] + f[2] <= w && f[1] + f[3] <= h) { memcpy(fig, f, sizeof fig); e->hasfig = 1; } }
    wk_t *old = NULL; for (int j = 0; j < g_nw; j++) if (strcmp(g_w[j].id, e->id) == 0 && g_w[j].seed == e->seed && g_w[j].w == fig[2]) old = &g_w[j];
    if (old && g_home && g_kx < (1 << 19) && bed_k(old->x, old->feet, old->w)) old = NULL;   /* release 21h2 (E): the away frame came up over a figure standing where it is drawn: that figure is placed again, off the frame */
    if (old) kept[nk] = *old;
    else { census_load(kept, nk, mk, nmk, nres);
      int stageOf = !strcmp(stg, "juvenile") ? MV_JUV : !strcmp(stg, "elder") ? MV_ELDER : MV_ADULT;
      wk_init(&kept[nk], e->id, e->seed, fig[2], fig[3], stageOf, i);
      carry_t lay; if (propAsleep && carry_at(e->id, e->seed, &lay)) {   /* Idle: she lies where she lay in her room */
        wk_t *placed = &kept[nk]; placed->x = in_walk_range(lay.fx - placed->w / 2, placed->w); placed->feet = lay.feet;
        placed->lv = placed->tlv = lay.lv; placed->facing = lay.facing; } }
    wk_t *k = &kept[nk]; k->pi = i; k->cw = curl_ink(P); fb_load(&k->fb, P); k->vg = v_pint(v_fmt("%s.restLow", P), 0);
    k->sh = ssh; if (!ssh) k->rk = srk ? srk : RK_OUT;   /* R4b: a rester finishes its trip, then rests where restAt says; a shown one comes back; a new rester starts at rest */
    if (!old) { if (!ssh) wk_rest_at(k); else if (motion && !firstLoad && !strcmp(v_pstr(v_fmt("%s.enter", P)), "edge")) wk_enter(k); }   /* a traveller home walks in from the edge (reduced motion: a cut to its walk start) */
    else if (!ssh && k->rs == RS_SHOWN) k->rs = RS_FINISH;
    else if (ssh && k->rs != RS_SHOWN) { census_load(kept, nk, mk, nmk, nres); wk_return(k); if (!motion && k->x < g_xlo) { int tx, tf; edge_point(k->w, &tx, &tf); k->x = tx; k->feet = tf; k->walking = 0; } }
    if (!motion && !ssh && (k->rs == RS_FINISH || k->rs == RS_GOING)) { k->walking = 0; wk_rest_at(k); }   /* with motion off a flip is a cut */
    asleepStill = curlOk && ((propAsleep && (ssh || k->rs == RS_REST)) || (!ssh && k->rs == RS_REST && k->rk == RK_CURL)); if (asleepStill) { snprintf(e->pic, sizeof e->pic, "%s", cpic); e->curlst = 1; }
    if (careOk && !asleepStill) snprintf(e->pic, sizeof e->pic, "%s", qpic);
    e->care = careOk && !asleepStill; snprintf(e->ring, sizeof e->ring, "%s", e->care ? v_pstr(v_fmt("%s.care.ring", P)) : ""); e->ringDx = e->care ? v_pint(v_fmt("%s.care.ringDx", P), 0) : 0; e->ringDy = e->care ? v_pint(v_fmt("%s.care.ringDy", P), 0) : 0;
    k->hold = (!g_viv && ent_focused(e, cur)) || asleepStill || e->care || (k->rs == RS_REST) || e->carried;   /* a sleeping resident stays where it is; so does one at rest; the room view's focused mibi keeps walking (the collection v2 design §3) and only the carried one pauses */
    memcpy(sg[nk].fig, fig, sizeof fig); memcpy(sg[nk].cf, cf, sizeof cf); memcpy(sg[nk].cp, cp, sizeof cp); memcpy(sg[nk].qf, qf, sizeof qf); memcpy(sg[nk].qp, qp, sizeof qp); sg[nk].care = e->care; sg[nk].asleep = asleepStill; sg[nk].ent = g_ne; sg[nk].w = w; sg[nk].h = h; nk++;
    g_ne++;
  }
  g_ncarry = 0; g_lw = g_lm = NULL; g_nlw = g_nlm = NULL;
  for (int i = 0; i < g_nw; i++) { int here = 0; for (int j = 0; j < nk; j++) if (!strcmp(kept[j].id, g_w[i].id)) here = 1; for (int j = 0; j < nmk; j++) if (!strcmp(mk[j].id, g_w[i].id)) here = 1; if (!here) fb_gone(g_w[i].id); }   /* one who left the room (taken along, tucked away, moved, returned to the wild) */
  for (int i = 0; i < g_nm; i++) { int here = 0; for (int j = 0; j < nk; j++) if (!strcmp(kept[j].id, g_m[i].id)) here = 1; for (int j = 0; j < nmk; j++) if (!strcmp(mk[j].id, g_m[i].id)) here = 1; if (!here) fb_gone(g_m[i].id); }
  memcpy(g_w, kept, sizeof(wk_t) * (size_t)nk); g_nw = nk;
  memcpy(g_m, mk, sizeof(mv_t) * (size_t)nmk); g_nm = nmk;
  if (motion && !library_swap_pending(now)) stills_step(rel);   /* not on the frame the Library's breathing swap lands on (build spec 4.2): they take their steps on the next */
  for (int q = 0; q < g_nw; q++) {   /* the stills' boxes where the walk left them */
    const wk_t *k = &g_w[q]; const sg_t *z = &sg[q]; ent_t *e = &g_e[z->ent];
    e->box[0] = k->x; e->box[1] = k->feet + (e->hasfig ? 1 : 0) - z->fig[3];   /* no figure: the picture's bottom edge is the feet, as it was */ e->box[2] = z->fig[2]; e->box[3] = z->fig[3];   /* the figure box: the focus target */
    e->draw[0] = k->x - z->fig[0]; e->draw[1] = e->box[1] - z->fig[1]; e->draw[2] = z->w; e->draw[3] = z->h; memcpy(e->sbox, e->draw, sizeof e->sbox);
    e->hidden = (k->rs == RS_REST && k->rk != RK_CURL) || k->x < g_xlo;   /* release 22 (D2): a figure that has crossed the frame edge on its way out or in is not drawn cut by it */
    if (z->care) { int fx = k->x + z->fig[2] / 2, x0 = fx - z->qf[2] / 2;   /* the care pose on the same feet point: its own figure's box (a standing mibi: her tag stays under her feet) */
      e->hasfig = 1; e->box[0] = x0; e->box[1] = k->feet + 1 - z->qf[3]; e->box[2] = z->qf[2]; e->box[3] = z->qf[3]; e->draw[0] = x0 - z->qf[0]; e->draw[1] = e->box[1] - z->qf[1]; e->draw[2] = z->qp[0]; e->draw[3] = z->qp[1]; }
    if (z->asleep) { int fx = k->x + z->fig[2] / 2, x0 = fx - z->cf[2] / 2;   /* the curl on the same feet point: its own figure's box, ring and tag; no lift */
      e->hasfig = 1; e->curled = 1; e->box[0] = x0; e->box[1] = k->feet + 1 - z->cf[3]; e->box[2] = z->cf[2]; e->box[3] = z->cf[3]; e->draw[0] = x0 - z->cf[0]; e->draw[1] = e->box[1] - z->cf[1]; e->draw[2] = z->cp[0]; e->draw[3] = z->cp[1]; } if (!z->care && !z->asleep && e->picm[0] && has(e->picm) && (k->facing != 0) == e->fleft) { memcpy(e->pic, e->picm, sizeof e->pic); e->draw[0] = k->x - (z->w - z->fig[0] - z->fig[2]); }   /* she goes the way she faces: her picture is turned over when she faces the other way than it is painted; the figure's box is the same, so the picture's left moves */
  }
  /* groups (§2.3 item 3, override 8): g = i mod 2, or, when a moving cell is over 21,888 px, the large residents 0, 1, 0, 1… in props order and the others joining the group with fewer, a tie to 0 */
  { int big = 0; for (int i = 0; i < g_nm; i++) if (g_m[i].w * g_m[i].h > 21888) big = 1;
    if (!big) for (int i = 0; i < g_nm; i++) g_m[i].group = g_m[i].idx & 1;
    else { int n0 = 0, n1 = 0, alt = 0; for (int i = 0; i < g_nm; i++) if (g_m[i].w * g_m[i].h > 21888) { g_m[i].group = alt; alt ^= 1; if (g_m[i].group) n1++; else n0++; }
      for (int i = 0; i < g_nm; i++) if (g_m[i].w * g_m[i].h <= 21888) { g_m[i].group = n1 < n0 ? 1 : 0; if (g_m[i].group) n1++; else n0++; } } }
  if (g_hh.ids != ids) { g_hh.ids = ids; g_hh.s = 0x5bd1e995u; for (int i = 0; i < g_nm; i++) g_hh.s ^= g_m[i].seed; }   /* the household LCG, seeded when the set of ids changes or the screen is shown */
  int ns = strcmp(v_pstr("regions.bed.state"), "resting") == 0 ? v_plen("regions.bed.sleepers") : 0; if (ns > MAXS) ns = MAXS;   /* the bed is the resters' alone (R4b): the carried set is never drawn */
  nap_t nk2[MAXS]; int nn = 0;
  for (int i = 0; i < ns; i++) {
    ent_t *e = &g_e[g_ne]; char P[64]; snprintf(P, sizeof P, "regions.bed.sleepers.%d", i);
    snprintf(e->id, sizeof e->id, "%s", v_pstr(v_fmt("%s.id", P))); snprintf(e->name, sizeof e->name, "%s", v_pstr(v_fmt("%s.name", P))); snprintf(e->pic, sizeof e->pic, "%s", v_pstr(v_fmt("%s.picture", P)));
    e->juvenile = strcmp(v_pstr(v_fmt("%s.stage", P)), "juvenile") == 0; e->waiting = v_pbool(v_fmt("%s.waiting", P), 0); e->sleeper = 1; e->seed = (unsigned)v_pint(v_fmt("%s.seed", P), 0); e->mv = -1; e->nap = -1; e->asleep = 0;
    e->hidden = bed_pending(e->id); snprintf(e->mark, sizeof e->mark, "%s", v_pstr(v_fmt("%s.mark", P))); snprintf(e->emark, sizeof e->emark, "%s", v_pstr(v_fmt("%s.tagMark", P))); e->carried = 0;
    int foot = v_sk(sp(), hp(v_fmt("regions.bed.sleepers.places.%d", ns)), i), bw = v_sk(sp(), hp("regions.bed.sleepers.ink.max"), 0), bh = v_sk(sp(), hp("regions.bed.sleepers.ink.max"), 1), footY = v_si(sp(), hp("regions.bed.sleepers.footY"), 512);
    if (e->juvenile) { e->box[0] = foot - v_si(sp(), hp("regions.bed.sleepers.juvenile.size.0"), 104) / 2; e->box[1] = footY - v_sk(sp(), hp("regions.bed.sleepers.juvenile.size"), 1); e->box[2] = v_sk(sp(), hp("regions.bed.sleepers.juvenile.size"), 0); e->box[3] = v_sk(sp(), hp("regions.bed.sleepers.juvenile.size"), 1); }
    else { e->box[0] = foot - v_sk(sp(), hp("regions.bed.sleepers.adult.size"), 0) / 2; e->box[1] = footY - v_sk(sp(), hp("regions.bed.sleepers.adult.size"), 1); e->box[2] = v_sk(sp(), hp("regions.bed.sleepers.adult.size"), 0); e->box[3] = v_sk(sp(), hp("regions.bed.sleepers.adult.size"), 1); }
    e->draw[0] = foot - bw / 2; e->draw[1] = footY - bh; e->draw[2] = bw; e->draw[3] = bh;   /* the stand-in fitted in the nap pose's ink, centred on the foot, its bottom on the foot's y */
    memcpy(e->sbox, e->box, sizeof e->sbox); e->hasfig = 0;
    { int ps[2], sl = wire_asset_slot(e->pic);   /* the world-size curl: the picture is as its host made it, its drawn bbox [dx, dy, W, H] sits on the foot (F.x = the place, the last ink row on the row above footY) */
      if (sl >= 0 && prim_asset_size(sl, ps) == 0 && !*v_pstr(v_fmt("%s.moving.set", P)) && (v_plen(v_fmt("%s.figure", P)) == 4 || ps[0] != bw || ps[1] != bh)) { int f[4] = { 0, 0, ps[0], ps[1] }; if (v_plen(v_fmt("%s.figure", P)) == 4) for (int q = 0; q < 4; q++) f[q] = v_pint(v_fmt("%s.figure.%d", P, q), -1);   /* no figure and not the nap's size: it sleeps as its standing picture, the whole of it the figure */
        if (f[0] >= 0 && f[1] >= 0 && f[2] > 0 && f[3] > 0 && f[0] + f[2] <= ps[0] && f[1] + f[3] <= ps[1]) {
          e->box[0] = foot - f[2] / 2; e->box[1] = footY - f[3]; e->box[2] = f[2]; e->box[3] = f[3]; e->draw[0] = e->box[0] - f[0]; e->draw[1] = e->box[1] - f[1]; e->draw[2] = ps[0]; e->draw[3] = ps[1]; e->hasfig = 1; } } }
    { char mset[8], mnap[96]; snprintf(mset, sizeof mset, "%s", v_pstr(v_fmt("%s.moving.set", P))); snprintf(mnap, sizeof mnap, "%s", v_pstr(v_fmt("%s.moving.nap", P)));   /* a nap set: curl and curl·b1 from the nap atlas at the ink rect, breathing on its group tick */
      const mv_stage_t *MS = mset[0] ? moving_stage(mset, e->juvenile ? MV_JUV : !strcmp(v_pstr(v_fmt("%s.stage", P)), "elder") ? MV_ELDER : MV_ADULT) : NULL;
      if (MS && has(mnap) && MS->nw == bw && MS->nh == bh) {
        nap_t *z = &nk2[nn], *old = NULL; for (int j = 0; j < g_nnap && j < MAXS; j++) if (!strcmp(g_nap[j].id, e->id) && g_nap[j].seed == e->seed) old = &g_nap[j];
        if (old) *z = *old; else { memset(z, 0, sizeof *z); snprintf(z->id, sizeof z->id, "%s", e->id); z->seed = e->seed; z->ct = (int)(e->seed % (unsigned)loop_period(&MS->asleep)); }
        z->S = MS; snprintf(z->nap, sizeof z->nap, "%s", mnap); snprintf(z->set, sizeof z->set, "%s", mset); z->group = i & 1; z->w = bw; z->h = bh; z->x = e->draw[0]; z->y = e->draw[1];
        if (!motion) z->ct = 0;
        z->cell = loop_cell(&MS->asleep, z->ct); e->nap = nn++;
      } }
    g_ne++;
  }
  memcpy(g_nap, nk2, sizeof(nap_t) * (size_t)nn); g_nnap = nn;
  return g_ne;
}
static int ent_focused(const ent_t *e, const char *cur) { return !e->hidden && strncmp(cur, "resident.", 9) == 0 && strcmp(cur + 9, e->id) == 0; }

/* ---- a moving resident drawn in its slot (§2.3 item 8, UI/UX "Asleep in place" item 8): its shadow at the ground point (never lifted), the ring when focused, the picture (hidden while it dithers), the dither node, the lamp.
   In the asleep form the ring is the feet form on the ink box [fx − 48, feet − 88, 96, 88] and the lamp sits on the ink box's top right; the lift is 0. In the walker form, focused and stopped, the picture rises 4 px. ---- */
/* the cell of a moving resident whose footprint its ring takes (architect, fix 14): curl in the asleep form; shadow on a hop's air tick that shows shadow-75 (the ring stays on the ground, on the contact shadow's ink); else stand, "-m" when the shown cell is the mirrored one (facing against native) */
static const char *foot_cell(const mv_t *m, int asleep) { return asleep ? "curl" : m->sh75 ? "shadow" : m->facing != m->native ? "stand-m" : "stand"; }
/* The picked one in the phone window's room view: the accepted picture's orange circle round the figure (walk-2-pick), not the white foot ring. A diagram, code-drawn: one 2 px orange ring on a circle 1.3 x the figure's longer side, centred on the figure's body, kept inside the window. */
static void viv_circle(const int fig[4]) {
  int d = (fig[2] > fig[3] ? fig[2] : fig[3]) * 13 / 10 + 8, cx = fig[0] + fig[2] / 2, cy = fig[1] + fig[3] / 2; char ops[96];
  snprintf(ops, sizeof ops, "[[\"ring\",\"round\",0,0,%d,%d,3,%d,\"orange\"]]", d, d, d / 2);
  v_composed("focus.circle", cx - d / 2, cy - d / 2, d, d, ops);
}
static wk_t *still_of(const ent_t *e) { if (!FEAT || e->sleeper || !e->hasfig) return NULL; for (int j = 0; j < g_nw; j++) if (!strcmp(g_w[j].id, e->id)) return &g_w[j]; return NULL; }
static int still_doing(const ent_t *e) { const wk_t *wk = still_of(e); return wk && fb_doing(&wk->fb, wk->x + wk->w / 2, wk->feet, !wk->walking); }
static int still_wading(const ent_t *e) { const wk_t *wk = still_of(e); return wk && room_in_water(wk->x + wk->w / 2, wk->feet); }   /* her feet are inside the water outline, at rest or on the move */
/* A still's life in the room, by code only (plan M2): her one picture, drawn in two windows (rows above and below a split row) so the rows between them are repeated (a stretch of one row) or skipped (a squash), and the whole lifted, from her feet. Walking: a trot bob, the lift 0,2,3,2 px over four steps and a squash of two rows on the landing step; standing: a slow breath, 0,1,2,1 rows taller over 3.2 s; asleep (the curl): one row in 6.4 s. Integers, a pure function of her step and the clock; no new picture. */
static int still_life_on(const ent_t *e) { const wk_t *wk = still_of(e); return wk && g_mv_motion && !e->care && !e->carried && wk->sh && e->draw[2] > 2 && e->draw[3] > 8 && !still_wading(e); }
static void still_life(const ent_t *e, int *lift, int *rows) {   /* lift: px up; rows: rows added (breath) or taken away (squash) */
  const wk_t *wk = still_of(e); int pw = e->draw[2], pht = e->draw[3]; (void)pw; *lift = 0; *rows = 0;
  if (wk->walking && !e->curlst) { static const int bob[4] = { 0, 2, 3, 2 }; int ph = (wk->step / 2) & 3; *lift = bob[ph]; if (ph == 0) *rows = -2; }
  else { int per = e->curlst ? 6400 : 3200, half = per / 2, t = (int)((anim_now() + (uint32_t)wk->pi * 997u) % (uint32_t)per), tri = t < half ? t : per - t; *rows = e->curlst ? (pht * 10 * tri + half * 1000 - 1) / (half * 1000) : (2 * tri + half / 2) / half; }   /* breath: a triangle wave; standing 0,1,2,1 rows over 3.2 s (a row is 1.6 per cent of her height, so it reads); asleep: 1 per cent, a part of a row rounded up, over 6.4 s */
}
static int still_rows(const ent_t *e) { int lift, rows; still_life(e, &lift, &rows); return rows; }   /* a still is two windows only while a row is stretched or squashed */
static void still_draw(const ent_t *e, int y, const char *pic) {   /* the two windows of a still (source column 1: a window at the origin would be a stretch; the picture's first column is clear) */
  int lift, rows; still_life(e, &lift, &rows); int pw = e->draw[2], pht = e->draw[3], k = pht * 45 / 100, g = rows > 0 ? rows : 0, q = rows < 0 ? -rows : 0, x = e->draw[0] + 1, y0 = y - lift;
  if (!rows) { v_sprite(v_fmt("g.%s", e->id), pic, e->draw[0], y0, pw, pht); return; }   /* no row stretched or squashed: one node, the whole picture, as a resident without a life is drawn */
  v_sprite_window(v_fmt("g.%s", e->id), pic, 1, 0, x, y0 - g + q, pw - 1, k + g);
  v_sprite_window(v_fmt("g.%s.low", e->id), pic, 1, k + q, x, y0 + k + q, pw - 1, pht - k - q);
}
/* the host hears when she begins a behaviour (with the feature's kind and the behaviour's index) and when she leaves it: the foot line and her page (a face message, as the focus is) */
static void fb_tell(const char *id, fb_t *b, int on) { char wb[160]; b->wsent = on; int kd = b->pool > 0 && b->pool <= g_nstand ? g_stand[b->pool - 1][3] : -1;
  if (on) snprintf(wb, sizeof wb, "{\"t\":\"wade\",\"id\":\"%s\",\"on\":1,\"kind\":\"%s\",\"idx\":%d}", id, room_kind_name(kd), b->bi); else snprintf(wb, sizeof wb, "{\"t\":\"wade\",\"id\":\"%s\",\"on\":0}", id);
  wire_emit(wb); }
/* the water takes her softly: her last rows at the waterline go from full to clear (a cut is a ruler's edge);
   one-row windows of the picture at (sx, sy), drawn at (x, y), w wide */
#define WATER_SOFT 3
static void water_soft(const char *id, const char *pic, int sx, int sy, int x, int y, int w) {
  char base[48]; snprintf(base, sizeof base, "%s", id);   /* v_fmt's buffer is shared */
  for (int k = 0; k < WATER_SOFT; k++) {
    prim_sprite_opa(255 * (WATER_SOFT - k) / (WATER_SOFT + 1));
    v_sprite_window(v_fmt("%s.w%d", base, k), pic, sx, sy + k, x, y + k, w, 1);
  }
}
static void mv_draw(const ent_t *e, int focused, int lift) {
  const mv_t *m = &g_m[e->mv]; const mv_stage_t *S = m->S; int asleep = mv_in_asleep_form(m);
  int up = focused && !asleep && m->clip != C_HOP && m->clip != C_WALK ? lift : 0;
  int b[4]; mv_box(m, b); b[1] -= up;
  int wade = FEAT && mv_wading(m);   /* in the pool: no shadow, her feet are in the water */
  { mv_t *mw = &g_m[e->mv]; int dng = FEAT && mv_doing(mw); if (dng != mw->fb.wsent) fb_tell(e->id, &mw->fb, dng); }
  if (!wade && has(m->shadow)) { v_name("resident.shadow"); v_sprite_window(v_fmt("g.%s.s", e->id), m->shadow, 1 + (m->sh75 ? 1 : 0) * S->sww, 0, m->x - m->fdx, m->feet - m->bo + m->h - S->swh, S->sww, S->swh); }
  if (focused && !mv_doing(m) && !e->care) { int rb[4] = { m->x - m->fdx, m->feet - m->bo, m->w, m->h }; v_region("focus", LAYER_CHROME);   /* using a feature: no ring, her tag marks her */
    if (g_viv && v_pbool("bare", 0)) { int fg[4] = { m->x, m->feet - m->bo, m->fw, m->h }; viv_circle(fg); }
    else if (m->hasfig && !asleep) word_focusRingFigure("focus", sp(), "focus.targets.resident", m->walk, m->x + m->fw / 2, m->feet, m->fw);   /* held still on the figure's feet while the cells animate; a hop keeps its F */
    else word_focusRingFootprint("focus", sp(), "focus.targets.resident", m->walk, foot_cell(m, asleep), rb); }   /* the footprint on the ground, not lifted */
  v_name("resident");
  if (wade) {   /* standing in the pool: cut at the ankle by the water line, two thin ripples round the legs, drawn first so her legs break their far side */
    int cut = m->fh * g_wade_ankle / 100, h2 = m->fdy + cut + 1, fx = m->x + m->fw / 2, rw = m->fw * 11 / 20 > 12 ? m->fw * 11 / 20 : 12, rh = rw / 3 > 5 ? rw / 3 : 5;
    for (int k = 0; k < 2; k++) { int lx = fx + (k ? 1 : -1) * rw / 3 - rw / 2;   /* the two rings overlap by a third */ char ops[110]; snprintf(ops, sizeof ops, "[[\"ring\",\"ellipse\",0,0,%d,%d,1,0,\"%s\"]]", rw, rh, g_wade_rip);
      v_composed(v_fmt("g.%s.r%d", e->id, k), lx, m->feet - rh / 2, rw, rh, ops); }
    { int y0 = m->feet - m->bo + (m->fh - cut - 1), sx = 1 + mv_shown_cell(m) * m->w;
      v_sprite_window(v_fmt("g.%s", e->id), m->walk, sx, 0, b[0], y0, m->w, h2 - WATER_SOFT);   /* her ankle row: the pool's foot line */
      water_soft(v_fmt("g.%s", e->id), m->walk, sx, h2 - WATER_SOFT, b[0], y0 + h2 - WATER_SOFT, m->w); }
  } else if (m->dl) {
    v_sprite_hidden(v_fmt("g.%s", e->id), m->walk, b[0], b[1]);
    int ca = moving_shown(S, m->dfrom, m->facing, m->native), cb = moving_shown(S, m->dto, m->facing, m->native), D = m->ddf > m->ddt ? m->ddf : m->ddt, hh = m->h - (m->ddf > m->ddt ? m->ddf - m->ddt : m->ddt - m->ddf);
    int y0 = m->feet - m->bo - m->lift + D - up;   /* both cells at their own dy: the node starts at the lower of the two and drops the rows the other lacks */
    v_dither_window(v_fmt("g.%s.d", e->id), m->walk, 1 + ca * m->w, D - m->ddf, m->walk, 1 + cb * m->w, D - m->ddt, m->dl, m->x - m->fdx, y0, m->w, hh);
  } else v_sprite_window(v_fmt("g.%s", e->id), m->walk, 1 + mv_shown_cell(m) * m->w, 0, b[0], b[1], m->w, m->h);
  v_name("resident.lamp");
  if (asleep) build_waitingLamp(v_fmt("g.%s.lamp", e->id), e->ink[0] + e->ink[2] - 12, e->ink[1], e->waiting);
  else build_waitingLamp(v_fmt("g.%s.lamp", e->id), e->box[0] + e->box[2] - 12, b[1] + m->fdy, e->waiting);
}
static void nap_draw(const ent_t *e) {
  const nap_t *z = &g_nap[e->nap]; int c = 0; for (int i = 0; i < z->S->nnap; i++) if (moving_walk_cell(z->S, z->S->ncell[i]) == z->cell) c = i;
  v_name("bed.sleepers"); v_sprite_window(v_fmt("g.%s", e->id), z->nap, 1 + c * z->w, 0, e->draw[0], e->draw[1], z->w, z->h);
  v_name("bed.lamp"); build_waitingLamp(v_fmt("g.%s.lamp", e->id), e->box[0] + e->box[2] - 12, e->box[1], e->waiting);
}

/* ---- a rester on the bed (R4b): drawn as a sleeper once its walker rests there ---- */
static int sleeper_nodes(const ent_t *e) { return e->hidden ? 0 : e->nap >= 0 ? 1 : has(e->pic); }
static void sleeper_draw(const ent_t *e) {
  if (e->hidden) return;
  if (e->nap >= 0) { nap_draw(e); return; }
  v_name("bed.sleepers"); v_sprite(v_fmt("g.%s", e->id), e->pic, e->draw[0], e->draw[1], e->draw[2], e->draw[3]); v_name("bed.lamp"); build_waitingLamp(v_fmt("g.%s.lamp", e->id), e->box[0] + e->box[2] - 12, e->box[1], e->waiting);
}

/* the focused one's name tag: below the ring at feetY + 16 and, past the window's foot, over the figure at feetY − H − 32 less the lift; a sleeper's, or one asleep in place, is always over its ink, 32 above its top, with no lift */
/* release 22 (D1): the figure's rectangle as the eye sees it (its ink when asleep in place, else its figure box or picture), and whether a tag rectangle is clear of every other figure */
static void ent_figrect(const ent_t *e, int r[4]) { const int *b = e->asleep ? e->ink : (e->hasfig ? e->box : e->draw); memcpy(r, b, 4 * sizeof(int)); }
static int rect_area(const int a[4], const int b[4]) { int w = (a[0] + a[2] < b[0] + b[2] ? a[0] + a[2] : b[0] + b[2]) - (a[0] > b[0] ? a[0] : b[0]), h = (a[1] + a[3] < b[1] + b[3] ? a[1] + a[3] : b[1] + b[3]) - (a[1] > b[1] ? a[1] : b[1]); return w > 0 && h > 0 ? w * h : 0; }
/* how much of the figures a tag rectangle covers: the others' area, and the tag's own figure counted eightfold (the face stays clear first) */
static int tag_cover(const ent_t *self, const int r[4]) {
  int q[4], s; ent_figrect(self, q); if (q[3] > 20) q[3] -= 14;   /* its own feet and ring may be touched by a label under it (release 22b): only the body and face count */
  s = 8 * rect_area(r, q);
  for (int i = 0; i < g_ne; i++) { const ent_t *o = &g_e[i]; if (o == self || o->hidden) continue; ent_figrect(o, q); if (q[2] > 0) s += rect_area(r, q); }
  return s;
}
/* L4b (B1): a figure's face is the upper half of its rectangle, inset an eighth each side; the label never lies on one (its own or a neighbour's), whatever else it must cross */
static int tag_face_cover(const ent_t *self, const int r[4]) {
  int s = 0;
  for (int i = 0; i < g_ne; i++) { const ent_t *o = &g_e[i]; if (o->hidden) continue; int q[4]; ent_figrect(o, q); if (q[2] <= 0) continue;
    int f[4] = { q[0] + q[2] / 8, q[1], q[2] - q[2] / 4, q[3] / 2 }; (void)self; s += rect_area(r, f); }
  return s;
}
/* the tag's top for a figure, clear of every figure (its own face included): the standing one's usual place when clear, else under its feet, else over its head, else as far as the window allows; -1000 when none is clear */
static int tag_top(const ent_t *e, const char *glass, int usual, int usual2, int *axc) {
  int h = v_si(sp(), hp("regions.nameTag.h"), 24), w = v_role_width(e->name, "nameTag") + 40 + (*e->emark ? 20 : 0), gap = 4, fr[4]; ent_figrect(e, fr);
  int gx = v_sk(sp(), v_fmt("%s.rect", glass), 0), gy = v_sk(sp(), v_fmt("%s.rect", glass), 1), gw = v_sk(sp(), v_fmt("%s.rect", glass), 2), gh = v_sk(sp(), v_fmt("%s.rect", glass), 3);
  int cx = fr[0] + fr[2] / 2;
  /* release 22b (0a): a label belongs under its own figure; if no clear spot is right under it, it shifts sideways along the ground line, and only then goes over a head (a heavy penalty) */
  int under = fr[1] + fr[3] + gap, undc = under; if (undc + h > gy + gh - 10) undc = gy + gh - 10 - h;   /* the picture ends 8 px inside the window (y 552): its bottom edge 2 px above that */
  int cy[12] = { usual, usual2, under, undc, fr[1] + fr[3] + gap + h, fr[1] - h - gap, fr[1] + fr[3] - h, fr[1] - h - gap - h, under + 6, under + 12, under + 18, under + 24 };   /* the last four: straight down a few pixels, under a neighbour's face that stands just below the figure (L4b2) */
  static const int pen[12] = { 0, 6000, 8, 10, 40, 6000, 80, 6000, 14, 20, 26, 32 };   /* L4b (B1): over a head (k 1, 5, 7) only when every spot under or beside the figure lies on a face; the others' bodies cost little, a face costs 100 a pixel */
  int cxs[17] = { cx, fr[0] - w / 2 - gap, fr[0] + fr[2] + w / 2 + gap, fr[0] - w - w / 2 - gap, fr[0] + fr[2] + w + w / 2 + gap };   /* centred, then to the left of the figure, then to the right, then one label further each way */
  int near = under + h > gy + gh - 8, pn[12]; memcpy(pn, pen, sizeof pn);   /* feet near the window's bottom: the label stays under her, pushed up only as far as needed to lie whole inside the window (2 px above its edge), never jumping over her head onto the figure behind */
  int best = 1 << 30, by = -1000, bx = cx;
  for (int m = 1; m <= 6; m++) { cxs[3 + 2 * m] = cx - m * (w / 4); cxs[4 + 2 * m] = cx + m * (w / 4); }   /* L4b (B1): and the small nudges, a quarter label at a time, so a label that must move stays beside its own figure */
  for (int pass = 0; pass < 3 && best == (1 << 30); pass++) {   /* L4b2: pass 0 keeps the label within half a figure width of its figure's centre (a label must read as its own mibi's) and off every face; pass 1 the same cap, a face allowed (only when nothing fits); pass 2 lifts the cap */
  int cap = pass < 2 ? fr[2] / 2 + 1 : 1 << 20;
  for (int j = 0; j < 17; j++) for (int k = 0; k < 12; k++) {
    int off = cxs[j] - cx; if (off < 0) off = -off; if (off > cap) continue;   /* the cap is on the shift asked for; the window's edge may still push the label (it is then as near its figure as the window allows) */
    int x = cxs[j] - w / 2; if (x < gx + 8) x = gx + 8; if (x + w > gx + gw - 8) x = gx + gw - 8 - w;
    if (near && k >= 6) continue;
    int r[4] = { x, cy[k], w, h }; if (cy[k] < gy + 2 || cy[k] + h > gy + gh - (k == 3 ? 10 : 8)) continue;
    int dx = x + w / 2 - cx, dy = cy[k] + h / 2 - (fr[1] + fr[3] / 2); if (dx < 0) dx = -dx; if (dy < 0) dy = -dy;
    int fc = tag_face_cover(e, r); if (pass == 0 && fc) continue;
    int s = 2 * tag_cover(e, r) + 100 * fc + (dx + dy) / 4 + pn[k] + (j > 0 ? 24 : 0) + (j == 3 || j == 4 ? 12 : 0); if (s < best) { best = s; by = cy[k]; bx = x + w / 2; }   /* least covered first, then the nearest to its figure */
  }
  }
  *axc = bx; return by;
}
/* the near edge's row of the feature she is using (her name tag goes just under it, never on its top); -1 when she uses none */
static int ent_wade_lip(const ent_t *e) {
  if (!g_viv) return -1;
  if (e->mv >= 0) { const mv_t *m = &g_m[e->mv]; return mv_doing(m) ? room_stand_lip(m->fb.pool - 1) : -1; }
  const wk_t *wk = still_of(e);
  return still_doing(e) ? room_stand_lip(wk->fb.pool - 1) : -1;
}
static void ent_tag_in(const ent_t *e, const char *glass) {
  int tag[4], below = v_si(sp(), hp("regions.nameTag.below"), 16), over = v_si(sp(), hp("regions.nameTag.over"), 32), lift = v_si(sp(), hp("regions.resident.lift"), 4);
  const char *fill = v_scol(sp(), "colours.nameTag.fill"), *edge = v_scol(sp(), "colours.nameTag.edge");
  if (g_viv || g_idle || g_home) {   /* the crowd scenes: the label stands clear of every figure, its own face and its neighbours' */
    int usual = (e->sleeper || e->curled || e->asleep) ? -1000 : e->box[1] + e->box[3] - 1 + below, fr[4]; ent_figrect(e, fr);
    int lip = ent_wade_lip(e); if (lip >= 0) usual = lip + 4;   /* a user's tag stands just under the piece's near edge, not on it */
    int axc = 0, usual2 = (e->sleeper || e->curled || e->asleep) ? -1000 : e->box[1] - 1 - over - lift, y = tag_top(e, glass, usual, usual2, &axc), anc[4] = { axc - 1, fr[1], 2, fr[3] };
    if (y != -1000) { kit_nameTag(sp(), glass, e->name, anc, y, y, KIT_TAG_OVER, 0, fill, edge, NULL, tag); return; }
  }
  if (e->sleeper || e->curled) { const int *b = e->hasfig ? e->box : e->draw; kit_nameTag(sp(), glass, e->name, b, 0, b[1] + b[3] / 2 - 12, KIT_TAG_OVER, 0, fill, edge, NULL, tag); }   /* release 21h2 (E): a sleeper's label lies on its own body, never over a neighbour's head (it stood 32 px above the sleeper, on whoever stood behind) */
  else if (e->asleep) kit_nameTag(sp(), glass, e->name, e->ink, 0, e->ink[1] - over, KIT_TAG_OVER, 0, fill, edge, NULL, tag);
  else { int feetY = e->box[1] + e->box[3] - 1; kit_nameTag(sp(), glass, e->name, e->box, feetY + below, feetY - e->box[3] - over - lift, KIT_TAG_AUTO, 0, fill, edge, NULL, tag); }
}

/* the name tag, with an elder's family mark before her name (the tag widens to hold it) */
/* the boxes of the room's name tags drawn this frame: a feature's plate (screens/vivarium.c) keeps clear of them */
static int g_vtags[VIV_TAGS_MAX][4], g_nvtags;
static void vtag_note(void) {
  int t[4]; nametag_last(t);
  if (t[2] > 0 && g_nvtags < VIV_TAGS_MAX) memcpy(g_vtags[g_nvtags++], t, sizeof t);
}
int home_viv_tags(int out[][4], int max) {
  int n = g_nvtags < max ? g_nvtags : max;
  for (int i = 0; i < n; i++) memcpy(out[i], g_vtags[i], sizeof g_vtags[i]);
  return n;
}
static void ent_tag(const ent_t *e, const char *glass) { nametag_mark(e->emark); ent_tag_in(e, glass); nametag_mark(""); vtag_note(); }

/* ---- the collection v2 room view's extras (the collection v2 design §3, §6): the hand, the drop spots, the reserved silhouettes, the mark discs and the pick frame ---- */
typedef struct { int ok, fx, feet, self, other; } hand_t;   /* the ground point the hand is over (a drop spot or a mibi's feet), whether it is the carried one's own point, and the mibi under it (an index into g_e, or -1) */
static int g_vnudge[2];   /* the ring's nudge (a press with nothing beyond, vivarium.c): dx, dy */
void home_viv_nudge(int dx, int dy) { g_vnudge[0] = dx; g_vnudge[1] = dy; }
static int carry_lift(void) { return v_si("vivarium", "regions.resident.carry.lift", 8); }
static int ent_index(const char *id) { for (int i = 0; i < g_ne; i++) if (!strcmp(g_e[i].id, id)) return i; return -1; }
static hand_t hand_of(const char *cur) {
  hand_t h = { 0, 0, 0, 0, -1 }; const char *cid = v_pstr("regions.carry.id"); if (!g_viv || !*cid) return h;
  if (strncmp(cur, "drop.", 5) == 0) { h.ok = room_drop(atoi(cur + 5), &h.fx, &h.feet) == 0; return h; }
  if (strncmp(cur, "resident.", 9) == 0) { int i = ent_index(cur + 9); if (i < 0 || g_e[i].hidden) return h; const ent_t *e = &g_e[i];
    h.ok = 1; h.fx = e->box[0] + e->box[2] / 2; h.feet = e->box[1] + e->box[3] - 1; h.self = !strcmp(cur + 9, cid); h.other = h.self ? -1 : i; }
  return h;
}
/* the mark disc on a figure's ink (§6): [ink right − 14, ink top − 8, 20, 20], clamped inside the window; the 16 x 16 master (the lamp at 12) centred on it */
static int disc_nodes(const char *mark) { return mark && *mark && has(mark) ? 2 : 0; }
static void disc_draw(const char *id, const char *mark, const int ink[4], const int g[4]) {
  if (!disc_nodes(mark)) return;
  int x = ink[0] + ink[2] - 14, y = ink[1] - 8, ms[2] = { 16, 16 };
  if (x < g[0]) x = g[0]; if (y < g[1]) y = g[1]; if (x + 20 > g[0] + g[2]) x = g[0] + g[2] - 20; if (y + 20 > g[1] + g[3]) y = g[1] + g[3] - 20;
  char ops[160]; snprintf(ops, sizeof ops, "[[\"rrect\",0,0,20,20,10,\"%s\",\"%s\"]]", v_scol("vivarium", "colours.markDisc.fill"), v_scol("vivarium", "colours.markDisc.rim"));
  v_region("marks", LAYER_CHROME); v_composed(v_fmt("%s.disc", id), x, y, 20, 20, ops); v_asset_size(mark, ms); v_slot(v_fmt("%s.mark", id), mark, NULL, x + (20 - ms[0]) / 2, y + (20 - ms[1]) / 2, ms[0], ms[1], 1);
}
/* the pick of two's frame (§3): a 1 px bone outline round the first parent's figure, 3 px out, which follows it */
static int pick_nodes(const ent_t *e) { return g_viv && *v_pstr("regions.pick.id") && !strcmp(v_pstr("regions.pick.id"), e->id) ? 1 : 0; }
static void pick_draw(const ent_t *e, int up) {
  if (!pick_nodes(e)) return; const int *b = e->hasfig ? e->box : e->draw; int x = b[0] - 3, y = b[1] - 3 - up, w = b[2] + 6, h = b[3] + 6; char ops[200]; const char *c = v_scol("vivarium", "colours.pick");
  snprintf(ops, sizeof ops, "[[\"h\",0,0,%d,\"%s\"],[\"h\",0,%d,%d,\"%s\"],[\"v\",0,0,%d,\"%s\"],[\"v\",%d,0,%d,\"%s\"]]", w, c, h - 1, w, c, h, c, w - 1, h, c);
  v_region("pick", LAYER_CHROME); v_composed(v_fmt("g.%s.pick", e->id), x, y, w, h, ops);
}
/* the reserved silhouettes (a mibi coming out on its drop spot): their figures' boxes, for the sort and the focus */
#define MAXRES 8
typedef struct { char id[24], name[40], pic[96], mark[64]; int box[4], draw[4]; } res_t;
static res_t g_res[MAXRES]; static int g_nres2;
static void res_load(void) {
  g_nres2 = 0; if (!g_viv) return;
  int n = v_plen("regions.reserved.items"); if (n > MAXRES) n = MAXRES;
  for (int i = 0; i < n; i++) { res_t *r = &g_res[g_nres2]; const char *P = v_fmt("regions.reserved.items.%d", i); char base[48]; snprintf(base, sizeof base, "%s", P);
    int fx, feet; if (room_drop(v_pint(v_fmt("%s.spot", base), 0), &fx, &feet) != 0) continue;
    snprintf(r->id, sizeof r->id, "%s", v_pstr(v_fmt("%s.id", base))); snprintf(r->name, sizeof r->name, "%s", v_pstr(v_fmt("%s.name", base))); snprintf(r->pic, sizeof r->pic, "%s", v_pstr(v_fmt("%s.picture", base))); snprintf(r->mark, sizeof r->mark, "%s", v_pstr(v_fmt("%s.mark", base)));
    int f[4]; for (int q = 0; q < 4; q++) f[q] = v_pint(v_fmt("%s.figure.%d", base, q), 0);
    int ps[2] = { f[0] + f[2], f[1] + f[3] }; v_asset_size(r->pic, ps);
    r->box[0] = fx - f[2] / 2; r->box[1] = feet + 1 - f[3]; r->box[2] = f[2]; r->box[3] = f[3]; r->draw[0] = r->box[0] - f[0]; r->draw[1] = r->box[1] - f[1]; r->draw[2] = ps[0]; r->draw[3] = ps[1]; g_nres2++; }
}
/* a built feature's footprint on the ground, in the window's coordinates: its centre x, its foot row, the width of its foot
   (features.json pieces.<piece>.<size>.w) and its picture's rectangle; 1 when it is built in this room */
static int feat_ground(int spot, int *cx, int *foot, int *w, int pr[4], char *name, int cap, char *pic, int pcap) {
  if (!spec_has("features")) return 0;   /* read between draws too (the pad, a finger): the pieces are the last draw's */
  const rp_t *oc; int n = room_pieces(RP_OCCLUDER, &oc), found = -1; char want[16]; snprintf(want, sizeof want, "feat.%d", spot);
  for (int k = 0; k < n; k++) if (!strcmp(oc[k].id, want)) found = k;
  if (found < 0) return 0;
  for (int q = 0, nf = v_plen("regions.room.features.items"); q < nf; q++) {
    char b[64], size[8], kind[16], pc[16], pp[64]; snprintf(b, sizeof b, "regions.room.features.items.%d", q);
    if (v_pint(v_fmt("%s.spot", b), -1) != spot || strcmp(v_pstr(v_fmt("%s.state", b)), "built")) continue;
    snprintf(size, sizeof size, "%s", v_pstr(v_fmt("%s.size", b))); snprintf(kind, sizeof kind, "%s", v_pstr(v_fmt("%s.kind", b)));
    if (spec_str("features", v_fmt("kinds.%s.piece", kind), pc, sizeof pc) <= 0) snprintf(pc, sizeof pc, "%s", kind);
    const rp_t *o = &oc[found]; snprintf(pp, sizeof pp, "pieces.%s.%s", pc, size);
    *cx = o->x + spec_int("features", v_fmt("%s.anchor.0", pp), 0); *foot = o->y + spec_int("features", v_fmt("%s.anchor.1", pp), 0);
    *w = spec_int("features", v_fmt("%s.w", pp), o->w); pr[0] = o->x; pr[1] = o->y; pr[2] = o->w; pr[3] = o->h;
    if (name && cap > 0) snprintf(name, (size_t)cap, "%s", v_pstr(v_fmt("%s.name", b)));
    if (pic && pcap > 0) snprintf(pic, (size_t)pcap, "%s", o->pic);
    return 1; }
  return 0;
}
/* the ring round a built feature's foot, from its own numbers: as wide as its foot (features.json pieces.<piece>.<size>.w) and 10 px, a third of that high, its front edge on the foot row; out = centre x, centre y, width, height */
static void feat_ring(int cx, int foot, int w, int out[4]) {
  int gx = v_sk("vivarium", "regions.window.rect", 0), gy = v_sk("vivarium", "regions.window.rect", 1), gw = v_sk("vivarium", "regions.window.rect", 2), gh = v_sk("vivarium", "regions.window.rect", 3);
  out[2] = w + 10; out[3] = out[2] / 3; out[0] = cx; out[1] = foot - out[3] / 2;
  if (out[2] <= gw) { if (out[0] - out[2] / 2 < gx) out[0] = gx + out[2] / 2; if (out[0] + out[2] - out[2] / 2 > gx + gw) out[0] = gx + gw - (out[2] - out[2] / 2); }   /* all of it inside the room picture */
  if (out[1] - out[3] / 2 < gy) out[1] = gy + out[3] / 2; if (out[1] - out[3] / 2 + out[3] > gy + gh) out[1] = gy + gh - out[3] + out[3] / 2;
}
/* a resident or a still by id: its foot width, ground point, level and behaviours (who a call would bring); 0 when none is shown awake */
static int call_rec(const char *id, int *w, int *x, int *feet, int *lv, const fb_t **fb, const void **self) {
  for (int k = 0; k < g_nm; k++) if (g_m[k].sh && !strcmp(g_m[k].id, id)) { const mv_t *m = &g_m[k];
    if (mv_in_asleep_form(m)) return 0;
    *w = m->fw; *x = m->x; *feet = m->feet; *lv = m->lv; *fb = &m->fb; *self = m; return 1; }
  for (int k = 0; k < g_nw; k++) if (g_w[k].sh && !strcmp(g_w[k].id, id)) { const wk_t *z = &g_w[k];
    *w = z->w; *x = z->x; *feet = z->feet; *lv = z->lv; *fb = &z->fb; *self = z; return 1; }
  return 0;
}
/* once per draw: a new call from the host, or the one nobody took up in 30 s (the host is told) */
static void call_read(void) {
  if (!g_viv || !FEAT) return;
  int seq = v_pint("regions.room.call.seq", 0);
  if (seq > 0 && seq != g_call.seq) {
    g_call.seq = seq; snprintf(g_call.id, sizeof g_call.id, "%s", v_pstr("regions.room.call.id"));
    g_call.spot = v_pint("regions.room.call.spot", -1); g_call.on = 1; g_call.at = g_wticks;
  } else if (g_call.on && g_wticks - g_call.at > 750) call_fail();
}
/* the ring is on a built feature: who would come if she is called (a page-new one first, then the nearest with an open way);
   told to the host when it changes */
static void call_who(const char *cur) {
  static int last_spot = -2; static char last_id[24];
  if (!g_viv || !FEAT || strncmp(cur, "feature.", 8) != 0) { last_spot = -2; return; }
  int spot = atoi(cur + 8), si = -1; for (int k = 0; k < g_nstand; k++) if (g_stand[k][2] == spot) si = k;
  char best[24] = ""; int best_new = -1; long best_d = 0;
  for (int q = 0, nf = v_plen("regions.room.features.items"); q < nf && si >= 0; q++) {
    char b[64]; snprintf(b, sizeof b, "regions.room.features.items.%d", q); if (v_pint(v_fmt("%s.spot", b), -1) != spot) continue;
    for (int c = 0, nc = v_plen(v_fmt("%s.callers", b)); c < nc; c++) {
      char id[24], cb[96]; snprintf(cb, sizeof cb, "%s.callers.%d", b, c); snprintf(id, sizeof id, "%s", v_pstr(v_fmt("%s.id", cb)));
      int fresh = v_pint(v_fmt("%s.new", cb), 0), w, x, f, lv, sx, sf; const fb_t *fb; const void *self; fb_t t;
      if (!v_pint(v_fmt("%s.awake", cb), 0) || !call_rec(id, &w, &x, &f, &lv, &fb, &self)) continue;
      int jv[5]; if (!call_plan(fb, self, w, x, f, 0, spot, lv, jv, &t, &sx, &sf)) continue;
      long d = lv != 0 ? labs((long)(x - jv[0])) + labs((long)(f - jv[1])) + labs((long)(jv[2] + w / 2 - g_stand[si][0])) + labs((long)(jv[3] - g_stand[si][1]))   /* the way down counts: to the join, then from its lower end */
                       : labs((long)(x + w / 2 - g_stand[si][0])) + labs((long)(f - g_stand[si][1]));
      if (fresh > best_new || (fresh == best_new && d < best_d)) { best_new = fresh; best_d = d; snprintf(best, sizeof best, "%s", id); }
    } }
  if (spot == last_spot && !strcmp(best, last_id)) return;
  last_spot = spot; snprintf(last_id, sizeof last_id, "%s", best);
  char msg[96]; snprintf(msg, sizeof msg, "{\"t\":\"callwho\",\"spot\":%d,\"id\":\"%s\"}", spot, best); wire_emit(msg);
}
/* a resident's whole figure as drawn (its picture's rectangle), for a finger: the ring's own box is its feet, a thin strip; 0 when it is not drawn */
int home_viv_figure(const char *id, int r[4]) {
  if (!strncmp(id, "feature.", 8)) {   /* a finger on a built feature's picture */
    int cx, ft, w; return feat_ground(atoi(id + 8), &cx, &ft, &w, r, NULL, 0, NULL, 0) && r[2] > 0; }
  if (strncmp(id, "resident.", 9) != 0) return 0;
  for (int e = 0; e < g_ne; e++) if (!strcmp(g_e[e].id, id + 9) && !g_e[e].hidden) { memcpy(r, g_e[e].draw, sizeof(int) * 4); return r[2] > 0 && r[3] > 0; }
  return 0;
}
/* the signed care ring (props residents.<i>.care.ring) over her head, at its own size, 1:1, centred, with the spec's gap of air above her figure: its box; 0 when she has none */
static int care_ring_box(const ent_t *e, int r[4]) {
  int ps[2] = { 24, 24 }; if (!e->care || !*e->ring || v_asset_size(e->ring, ps) != 0) return 0;
  r[2] = ps[0]; r[3] = ps[1]; r[0] = e->box[0] + e->box[2] / 2 + e->ringDx - r[2] / 2; r[1] = e->box[1] + e->ringDy - r[3] - v_si("vivarium", "regions.care.ring.gap", 4); if (r[1] < 2) r[1] = 2;
  return 1;
}
int home_viv_box(const char *id, int r[4]) {   /* a room-view target's box as the last draw put it: a resident (or a reserved silhouette) by its figure, a drop spot by its ellipse, a flip at the field's edge; 0 when there is none */
  int g[4]; v_srect("vivarium", "regions.window.rect", g);
  if (strncmp(id, "resident.", 9) == 0) { for (int e = 0; e < g_ne; e++) if (!strcmp(g_e[e].id, id + 9) && !g_e[e].hidden) { memcpy(r, g_e[e].box, sizeof(int) * 4); int rr[4]; if (care_ring_box(&g_e[e], rr)) { int x1 = r[0] + r[2] > rr[0] + rr[2] ? r[0] + r[2] : rr[0] + rr[2]; if (rr[0] < r[0]) r[0] = rr[0]; if (rr[1] < r[1]) r[1] = rr[1]; r[2] = x1 - r[0]; r[3] = (g_e[e].box[1] + g_e[e].box[3]) - r[1]; } return 1; }   /* her target covers her and her care ring */ for (int k = 0; k < g_nres2; k++) if (!strcmp(g_res[k].id, id + 9)) { memcpy(r, g_res[k].box, sizeof(int) * 4); return 1; } return 0; }
  if (strncmp(id, "feature.", 8) == 0) {   /* a built feature: its ring's strip on the ground */
    int cx, ft, w, pr[4]; if (!feat_ground(atoi(id + 8), &cx, &ft, &w, pr, NULL, 0, NULL, 0)) return 0;
    r[0] = cx - w / 2 - 5; r[1] = ft - 6; r[2] = w + 10; r[3] = 12; return 1; }
  if (strncmp(id, "drop.", 5) == 0) { int fx, feet; if (room_drop(atoi(id + 5), &fx, &feet) != 0) return 0; r[0] = fx - 32; r[1] = feet - 5; r[2] = 64; r[3] = 10; return 1; }
  if (!strcmp(id, "flip.prev")) { r[0] = g[0]; r[1] = g[1]; r[2] = 1; r[3] = g[3]; return 1; }
  if (!strcmp(id, "flip.next")) { r[0] = g[0] + g[2] - 1; r[1] = g[1]; r[2] = 1; r[3] = g[3]; return 1; }
  return 0;
}

/* her care moment is offered (the ring is on her) and a finger is on her figure or on her ring: her id, as a target; 0 when not. She wins over any other mibi's picture that lies under the same point (the ring sits over the one behind her). */
int home_viv_care_at(int x, int y, char *id, int cap) {
  for (int e = 0; e < g_ne; e++) {
    char tid[40]; int r[4]; if (!g_e[e].care || g_e[e].hidden) continue;
    snprintf(tid, sizeof tid, "resident.%.23s", g_e[e].id);
    if (!home_viv_box(tid, r) || x < r[0] || y < r[1] || x >= r[0] + r[2] || y >= r[1] + r[3]) continue;
    snprintf(id, (size_t)cap, "%s", tid); return 1;
  }
  return 0;
}

/* ---- the glass: the room's back pieces over the base, then residents, the bed and the room's occluders in the order of their feet, clipped to the glass; the focused one last: its feet ring, then it ---- */
typedef struct { int kind; int ent; } item_t;   /* kind 0: a resident; 1: the bed group (the bed, then its sleepers right to left); 2: the focused resident or sleeper, drawn last under its ring; 3: an occluder (ent: its index in room_pieces); 4: a reserved silhouette (ent: its index in g_res); 5: the hand (the carried mibi over the hand's target) */
static int piece_in(const rp_t *p, const int g[4]) { return p->x < g[0] + g[2] && p->x + p->w > g[0] && p->y < g[1] + g[3] && p->y + p->h > g[1]; }   /* a piece that falls in the glass: Home draws the pieces in its window, clipped */
/* a piece drawn: its picture is on the face and it falls in the glass (a back piece with an opacity is drawn with it: prim_sprite_opa) */
static int piece_drawn(const rp_t *p, const int g[4]) { return has(p->pic) && piece_in(p, g); }
static void glass_group(const char *cur) {
  int glass[4], bed[4]; v_srect(sp(), hp("regions.glass.rect"), glass); v_srect(sp(), hp("regions.bed.rect"), bed);
  const rp_t *bk, *oc; int nbk = room_pieces(RP_BACK, &bk), noc = room_pieces(RP_OCCLUDER, &oc);
  item_t it[MAXR + 2 + 8 + MAXRES + 1]; int ni = 0, focused = -1;
  res_load(); call_read(); call_who(cur);
  hand_t hd = hand_of(cur); int ce = g_viv && *v_pstr("regions.carry.id") ? ent_index(v_pstr("regions.carry.id")) : -1;   /* the carried one, when it is in this room's residents (its own room) */
  const char *outline = v_pstr("regions.carry.outline"); char outl[96]; snprintf(outl, sizeof outl, "%s", outline);
  if (ce >= 0 && g_e[ce].hidden) ce = -1;
  for (int i = 0; i < g_ne; i++) if (ent_focused(&g_e[i], cur)) focused = i;
  if (g_viv && *v_pstr("regions.carry.id")) focused = hd.ok && hd.self ? ce : -1;   /* while carrying the hand is the focus: the carried one raised at its own point, or over another target (the hand item) */
  for (int i = 0; i < g_ne; i++) if (!g_e[i].sleeper && !g_e[i].hidden && i != focused) it[ni++] = (item_t){ 0, i };
  int hasBed = !g_home && *v_pstr("regions.bed.state") != 0;   /* Home has no bed: the bed and its sleepers are the Vivarium's, and only in a room that has one */
  if (hasBed) it[ni++] = (item_t){ 1, -1 };
  for (int k = 0; k < noc && ni < MAXR + 2 + 8 - 1; k++) if (piece_drawn(&oc[k], glass)) it[ni++] = (item_t){ 3, k };
  for (int k = 0; k < g_nres2; k++) it[ni++] = (item_t){ 4, k };
  /* by the feet's y, lower in front (later); on a tie an occluder in front of what is not one, else left first; the bed group sorts at the bed's foot */
  int bedFoot = v_sk(sp(), hp("regions.glass.foot"), 1);
#define FOOT(q) ((q).kind == 3 ? oc[(q).ent].foot + 1 : (q).kind == 4 ? g_res[(q).ent].box[1] + g_res[(q).ent].box[3] : (q).kind ? bedFoot : g_e[(q).ent].box[1] + g_e[(q).ent].box[3])
#define LEFT(q) ((q).kind == 3 ? oc[(q).ent].x : (q).kind == 4 ? g_res[(q).ent].box[0] : (q).kind ? bed[0] : g_e[(q).ent].box[0])
  for (int a = 1; a < ni; a++) { item_t t = it[a]; int b = a - 1;
    int fa = FOOT(t), xa = LEFT(t);
    while (b >= 0) { int fb = FOOT(it[b]), xb = LEFT(it[b]);
      if (fb < fa || (fb == fa && ((it[b].kind == 3) != (t.kind == 3) ? t.kind == 3 : xb <= xa))) break; it[b + 1] = it[b]; b--; }
    it[b + 1] = t; }
#undef FOOT
#undef LEFT
  if (focused >= 0) it[ni++] = (item_t){ 2, focused };
  int handItem = g_viv && *v_pstr("regions.carry.id") && hd.ok && !hd.self; if (handItem) it[ni++] = (item_t){ 5, -1 };
  /* the drop spots while a mibi is in hand: on the ground, under every figure */
  int nd = g_viv && *v_pstr("regions.carry.id") ? v_plen("regions.drops.items") : 0; if (nd < 0) nd = 0;
  /* the nodes inside the clip, counted before they are sent */
  int count = 0, lift = v_si(sp(), hp("regions.resident.lift"), 4), cl = g_viv ? carry_lift() : 0;
  for (int k = 0; k < nbk; k++) count += piece_drawn(&bk[k], glass);
  count += nd;
  int fcx = 0, fft = 0, fw = 0, fpr[4]; char fpic[96] = "";
  int fr_ok = g_viv && !strncmp(cur, "feature.", 8) && feat_ground(atoi(cur + 8), &fcx, &fft, &fw, fpr, NULL, 0, fpic, sizeof fpic);
  count += 2 * fr_ok;   /* the ring's two halves */
  int fring[4]; if (fr_ok) feat_ring(fcx, fft, fw, fring);
  int bedPic = hasBed ? has(v_pstr("regions.bed.picture")) : 0, lampN = wire_has_asset(home_lamp_pic("waiting")) ? 1 : 0;   /* a waiting lamp is one node (its picture, or the same node with no size) when the host has sent the picture */
  const char *cpic = v_pstr("regions.carry.picture"); char cpicb[96]; snprintf(cpicb, sizeof cpicb, "%s", cpic); char cmark[64]; snprintf(cmark, sizeof cmark, "%s", v_pstr("regions.carry.mark"));
  for (int k = 0; k < ni; k++) {
    if (it[k].kind == 3) count++;
    else if (it[k].kind == 4) count += has(g_res[it[k].ent].pic) + disc_nodes(g_res[it[k].ent].mark);
    else if (it[k].kind == 5) count += 1 + has(cpicb) + disc_nodes(cmark);
    else if (it[k].kind != 1) { const ent_t *e = &g_e[it[k].ent]; int sil = it[k].ent == ce && it[k].kind == 0;
      if (e->mv >= 0) { const mv_t *m = &g_m[e->mv]; count += 1 + (has(m->shadow) && !(FEAT && mv_wading(m)) ? 1 : 0) + (m->dl && !(FEAT && mv_wading(m)) ? 1 : 0) + (FEAT && mv_wading(m) ? 2 + WATER_SOFT : 0) + lampN + (it[k].kind == 2 ? 1 : 0); }   /* a moving resident: its shadow, the picture (hidden while it dithers), the dither node, the lamp */
      else if (e->nap >= 0) count += 1 + lampN + (it[k].kind == 2 ? 1 : 0);
      else count += (sil ? has(outl) : has(e->pic)) + (!sil && !e->sleeper && still_life_on(e) && has(e->pic) && still_rows(e) ? 1 : 0) + lampN + (it[k].kind == 2 ? 1 : 0) + (!sil && still_wading(e) ? 2 + WATER_SOFT : 0);   /* the two ripples of a wader */
      if (!sil && g_viv) count += disc_nodes(e->mark) + pick_nodes(e); }
    else { count += bedPic; for (int i = 0; i < g_ne; i++) if (g_e[i].sleeper && !g_e[i].hidden && i != focused) count += sleeper_nodes(&g_e[i]) + lampN + (g_viv ? disc_nodes(g_e[i].mark) + pick_nodes(&g_e[i]) : 0); }
  }
  if (count == 0) return;
  v_clip_box("glass.clip", glass[0], glass[1], glass[2], glass[3], count);
  /* the room's back pieces, in data order, over the base and under every walker, never sorted: a stable node p.<pieceId> each */
  for (int k = 0; k < nbk; k++) if (piece_drawn(&bk[k], glass)) { v_name("room"); prim_sprite_opa(bk[k].opa); v_slot(v_fmt("p.%s", bk[k].id), bk[k].pic, NULL, bk[k].x, bk[k].y, bk[k].w, bk[k].h, 1); }
  for (int q = 0; q < nd; q++) { int k = v_pint(v_fmt("regions.drops.items.%d", q), 0), fx = 0, feet = 0; room_drop(k, &fx, &feet); char ops[96]; snprintf(ops, sizeof ops, "[[\"oval\",0,0,64,10,\"%s\"]]", v_scol("vivarium", "colours.drop")); v_region("drops", LAYER_CHROME); v_composed(v_fmt("drop.%d", k), fx - 32, feet - 5, 64, 10, ops); }
  /* the nodes are named by the mibi (g.<id>, g.<id>.lamp, g.bed, g.bed.mark) and by the piece (p.<pieceId>): when two items change places in depth the objects change places in the order and only where they overlap is redrawn
     (prim.c move_to), an item that did not step is not redrawn */
  for (int k = 0; k < ni; k++) {
    if (it[k].kind == 3) { const rp_t *o = &oc[it[k].ent]; int rg = fr_ok && !strcmp(o->id, v_fmt("feat.%d", atoi(cur + 8)));   /* the ringed feature: its ring's back half behind it, its front half before it */
      if (rg) { v_region("focus", LAYER_CHROME); word_focusRingGround("focus.back", sp(), "focus.targets.resident", fpic, fring[0] + g_vnudge[0], fring[1] + g_vnudge[1], fring[2], fring[3], 1); }
      v_name("room"); v_slot(v_fmt("p.%s", o->id), o->pic, NULL, o->x, o->y, o->w, o->h, 1);
      if (rg) { v_region("focus", LAYER_CHROME); word_focusRingGround("focus.front", sp(), "focus.targets.resident", fpic, fring[0] + g_vnudge[0], fring[1] + g_vnudge[1], fring[2], fring[3], 2); }
      continue; }
    if (it[k].kind == 4) { const res_t *r = &g_res[it[k].ent]; v_name("reserved"); if (has(r->pic)) v_slot(v_fmt("r.%s", r->id), r->pic, NULL, r->draw[0], r->draw[1], r->draw[2], r->draw[3], 1); disc_draw(v_fmt("r.%s", r->id), r->mark, r->box, glass); continue; }
    if (it[k].kind == 5) {   /* the hand: the carried one over the target, raised by the carry's lift, its ring with it */
      int f[4]; for (int q = 0; q < 4; q++) f[q] = v_pint(v_fmt("regions.carry.figure.%d", q), 0);
      int ps[2] = { f[0] + f[2], f[1] + f[3] }; v_asset_size(cpicb, ps);
      int bx = hd.fx - f[2] / 2, by = hd.feet + 1 - f[3] - cl, box[4] = { bx, by, f[2], f[3] };
      v_region("focus", LAYER_CHROME); word_focusRingFigure("focus", sp(), "focus.targets.resident", cpicb, hd.fx + g_vnudge[0], hd.feet - cl + g_vnudge[1], f[2]);
      v_name("resident"); if (has(cpicb)) v_slot(v_fmt("g.%s.hand", v_pstr("regions.carry.id")), cpicb, NULL, bx - f[0], by - f[1], ps[0], ps[1], 1);
      disc_draw(v_fmt("g.%s.hand", v_pstr("regions.carry.id")), cmark, box, glass); continue; }
    if (it[k].kind != 1) {
      const ent_t *e = &g_e[it[k].ent];
      if (e->mv >= 0) { mv_draw(e, it[k].kind == 2, lift); if (g_viv) { disc_draw(v_fmt("g.%s", e->id), e->mark, e->box, glass); pick_draw(e, 0); } continue; }
      if (e->nap >= 0) { if (it[k].kind == 2) { const nap_t *z = &g_nap[e->nap]; int rb[4] = { e->draw[0], e->draw[1], z->w, z->h }; v_region("focus", LAYER_CHROME); word_focusRingFootprint("focus", sp(), "focus.targets.resident", z->nap, "curl", rb); } nap_draw(e); if (g_viv) { disc_draw(v_fmt("g.%s", e->id), e->mark, e->hasfig ? e->box : e->draw, glass); pick_draw(e, 0); } continue; }
      int sil = it[k].ent == ce && it[k].kind == 0;   /* the carried one, the hand elsewhere: its 1 px fog silhouette at the point it left */
      int up = it[k].kind == 2 && !e->sleeper && !e->curled ? (it[k].ent == ce ? cl : lift) : 0, y = e->draw[1] - up, ly = e->box[1] - up;
      if (it[k].kind == 2 && !e->care && !(!sil && g_viv && still_doing(e))) { v_region("focus", LAYER_CHROME);   /* a mibi using a feature has no ring: her tag marks her */
        if (g_viv && v_pbool("bare", 0)) { int fg[4]; ent_figrect(e, fg); viv_circle(fg); }
        else if (e->hasfig) word_focusRingFigure("focus", sp(), "focus.targets.resident", e->pic, e->box[0] + e->box[2] / 2 + g_vnudge[0], e->box[1] + e->box[3] - 1 - (it[k].ent == ce ? cl : 0) + g_vnudge[1], e->box[2]);   /* the ring on the figure's feet, never lifted (raised with a carried one) */
        else { int rb[4]; memcpy(rb, e->draw, sizeof rb); rb[0] += g_vnudge[0]; rb[1] += g_vnudge[1]; word_focusRingFootprint("focus", sp(), "focus.targets.resident", e->pic, "", rb); } }
      { wk_t *wk = sil ? NULL : still_of(e); int wade = wk && still_wading(e);
        if (FEAT && wk && still_doing(e) != wk->fb.wsent) fb_tell(e->id, &wk->fb, still_doing(e));
        if (wade) {   /* cut at the ankle by the water line (the figure's rows), her ankle row on the pool's foot line; small ripples round the legs */
          int fh = e->box[3], cut = fh * g_wade_ankle / 100, top = e->box[1] - e->draw[1], fx = e->box[0] + e->box[2] / 2, rw = e->box[2] * 11 / 20 > 12 ? e->box[2] * 11 / 20 : 12, rh = rw / 3 > 5 ? rw / 3 : 5, feet = e->box[1] + fh - 1;
          for (int r = 0; r < 2; r++) { char ops[110]; snprintf(ops, sizeof ops, "[[\"ring\",\"ellipse\",0,0,%d,%d,1,0,\"%s\"]]", rw, rh, g_wade_rip); v_composed(v_fmt("g.%s.r%d", e->id, r), fx + (r ? 1 : -1) * rw / 3 - rw / 2, feet - rh / 2, rw, rh, ops); }   /* thin ripples first: her legs break their far side */
          v_name("resident"); int wh = top + cut + 1; v_sprite_window(v_fmt("g.%s", e->id), e->pic, 1, 0, e->draw[0] + 1, y + (fh - cut - 1), e->draw[2] - 1, wh - WATER_SOFT); water_soft(v_fmt("g.%s", e->id), e->pic, 1, wh - WATER_SOFT, e->draw[0] + 1, y + (fh - cut - 1) + wh - WATER_SOFT, e->draw[2] - 1);   /* source (1, 0): a window at the origin would be a stretch (vocab v_sprite_window); the picture's first column is clear */
          v_name("resident.lamp"); build_waitingLamp(v_fmt("g.%s.lamp", e->id), e->box[0] + e->box[2] - 12, ly, e->waiting);
          if (g_viv) { int ink[4] = { e->box[0], e->box[1] - up, e->box[2], e->box[3] }; disc_draw(v_fmt("g.%s", e->id), e->mark, ink, glass); pick_draw(e, up); }
          continue; } }
      v_name(e->sleeper ? "bed.sleepers" : sil ? "carry.from" : "resident"); if (!sil && !e->sleeper && still_life_on(e)) still_draw(e, y, e->pic); else v_sprite(v_fmt("g.%s", e->id), sil ? outl : e->pic, e->draw[0], y, e->draw[2], e->draw[3]);   /* a slot is a picture and its waiting lamp, the same two nodes every draw */
      v_name(e->sleeper ? "bed.lamp" : "resident.lamp"); build_waitingLamp(v_fmt("g.%s.lamp", e->id), e->box[0] + e->box[2] - 12, ly, e->waiting);
      if (g_viv && !sil) { int ink[4] = { e->box[0], e->box[1] - up, e->box[2], e->box[3] }; disc_draw(v_fmt("g.%s", e->id), e->mark, e->hasfig ? ink : e->draw, glass); pick_draw(e, up); }
    } else {
      v_name("bed"); v_sprite("g.bed", v_pstr("regions.bed.picture"), bed[0], bed[1], bed[2], bed[3]);
      for (int i = g_ne - 1; i >= 0; i--) if (g_e[i].sleeper && i != focused) {   /* right to left: the first rester is drawn last, in front */
        sleeper_draw(&g_e[i]); if (g_viv && !g_e[i].hidden) { disc_draw(v_fmt("g.%s", g_e[i].id), g_e[i].mark, g_e[i].hasfig ? g_e[i].box : g_e[i].draw, glass); pick_draw(&g_e[i], 0); }
      }
    }
  }
}

/* a step of the residents' walk is due (the redraw every STEP_MS while any resident walks) */
int home_tick(uint32_t now) {
  int lib = library_tick(now);   /* the Library's swap or glint step is due: Home is drawn again, the residents held on a swap frame (walk_clock) */
  int idle = v_pbool("idle", 0);
  int home = strcmp(v_pstr("screen"), "home") == 0;
  if ((strcmp(v_pstr("screen"), "vivarium") != 0 && !idle && !home) || !spec_has(idle ? "frame" : home ? "home" : "vivarium") || !v_pbool("motion", 1) || v_plen("regions.residents") <= 0) return lib;
  if (!g_have_t0) return lib;
  if (!((long)((now - g_t0) / STEP_MS) + 1 > g_wticks)) return lib;   /* no group tick is due that the walk has not applied */
  if (g_nw > 0 || !(g_nm || g_nnap)) return 1;   /* a still walks: every tick draws, as before */
  { int si = g_idle, sv = g_viv, sh = g_home; g_idle = idle; g_viv = strcmp(v_pstr("screen"), "vivarium") == 0; g_home = home;   /* the tick steps the household in its own screen's mode (the keep-out rule, the spec paths): outside the draw the flags are 0 and Idle's bed took Home's rule, which shuts the whole right side */
    int n = walk_clock(now); g_idle = si; g_viv = sv; g_home = sh; return n > 0 || lib; }   /* only moving residents: the tick is applied here and a frame asked only when something changed (§2.3 item 10: a night Idle of sleepers draws a few times a second, not 25) */
}
/* test hooks (face.c): a moving resident by its index among the props' residents */
static const mv_t *mv_at(int i) { for (int k = 0; k < g_nm; k++) if (g_m[k].idx == i) return &g_m[k]; return NULL; }
int home_test_cell(int i) { const mv_t *m = mv_at(i); return m ? (m->dl ? -1 - (m->dl) : mv_shown_cell(m)) : -100; }
int home_test_state(int i) {   /* a moving resident's clip | ..., and for every resident (a still: travelling only) its level lv << 16 and its leg << 20 (the rooms design §9) */
  const mv_t *m = mv_at(i);
  if (!m) { for (int k = 0; k < g_nw; k++) if (g_w[k].pi == i) return g_w[k].walking << 4 | g_w[k].lv << 16 | g_w[k].leg << 20; return -1; }
  return m->clip | mv_travelling(m) << 4 | mv_airborne(m) << 5 | (m->clip == C_ASLEEP || m->clip == C_CURL || m->clip == C_STIR) << 6 | m->wander << 7 | m->focus << 8 | m->phase << 12 | m->lv << 16 | m->leg << 20; }
int home_test_mv(int i, int field) {   /* 0 x, 1 feet, 2 facing, 3 lift, 4 dy, 5 dither level, 6 rested, 7 trip start (group tick), 8 waypoint x, 9 waypoint feet, 10 group, 11 shadow75, 12 the walk's group ticks */
  if (field == 12) return (int)g_wticks;
  const mv_t *m = mv_at(i); if (!m) return -100000;
  switch (field) { case 0: return m->x; case 1: return m->feet; case 2: return m->facing; case 3: return m->lift; case 4: return m->dy; case 5: return m->dl; case 6: return m->rested; case 7: return (int)m->trip_start; case 8: return m->wx; case 9: return m->wf; case 10: return m->group; case 11: return m->sh75; default: return -100000; }
}
int home_test_rest(int i, int field) {   /* R4b: a resident by its index among the props': 0 rest phase (RS_*), 1 where it rests (RK_*), 2 shown, 3 hidden (out of sight), 4 x, 5 feet, 6 walking, 7 level, 8 foot x, 9 the curl's ink width, 10 the figure's height, 11 its width (R4b-1b), -1 unknown */
  const wk_t *k = NULL; const mv_t *m = mv_at(i); for (int q = 0; q < g_nw; q++) if (g_w[q].pi == i) k = &g_w[q];
  if (!k && !m) return -100000;
  int rs = m ? m->rs : k->rs, rk = m ? m->rk : k->rk, sh = m ? m->sh : k->sh, x = m ? m->x : k->x, f = m ? m->feet : k->feet, wl = m ? mv_travelling(m) : k->walking, lv = m ? m->lv : k->lv;
  switch (field) { case 0: return rs; case 1: return rk; case 2: return sh; case 3: return rs == RS_REST && rk != RK_CURL; case 4: return x; case 5: return f; case 6: return wl; case 7: return lv; case 8: return x + (m ? m->fw : k->w) / 2; case 9: return m ? m->cw : k->cw; case 10: return m ? m->fh : k->h; case 11: return m ? m->fw : k->w; default: return -100000; }
}
int home_test_nap(int i) { return i >= 0 && i < g_nnap ? g_nap[i].cell : -1; }

/* ---- Idle (frame.json idle, Idle): the whole 1024 x 600 with no frame: the Vivarium's painting (until its master the flat plates of idle.colours), the residents walking, the bed and the carried set asleep,
   and the one line on its strip. The same living-window code as the Vivarium's whole, on the frame spec's rectangles. ---- */
void idle_words(void) {
  g_idle = 1; library_reset(); ent_load("");   /* Idle has no Library module: Home's clock starts again when Home shows */
  word_livingWindow("frame", "vivarium", NULL, "idle.regions.vivarium", "idle.colours", v_pstr("regions.vivarium.picture"), 0, 0, NULL, 0);
  glass_group("");
  g_idle = 0;
}

/* ---- Home's Vivarium window (home.json regions.glass, regions.resident; build spec section 3): a 1:1 crop of Idle's painting of the light (columns cx .. cx + 603, rows 194 .. 555, cx = 64), its 2 px inner shade on the top and left, the residents at home
   (at most six) walking on the Vivarium's ground profile moved to this crop, with their contact shadows, the event tag on one mibi, and the away frame. The same living-window code as the whole's, on this spec's rectangles. Nothing in it is a focus target. ---- */
static int home_painted(void) { const char *pic = v_pstr("regions.glass.picture"); return pic && *pic && wire_asset_slot(pic) >= 0; }
int home_window_painted(void) { return home_painted(); }
static void away_frame(void) {
  const char *pic = v_pstr("regions.glass.away.picture"); if (!*pic) return;
  int r[4]; v_srect(sp(), hp("regions.away.rect"), r);
  char fill[24], edge[24], cap[40], col[24]; spec_str(H, "regions.away.fill", fill, sizeof fill); spec_str(H, "regions.away.edge", edge, sizeof edge); spec_str(H, "regions.away.caption.colour", col, sizeof col); spec_str(H, "strings.away", cap, sizeof cap);
  v_region("away", LAYER_CHROME);
  kit_panel("away", r[0], r[1], r[2], r[3], fill, edge, NULL, 0);
  if (has(pic) && v_plen("regions.glass.away.figure") == 4) {   /* the figure of its stand at its world size, bottom-centred inside the edge: its window of the picture, clipped to the frame's inside */
    int f[4]; for (int q = 0; q < 4; q++) f[q] = v_pint(v_fmt("regions.glass.away.figure.%d", q), 0);
    int ix = r[0] + 1, iy = r[1] + 1, iw = r[2] - 2, ih = r[3] - 2, dx = ix + (iw - f[2]) / 2, dy = iy + ih - f[3];
    v_clip_box("away.clip", ix, iy, iw, ih, 1);
    v_name("away.figure"); v_sprite_window("away.figure", pic, f[0], f[1], dx, dy, f[2], f[3]);
  }
  v_region("away", LAYER_TYPE);
  { int px = v_si(sp(), hp("regions.away.caption.px"), 16), w = v_measure(cap, px), cx = v_si(sp(), hp("regions.away.caption.centre"), 588), y = v_si(sp(), hp("regions.away.caption.y"), 418);
    v_text("away.caption", cap, cx - (w + 1) / 2, y + (px == 16 ? 4 : 5), w, px, col); }   /* y is the line box's top: the cap top 4 under it at 16 px */
}
void home_window(void) {
  g_home = 1; ent_load("");
  int g[4]; v_srect(sp(), hp("regions.window.rect"), g); char shade[24]; spec_str(H, "regions.window.shade.colour", shade, sizeof shade);
  int painted = home_painted(), sx = v_sk(sp(), hp("regions.window.painting.at"), 0), sy = v_sk(sp(), hp("regions.window.painting.at"), 1), sp2 = v_si(sp(), hp("regions.window.shade.px"), 2);
  v_region("vivarium", LAYER_CHROME);
  if (painted) { v_name("vivarium"); v_sprite_window("vivarium.glass", v_pstr("regions.glass.picture"), sx, sy, g[0], g[1], g[2], g[3]); }
  v_rect("vivarium.shade.t", g[0], g[1], painted ? g[2] : 0, painted ? sp2 : 0, shade); v_rect("vivarium.shade.l", g[0], g[1], painted ? sp2 : 0, painted ? g[3] : 0, shade);   /* omitted on a placeholder: nodes of no size */
  glass_group("");
  { const char *tag = v_pstr("regions.glass.tag"); if (*tag) for (int i = 0; i < g_ne; i++) if (strcmp(g_e[i].id, tag) == 0) ent_tag(&g_e[i], "regions.window"); }
  away_frame();
  g_home = 0;
}

/* The room view in the upright phone window (props `bare`, the accepted pictures walk-1-idle and walk-2-pick): every mibi is labelled under its feet with its name; the one the ring is on is labelled over its head with its name and its kind. Each tag its own node ids. */
static int box_hit(const int a[4], const int b[4]) { return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]; }
/* a feature's name tag: over the feature's picture, centred on its foot. It never lies on a resident's face: when one stands there it moves up, else aside, the least that is free, whole inside the room picture.
   It stays where it is until a face comes into it (the kept shift is the last frame's, for this feature). Returns the tag's top; anc[0] is moved to the shift's centre. */
typedef struct { const char *name; int cx, y0, h, gy, gh, nf, f[40][4]; } ftag_t;
static int ftag_free(const ftag_t *t, int dx, int dy, int *yy) {
  int m[4], a[4] = { t->cx - 1 + dx, 0, 2, 2 }, y = t->y0 + dy; if (y < t->gy + 2) y = t->gy + 2; if (y + t->h > t->gy + t->gh - 8) y = t->gy + t->gh - 8 - t->h;
  nametag_measure("vivarium", "regions.window", t->name, a, y, m); *yy = y;
  for (int k = 0; k < t->nf; k++) if (box_hit(m, t->f[k])) return 0;
  return 1;
}
static int feat_tag_top(int spot, const char *name, int cx, const int pr[4], int anc[4]) {
  static int kspot = -1, kcx, kdx, kdy; ftag_t t; t.name = name; t.cx = cx; t.nf = 0;
  t.h = v_si("vivarium", "regions.nameTag.h", 24); t.gy = v_sk("vivarium", "regions.window.rect", 1); t.gh = v_sk("vivarium", "regions.window.rect", 3); t.y0 = pr[1] - 4 - t.h;
  for (int i = 0; i < g_ne && t.nf < 40; i++) { const ent_t *o = &g_e[i]; if (o->hidden) continue; int q[4]; ent_figrect(o, q); if (q[2] <= 0) continue;   /* a face: the upper half of the figure, inset an eighth each side */
    t.f[t.nf][0] = q[0] + q[2] / 8; t.f[t.nf][1] = q[1]; t.f[t.nf][2] = q[2] - q[2] / 4; t.f[t.nf][3] = q[3] / 2; t.nf++; }
  int ok = 0, dx = 0, dy = 0, y = 0;
  if (kspot == spot && kcx == cx && ftag_free(&t, kdx, kdy, &y)) { dx = kdx; dy = kdy; ok = 1; }   /* where it was is still free: it stays */
  for (int j = 0; !ok && t.y0 - j * 6 >= t.gy + 2; j++) if (ftag_free(&t, 0, -j * 6, &y)) { dy = -j * 6; ok = 1; }   /* up */
  for (int a = 1; !ok && a <= 12; a++) for (int sg = -1; sg <= 1 && !ok; sg += 2) for (int j = 0; !ok && j < 6; j++) if (ftag_free(&t, sg * a * 24, -j * 6, &y)) { dx = sg * a * 24; dy = -j * 6; ok = 1; }   /* aside */
  if (!ok) { dx = 0; dy = 0; }
  kspot = spot; kcx = cx; kdx = dx; kdy = dy; ftag_free(&t, dx, dy, &y);
  anc[0] = cx - 1 + dx; return y;
}
static void viv_labels(const char *cur) {
  const char *fill = v_scol("vivarium", "colours.nameTag.fill"), *edge = v_scol("vivarium", "colours.nameTag.edge"); int gy = v_sk("vivarium", "regions.window.rect", 1), gh = v_sk("vivarium", "regions.window.rect", 3);
  int obs[2 * MAXRES + 2][4], no = 0, pi = -1;   /* the others' figures and tags: the picked one's plate keeps clear of them */
  for (int i = 0; i < g_ne; i++) { ent_t *e = &g_e[i]; if (e->hidden) continue;
    if (ent_focused(e, cur) && !e->sleeper && !e->curled && !e->asleep) { pi = i; continue; }
    char pf[16]; snprintf(pf, sizeof pf, "t%d.", i); nametag_idprefix(pf); ent_tag(e, "regions.window");
    if (no < 2 * MAXRES) { ent_figrect(e, obs[no++]); int t[4]; nametag_last(t); if (t[2] > 0 && no < 2 * MAXRES + 2) memcpy(obs[no++], t, sizeof t); } }
  if (pi >= 0) { ent_t *e = &g_e[pi]; char pf[16]; snprintf(pf, sizeof pf, "t%d.", pi); nametag_idprefix(pf);
    char kind[32] = ""; for (int q = 0, m = v_plen("regions.residents"); q < m; q++) if (!strcmp(v_pstr(v_fmt("regions.residents.%d.id", q)), e->id)) { snprintf(kind, sizeof kind, "%s", v_pstr(v_fmt("regions.residents.%d.kind", q))); break; }
    char text[96]; if (*kind) snprintf(text, sizeof text, "%s \xc2\xb7 %s", e->name, kind); else snprintf(text, sizeof text, "%s", e->name);
    int fr[4], tag[4], m[4]; ent_figrect(e, fr); int anc[4] = { fr[0] + fr[2] / 2 - 1, fr[1], 2, fr[3] };
    int ya = fr[1] - 24 - 12; if (ya < gy + 2) ya = gy + 2; int yb = fr[1] + fr[3] + 4; { int wh = v_pint("windowH", 0), bot = wh > 0 && wh < gy + gh ? wh : gy + gh; if (yb + 24 > bot - 2) yb = bot - 2 - 24; }
    int y = ya, hit = 0; nametag_measure("vivarium", "regions.window", text, anc, ya, m); for (int k = 0; k < no; k++) if (box_hit(m, obs[k])) hit = 1;
    if (hit) { nametag_measure("vivarium", "regions.window", text, anc, yb, m); int hit2 = 0; for (int k = 0; k < no; k++) if (box_hit(m, obs[k])) hit2 = 1; if (!hit2) y = yb; }   /* above would cover a neighbour: below, when that is clear */
    kit_nameTag("vivarium", "regions.window", text, anc, y, y, KIT_TAG_OVER, 0, fill, edge, NULL, tag); vtag_note(); }
  nametag_idprefix("");
}

/* ---- The Vivarium's whole (vivarium.json, "The Vivarium: the whole"): the living window edge to edge (its flat plates only while the whole's painting is not placed), every mibi at home walking in it, the with-you bed and its
   sleepers, the focused one's name tag, and the two slate panes along the foot (build_rooms, build_places: the room chips and the eight places of the room shown); no card, no module, no word in the window but the name tag. The same code as Home's
   glass and Idle's painting on the spec's own rectangles. The empty state (no mibi housed in the room shown) is the window, the rooms pane, the places pane's free places and the frame. While the room shown changes (events.swap, the dither of target
   `window`) the window and each place's thumbnail cross-dither from the old room's. ---- */
void home_viv_room(const char *cur) {   /* the room view's field (screens/vivarium.c draws the rest): the window of the room's painting at its crop, its mibis at one scale, the bed, the drop spots, the reserved silhouettes, the hand and the marks */
  g_viv = 1; g_nvtags = 0;
  ent_load(cur);
  { anim_state_t t; char from[96] = ""; int level = 16, c[2]; room_crop(v_pstr("regions.room.id"), c);   /* the swap: the window's painting from the old room's (the event's from), 16 levels over its 200 ms */
    if (v_pbool("motion", 1) && anim_get(ANIM_DITHER, "window", &t) && t.from_id[0] && t.ms > 0) { snprintf(from, sizeof from, "%s", t.from_id); level = 16 * t.elapsed / t.ms; if (level > 16) level = 16; }
    word_livingWindow("vivarium", "window", NULL, "regions.window", "colours.window", v_pstr("regions.window.picture"), c[0], c[1], from[0] ? from : NULL, level); }   /* a 688 x 472 window of the room's painting at its crop, 1:1 */
  glass_group(cur);   /* the bed in the empty state too (no resident, no sleeper): the nest */
  if (*v_pstr("regions.carry.id")) {   /* the carried one's tag under it: at its own point, or over the hand's target */
    hand_t hd = hand_of(cur); int ce = ent_index(v_pstr("regions.carry.id"));
    if (hd.ok && hd.self && ce >= 0) ent_tag(&g_e[ce], "regions.window");
    else if (hd.ok) { ent_t t; memset(&t, 0, sizeof t); snprintf(t.name, sizeof t.name, "%s", v_pstr("regions.carry.name")); int f[4]; for (int q = 0; q < 4; q++) f[q] = v_pint(v_fmt("regions.carry.figure.%d", q), 0);
      t.box[0] = hd.fx - f[2] / 2; t.box[1] = hd.feet + 1 - f[3] - carry_lift(); t.box[2] = f[2]; t.box[3] = f[3]; t.hasfig = 1; ent_tag(&t, "regions.window"); } }
  else if (v_pbool("bare", 0)) viv_labels(cur);
  else for (int i = 0; i < g_ne; i++) if (ent_focused(&g_e[i], cur)) ent_tag(&g_e[i], "regions.window");
  /* the ring is on the card's buttons: her name tag under her, as from the picture, so the picture says whom they are about */
  if (!*v_pstr("regions.carry.id") && !v_pbool("bare", 0) && !strncmp(cur, "plate.", 6) && !strcmp(v_pstr("regions.card.state"), "mibi")) {
    const char *cid = v_pstr("regions.card.id");
    for (int i = 0; i < g_ne; i++) if (!g_e[i].hidden && !strcmp(g_e[i].id, cid)) ent_tag(&g_e[i], "regions.window");
  }
  { int cx, ft, w, pr[4]; char name[40];   /* the ring is on a built feature: its name in a tag over it */
    int named = !*v_pstr("regions.carry.id") && !strncmp(cur, "feature.", 8);
    if (named && feat_ground(atoi(cur + 8), &cx, &ft, &w, pr, name, sizeof name, NULL, 0)) {
      int anc[4] = { cx - 1, 0, 2, 2 }, tag[4], y = feat_tag_top(atoi(cur + 8), name, cx, pr, anc);
      anc[1] = y; nametag_idprefix("ft.");
      kit_nameTag("vivarium", "regions.window", name, anc, y, y, KIT_TAG_OVER, 0,
        v_scol("vivarium", "colours.nameTag.fill"), v_scol("vivarium", "colours.nameTag.edge"), NULL, tag);
      nametag_idprefix(""); } }
  { int k = -1; for (int q = 0; q < g_nres2; q++) if (strncmp(cur, "resident.", 9) == 0 && !strcmp(g_res[q].id, cur + 9)) k = q;   /* the ring on a reserved silhouette: its box's ring and its tag */
    if (k >= 0) { v_region("focus", LAYER_CHROME); int rb[4]; memcpy(rb, g_res[k].box, sizeof rb); rb[0] += g_vnudge[0]; rb[1] += g_vnudge[1]; word_focusRingFigure("focus", "vivarium", "focus.targets.resident", g_res[k].pic, rb[0] + rb[2] / 2, rb[1] + rb[3] - 1, rb[2]);
      ent_t t; memset(&t, 0, sizeof t); snprintf(t.name, sizeof t.name, "%s", g_res[k].name); memcpy(t.box, g_res[k].box, sizeof t.box); t.hasfig = 1; ent_tag(&t, "regions.window"); } }
  { for (int i = 0; i < g_ne; i++) { const ent_t *e = &g_e[i]; if (!e->care || e->hidden) continue;   /* the care ring (props residents.<i>.care; the same ring as habitat's, whole): over her head, clear of her face and her tag under her feet */
      int rr[4]; if (!care_ring_box(e, rr)) continue;
      v_name("careRing"); v_slot(v_fmt("care.ring.%s", e->id), e->ring, NULL, rr[0], rr[1], rr[2], rr[3], 1); } }
  g_viv = 0;
}
