/* kit_nameTag (common/): a name on a small panel, kept inside its window and set under an anchor box or over it.
   Props: spec (the screen's; it holds regions.nameTag); glass (the path of the window's region in it: its rect x, y, w, h keeps the tag 8 px inside); name; anchor (the box the tag centres on: x, y, w, h);
   yBelow, yOver (the tag's top when it stands under the anchor and when it stands over it, the caller's); rule (KIT_TAG_BELOW: yBelow; KIT_TAG_OVER: yOver; KIT_TAG_AUTO: yBelow, or yOver when the tag's bottom would pass 8 px above the window's bottom);
   slot (1: the fill and the name at the tag's place with no size, no edge, no words); fill, edge (palette names; edge is not read when slot is 1); role (the name's role, "nameTag.flash" for the flash; NULL: the spec's regions.nameTag.role, else "nameTag"). Reads regions.nameTag of the spec: h, px, lineTop (optional: the name's line top in the page's coordinates, taken from the tag's top by regions.nameTag.rect's y; 0 or absent: the cap top 5 px under the tag's top), and plate { min, max, pad, round } (the width by layout_plate_width: the name's width and twice the pad, rounded up to the round, between min and max).
   The name is set in its role on the tag's fill as its ground (a fill that is not a ground, the flash's, is a plate: pane). A spec whose regions.nameTag has px and no role, at another size than the role nameTag's (home.json's and vivarium.json's crowd, 16), keeps the
   sized form until its crowd role lands: the spec's px in its colours.nameTag.text.
   Region and layer: the component's own, "nameTag": the panel on chrome, the name on type.
   Node ids, in this order: nameTag (the fill), nameTag.et, nameTag.eb, nameTag.el, nameTag.er (kit_panel's edge), nameTag.text. A slot draws only nameTag and nameTag.text (kit_panel's filled slot form: the screen has always kept the tag's place so, and the meet ribbon stands in its place).
   Placement: the tag is centred on the anchor (x = anchor x + anchor w / 2 - w / 2, the anchor's centre truncating), slid to stay 8 px inside the window's left and right.
   Returns the tag's box in out (x, y, w, h); the box is set also for a slot. */
#include "../vocab.h"
#include "../words.h"
#include "../../prim/prim.h"
#include "../../spec/spec.h"
#include "../../layout/layout.h"
#include <stdio.h>
#include <string.h>

