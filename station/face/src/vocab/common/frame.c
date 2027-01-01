/* The frame's three words: the top bar, the bottom line and the message plate ("The frame"), ported from components/topBar.mjs, bottomLine.mjs and
   messagePlate.mjs. Spec: the `frame` spec; props: `props.frame.top`, `.line`, `.plate`. Marks are pictures the host has sent: one that is not on the face draws nothing and
   the layout does not move.
   word_topBar's readout: props frame.top.readout { text, mark } (mark: a picture id, or null for none); spec regions.top.readout { gap, markGap, role, end, mark: [w, h] }. Drawn after the title, from the
   title's drawn end + gap: the mark (node top.readout.mark, a v_slot of mark w x h), then markGap, then the text (node top.readout.text, in its role on the bar's ground, its cap centred in the title's zone, the mark centred on its cap, cut to end by `end`);
   without a mark the text starts at the title's end + gap and there is no mark node. Props without frame.top.readout: neither node. */
#include "../vocab.h"
#include "../words.h"
#include "../keytoken.h"
#include "../../prim/prim.h"
#include "../../spec/spec.h"
#include "../../layout/layout.h"
#include "../../bridge/wire.h"
#include "../../anim/anim.h"
#include "../../screens/screens.h"
#include <stdio.h>
#include <string.h>

#define F "frame"
#define P "props"
/* a colour of the frame's table: its palette name */
static void lower(char *s) { for (; *s; s++) if (*s >= 'A' && *s <= 'Z') *s = (char)(*s + 32); }
/* a mark whose master may not be placed: the picture when the face has it, else `standin` (a flat shape the frame draws until then) when there is one */
static int mark(const char *id, const char *asset, const int r[4]) { return v_sprite(id, asset, r[0], r[1], r[2], r[3]); }

/* A face's holder ring until its picture is painted (the top bar's Companion face, Habitat's cross faces): the ellipse op on the art layer, in the placing spec's colours.faceRing (away: colours.faceRingAway),
   frame.json regions.marks.face.ringWidth wide. The caller names its own region. Not a focus mark (FR8). */
