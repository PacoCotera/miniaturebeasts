#ifndef SPIKE_PLAT_H
#define SPIKE_PLAT_H
/* The platform glue under LVGL: one display of the Companion's size drawn in software into a framebuffer
   this file owns, one pointer, and a clock that is handed in. Nothing here knows the browser or a device. */
#include "lvgl.h"

#define PLAT_W 450
#define PLAT_H 600
#define PLAT_MAX_DIRTY 64

/* ids for the two helper calls every screen may use beside the lv_ calls */
enum { FONT_BODY = 0, FONT_PIXEL = 1, FONT_SMALL = 2, FONT_REF = 3, FONT_REF_TIGHT = 4, FONT_REF3 = 5 };
enum { ASSET_LOIKA_CURL = 0 };

void plat_init(void);
/* Sets the clock to ms, runs LVGL once, and returns how many areas were redrawn (read them with plat_dirty). */
uint32_t plat_frame(uint32_t ms);
const int32_t * plat_dirty(void);          /* x1, y1, x2, y2 for each redrawn area, edges included */
const uint8_t * plat_fb(void);
uint32_t plat_fb_bytes(void);
uint32_t plat_depth(void);
void plat_pointer(int32_t x, int32_t y, int32_t down);
void plat_invalidate_all(void);
uint32_t plat_fb_hash(void);
uint32_t plat_mem_used(void);
uint32_t plat_mem_max(void);

/* The world view's route: one indexed picture the size of the Companion's view (450 x 532), whose bytes and
   256-colour table the caller writes. LVGL draws it through its table; nothing else holds a copy. */
#define PLAT_VIEW_H 532
const lv_image_dsc_t * plat_view_image(void);
uint8_t * plat_view_pixels(void);          /* PLAT_W * PLAT_VIEW_H colour numbers, a byte each */
uint8_t * plat_view_palette(void);         /* 256 colours: blue, green, red, alpha */

/* A picture of 32-bit pixels (blue, green, red, alpha) the caller holds at bgra, as an LVGL image descriptor for a screen to show. */
const lv_image_dsc_t * plat_image_make(uint32_t w, uint32_t h, const uint8_t * bgra);

/* A picture of w x h palette numbers behind a 256-entry palette (blue, green, red, alpha), both at map, the palette first. */
const lv_image_dsc_t * plat_image_indexed(uint32_t w, uint32_t h, const uint8_t * map);

const lv_font_t * font_get(int32_t id);
const lv_image_dsc_t * asset_get(int32_t id);

lv_obj_t * hello_screen_build(void);

#endif
