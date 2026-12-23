/* The closed vocabulary, one C module each. A word reads the spec of its screen and the props by path and emits primitives; the screen's binding table
   (screens/) says which region uses which word. */
#ifndef WORDS_H
#define WORDS_H
/* common/ */
int kit_stage(const char *spec, const char *rect, const char *ground, const char *region, const char *groundId, const char *roomId, const char *roomPath);   /* a screen's stage: the ground over the spec's rect, then the room master over it (the first of the props' candidates at roomPath the host has sent; roomId NULL: none); 0 when the spec holds no rect */
/* The UI kit's panels and rules (contract headers in common/panel.c, bezel.c, windowFrame.c and hairline.c) */
void kit_panel(const char *id, int x, int y, int w, int h, const char *fill, const char *edge, const char *bevel, int slot);   /* a filled pane with a 1 px edge (fill NULL: the four edge rects only; edge NULL: none; bevel: a 1 px line inside the edge, top and left, NULL: none; slot: the same nodes with no size at (x, y)) */
typedef struct { int side; int h; const char *fill; const char *rule; } kit_band_t;   /* a band along a bezel's side: side 0 top, 1 bottom; h rows of fill, then a row of rule (NULL: none); h 0: no band */
void kit_bezel(const char *id, int x, int y, int w, int h, int r, const char *fill, const char *edge, const char *bevel, const kit_band_t *band);   /* a rounded panel (a nine-slice of the face's own source), a bevel line on top (bevel NULL: none), a band (NULL: none) */
void kit_bezelComposed(const char *id, int x, int y, int w, int h, int r, const char *fill, const char *edge, const char *bevel);   /* a rounded panel as one composed picture (rrect, then the bevel's h line when bevel is not NULL); no band */
void kit_windowFrame(const char *id, int x, int y, int w, int h, int radius, const char *ground, const char *edge);   /* the corners outside the radius in ground (none when ground is NULL), then a 1 px edge on the radius: one composed picture */
void kit_hairline(const char *id, int x, int y, int len, const char *colour, int vertical, const int dash[2]);   /* a 1 px rule; dash { on, off }: one composed picture of dashes (NULL: a solid rect) */
typedef void (*kit_tile_fn)(int i, const int box[4], void *ctx);
int kit_tiles(const char *spec, const char *list, int n, kit_tile_fn draw, void *ctx, int boxes[][4]);   /* n tiles on the list's forms (layout_list_pitch), draw(i, box, ctx) for each; boxes (or NULL) receives the boxes; the form's upTo, or -1 when refused (an error to the host, no tile drawn) */
#define KIT_TAG_BELOW 0   /* the tag's top is yBelow */
#define KIT_TAG_OVER 1    /* the tag's top is yOver */
#define KIT_TAG_AUTO 2    /* yBelow, or yOver when the tag's bottom would pass 8 px above the window's bottom */
void nametag_last(int out[4]);   /* the box of the tag drawn last */
void nametag_measure(const char *spec, const char *glass, const char *name, const int anchor[4], int y, int out[4]);   /* the box a tag would take at y, nothing drawn */
void nametag_mark(const char *master);   /* the icon (a master id) the next tags carry before the name, "" none: an elder's family mark; the tag widens to hold it */
void nametag_idprefix(const char *prefix);   /* the node-id prefix of the next tags ("" the default): the phone window's room view draws one under every mibi */
void kit_nameTag(const char *spec, const char *glass, const char *name, const int anchor[4], int yBelow, int yOver, int rule, int slot, const char *fill, const char *edge, const char *role, int out[4]);   /* a name on a panel centred on the anchor box, 8 px inside the window `glass`; slot: the same nodes with no size; out: the tag's box */
/* The focus ring (fix 14): `target` is the path of the target's entry in `spec` (its `shape` and `ground` are read there, the bands, gap, reach and colours from frame.json focus.ring); `drawn` is the object's rect as the screen drew it this frame, lifted where it lifts; `id` is the ring's region id. */
void word_focusRing(const char *id, const char *spec, const char *target, const int drawn[4]);
void word_lastRing(int out[4]);   /* the box of the ring drawn last: the carry's flight starts there */
void word_ringSceneBegin(void);   /* a scene starts: no ring drawn in it yet */
int word_ringDrawn(void);   /* 1 when the scene drew a ring (its box is word_lastRing) */
void word_setRest(const int r[4]);   /* a scene with no ring: add r to the box a phone window keeps in view (union of every call this scene) */
void word_setPanBox(const int r[4]);   /* the box a phone window keeps in view instead of the ring's own, for this scene (the ring is still drawn on its target) */
int word_panBox(int out[4]);   /* the scene's pan box into out; 1 when one was set */
int word_restBox(int out[4]);   /* the scene's rest box into out; 1 when one was set */
/* A creature's ring: its footprint on the ground. `picture` is the creature's picture id as drawn (a still, a moving-set atlas or a nap), `cell` is "stand", "curl", "shadow" or "" (the whole picture), `drawn` is its box, not lifted. */
void word_focusRingFootprint(const char *id, const char *spec, const char *target, const char *picture, const char *cell, const int drawn[4]);
void kit_focusRingHold(const char *id, const int box[4], int rad);   /* the hold mark: one composed node at box grown by frame focus.ring.hold's gap and band, 1 px, with the ring's outer corner (rad: the target's shape radius) in the ring's core colour, no key bands, at the chrome layer of the caller's region, marked a hold in the log (contract header in common/focusRing.c) */
void word_focusRingFigure(const char *id, const char *spec, const char *target, const char *picture, int fx, int feetY, int W);   /* a figure's ring: (W + 10) x (fh + 10) on its feet point */
void word_focusRingGround(const char *id, const char *spec, const char *target, const char *picture, int cx, int cy, int W, int H, int half);   /* a feature's ring: the ellipse W x H centred on (cx, cy); half 1 the back, 2 the front, 0 the whole */
/* station/ */
typedef struct { const char *plateId, *plateRegion, *imageRegion; int plateAlone; const char *caseSpec, *caseBase; const char *corner; int cornerAt[2]; } kit_stamp_t;   /* the stamp label's own ids and regions (the screens' names), whether the plate stands without a stamp, the case (caseSpec NULL: none), and the corner picture (NULL or "": none) at cornerAt from the label's rect */
void kit_stamp(const char *spec, const char *rect, const char *plate, const char *asset, int size, int clipH, const kit_stamp_t *o);   /* the stamp label: the case's back, the plate (a slot), the stamp centred on it (cut to clipH rows when clipH >= 0), the case's front, the corner */
int kit_resident(const char *spec, const char *rect, const char *outRect, const char *id, const char *picture, const char *out, int lift, const char *from, int level, const int figure[4], const char *axis, const char *feet);   /* the up-close still resident: its picture lifted (or a slot), at rect or placed by its figure on axis and feet (figure NULL: at rect), the cross-dither from `from` at level (NULL or "": none), the out mark (contract header in station/resident.c) */
typedef struct { const char *id, *region, *picture; int on; } kit_podShadow_t;   /* the pod's contact shadow: its node id, region and picture; on 0 keeps the node with no size */
int kit_pod(const char *spec, const char *cls, int axis, int feet, const kit_podShadow_t *shadow, int box[4]);   /* the pod's box from its size class (bottom-centred on axis and feet), and its shadow when given; 1 when the class gives a box */
void word_mibiPage(void);            /* her page, a hatched mibi's own screen: the stage as one picture, her name and origin, the tag and the two hints over it (vocab/station/page_screen.c) */
int kit_glint_level(const char *spec, const char *path, uint32_t elapsed_ms, int motion);   /* a fading glint's dither level, 0 to <path>.levels: in over the first half of <path>.ms, out over the second; motion 0: the top level (contract header in station/glint.c) */
void kit_glint(const char *id, const char *asset, int cx, int cy, int w, int h, int level);   /* one glint: the asset dithered in from clear at the level, centred on (cx, cy); its layer is the asset's */
/* the ring of the target whose `group` this is in the screen spec of the props (the rail's, Pods'), at the region id the caller names */
void word_focusRingFor(const char *id, const int drawn[4], const char *group);
void word_rail(const char *marksSpec);    /* the chapter rail (frame spec) with the ring on its focused tab; `marksSpec` names the spec whose colours.rail the marked pips take (NULL: the screen has no marked pips) */
/* station/ (Home) */
void word_livingWindow(const char *spec, const char *region, const char *bezel, const char *glass, const char *colours, const char *glassPicture, int sx, int sy, const char *from, int level);   /* the living window (the picture is shown from source (sx, sy): the whole shows rows 120 to 560 of Idle's painting): the bezel (NULL: none, the part inside) and the glass, flat plates until the glass master, the master over them; from (NULL or "": none) cross-dithers the master from that picture at level */
/* common/ */
void word_ribbon(const char *id, const int rect[4], const char *text, int pad, const char *fill, const char *edge, const char *role);   /* the ribbon (pad: the room each side of the words; role: the words' role on the band, NULL for "heading"): a panel with an edge and one line, centred (Cargo's: cargo.json regions.ribbon) */
void word_topBar(void);
void word_holdRing(void);   /* the hold ring (frame.json hold): a track and the part of it the hold has filled, one composed picture at the spec's centre; drawn when props.frame.hold is present (common/holdRing.c) */
int frame_material_centre(int i, int out[2]);   /* the centre of a counter's icon in the top bar (0 Energy, 1 Data, 2 Essence) as the bar lays it out now: where Cargo's materials travel */
void v_faceHolder(const char *id, const char *spec, int x, int y, int w, int h, int away);   /* a face picture's holder ring (art layer, regions.marks.face.ringWidth), until the picture is painted: not a focus mark */
void word_bottomLine(void);
/* a page with no line of its own: the corner's Back and the bands of its words, from props frame.touch (common/frame.c) */
void word_touchLine(void);
void word_touchAreas(void);
void line_hits_clear(void);   /* forget the touch bands before a screen is drawn again */
/* the key of the line's word under a finger at (x, y) in face px: 10 (✓), 27 (←), a colour key's code; 0 when none */
int line_hit(int x, int y);
/* the id of the touch area (props frame.touch.areas) under (x, y), or NULL; `scroll` asks for the areas a drag may scroll */
const char *area_hit(int x, int y, int scroll);
void word_messagePlate(void);
void word_answer(void);   /* Call's answer: the dim and a tag over each key (props frame.answer; common/frame.c) */
#endif