void v_faceHolder(const char *id, const char *spec, int x, int y, int w, int h, int away) {
  char c[24], b[96]; int width = spec_int(F, "regions.marks.face.ringWidth", 0);
  if (spec_str(spec, away ? "colours.faceRingAway" : "colours.faceRing", c, sizeof c) <= 0 || !c[0]) { snprintf(b, sizeof b, "v_faceHolder: %.24s has no colours.faceRing%s", spec, away ? "Away" : ""); v_error(b); return; }
  if (width < 1) { v_error("v_faceHolder: frame.json regions.marks.face.ringWidth is missing"); return; }
  v_layer(LAYER_ART); snprintf(b, sizeof b, "[[\"ring\",\"ellipse\",0,0,%d,%d,%d,0,\"%s\"]]", w, h, width, c);
  v_composed(id, x, y, w, h, b);
}
/* Where the counters centre in the top bar: the frame's 512, or on the Bay's narrow form (the phone's 530 lp window) the spec's narrowCentre, so all three stay inside the window the Bay design, section 2.1 */
static int bar_centre(void) {
  char sc[32] = ""; spec_str(P, "screen", sc, sizeof sc);
  if (spec_bool(P, "narrow", 0) && strcmp(sc, "cargo") == 0) return v_si(F, "regions.materials.narrowCentre", v_si(F, "regions.materials.centre", 0));
  return v_si(F, "regions.materials.centre", 0);
}
/* The centre of a counter's icon in the top bar (i: 0 Energy, 1 Data, 2 Essence), as word_topBar lays them out (the figures as shown now, a tick counting up included): the place a Cargo material travels to. 1 when the bar has the props, else 0. */
int frame_material_centre(int i, int out[2]) {
  if (i < 0 || i > 2 || !spec_has(P) || !spec_has(F)) return 0;
  static const char K[3] = { 'e', 'd', 's' };
  int M_icon = v_si(F, "regions.materials.icon", 0), M_gap = v_si(F, "regions.materials.gap", 0), M_between = v_si(F, "regions.materials.between", 0), M_centre = bar_centre(), mrect[4]; v_srect(F, "regions.materials.rect", mrect);
  char mrole[24]; snprintf(mrole, sizeof mrole, "%s", v_sstr(F, "regions.materials.role"));
  int widths[3], total = 0;
  for (int q = 0; q < 3; q++) {
    char a[48], txt[16]; snprintf(a, sizeof a, "frame.top.materials.%c", K[q]); int shown = spec_int(P, a, 0);
    anim_state_t t; char who[2] = { K[q], 0 };
    if (anim_get(ANIM_TICK, who, &t) && t.to > t.from) { int n = t.to - t.from, steps = t.elapsed / 70 + 1; if (steps > n) steps = n; shown = t.from + steps; }
    snprintf(txt, sizeof txt, "%d", shown); widths[q] = M_icon + M_gap + v_role_width(txt, mrole); total += widths[q];
  }
  total += M_between * 2;
  int mx = M_centre - (total + 1) / 2;
  for (int q = 0; q < i; q++) mx += widths[q] + M_between;
  out[0] = mx + M_icon / 2; out[1] = mrect[1] + 4 + M_icon / 2; return 1;
}
void word_topBar(void) {
  char c[24], a[96], b[96], s[V_STR]; int r[4], rr[4];
  v_srect(F, "regions.top.rect", r);
  snprintf(a, sizeof a, "%s", v_sstr(F, "regions.top.slice")); int bar = a[0] && wire_asset_slot(a) >= 0;   /* the bar is on the face: its own picture carries the panel and its edge rows; the code panel and rule stay as the same nodes of no size */
  if (bar) { v_region("top", LAYER_PAINTED); v_sprite("top.bar", a, r[0], r[1], r[2], r[3]); }
  v_region("top", LAYER_CHROME);
  snprintf(c, 24, "%s", v_scol(F, "colours.chrome")); kit_panel("top", r[0], r[1], r[2], r[3], c, NULL, NULL, bar);
  snprintf(c, 24, "%s", v_scol(F, "colours.rule")); kit_hairline("top.rule", r[0], r[1] + r[3] - 1, bar ? 0 : r[2], c, 0, NULL);
  /* where you are: the room's mark, then the one word */
  v_name("title");   /* the top bar's marks (room, companion, face, sun): each picture's layer is its asset's */
  char screen[32], room[24]; spec_str(P, "frame.top.screen", screen, sizeof screen);
  snprintf(a, sizeof a, "regions.title.marks.%s", screen); snprintf(room, sizeof room, "%s", v_sstr(F, a));
  if (!*room && strchr(screen, '.')) { int top = (int)(strchr(screen, '.') - screen); snprintf(a, sizeof a, "regions.title.marks.%.*s", top, screen); snprintf(room, sizeof room, "%s", v_sstr(F, a)); }   /* a level of a room (library.species): the path reads its dots as nesting, so the room's own mark, the name before the first "." */
  v_srect(F, "regions.title.mark", rr);
  v_inline("top.title");   /* the room mark, the title and its readout are one group (T8 against T5 and T10) */
  if (*room) { lower(room); snprintf(a, sizeof a, "regions.marks.room.%s", room); snprintf(b, sizeof b, "%s", v_sstr(F, a)); mark("top.room", b, rr); }
  /* every run in the bar takes its role on the bar's ground, its cap centred in its zone's rect */
  char tg[24], trole[24]; snprintf(tg, sizeof tg, "%s", v_sstr(F, "regions.top.ground")); snprintf(trole, sizeof trole, "%s", v_sstr(F, "regions.title.role"));
  int tt[4]; v_srect(F, "regions.title.text", tt);
  v_region("title", LAYER_TYPE);
  spec_str(P, "frame.top.title", s, sizeof s);
  v_run_t title = v_say_run("top.title", s, tt[0], v_role_cap_in(tt[1], tt[3], trole), trole, tg, V_ALIGN_LEFT);
  /* the readout after the title (props frame.top.readout { text, mark }): its nodes only when the props carry it. The text's cap is centred in the title's zone as every 16 px run of the bar,
     the mark (when named) first, centred on the text's cap; the text is cut with an ellipsis to end by regions.top.readout.end. A mark not on the face draws nothing and the text does not move. */
  int ro_end = 0;   /* where the readout text ends, for the first thin divider */
  { const char *ro = spec_raw(P, "frame.top.readout", NULL);
    if (ro && *ro == '{') {
      char rrole[24]; snprintf(rrole, sizeof rrole, "%s", v_sstr(F, "regions.top.readout.role"));
      int x = title.end + v_si(F, "regions.top.readout.gap", 0), mw = v_sk(F, "regions.top.readout.mark", 0), mh = v_sk(F, "regions.top.readout.mark", 1), top = v_role_cap_in(tt[1], tt[3], rrole), cap = v_cap(v_role_font(rrole));
      char m[96], txt[V_STR], cut[V_STR + 4];
      if (spec_str(P, "frame.top.readout.mark", m, sizeof m) > 0) { v_name("title"); v_slot("top.readout.mark", m, NULL, x, top + v_fdiv(cap - mh, 2), mw, mh, 1); x += mw + v_si(F, "regions.top.readout.markGap", 0); }
      spec_str(P, "frame.top.readout.text", txt, sizeof txt); v_role_clip(txt, v_si(F, "regions.top.readout.end", 0) - x, rrole, cut, sizeof cut);
      v_region("title", LAYER_TYPE);
      v_say("top.readout.text", cut, x, top, V_ANCHOR_CAP, rrole, tg, V_ALIGN_LEFT);
      ro_end = x + v_role_width(cut, rrole);
    } }
  v_inline_end();   /* the title's group closes after its readout (T8: title → readout 12) */
  /* the thin dividers of the bar: at regions.topRules.x at the least, and the first just after a readout that runs past it (readout.gap px), so a long place word is never cut by it */
  v_region("top", LAYER_CHROME); snprintf(c, 24, "%s", v_scol(F, "colours.topRule"));
  for (int i = 0; i < spec_len(F, "regions.topRules.x"); i++) { char p[64], id[32]; snprintf(p, sizeof p, "regions.topRules.x.%d", i); snprintf(id, sizeof id, "top.sep.%d", i); int y0 = v_si(F, "regions.topRules.y0", 0), y1 = v_si(F, "regions.topRules.y1", 0), sx = v_si(F, p, 0); if (i == 0 && ro_end + v_si(F, "regions.top.readout.gap", 0) > sx) sx = ro_end + v_si(F, "regions.top.readout.gap", 0); kit_hairline(id, sx, y0, y1 - y0, c, 1, NULL); }
  /* what you hold, centred on 512 */
  static const char K[3] = { 'e', 'd', 's' }; static const char *ICON[3] = { "energy", "data", "essence" };
  int M_icon = v_si(F, "regions.materials.icon", 0), M_gap = v_si(F, "regions.materials.gap", 0), M_between = v_si(F, "regions.materials.between", 0), M_centre = bar_centre();
  int mrect[4]; v_srect(F, "regions.materials.rect", mrect); char mrole[24]; snprintf(mrole, sizeof mrole, "%s", v_sstr(F, "regions.materials.role")); int mtop = v_role_cap_in(mrect[1], mrect[3], mrole);
  int widths[3], total = 0; char txt[3][16], fl[3];
  for (int i = 0; i < 3; i++) {
    int shown; snprintf(a, sizeof a, "frame.top.materials.%c", K[i]); shown = spec_int(P, a, 0);
    snprintf(a, sizeof a, "frame.top.flash.%c", K[i]); fl[i] = (char)spec_bool(P, a, 0);
    { /* a counter counts up toward its value one unit every 70 ms, the first at once, with a 240 ms tick behind the figure that changed (a `tick` event: from, to) */
      anim_state_t t; char who[2] = { K[i], 0 };
      if (anim_get(ANIM_TICK, who, &t) && t.to > t.from) { int n = t.to - t.from, steps = t.elapsed / 70 + 1; if (steps > n) steps = n; shown = t.from + steps; if (t.elapsed - (steps - 1) * 70 < 240) fl[i] = 1; }
      if (anim_get(ANIM_FLASH, who, &t) && t.elapsed < spec_int(F, "regions.materials.flashMs", 240)) fl[i] = 1;   /* the materials answer (Cargo's opening, build spec 4): a `flash` event on a counter lights its figure for the event's 240 ms without changing it */
    }
    snprintf(txt[i], sizeof txt[i], "%d", shown);
    widths[i] = M_icon + M_gap + v_role_width(txt[i], mrole); total += widths[i];
  }
  total += M_between * 2;
  int mx = M_centre - (total + 1) / 2;
  for (int i = 0; i < 3; i++) {
    char id[48]; v_inline(v_fmt("top.m.%c", K[i])); v_region("materials", LAYER_ART);
    snprintf(id, sizeof id, "top.m.%c.icon", K[i]); snprintf(a, sizeof a, "icon:%s:%d", ICON[i], M_icon);
    if (!v_sprite(id, a, mx, mrect[1] + 4, M_icon, M_icon)) { snprintf(b, sizeof b, "word: the picture %.50s is not on the face", a); v_error(b); }
    int fx = mx + M_icon + M_gap, fw = widths[i] - M_icon - M_gap;
    v_region("materials", LAYER_TYPE);   /* a figure that changed is drawn in its role's `changed` variant, with no plate behind it */
    snprintf(id, sizeof id, "top.m.%c", K[i]);
    { char vr[40]; snprintf(vr, sizeof vr, "%s.changed", mrole); v_say(id, txt[i], fx, mtop, V_ANCHOR_CAP, fl[i] ? vr : mrole, tg, V_ALIGN_LEFT); }
    (void)fw; v_inline_end();
    mx += widths[i] + M_between;
  }
  /* who is out, and with whom: marks only */
  int docked = spec_bool(P, "frame.top.companion.docked", 0), glyph[4], lampAt[4], face[4]; v_srect(F, "regions.companion.glyph", glyph); v_srect(F, "regions.companion.lampAt", lampAt); v_srect(F, "regions.companion.face", face);
  v_name("companion");
  snprintf(a, sizeof a, "%s", v_sstr(F, docked ? "regions.marks.companion.docked" : "regions.marks.companion.away")); mark("top.comp", a, glyph);
  snprintf(a, sizeof a, "%s", v_sstr(F, docked ? "regions.marks.lamp8.docked" : "regions.marks.lamp8.away"));
  if (!mark("top.lamp", a, lampAt)) { v_region("companion", LAYER_CHROME); snprintf(c, 24, "%s", v_scol(F, v_fmt("colours.%s", docked ? "lampOn" : "lampOff"))); v_rect("top.lamp", lampAt[0], lampAt[1], lampAt[2], lampAt[3], c); }
  v_name("companion");
  char mibi[48]; spec_str(P, "frame.top.companion.withMibi", mibi, sizeof mibi);
  if (!*mibi) snprintf(a, sizeof a, "%s", v_sstr(F, "regions.marks.face.empty"));
  else { char t[96]; snprintf(t, sizeof t, "%s", v_sstr(F, docked ? "regions.marks.face.docked" : "regions.marks.face.away")); char *at = strstr(t, "{mibi}"); if (at) snprintf(a, sizeof a, "%.*s%s%s", (int)(at - t), t, mibi, at + 6); else snprintf(a, sizeof a, "%s", t); }
  if (!mark("top.face", a, face)) v_faceHolder("top.face.ring", F, face[0], face[1], face[2], face[3], !docked);   /* until the face is painted, the ring alone */
  /* when: the sun mark, then the turn's figure, right-aligned to 1008 */
  char wrole[24]; snprintf(wrole, sizeof wrole, "%s", v_sstr(F, "regions.time.role"));
  int W_right = v_si(F, "regions.time.right", 0), W_gap = v_si(F, "regions.time.gap", 0), tr[4], mk[2]; v_srect(F, "regions.time.rect", tr);
  mk[0] = spec_int(F, "regions.time.mark.0", 16); mk[1] = spec_int(F, "regions.time.mark.1", 16);
  char tmpl[24], fig[48]; snprintf(tmpl, sizeof tmpl, "%s", v_sstr(F, "strings.turn"));
  char num[16]; snprintf(num, sizeof num, "%d", spec_int(P, "frame.top.turn", 0));
  { char *at = strstr(tmpl, "{n}"); if (at) snprintf(fig, sizeof fig, "%.*s%s%s", (int)(at - tmpl), tmpl, num, at + 3); else snprintf(fig, sizeof fig, "%s", tmpl); }
  int fw = v_role_width(fig, wrole), fx = W_right - fw, tflash = spec_bool(P, "frame.top.turnFlash", 0);
  { anim_state_t t; if (anim_get(ANIM_FLASH, "turn", &t) && (t.elapsed / 160) % 2 == 0) tflash = 1; }   /* the turn's flash: a second, blinking on for 160 ms and off for 160 */
  v_name("time"); v_inline("top.time");
  { int sun[4] = { fx - W_gap - mk[0], tr[1] + 4, mk[0], mk[1] }; snprintf(a, sizeof a, "%s", v_sstr(F, "regions.marks.sun")); mark("top.sun", a, sun); }
  v_region("time", LAYER_TYPE); { int top = v_role_cap_in(tr[1], tr[3], wrole); char vr[40]; snprintf(vr, sizeof vr, "%s.changed", wrole);   /* the turn that changed: its role's `changed` variant, no plate */ v_say("top.turn", fig, fx, top, V_ANCHOR_CAP, tflash ? vr : wrole, tg, V_ALIGN_LEFT); }
  v_inline_end();
  /* the cog: the bar's one stop (a tap, ▲ from a screen's top row or Tab opens Settings). Lit while Settings is the screen; a mark
     not on the face draws nothing. Its ring is the room tabs' ring (word_focusRing) round the cog's ink with regions.settings.ring.pad
     px of room, so it stays inside the bar (never over the bottom rule or the screen). */
  { int sm[4], ink[4], lit = !strncmp(screen, "settings", 8) && (screen[8] == 0 || screen[8] == '.'); char fo[24];
    v_srect(F, "regions.settings.mark", sm); v_srect(F, "regions.settings.ink", ink);
    v_name("settings"); v_region("settings", LAYER_ART);
    snprintf(a, sizeof a, "%s", v_sstr(F, lit ? "regions.marks.settings.lit" : "regions.marks.settings.idle")); mark("top.settings", a, sm);
    spec_str(P, "frame.top.focus", fo, sizeof fo);
    if (!strcmp(fo, "settings")) {
      int g = v_si(F, "regions.settings.ring.pad", 0) - v_si(F, "focus.ring.gap", 1);
      int box[4] = { ink[0] - g + 4 * screens_bar_nudge(), ink[1] - g, ink[2] + 2 * g, ink[3] + 2 * g };
      v_region("focus", LAYER_CHROME); word_focusRing("top.settings.ring", F, "regions.settings.focus", box);
    } }
}

