/* The spike's one screen in C: the line-by-line twin of web/hello_screen.mjs.
   The Companion's frame: 450 x 600, a 32 px top bar, a 532 px view, a 36 px bottom line. */
#include "plat.h"

#define SCR_W 450
#define HUD_H 32
#define LINE_H 36
#define LINE_Y 564
#define COL_GROUND 0x22302b
#define COL_BAR 0x121a18
#define COL_INK 0xe8dfc4
#define COL_BUTTON 0x3d6b5a
#define COL_BUTTON_DOWN 0x2a4a3e

static struct {
    lv_obj_t * count_label;
    int32_t presses;
} ui;

static void on_press_clicked(lv_event_t * e)
{
    LV_UNUSED(e);
    ui.presses += 1;
    lv_label_set_text_fmt(ui.count_label, "Presses: %d", ui.presses);
}

static lv_obj_t * make_bar(lv_obj_t * parent, int32_t y, int32_t h)
{
    lv_obj_t * bar = lv_obj_create(parent);
    lv_obj_set_scrollable(bar, 0);
    lv_obj_set_pos(bar, 0, y);
    lv_obj_set_size(bar, SCR_W, h);
    lv_obj_set_style_bg_color(bar, lv_color_hex(COL_BAR), 0);
    lv_obj_set_style_bg_opa(bar, LV_OPA_COVER, 0);
    return bar;
}

static lv_obj_t * make_label(lv_obj_t * parent, int32_t font_id, const char * text)
{
    lv_obj_t * label = lv_label_create(parent);
    lv_obj_set_style_text_font(label, font_get(font_id), 0);
    lv_obj_set_style_text_color(label, lv_color_hex(COL_INK), 0);
    lv_label_set_text(label, text);
    return label;
}

static void make_picture(lv_obj_t * scr)
{
    lv_obj_t * picture = lv_image_create(scr);
    lv_image_set_src(picture, asset_get(ASSET_LOIKA_CURL));
    lv_obj_align(picture, LV_ALIGN_TOP_MID, 0, 200);

    lv_obj_t * caption = make_label(scr, FONT_BODY, "a 32x32 indexed picture at 1:1");
    lv_obj_align(caption, LV_ALIGN_TOP_MID, 0, 262);
}

static void make_button(lv_obj_t * scr)
{
    lv_obj_t * button = lv_button_create(scr);
    lv_obj_set_size(button, 200, 56);
    lv_obj_align(button, LV_ALIGN_TOP_MID, 0, 330);
    lv_obj_set_style_bg_color(button, lv_color_hex(COL_BUTTON), 0);
    lv_obj_set_style_bg_color(button, lv_color_hex(COL_BUTTON_DOWN), LV_STATE_PRESSED);
    lv_obj_set_style_bg_opa(button, LV_OPA_COVER, 0);
    lv_obj_set_style_radius(button, 6, 0);
    lv_obj_set_style_border_width(button, 2, 0);
    lv_obj_set_style_border_color(button, lv_color_hex(COL_INK), 0);
    lv_obj_add_event_cb(button, on_press_clicked, LV_EVENT_CLICKED, NULL);

    lv_obj_t * word = make_label(button, FONT_PIXEL, "PRESS");
    lv_obj_align(word, LV_ALIGN_CENTER, 0, 0);
}

lv_obj_t * hello_screen_build(void)
{
    ui.presses = 0;

    lv_obj_t * scr = lv_obj_create(NULL);
    lv_obj_set_scrollable(scr, 0);
    lv_obj_set_style_bg_color(scr, lv_color_hex(COL_GROUND), 0);
    lv_obj_set_style_bg_opa(scr, LV_OPA_COVER, 0);

    lv_obj_t * top = make_bar(scr, 0, HUD_H);
    lv_obj_t * title = make_label(top, FONT_PIXEL, "COMPANION 450x600");
    lv_obj_align(title, LV_ALIGN_LEFT_MID, 8, 0);

    make_picture(scr);
    make_button(scr);

    lv_obj_t * line = make_bar(scr, LINE_Y, LINE_H);
    ui.count_label = make_label(line, FONT_BODY, "Presses: 0");
    lv_obj_align(ui.count_label, LV_ALIGN_LEFT_MID, 8, 0);

    lv_screen_load(scr);
    return scr;
}