static int g_last[4];   /* the box of the tag drawn last (the room view in a phone window places the picked one's plate clear of its neighbours' tags) */
static char g_pfx[32];   /* the room view in a phone window draws a tag under every mibi: each its own node ids, `<prefix>nameTag...` (empty: the one tag, as always) */
void nametag_idprefix(const char *prefix) { snprintf(g_pfx, sizeof g_pfx, "%s", prefix ? prefix : ""); memset(g_last, 0, sizeof g_last); }
void nametag_last(int out[4]) { memcpy(out, g_last, sizeof g_last); }
static char g_mark[64];   /* the screen icon (a master id) the next tags carry before the name: an elder's family mark; empty: none */
void nametag_mark(const char *master) { snprintf(g_mark, sizeof g_mark, "%s", master ? master : ""); }
/* the width the icon takes in front of the name (its own width and a gap of 4), 0 when there is none or the host has not sent it */
static int mark_lead(int ms[2]) { ms[0] = ms[1] = 0; return *g_mark && v_asset_size(g_mark, ms) == 0 && ms[0] > 0 ? ms[0] + 4 : 0; }
/* the box a tag of this name would take (x, w as kit_nameTag draws it; y, h given), nothing drawn */
void nametag_measure(const char *spec, const char *glass, const char *name, const int anchor[4], int y, int out[4]) {
  int h = v_si(spec, "regions.nameTag.h", 24), px = v_si(spec, "regions.nameTag.px", 16); char sr[40]; spec_str(spec, "regions.nameTag.role", sr, sizeof sr);
  const char *role = *sr ? sr : NULL; int sized = !role && px != prim_font_px(v_role_font("nameTag")); if (!role) role = "nameTag";
  int ms[2], lead = mark_lead(ms), tw = (sized ? v_measure(name, px) : v_role_width(name, role)) + lead, w = layout_plate_width(spec, "regions.nameTag", tw);
  int gx = v_sk(spec, v_fmt("%s.rect", glass), 0), gw = v_sk(spec, v_fmt("%s.rect", glass), 2), x = anchor[0] + anchor[2] / 2 - w / 2;
  if (x < gx + 8) x = gx + 8; if (x + w > gx + gw - 8) x = gx + gw - 8 - w;
  out[0] = x; out[1] = y; out[2] = w; out[3] = h;
}
void kit_nameTag(const char *spec, const char *glass, const char *name, const int anchor[4], int yBelow, int yOver, int rule, int slot, const char *fill, const char *edge, const char *role, int out[4]) {
  char idp[48], idt[48]; snprintf(idp, sizeof idp, "%snameTag", g_pfx); snprintf(idt, sizeof idt, "%snameTag.text", g_pfx);
  int h = v_si(spec, "regions.nameTag.h", 24), px = v_si(spec, "regions.nameTag.px", 16);
  char sr[40]; spec_str(spec, "regions.nameTag.role", sr, sizeof sr);
  if (!role) role = *sr ? sr : NULL;
  int sized = !role && px != prim_font_px(v_role_font("nameTag")); if (!role) role = "nameTag";
  char gk[16]; const char *ground = spec_str("frame", v_fmt("type.grounds.%s", fill), gk, sizeof gk) > 0 ? fill : "pane";
  int ms[2], lead = mark_lead(ms), tw = (sized ? v_measure(name, px) : v_role_width(name, role)) + lead, w = layout_plate_width(spec, "regions.nameTag", tw);   /* an icon before the name widens the tag to hold it */
  int gx = v_sk(spec, v_fmt("%s.rect", glass), 0), gy = v_sk(spec, v_fmt("%s.rect", glass), 1), gw = v_sk(spec, v_fmt("%s.rect", glass), 2), gh = v_sk(spec, v_fmt("%s.rect", glass), 3);
  int x = anchor[0] + anchor[2] / 2 - w / 2, y = yBelow;
  if (rule == KIT_TAG_OVER || (rule == KIT_TAG_AUTO && y + h > gy + gh - 8)) y = yOver;
  if (x < gx + 8) x = gx + 8; if (x + w > gx + gw - 8) x = gx + gw - 8 - w;
  out[0] = x; out[1] = y; out[2] = w; out[3] = h; memcpy(g_last, out, sizeof g_last);
  int lt = spec_int(spec, "regions.nameTag.lineTop", 0);
  v_region("nameTag", LAYER_CHROME); kit_panel(idp, x, y, w, h, fill, slot ? NULL : edge, NULL, slot);
  int ty = lt > 0 ? y + (lt - v_sk(spec, "regions.nameTag.rect", 1)) : y + 5, an = lt > 0 ? V_ANCHOR_LINE : V_ANCHOR_CAP;
  if (lead && !slot) { char idm[48]; snprintf(idm, sizeof idm, "%snameTag.mark", g_pfx); v_slot(idm, g_mark, NULL, x + v_half(w - tw), y + (h - ms[1]) / 2, ms[0], ms[1], 1); }
  v_region("nameTag", LAYER_TYPE);
  if (sized) v_line_at(idt, slot ? "" : name, x + v_half(w - tw) + lead, ty, an, px, v_scol(spec, "colours.nameTag.text"), V_ALIGN_LEFT);
  else v_say(idt, slot ? "" : name, x + v_half(w - tw) + lead, ty, an, role, ground, V_ALIGN_LEFT);
}