/* the width of the cues in use, a gap between each; their number into *cn */
static int cue_span(const int *use, const int *w, int n, int gap, int *cn) { int total = 0; *cn = 0; for (int q = 0; q < n; q++) if (use[q]) { total += w[q] + (*cn ? gap : 0); (*cn)++; } return total; }
/* The touch targets of the bottom line, as the last draw laid them: each word that does something is a band of the line's
   height, and a finger on it acts as its key (✓, a colour key, ←). Words that only inform (the subject, the notice) are not in it. */
#define LINE_HITS 8
#define KEY_CONFIRM 10
#define KEY_BACK 27
static struct { int x, w, code; } g_hit[LINE_HITS];
static int g_nhit, g_hit_top, g_hit_h;
/* The touch areas of a page that draws its own stage (the Nursery, a pod's page): boxes the host names in props frame.touch.areas
   [{ id, rect: [x, y, w, h], scroll }]. A finger lifted on one says `tap` on its id; a drag that starts on a `scroll` one says
   `scroll:<gesture>:<dy>:<dx>` on its id. The first box listed that holds the point wins; a `noTap` box is for the drag alone: a tap goes on past it. */
#define TOUCH_AREAS 1024   /* Your land names one box a standing place */
static struct { char id[24]; int rect[4]; int scroll, no_tap; } g_area[TOUCH_AREAS];
static int g_narea;
void line_hits_clear(void) { g_nhit = 0; g_narea = 0; }
const char *area_hit(int x, int y, int scroll) {
  int best = -1; long near = 0;   /* where boxes overlap, the one whose centre is nearer the finger */
  for (int i = 0; i < g_narea; i++) {
    if (scroll ? !g_area[i].scroll : g_area[i].no_tap) continue;   /* a tap passes over an area that only a drag uses (noTap) */
    const int *r = g_area[i].rect;
    if (x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]) {
      long dx = x - (r[0] + r[2] / 2), dy = y - (r[1] + r[3] / 2), d2 = dx * dx + dy * dy;
      if (best < 0 || d2 < near) { best = i; near = d2; }
    }
  }
  return best < 0 ? NULL : g_area[best].id;
}
static void areas_load(void) {
  g_narea = 0;   /* the page's list is read whole each time (the line's words and the areas are both loaded from it) */
  for (int i = 0, n = spec_len(P, "frame.touch.areas"); i < n && g_narea < TOUCH_AREAS; i++) {
    char p[64]; snprintf(p, sizeof p, "frame.touch.areas.%d.id", i);
    if (spec_str(P, p, g_area[g_narea].id, sizeof g_area[g_narea].id) <= 0) continue;
    for (int k = 0; k < 4; k++) {
      snprintf(p, sizeof p, "frame.touch.areas.%d.rect.%d", i, k); g_area[g_narea].rect[k] = spec_int(P, p, 0);
    }
    snprintf(p, sizeof p, "frame.touch.areas.%d.scroll", i); g_area[g_narea].scroll = spec_bool(P, p, 0);
    snprintf(p, sizeof p, "frame.touch.areas.%d.noTap", i); g_area[g_narea].no_tap = spec_bool(P, p, 0);
    g_narea++;
  }
}
static void hit_add(int x, int w, int code, const int line[4]) {
  if (g_nhit >= LINE_HITS || x + w <= 0) return;
  if (x < 0) { w += x; x = 0; }
  g_hit[g_nhit].x = x; g_hit[g_nhit].w = w; g_hit[g_nhit].code = code; g_nhit++; g_hit_top = line[1]; g_hit_h = line[3];
}
int line_hit(int x, int y) {
  if (y < g_hit_top || y >= g_hit_top + g_hit_h) return 0;
  for (int i = 0; i < g_nhit; i++) if (x >= g_hit[i].x && x < g_hit[i].x + g_hit[i].w) return g_hit[i].code;
  return 0;
}
/* the key a colour key's room is pressed with (the face's key codes) */
static int room_key(const char *room) {
  return !strcmp(room, "home") ? 2 : !strcmp(room, "research") ? 114 : !strcmp(room, "library") ? 108 : !strcmp(room, "vivarium") ? 98 : 0;
}
/* The way back at the glass's bottom right corner: its cap and its word right-aligned to `right`, and a finger-sized band from
   4 px left of the cap to the glass's edge. Drawn by the line and by a page that has no line of its own (props frame.touch.back).
   `wider` is the extra px a line that asks for backWide gives its way back; `line` is the line's rect. */
