#include "plat.h"

#define PLAT_BYTES_PER_PX (SPIKE_DEPTH / 8)
#define PLAT_FB_BYTES (PLAT_W * PLAT_H * PLAT_BYTES_PER_PX)

extern const lv_image_dsc_t asset_loika_curl;
extern const lv_font_t ref_font;         /* the reference's own type from its glyph table, baked by tools/bake-font.mjs */
extern const lv_font_t ref_font_tight;
extern const lv_font_t ref_font3;

static uint32_t fb_words[(PLAT_FB_BYTES + 3) / 4];   /* words, so the buffer is aligned for LVGL */
static int32_t dirty[PLAT_MAX_DIRTY * 4];
static uint32_t dirty_n;
static uint32_t now_ms;
static int32_t ptr_x, ptr_y, ptr_down;

static uint32_t tick_cb(void)
{
    return now_ms;
}

static void flush_cb(lv_display_t * disp, const lv_area_t * area, uint8_t * px_map)
{
    LV_UNUSED(px_map);
    if(dirty_n < PLAT_MAX_DIRTY) {
        int32_t * d = &dirty[dirty_n * 4];
        d[0] = area->x1;
        d[1] = area->y1;
        d[2] = area->x2;
        d[3] = area->y2;
        dirty_n += 1;
    }
    lv_display_flush_ready(disp);
}

static void pointer_read_cb(lv_indev_t * indev, lv_indev_data_t * data)
{
    LV_UNUSED(indev);
    data->point.x = ptr_x;
    data->point.y = ptr_y;
    data->state = ptr_down ? LV_INDEV_STATE_PRESSED : LV_INDEV_STATE_RELEASED;
}

void plat_init(void)
{
    lv_init();
    lv_tick_set_cb(tick_cb);
    lv_display_t * disp = lv_display_create(PLAT_W, PLAT_H);
    lv_display_set_buffers(disp, fb_words, NULL, PLAT_FB_BYTES, LV_DISPLAY_RENDER_MODE_DIRECT);
    lv_display_set_flush_cb(disp, flush_cb);
    lv_indev_t * pointer = lv_indev_create();
    lv_indev_set_type(pointer, LV_INDEV_TYPE_POINTER);
    lv_indev_set_read_cb(pointer, pointer_read_cb);
}

uint32_t plat_frame(uint32_t ms)
{
    now_ms = ms;
    dirty_n = 0;
    lv_timer_handler();
    return dirty_n;
}

const int32_t * plat_dirty(void)
{
    return dirty;
}

const uint8_t * plat_fb(void)
{
    return (const uint8_t *)fb_words;
}

uint32_t plat_fb_bytes(void)
{
    return PLAT_FB_BYTES;
}

uint32_t plat_depth(void)
{
    return SPIKE_DEPTH;
}

void plat_pointer(int32_t x, int32_t y, int32_t down)
{
    ptr_x = x;
    ptr_y = y;
    ptr_down = down;
}

void plat_invalidate_all(void)
{
    lv_obj_invalidate(lv_screen_active());
}

uint32_t plat_fb_hash(void)
{
    const uint8_t * p = plat_fb();
    uint32_t h = 2166136261u;
    for(uint32_t i = 0; i < PLAT_FB_BYTES; i++) {
        h ^= p[i];
        h *= 16777619u;
    }
    return h;
}

uint32_t plat_mem_used(void)
{
    lv_mem_monitor_t m;
    lv_mem_monitor(&m);
    return (uint32_t)(m.total_size - m.free_size);
}

uint32_t plat_mem_max(void)
{
    lv_mem_monitor_t m;
    lv_mem_monitor(&m);
    return (uint32_t)m.max_used;
}

#define VIEW_PALETTE_BYTES (256 * 4)
static uint8_t view_map[VIEW_PALETTE_BYTES + PLAT_W * PLAT_VIEW_H];
static lv_image_dsc_t view_dsc;

const lv_image_dsc_t * plat_view_image(void)
{
    view_dsc.header.magic = LV_IMAGE_HEADER_MAGIC;
    view_dsc.header.cf = LV_COLOR_FORMAT_I8;
    view_dsc.header.w = PLAT_W;
    view_dsc.header.h = PLAT_VIEW_H;
    view_dsc.header.stride = PLAT_W;
    view_dsc.data_size = sizeof(view_map);
    view_dsc.data = view_map;
    return &view_dsc;
}

uint8_t * plat_view_pixels(void)
{
    return view_map + VIEW_PALETTE_BYTES;
}

uint8_t * plat_view_palette(void)
{
    return view_map;
}

/* A picture of w x h pixels of 32 bits (blue, green, red, alpha a byte each) the caller put at bgra, shown by LVGL as it is: no copy is made, so the pixels live as long as the picture is used. */
const lv_image_dsc_t * plat_image_make(uint32_t w, uint32_t h, const uint8_t * bgra)
{
    lv_image_dsc_t * dsc = lv_malloc_zeroed(sizeof(lv_image_dsc_t));
    dsc->header.magic = LV_IMAGE_HEADER_MAGIC;
    dsc->header.cf = LV_COLOR_FORMAT_ARGB8888;
    dsc->header.w = w;
    dsc->header.h = h;
    dsc->header.stride = w * 4;
    dsc->data_size = w * h * 4;
    dsc->data = bgra;
    return dsc;
}

/* A picture of w x h palette numbers (a byte each) behind a 256-entry palette (four bytes an entry: blue, green, red, alpha). The caller put both at map: the palette first, the numbers after it. LVGL shows
   the bytes as they lie (I8, no copy), so they live as long as the picture is used. */
const lv_image_dsc_t * plat_image_indexed(uint32_t w, uint32_t h, const uint8_t * map)
{
    lv_image_dsc_t * dsc = lv_malloc_zeroed(sizeof(lv_image_dsc_t));
    dsc->header.magic = LV_IMAGE_HEADER_MAGIC;
    dsc->header.cf = LV_COLOR_FORMAT_I8;
    dsc->header.w = w;
    dsc->header.h = h;
    dsc->header.stride = w;
    dsc->data_size = VIEW_PALETTE_BYTES + w * h;
    dsc->data = map;
    return dsc;
}

const lv_font_t * font_get(int32_t id)
{
    if(id == FONT_PIXEL) return &lv_font_unscii_16;
    if(id == FONT_SMALL) return &lv_font_unscii_8;
    if(id == FONT_REF) return &ref_font;
    if(id == FONT_REF_TIGHT) return &ref_font_tight;
    if(id == FONT_REF3) return &ref_font3;
    return &lv_font_montserrat_14;
}

const lv_image_dsc_t * asset_get(int32_t id)
{
    LV_UNUSED(id);
    return &asset_loika_curl;
}
