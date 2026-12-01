# Spike: LVGL driven from JS in the browser, at the Companion's screen size

Result: **works.** LVGL 9.6.0 (the C library, unmodified, `../vendor/lvgl`) is compiled to WebAssembly with Emscripten 4.0.23 and a JS module builds a 450 x 600 screen on it by calling LVGL's own functions: a label, a button that counts real mouse presses, and a small picture. The same screen written in C against the same LVGL draws the same pixels.

![the screen after one press](shots/hello-clicked.png)

Stills (headless Chromium, the page served on localhost, a real mouse press): `shots/hello.png`, `shots/hello-pressed.png`, `shots/hello-clicked.png`. All numbers: `shots/results.json`.

## The call path

```
web/hello_screen.mjs      lv.label_set_text(label, "Presses: 1")
web/lv.mjs                wrap(): the string is copied into the module's memory; then the export is called
web/dist/lvgl.wasm        lv_label_set_text(label, text)        LVGL's own C function, exported as it is
```

- **A JS call `lv.NAME(args)` is the C call `lv_NAME(args)`:** same name without the prefix, same arguments, same order. There is no layer of our own in between and no C wrapper per function.
- **Which calls exist is one file, `api.json`** (21 LVGL functions today, 10 constants). `tools/gen.mjs` turns it into the module's export list and the table the binding reads; the constants' values are printed from LVGL's own headers, never typed.
- **Three kinds of argument are converted on the way in:** a string, a colour (`lv_color_t`, three bytes passed by reference) and an event callback (a JS function registered once in the module's function table). `lv.label_set_text_fmt` is formatted in JS (`%d`, `%s`).
- **Glue, in lines:** the binding `web/lv.mjs` 77; the browser side `web/platform.mjs` 64 (loads the module, copies what LVGL redrew to the canvas) and `web/main.mjs` 26 (the pointer and the frame loop); the C side `src/plat.c` 154 (the display, the pointer, the clock handed in, the dirty areas, the heap figures). 321 lines in all, and none of it grows with the number of screens.
- **Beside the `lv_` calls a screen may use two helpers,** `font_get(id)` and `asset_get(id)`, which exist under the same names in C.

## Could the same screen be compiled as C? Yes, and it was

`src/hello_screen.c` is the line-by-line twin of `web/hello_screen.mjs` (`lv.x(` becomes `lv_x(`, `const x =` becomes `lv_obj_t * x =`, the module's `ui` record becomes a `static struct`). `build.sh` compiles it natively with gcc against the same LVGL and plays the same scripted press; `tools/shoot.mjs` plays that press on the JS screen in the browser and compares the framebuffer hash after each step.

| Step | 16-bit: JS in the browser | 16-bit: C, native | 32-bit: both |
| --- | --- | --- | --- |
| first frames | `b84fcdc3` | `b84fcdc3` | `34e6d406` |
| button held | `2edc438b` | `2edc438b` | `43cc3b56` |
| after the press | `8ed7db18` | `8ed7db18` | `1a41e71d` |

Equal at every step, at both colour depths. This is the check a C port of a screen would use.

## What was measured

Headless Chromium 141 on the dev server; the timer's step is 0.1 ms, so these are means over 300 frames. The second figure is the same run at a 4x CPU slowdown. **None of this is a figure for the device's chip.**

| What (16-bit build) | LVGL | copy to the canvas | at 4x slowdown |
| --- | --- | --- | --- |
| A frame with nothing changed | 0.00 ms | 0.00 ms | 0.00 ms |
| The press: button and count redrawn (12,258 px) | 0.02 ms | 0.02 ms | 0.12 + 0.04 ms |
| The whole 450 x 600 screen redrawn | 0.08 ms | 0.23 ms | 0.29 + 0.70 ms |
| A 450 x 532 indexed picture (the world view's route), every pixel new each frame | 0.24 ms | 0.21 ms, plus 0.11 ms to write its pixels in JS | 1.03 + 0.86 + 0.45 ms |

- **The cost of calling through JS:** building the screen is 55 calls; 0.034 ms from JS against 0.020 ms from the C twin inside the same module, so about 0.25 microseconds a call.
- **Memory:** LVGL's own heap (a fixed 256 KB pool) holds 4.1 KB for this screen and peaks at 4.8 KB (6.5 KB with the full-view picture). The framebuffer is 540,000 bytes at 16 bits. The module is 260 KB (103 KB gzipped) plus 12 KB of loader.
- **32-bit against 16-bit:** the same within the noise (0.08 ms a whole redraw); 16-bit is the default because the panel takes 16-bit colour.

## Found on the way

1. **An indexed picture is drawn with no copy in memory, and only at 1:1.** By LVGL's default the decoder reads a line at a time through the picture's 256-colour table. A scaled or turned one is then refused ("Partially decoded images cannot be transformed"); turning the whole-picture copy on (4 bytes a pixel while it draws) made a 3x picture work, which was checked and left off. The Companion draws 1:1, so art comes at the size it is shown.
2. **LVGL 9.6 renamed two things the older notes use:** `LV_COLOR_DEPTH` is now `LV_COLOR_FORMAT_DEFAULT`, and `lv_obj_remove_flag` is deprecated for setters such as `lv_obj_set_scrollable`. The vendored headers are the reference, not memory.
3. **`static inline` functions of LVGL are not in the module** (`lv_obj_center`, `lv_screen_active`): the screen API lists real functions only (`lv_obj_align` instead).
4. **No theme is compiled in:** a button has no look until the screen sets one. That is wanted (the Companion's chrome is its own) and keeps the module small.

## Build, run, shoot

```
bash spike/build.sh 16        # and 32 for the comparison build; needs EMSDK (default ~/emsdk), cmake, ninja, gcc, node, python3 + Pillow
node spike/tools/serve.mjs    # http://127.0.0.1:8765/
node spike/tools/shoot.mjs ~/pw156    # the stills, the measures and the hash check, with that folder's Playwright
```

`web/dist/`, `web/dist32/` and `web/gen/` are build outputs, committed so the page runs without the toolchain. The picture is one of the game's own (`prototypes/exploration/art/walk/loika-curl-loika-s01-idle-right-plain-curl-0.png`, game repo origin/main f901589fb), converted without changing a pixel by `tools/bake_image.py`. The two fonts are LVGL's built-in ones standing in for the Companion's bitmap type.