static void draw_back(const char *label, int right, int wider, const int line[4]) {
  char c[24], a[96], lg[24]; int br[4], bcap[2];
  v_srect(F, "regions.back.rect", br); bcap[0] = spec_int(F, "regions.back.cap.0", 16); bcap[1] = spec_int(F, "regions.back.cap.1", 16);
  int capGap = v_si(F, "regions.back.capGap", 0), room = br[2] - bcap[0] - capGap + wider;
  snprintf(c, 24, "%s", v_sstr(F, "regions.back.role")); snprintf(lg, sizeof lg, "%s", v_sstr(F, "regions.line.ground"));
  v_inline("line.back"); v_region("back", LAYER_TYPE);
  const char *word = v_role_width(label, c) > room ? "Back" : label;
  v_run_t run = v_say_run("line.back", word, right, v_role_cap_in(line[1], line[3], c), c, lg, V_ALIGN_RIGHT);
  v_region("back", LAYER_ART);
  int cr[4] = { right - run.width - capGap - bcap[0], line[1] + (line[3] - bcap[1]) / 2, bcap[0], bcap[1] };
  snprintf(a, sizeof a, "%s", v_sstr(F, "regions.marks.capBack")); mark("line.cap.back", a, cr); v_inline_end();
  hit_add(cr[0] - 4, 1024 - (cr[0] - 4), KEY_BACK, line);
}
/* A page with no bottom line of its own (the Nursery, a pod's page, the pairing screen) asks for the corner's Back and the bands
   of the words its picture carries (props frame.touch { back, hits: [{ left, width, key }] }, key "confirm", "back" or a room);
   nothing else of the line is drawn. */
