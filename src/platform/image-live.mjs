// A picture in the module's memory that the page writes again and again (the cards: one buffer shows whichever card is up). Like
// platform_image, LVGL shows the bytes as they lie (no copy is made), so writing into pixels() and asking LVGL to redraw the object is all
// a change takes. The view of the bytes is made again at each call: the module's memory may have grown since.
export function platform_image_live(module, width, height) {
  const len = width * height * 4;
  const data = module._malloc(len);
  module.HEAPU8.fill(0, data, data + len);
  const dsc = module._plat_image_make(width, height, data);
  return { dsc, pixels: () => module.HEAPU8.subarray(data, data + len) };
}

// The same for an indexed picture (the cover): w x h palette numbers behind a palette of 256 entries (blue, green, red, alpha), made by
// the module's plat_image_indexed. The palette is cleared (see-through, all black) and the numbers are 0; pixels() and palette() are
// views made again at each call.
export function platform_image_indexed(module, width, height) {
  const palette_len = 256 * 4;
  const data = module._malloc(palette_len + width * height);
  module.HEAPU8.fill(0, data, data + palette_len + width * height);
  const dsc = module._plat_image_indexed(width, height, data);
  return {
    dsc,
    palette: () => module.HEAPU8.subarray(data, data + palette_len),
    pixels: () => module.HEAPU8.subarray(data + palette_len, data + palette_len + width * height),
  };
}
