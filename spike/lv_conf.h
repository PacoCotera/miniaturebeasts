#ifndef SPIKE_LV_CONF_H
#define SPIKE_LV_CONF_H
#define LV_CONF_H
/* The spike's LVGL 9.6 configuration: software drawing, no OS, no driver, no theme, a fixed heap.
   The colour depth is 16 bits by default (the Companion's panel takes 16-bit colour); build with
   -DSPIKE_DEPTH=32 to compare. The heap is a fixed pool so its use can be read as a device figure. */
#ifndef SPIKE_DEPTH
#define SPIKE_DEPTH 16
#endif
#if SPIKE_DEPTH == 32
#define LV_COLOR_FORMAT_DEFAULT LV_COLOR_FORMAT_XRGB8888
#else
#define LV_COLOR_FORMAT_DEFAULT LV_COLOR_FORMAT_RGB565
#endif
#define LV_USE_OS LV_OS_NONE
#define LV_USE_STDLIB_MALLOC LV_STDLIB_BUILTIN
#define LV_USE_STDLIB_STRING LV_STDLIB_BUILTIN
#define LV_USE_STDLIB_SPRINTF LV_STDLIB_BUILTIN
#define LV_MEM_SIZE (256 * 1024)
#define LV_DRAW_BUF_STRIDE_ALIGN 1
#define LV_DRAW_BUF_ALIGN 4
/* Measured in the spike: by LVGL's default (LV_BIN_DECODER_RAM_LOAD 0, kept here) an indexed picture is
   decoded a line at a time as it is drawn, with no copy in memory, and LVGL then draws it 1:1 only: a scaled
   one is refused ("Partially decoded images cannot be transformed"). With -DSPIKE_RAM_LOAD the whole picture
   is copied at 4 bytes a pixel while it draws and scaling works. The Companion draws 1:1, so the default stays. */
#ifdef SPIKE_RAM_LOAD
#define LV_BIN_DECODER_RAM_LOAD 1
#endif
#ifdef SPIKE_CACHE
#define LV_CACHE_DEF_SIZE SPIKE_CACHE
#else
#define LV_CACHE_DEF_SIZE 0
#endif
#define LV_IMAGE_HEADER_CACHE_DEF_CNT 0
#define LV_DEF_REFR_PERIOD 16
#define LV_USE_DRAW_SW 1
#define LV_DRAW_SW_DRAW_UNIT_CNT 1
#define LV_DRAW_SW_SUPPORT_RGB565 1
#define LV_DRAW_SW_SUPPORT_RGB565_SWAPPED 0
#define LV_DRAW_SW_SUPPORT_RGB565A8 0
#define LV_DRAW_SW_SUPPORT_RGB888 0
#define LV_DRAW_SW_SUPPORT_XRGB8888 1
#define LV_DRAW_SW_SUPPORT_ARGB8888 1
#define LV_DRAW_SW_SUPPORT_ARGB8888_PREMULTIPLIED 0
#define LV_DRAW_SW_SUPPORT_L8 0
#define LV_DRAW_SW_SUPPORT_AL88 0
#define LV_DRAW_SW_SUPPORT_A8 1
#define LV_DRAW_SW_SUPPORT_I1 0
#define LV_DRAW_SW_COMPLEX 1
#define LV_DRAW_SW_SHADOW_CACHE_SIZE 0
#define LV_USE_DRAW_SW_ASM LV_DRAW_SW_ASM_NONE
#define LV_USE_MATRIX 0
#define LV_USE_VECTOR_GRAPHIC 0
#define LV_USE_THORVG 0
#define LV_USE_THORVG_INTERNAL 0
#define LV_USE_SDL 0
#define LV_USE_LODEPNG 0
#define LV_USE_LIBPNG 0
#define LV_USE_BMP 0
#define LV_USE_TJPGD 0
#define LV_USE_LIBJPEG_TURBO 0
#define LV_USE_SVG 0
#define LV_USE_FREETYPE 0
#define LV_USE_TINY_TTF 0
#ifdef SPIKE_LOG
#define LV_USE_LOG 1
#define LV_LOG_LEVEL LV_LOG_LEVEL_WARN
#define LV_LOG_PRINTF 1
#else
#define LV_USE_LOG 0
#endif
#define LV_USE_SYSMON 0
#define LV_USE_THEME_DEFAULT 0
#define LV_USE_THEME_SIMPLE 0
#define LV_USE_THEME_MONO 0
#define LV_USE_FLEX 0
#define LV_USE_GRID 0
#define LV_USE_SNAPSHOT 0
#define LV_USE_OBSERVER 0
#define LV_USE_BUTTON 1
#define LV_USE_IMAGE 1
#define LV_USE_LABEL 1
#define LV_USE_LINE 0
#define LV_USE_ANIMIMG 0
#define LV_USE_ARC 0
#define LV_USE_ARCLABEL 0
#define LV_USE_BAR 0
#define LV_USE_BUTTONMATRIX 0
#define LV_USE_CALENDAR 0
#define LV_USE_CANVAS 0
#define LV_USE_CHART 0
#define LV_USE_CHECKBOX 0
#define LV_USE_DROPDOWN 0
#define LV_USE_IMAGEBUTTON 0
#define LV_USE_KEYBOARD 0
#define LV_USE_LED 0
#define LV_USE_LIST 0
#define LV_USE_MENU 0
#define LV_USE_MSGBOX 0
#define LV_USE_ROLLER 0
#define LV_USE_SCALE 0
#define LV_USE_SLIDER 0
#define LV_USE_SPAN 0
#define LV_USE_SPINBOX 0
#define LV_USE_SPINNER 0
#define LV_USE_SWITCH 0
#define LV_USE_TABLE 0
#define LV_USE_TABVIEW 0
#define LV_USE_TEXTAREA 0
#define LV_USE_TILEVIEW 0
#define LV_USE_WIN 0
#define LV_USE_FONT_PLACEHOLDER 0
#define LV_USE_ASSERT_MALLOC 0
#define LV_USE_ASSERT_NULL 0
/* Two built-in fonts stand in for the Companion's own bitmap type: one anti-aliased (4 bits a pixel)
   and one 1-bit pixel font, so both text paths are drawn. */
#define LV_FONT_MONTSERRAT_14 1
#define LV_FONT_UNSCII_16 1
/* Step 1c: the 8 x 8 pixel font, 8 px a letter like the Companion's bitmap type, for the bars and the message box until the baked font is made. */
#define LV_FONT_UNSCII_8 1
#define LV_FONT_DEFAULT &lv_font_montserrat_14
#endif