void word_touchLine(void) {
  int r[4]; v_srect(F, "regions.line.rect", r); char s[V_STR];
  if (spec_str(P, "frame.touch.back", s, sizeof s) > 0 && s[0]) draw_back(s, v_si(F, "regions.back.right", 1008), 0, r);
  for (int i = 0, n = spec_len(P, "frame.touch.hits"); i < n; i++) {
    char p[64], k[24]; snprintf(p, sizeof p, "frame.touch.hits.%d.key", i); spec_str(P, p, k, sizeof k);
    int code = !strcmp(k, "confirm") ? KEY_CONFIRM : !strcmp(k, "back") ? KEY_BACK : room_key(k);
    snprintf(p, sizeof p, "frame.touch.hits.%d.left", i); int left = spec_int(P, p, 0);
    snprintf(p, sizeof p, "frame.touch.hits.%d.width", i); int width = spec_int(P, p, 0);
    if (code) hit_add(left, width, code, r);
  }
  areas_load();
}
/* The touch areas a screen with its own bottom line names (props frame.touch.areas: the Library's chapter names and trait buttons); the line's own words are hit by the line. */
void word_touchAreas(void) { areas_load(); }
void word_bottomLine(void) {
  char c[24], a[96], b[96], s[V_STR], t[V_STR]; int r[4], r2[4];
  v_srect(F, "regions.line.rect", r);
  snprintf(a, sizeof a, "%s", v_sstr(F, "regions.line.slice")); int bar = a[0] && wire_asset_slot(a) >= 0;   /* as the top bar's */
  /* the painted bar is `sliceH` rows high; the rest of the line is plain chrome under it */
  int sh = v_si(F, "regions.line.sliceH", r[3]);
  if (bar) { v_region("line", LAYER_PAINTED); v_sprite("line.bar", a, r[0], r[1], r[2], sh); }
  v_region("line", LAYER_CHROME);
  snprintf(c, 24, "%s", v_scol(F, "colours.chrome")); kit_panel("line", r[0], r[1], r[2], r[3], c, NULL, NULL, bar);
  if (bar && sh < r[3]) kit_panel("line.foot", r[0], r[1] + sh, r[2], r[3] - sh, c, NULL, NULL, 0);
  snprintf(c, 24, "%s", v_scol(F, "colours.rule")); kit_hairline("line.rule", r[0], r[1], bar ? 0 : r[2], c, 0, NULL);
  snprintf(c, 24, "%s", v_scol(F, "colours.dot"));
  int ok = spec_str(P, "frame.line.ok", s, sizeof s) > 0, dim = spec_bool(P, "frame.line.dim", 0);
  /* the action: the cap, the verb, then the price */
  char lg[24], arole[24]; snprintf(lg, sizeof lg, "%s", v_sstr(F, "regions.line.ground")); snprintf(arole, sizeof arole, "%s", v_sstr(F, "regions.action.role"));   /* every run of the line takes its role on the line's ground, its cap centred in its zone's rect */
  int A_gap = v_si(F, "regions.action.gap", 0), A_capGap = v_si(F, "regions.action.capGap", 0), A_capW = v_si(F, "regions.action.capSize.0", 0), cap[4];
  v_srect(F, "regions.action.rect", r2); v_srect(F, "regions.action.cap", cap);
  int ax = r2[0], ty = v_role_cap_in(r2[1], r2[3], arole), k = 0;
  /* `short`: null, or the icons of the materials the price is short of, space-separated ("◆", "⚡ ◆"): only the figure after each named icon is `need`; `blocked`: an action that cannot be taken: the dimmed cap,
     the verb and the price in `dim`; blocked and dim together are refused */
  char shorts[32] = ""; { int sl; const char *sr = spec_raw(P, "frame.line.short", &sl);
    if (sr && sr[0] == '"') spec_str(P, "frame.line.short", shorts, sizeof shorts); else if (sr && strncmp(sr, "null", 4) != 0) v_error("word: frame.line.short is a string of icons or null"); }
  int blocked = spec_bool(P, "frame.line.blocked", 0);
  if (blocked && dim) { v_error("word: frame.line says dim and blocked together"); blocked = 0; }
  if (ok) {
    v_inline("line.action");   /* the cap, the verb and the price are one group */
    { v_region("action", LAYER_ART);   /* the cap: dimmed when the action is dim or blocked */
      int cr[4] = { ax, cap[1], cap[2], cap[3] }; snprintf(a, sizeof a, "%s", v_sstr(F, dim || blocked ? "regions.marks.capConfirmDim" : "regions.marks.capConfirm")); mark("line.cap.ok", a, cr);
    }
    ax += A_capW + A_capGap;
    v_region("action", LAYER_TYPE);
    snprintf(a, sizeof a, "line.a.%d", k++); char vr[32]; snprintf(vr, sizeof vr, "%s%s", arole, dim || blocked ? ".dim" : ""); ax = v_say_run(a, s, ax, ty, vr, lg, V_ALIGN_LEFT).end;
    if (spec_str(P, "frame.line.price", t, sizeof t) > 0) {   /* the price: each material's icon and figure (the figure amber when short), the nodes the same whichever materials it names */
      /* the price's figures are figures (one run with the verb, one weight): the price's colour, a short one's amber, a blocked action's the verb's dimmed */
      ax += A_gap; const char *cols[V_PRICE_N]; static const char *GLYPH[V_PRICE_N] = { "\xe2\x9a\xa1", "\xe2\x9d\x80", "\xe2\x97\x86", "\xe2\xa7\x97" }; char dimr[32]; snprintf(dimr, sizeof dimr, "%s.dim", arole);
      for (int g = 0; g < V_PRICE_N; g++) { int wait = g == V_PRICE_N - 1; cols[g] = blocked ? dimr : (!wait && shorts[0] && strstr(shorts, GLYPH[g])) ? "figure.short" : "figure.price"; }   /* the wait is never short: its figure is price, dim only when the action is blocked */
      if (shorts[0] && strstr(shorts, GLYPH[V_PRICE_N - 1])) v_error("word: frame.line.short names the wait, which is never short");
      snprintf(a, sizeof a, "line.a.%d", k++); v_say_price(a, t, ax, ty, "figure", lg, cols, blocked ? dimr : "figure.price");
    }
    v_inline_end();
    hit_add(0, r2[0] + r2[2], KEY_CONFIRM, r);   /* the ✓ word: the whole of its zone, the glass's left edge to its right end */
  }
  /* a way back wider than its slot when the line asks for it (backWide): the extra px it takes to the left, which the notice gives up */
  int back_extra = 0;
  if (spec_bool(P, "frame.line.backWide", 0) && spec_str(P, "frame.line.back", s, sizeof s) > 0) {
    char br_[24]; snprintf(br_, sizeof br_, "%s", v_sstr(F, "regions.back.role")); int bw[4]; v_srect(F, "regions.back.rect", bw);
    int room0 = bw[2] - spec_int(F, "regions.back.cap.0", 16) - v_si(F, "regions.back.capGap", 0), w = v_role_width(s, br_), wide = v_si(F, "regions.back.wide.room", room0);
    if (w > room0) back_extra = (w < wide ? w : wide) - room0;
  }
  /* the colour keys' cues (frame.json regions.cues; props frame.line.keys [{ room, word }]): the carries the ring offers, each the key's room icon and a word, standing in the notice's zone and replacing it while they show */
  int kn = spec_len(P, "frame.line.keys"); if (kn > 4) kn = 4;
  /* the carry's flight (props frame.flight { pic, room }; a `flight` event on the room): the ringed thing's picture, 1:1, from the ring to the key's cue, in whole pixels, and a `hop` event on a room's cue lifts it 4 px twice */
  char fpic[96] = "", froom[24] = ""; anim_state_t fa; int flying = 0, dest[2] = { -1, -1 };
  if (spec_bool(P, "motion", 1) && spec_str(P, "frame.flight.pic", fpic, sizeof fpic) > 0 && spec_str(P, "frame.flight.room", froom, sizeof froom) > 0 && anim_get(ANIM_FLIGHT, froom, &fa) && fa.ms > 0) flying = 1;
  /* The cues' room (items 5 and 9): they stand right-aligned to `right` and fit the notice's zone to `left`; past it they grow left to `growLeft` and the middle words are not drawn while they do; still short, the mist second-tap cue (`second`: the key just
     carried, its room's name in mist) goes first, then the cues from the last. ✓ and ← are never dropped (their slots lie outside this span). */
  int use[4] = { 0, 0, 0, 0 }, hide_mid = 0, cn = 0;
  int right = v_si(F, "regions.cues.right", 904) - back_extra, left = v_si(F, "regions.cues.left", 632), mk = spec_int(F, "regions.cues.mark.0", 16), mg = v_si(F, "regions.cues.markGap", 4), gap = v_si(F, "regions.cues.gap", 16), cy = v_si(F, "regions.cues.y", 570), ch = v_si(F, "regions.cues.h", 24), total = 0, w[4], second[4];
  char role[24], mrole[32]; snprintf(role, sizeof role, "%s", v_sstr(F, "regions.cues.role")); snprintf(mrole, sizeof mrole, "%s.mist", role);
  if (kn > 0) {
    int grow = v_si(F, "regions.cues.growLeft", left);
    for (int i = 0; i < kn; i++) { snprintf(a, sizeof a, "frame.line.keys.%d.word", i); spec_str(P, a, s, sizeof s); snprintf(a, sizeof a, "frame.line.keys.%d.second", i); second[i] = spec_bool(P, a, 0); w[i] = mk + mg + v_role_width(s, second[i] ? mrole : role); use[i] = 1; }
    total = cue_span(use, w, kn, gap, &cn);
    if (right - total < left) {   /* past the zone: grow, and the middle words give way */
      hide_mid = 1;
      if (right - total < grow) { for (int q = 0; q < kn; q++) if (second[q]) use[q] = 0; total = cue_span(use, w, kn, gap, &cn); }
      for (int q = kn - 1; q >= 0 && right - total < grow; q--) if (use[q]) { use[q] = 0; total = cue_span(use, w, kn, gap, &cn); }
    }
  }
  /* the one rule of the foot: a right line (the notice) within regions.need.clear px of the middle line's own width takes its
     room, and the middle line is not drawn on that screen, as with the cues. kn is -1 when the props carry no keys, so the
     test is kn <= 0: with == 0 this rule never ran. */
  char need_s[V_STR]; need_s[0] = 0;
  if (kn <= 0 && !hide_mid && spec_str(P, "frame.line.need", need_s, sizeof need_s) > 0 && spec_str(P, "frame.line.subject", s, sizeof s) > 0) {
    int sr0[4]; v_srect(F, "regions.subject.rect", sr0); char nrole[24]; snprintf(nrole, sizeof nrole, "%s", v_sstr(F, "regions.subject.role"));
    char kp0[V_STR], kk0[24], kq0[V_STR];
    /* a line with a key's cap is taken at its whole zone */
    int mw = v_keytok(s, kp0, sizeof kp0, kk0, sizeof kk0, kq0, sizeof kq0) ? sr0[2] : v_role_width(s, nrole);
    if (mw > sr0[2]) mw = sr0[2];   /* the middle line is clipped to its zone */
    int nright = v_si(F, "regions.need.right", 0) - back_extra, nleft = nright - v_role_width(need_s, nrole);
    if (nleft < v_si(F, "regions.subject.centre", 0) + (mw + 1) / 2 + v_si(F, "regions.need.clear", 8)) hide_mid = 1;
  }
  /* the context, centred on 512, clipped with an ellipsis to its zone; not drawn while the cues have grown into it */
  int sub_w = 0;   /* the middle line's own width, for the two thin dividers */
  if (!hide_mid && spec_str(P, "frame.line.subject", s, sizeof s) > 0) {
    int sr[4]; v_srect(F, "regions.subject.rect", sr); v_region("subject", LAYER_TYPE); snprintf(c, 24, "%s", v_sstr(F, "regions.subject.role"));
    char kpre[V_STR], kkey[24], kpost[V_STR];
    if (v_keytok(s, kpre, sizeof kpre, kkey, sizeof kkey, kpost, sizeof kpost)) {
      /* a line that names a key by its cap: words, the cap (the 16 px cue picture, 1:1), words, centred in the slot. It must fit the slot whole: an ellipsis is never drawn here, a line too wide is a copy bug (a words-test error) */
      snprintf(a, sizeof a, "regions.marks.roomCue.%s", kkey); snprintf(b, sizeof b, "%s", v_sstr(F, a));
      int wp = *kpre ? v_role_width(kpre, c) : 0, wq = *kpost ? v_role_width(kpost, c) : 0, g = v_si(F, "regions.cues.markGap", 4);
      int W = wp + (*kpre ? g : 0) + mk + (*kpost ? g : 0) + wq, x0 = v_si(F, "regions.subject.centre", 0) - (W + 1) / 2;
      sub_w = W;
      if (W > sr[2]) { char em[160]; snprintf(em, sizeof em, "word: the teaching line %.40s is %d px, its slot %d", s, W, sr[2]); v_error(em); }
      int ty2 = v_role_cap_in(sr[1], sr[3], c); v_inline("line.subject");
      if (*kpre) { v_region("subject", LAYER_TYPE); v_say_run("line.subject.pre", kpre, x0, ty2, c, lg, V_ALIGN_LEFT); x0 += wp + g; }
      v_region("subject", LAYER_ART); if (*b) { int kr[4] = { x0, sr[1] + (sr[3] - mk) / 2, mk, mk }; mark("line.subject.cap", b, kr); } x0 += mk + g;
      if (*kpost) { v_region("subject", LAYER_TYPE); v_say_run("line.subject.post", kpost, x0, ty2, c, lg, V_ALIGN_LEFT); }
      v_inline_end();
    } else {
      v_role_clip(s, sr[2], c, t, sizeof t); sub_w = v_role_width(t, c);
      v_say_run("line.subject", t, v_si(F, "regions.subject.centre", 0), v_role_cap_in(sr[1], sr[3], c), c, lg, V_ALIGN_CENTRE);
    }
  }
  /* the two thin dividers: at x[0] and x[1] (the old 208 slot) at the least, and just outside a longer middle line (its width, centred, and `gap` px), so a long line never crosses one */
  snprintf(c, 24, "%s", v_scol(F, "colours.dot")); v_region("line", LAYER_CHROME);
  { int cx = v_si(F, "regions.subject.centre", 0), gap = v_si(F, "regions.separators.gap", 0), y0 = v_si(F, "regions.separators.y0", 0), n = spec_len(F, "regions.separators.x");
    for (int i = 0; i < n; i++) { char p[64], id[32]; snprintf(p, sizeof p, "regions.separators.x.%d", i); snprintf(id, sizeof id, "line.sep.%d", i);
      int x = v_si(F, p, 0), reach = sub_w / 2 + gap; if (i == 0 && cx - reach < x) x = cx - reach; if (i == n - 1 && cx + reach > x) x = cx + reach;
      kit_hairline(id, x, y0, v_si(F, "regions.separators.y1", 0) - y0, c, 1, NULL); } }
  if (kn > 0) {
    int x = right - total;
    for (int i = 0; i < kn; i++) {
      if (!use[i]) continue;
      char key[48], word[V_STR], room[24], id[40]; snprintf(key, sizeof key, "frame.line.keys.%d", i);
      snprintf(a, sizeof a, "%s.word", key); spec_str(P, a, word, sizeof word); snprintf(a, sizeof a, "%s.room", key); spec_str(P, a, room, sizeof room);
      snprintf(a, sizeof a, "regions.marks.roomCue.%s", room); snprintf(b, sizeof b, "%s", v_sstr(F, a));   /* the 16 px drawing, never the 24 scaled */
      snprintf(id, sizeof id, "line.cue.%d", i); v_inline(id); v_region("cues", LAYER_ART);
      int hop = 0; { anim_state_t ht; if (spec_bool(P, "motion", 1) && anim_get(ANIM_HOP, room, &ht) && ht.ms > 0) { int ph = ht.elapsed * 4 / ht.ms; if (ph > 3) ph = 3; hop = ph % 2 == 0 ? -4 : 0; } }   /* two hops of 4 px */
      int mr[4] = { x, cy + (ch - mk) / 2 + hop, mk, mk };
      if (second[i]) { char ops[96]; snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,%d,\"\",\"%s\"]]", mk, mk, mk / 2, "mist"); v_composed(v_fmt("%s.mark", id), mr[0], mr[1], mk, mk, ops); }   /* the second tap's cap: an outline, the room's name in mist */
      else if (*b) mark(v_fmt("%s.mark", id), b, mr);
      if (flying && strcmp(room, froom) == 0) { dest[0] = x + mk / 2; dest[1] = cy + ch / 2; }
      v_region("cues", LAYER_TYPE); v_say_run(v_fmt("%s.word", id), word, x + mk + mg, v_role_cap_in(cy + hop, ch, second[i] ? mrole : role), second[i] ? mrole : role, lg, V_ALIGN_LEFT); v_inline_end();
      if (room_key(room)) hit_add(x, w[i], room_key(room), r);   /* a colour key's word: the key's room, as the key opens it */
      x += w[i] + gap;
    }
  }
  if (flying) {
    int sz[2], ring[4]; word_lastRing(ring); if (ring[2] <= 0) { ring[0] = 462; ring[1] = 276; ring[2] = 100; ring[3] = 100; }   /* a screen whose ring has not been drawn: from the middle of the stage */
    if (v_asset_size(fpic, sz) == 0 && sz[0] > 0 && sz[1] > 0) {
      if (dest[0] < 0) { int ki = !strcmp(froom, "research") ? 1 : !strcmp(froom, "vivarium") ? 2 : 3; dest[0] = v_si(F, v_fmt("regions.answer.keysX.%d", ki), 512); dest[1] = v_si(F, "regions.cues.y", 570) + v_si(F, "regions.cues.h", 24) / 2; }
      int t = fa.elapsed > fa.ms ? fa.ms : fa.elapsed, p = 1000 * t / fa.ms, e = 1000 - (1000 - p) * (1000 - p) / 1000;   /* ease out, whole pixels */
      int sx = ring[0] + ring[2] / 2, sy = ring[1] + ring[3] / 2, cx = sx + (dest[0] - sx) * e / 1000, cyy = sy + (dest[1] - sy) * e / 1000;
      v_region("flight", LAYER_ART); v_sprite("flight.pic", fpic, cx - sz[0] / 2, cyy - sz[1] / 2, sz[0], sz[1]);
    }
  }
  /* the notice: the sentence right-aligned to 904 with its lamp 4 px to its left */
  if (kn > 0) { /* the cues stand in the notice's zone */ }
  else if (spec_str(P, "frame.line.need", s, sizeof s) > 0) {
    /* the notice only informs: plain, in the subject's grey, with no lamp and no button look, and a finger on it does nothing */
    int nr[4]; v_srect(F, "regions.need.rect", nr); int right = v_si(F, "regions.need.right", 0) - back_extra; snprintf(c, 24, "%s", v_sstr(F, "regions.subject.role"));
    v_inline("line.need"); v_region("need", LAYER_TYPE); v_say_run("line.need", s, right, v_role_cap_in(nr[1], nr[3], c), c, lg, V_ALIGN_RIGHT);
    v_inline_end();
  } else if (spec_str(P, "frame.line.goal.text", s, sizeof s) > 0) {
    /* the goal (frame.json strings.goal): in the notice zone, in the subject's role, no lamp, when no need holds. The words, then the materials a short step lacks (20 px each); a name too wide for the zone with its icons falls back to `plain`
       (the key's nameless sibling), the face's own sum. */
    char icons[24] = "", plain[V_STR] = ""; spec_str(P, "frame.line.goal.icons", icons, sizeof icons); spec_str(P, "frame.line.goal.plain", plain, sizeof plain);
    int nr[4]; v_srect(F, "regions.need.rect", nr); int right = v_si(F, "regions.need.right", 0) - back_extra, ni = 0; snprintf(c, 24, "%s", v_sstr(F, "regions.subject.role"));
    for (const char *q = icons; *q; q++) if ((unsigned char)*q == 0xe2) ni++;   /* the three icons are each one three-byte sequence beginning 0xe2 */
    const char *words = (v_role_width(s, c) + 20 * ni > nr[2] && plain[0]) ? plain : s;
    char full[V_STR + 32]; snprintf(full, sizeof full, "%s%s%s", words, ni ? " " : "", ni ? icons : "");
    v_region("need", LAYER_TYPE); v_say_run("line.goal", full, right, v_role_cap_in(nr[1], nr[3], c), c, lg, V_ALIGN_RIGHT);
  }
  /* the way back: its cap, then one word, right-aligned to 1008, in the glass's bottom right corner */
  if (spec_str(P, "frame.line.back", s, sizeof s) > 0) {
    char bsc[32] = ""; spec_str(P, "screen", bsc, sizeof bsc);   /* the Bay's narrow form: the way back stands at the window's right end (the phone's 530 lp window), not at 1008 outside it */
    int right = spec_bool(P, "narrow", 0) && strcmp(bsc, "cargo") == 0 ? v_si(F, "regions.back.narrowRight", v_si(F, "regions.back.right", 0)) : v_si(F, "regions.back.right", 0);
    draw_back(s, right, back_extra, r);
  }
  areas_load();   /* the page's touch areas (her page's rows and pill) stand beside the line's words */
  (void)b;
}

