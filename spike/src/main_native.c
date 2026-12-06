/* The native run: the C screen on the same LVGL, played through the same scripted click as web/measure.mjs.
   Prints one JSON line with the framebuffer hash after each step; writes the last frame as a PPM when given a path. */
#define _POSIX_C_SOURCE 199309L
#include <stdio.h>
#include <time.h>
#include "plat.h"

#define BUTTON_X 225
#define BUTTON_Y 358
#define FULL_REDRAWS 200

static uint32_t run(uint32_t from_ms, uint32_t frames)
{
    for(uint32_t i = 0; i < frames; i++) plat_frame(from_ms + i * 33);
    return plat_fb_hash();
}

static double now_ms(void)
{
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1000.0 + ts.tv_nsec / 1000000.0;
}

static void write_ppm(const char * path)
{
    FILE * f = fopen(path, "wb");
    if(!f) return;
    fprintf(f, "P6\n%d %d\n255\n", PLAT_W, PLAT_H);
    const uint8_t * fb = plat_fb();
    for(uint32_t i = 0; i < PLAT_W * PLAT_H; i++) {
#if SPIKE_DEPTH == 16
        uint16_t v = (uint16_t)(fb[i * 2] | (fb[i * 2 + 1] << 8));
        uint8_t r = (uint8_t)((v >> 11) & 31), g = (uint8_t)((v >> 5) & 63), b = (uint8_t)(v & 31);
        uint8_t rgb[3] = { (uint8_t)((r << 3) | (r >> 2)), (uint8_t)((g << 2) | (g >> 4)), (uint8_t)((b << 3) | (b >> 2)) };
#else
        uint8_t rgb[3] = { fb[i * 4 + 2], fb[i * 4 + 1], fb[i * 4] };
#endif
        fwrite(rgb, 1, 3, f);
    }
    fclose(f);
}

int main(int argc, char ** argv)
{
    plat_init();
    hello_screen_build();
    uint32_t initial = run(0, 3);
    plat_pointer(BUTTON_X, BUTTON_Y, 1);
    uint32_t pressed = run(99, 3);
    plat_pointer(BUTTON_X, BUTTON_Y, 0);
    uint32_t clicked = run(198, 3);
    uint32_t mem_used = plat_mem_used();
    uint32_t mem_max = plat_mem_max();
    if(argc > 1) write_ppm(argv[1]);

    double t0 = now_ms();
    for(uint32_t i = 0; i < FULL_REDRAWS; i++) {
        plat_invalidate_all();
        plat_frame(1000 + i * 33);
    }
    double full_ms = (now_ms() - t0) / FULL_REDRAWS;

    printf("{\"depth\":%u,\"initial\":\"%08x\",\"pressed\":\"%08x\",\"clicked\":\"%08x\",\"mem_used\":%u,\"mem_max\":%u,\"full_redraw_ms\":%.3f}\n",
           plat_depth(), initial, pressed, clicked, mem_used, mem_max, full_ms);
    return 0;
}