void word_messagePlate(void) {
  char s[V_STR], c[24], c2[24];
  if (spec_str(P, "frame.plate.text", s, sizeof s) <= 0) return;
  if (spec_bool(P, "frame.plate.timed", 0) && !anim_get(ANIM_PLATE, "msg", NULL)) return;   /* a timed plate is shown while its `plate` event plays (4 s) */
  char prole[24], pg[24]; snprintf(prole, sizeof prole, "%s", v_sstr(F, "regions.plate.role")); snprintf(pg, sizeof pg, "%s", v_sstr(F, "regions.plate.ground"));
  int maxW = v_si(F, "regions.plate.maxWidth", 0), pad = v_si(F, "regions.plate.pad", 0), centre = v_si(F, "regions.plate.centre", 0), lead = v_si(F, "regions.plate.lead", 0), line = v_si(F, "regions.plate.line", 0);
  if (spec_len(P, "frame.plate.page") == 2) { int px = spec_int(P, "frame.plate.page.0", 0), pw = spec_int(P, "frame.plate.page.1", 0); if (pw > 0) { centre = px + pw / 2; if (maxW > pw) maxW = pw; } }   /* a page screen (props frame.plate.page [x, w]): the plate stands inside the page's width, centred on it, its words wrapped to fit */
  char buf[V_STR * 4]; int n = 0, widest = 0, bo = 0; const char *l = buf;
  for (const char *seg = s;;) {   /* a hard line break ("\n", R4b-1b: the held plate's two lines in one plate) ends a line; each part wraps by itself, eight lines in all */
    const char *nl = strchr(seg, '\n'); char part[V_STR]; size_t pl = nl ? (size_t)(nl - seg) : strlen(seg); if (pl >= sizeof part) pl = sizeof part - 1; memcpy(part, seg, pl); part[pl] = 0;
    int k = v_role_wrap(part, maxW - 2 * pad, prole, buf + bo, (int)sizeof buf - bo, 8 - n); for (int i = 0; i < k; i++) bo += (int)strlen(buf + bo) + 1; n += k;
    if (!nl) break; seg = nl + 1;
  }
  for (int i = 0; i < n; i++) { int w = v_role_width(l, prole); if (w > widest) widest = w; l += strlen(l) + 1; }
  int focal[4], hasf = spec_len(P, "frame.plate.focal") == 4; for (int i = 0; i < 4 && hasf; i++) { char p[40]; snprintf(p, sizeof p, "frame.plate.focal.%d", i); focal[i] = spec_int(P, p, 0); }
  char scr[32], bp[80]; spec_str(P, "screen", scr, sizeof scr); snprintf(bp, sizeof bp, "regions.plate.bottomBy.%s", scr);
  int bottom = v_si(F, bp, v_si(F, "regions.plate.bottom", 0));   /* a screen whose own line stands at the plate's usual place names a higher bottom (frame.json regions.plate.bottomBy.<screen>): the plate never covers it */
  { int pb = spec_int(P, "frame.plate.bottom", 0); if (pb > 0) bottom = pb; }   /* the props may name the bottom themselves (the Nursery: under its last shelf row, so the plate covers no row) */
  int rc[4]; layout_plate_position(maxW, pad, lead, line, centre, bottom, v_si(F, "regions.plate.topOverFocal", 0), n, widest, hasf ? focal : v_focal(), rc);   /* the props may name a box; else the screen's own focal region */
  v_region("plate", LAYER_CHROME);
  snprintf(c, 24, "%s", v_scol(F, "colours.plateShadow")); v_rect("plate.shadow", rc[0], rc[1] + 3, rc[2], rc[3], c);
  snprintf(c, 24, "%s", v_scol(F, "colours.plate")); snprintf(c2, 24, "%s", v_scol(F, "colours.plateEdge")); kit_panel("plate", rc[0], rc[1], rc[2], rc[3], c, c2, NULL, 0);
  v_region("plate", LAYER_TYPE); l = buf;
  for (int i = 0; i < n; i++) { char id[24]; snprintf(id, sizeof id, "plate.l%d", i); v_say_run(id, l, centre, rc[1] + lead / 2 + i * line, prole, pg, V_ALIGN_CENTRE); l += strlen(l) + 1; }
}

/* ---- Call's answer (frame.json regions.answer; props frame.answer { keys [{ room, word }], ok, back, call }): the stage dimmed, then a tag over each key. A screen that draws its own answer (props regions.inv.answer: Pods' picker)
   adds no dim here. Each tag is a dark plate with a 2 px ring in the key's colour; the colour keys' and ←'s tags carry a notch pointing down at the key. ---- */
static void ans_dim(void) {
  static const int BAYER[16] = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 };
  int r[4], level = v_si(F, "regions.answer.dimLevels", 5); v_srect(F, "regions.stage.rect", r); if (level <= 0) return;
  static char ops[400]; int n = snprintf(ops, sizeof ops, "[[\"lattice\",0,0,%d,%d,4,[", r[2], r[3]);
  for (int k = 0, first = 1; k < 16; k++) if (BAYER[k] < level) { n += snprintf(ops + n, sizeof ops - (size_t)n, "%s[%d,%d]", first ? "" : ",", k % 4, k / 4); first = 0; }
  snprintf(ops + n, sizeof ops - (size_t)n, "],\"void\"]]"); v_region("answer.dim", LAYER_CHROME); v_composed("answer.dim", r[0], r[1], r[2], r[3], ops);
}
/* a plate x, y, w, h with a 2 px ring in `ring` and, when `notch` > 0, a triangle of that height under its centre */
static void ans_plate(const char *id, int x, int y, int w, int h, int notch, const char *ring) {
  static char ops[1200]; char plate[24]; snprintf(plate, sizeof plate, "%s", v_sstr(F, "regions.answer.plate"));
  int n = snprintf(ops, sizeof ops, "[[\"rrect\",0,0,%d,%d,8,\"%s\",\"%s\"],[\"rrect\",1,1,%d,%d,7,\"\",\"%s\"]", w, h, plate, ring, w - 2, h - 2, ring);
  for (int r = 0; r < notch; r++) { int len = 2 * (notch - r) - 1; n += snprintf(ops + n, sizeof ops - (size_t)n, ",[\"h\",%d,%d,%d,\"%s\"]", w / 2 - (notch - r - 1), h + r, len, ring); }
  snprintf(ops + n, sizeof ops - (size_t)n, "]"); v_region("answer.plate", LAYER_CHROME); v_composed(id, x, y, w, h + notch, ops);
}
/* a tag's content: the cap (a mark picture, else nothing) at the left, then the word fitted to the room that is left; `arrow` ends the tag */
static void ans_tag(const char *id, int x, int y, int w, int h, const char *mark, int msz, const char *word, const char *arrow) {
  int pad = v_si(F, "regions.answer.pad", 10), gap = v_si(F, "regions.answer.capGap", 8), cx = x + pad; char role[24]; snprintf(role, sizeof role, "%s", v_sstr(F, "regions.answer.role"));
  if (*mark) { int mr[4] = { cx + (24 - msz) / 2, y + (h - msz) / 2, msz, msz }; v_region("answer.cap", LAYER_ART); v_sprite(v_fmt("%s.cap", id), mark, mr[0], mr[1], mr[2], mr[3]); }
  cx += 24 + gap; int room = x + w - pad - cx - (*arrow ? 20 : 0); char t[V_STR], c[V_STR]; snprintf(t, sizeof t, "%s", word);
  v_role_clip(t, room > 8 ? room : 8, role, c, sizeof c);
  v_region("answer.word", LAYER_TYPE); v_say_run(v_fmt("%s.word", id), c, cx, v_role_cap_in(y, h, role), role, "ground", V_ALIGN_LEFT);
  if (*arrow) v_say_run(v_fmt("%s.arrow", id), arrow, x + w - pad, v_role_cap_in(y, h, role), role, "ground", V_ALIGN_RIGHT);
}
void word_answer(void) {
  if (spec_len(P, "frame.answer.keys") < 4) return;
  if (!spec_bool(P, "regions.inv.answer", 0)) ans_dim();
  int top = v_si(F, "regions.answer.top", 508), h = v_si(F, "regions.answer.h", 40), w = v_si(F, "regions.answer.w", 150), notch = v_si(F, "regions.answer.notch", 9), pad = v_si(F, "regions.answer.pad", 10), gap = v_si(F, "regions.answer.capGap", 8);
  char role[24], a[96], word[V_STR], room[24], ring[24]; snprintf(role, sizeof role, "%s", v_sstr(F, "regions.answer.role"));
  for (int i = 0; i < 4; i++) {
    snprintf(a, sizeof a, "frame.answer.keys.%d.word", i); spec_str(P, a, word, sizeof word); snprintf(a, sizeof a, "frame.answer.keys.%d.room", i); spec_str(P, a, room, sizeof room);
    snprintf(a, sizeof a, "regions.answer.keyColours.%d", i); snprintf(ring, sizeof ring, "%s", v_sstr(F, a)); int cx = v_si(F, v_fmt("regions.answer.keysX.%d", i), 0), x = cx - w / 2;
    snprintf(a, sizeof a, "regions.marks.room.%s", room); char mark[96]; snprintf(mark, sizeof mark, "%s", v_sstr(F, a));
    char id[24]; snprintf(id, sizeof id, "ans.k.%d", i); ans_plate(id, x, top, w, h, notch, ring); ans_tag(id, x, top, w, h, mark, 24, word, "");
  }
  char t[V_STR];   /* ←: over its key, with a notch; ✓ and Call: right-aligned to 1008 at their rows, an arrow at the end */
  if (spec_str(P, "frame.answer.back", t, sizeof t) > 0 && *t) { int x = v_si(F, "regions.answer.backX", 928) - w / 2; snprintf(ring, sizeof ring, "%s", v_sstr(F, "regions.answer.backColour")); ans_plate("ans.back", x, top, w, h, notch, ring); ans_tag("ans.back", x, top, w, h, v_sstr(F, "regions.marks.capBack"), 16, t, ""); }
  for (int k = 0; k < 2; k++) {
    const char *key = k ? "call" : "ok", *reg = k ? "regions.answer.call" : "regions.answer.confirm"; snprintf(a, sizeof a, "frame.answer.%s", key); if (spec_str(P, a, t, sizeof t) <= 0 || !*t) continue;
    int tw = pad + 24 + gap + v_role_width(t, role) + 8 + 16 + pad, y = v_si(F, v_fmt("%s.y", reg), 0), right = v_si(F, v_fmt("%s.right", reg), 1008), x = right - tw;
    snprintf(ring, sizeof ring, "%s", v_sstr(F, k ? "regions.answer.callColour" : "regions.answer.confirmColour")); ans_plate(k ? "ans.call" : "ans.ok", x, y, tw, h, 0, ring);
    ans_tag(k ? "ans.call" : "ans.ok", x, y, tw, h, k ? "" : v_sstr(F, "regions.marks.capConfirm"), 16, t, k ? "\xe2\x86\x91" : "\xe2\x86\x92");
    if (k) { static char d[300]; snprintf(d, sizeof d, "[[\"rrect\",0,0,24,24,12,\"%s\",\"\"],[\"dot\",8,12,\"white\"],[\"v\",12,9,7,\"white\"],[\"v\",15,7,11,\"white\"]]", ring); v_region("answer.cap", LAYER_CHROME); v_composed("ans.call.disc", x + pad, y + (h - 24) / 2, 24, 24, d); }
  }
}
