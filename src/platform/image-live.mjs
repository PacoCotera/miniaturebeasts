// A picture in the module's memory that the page writes again and again (the cards: one buffer shows whichever card is up). Like platform_image, LVGL shows the bytes as they lie (no copy is made), so
// writing into pixels() and asking LVGL to redraw the object is all a change takes. The view of the bytes is made again at each call: the module's memory may have grown since.
export function platform_image_live(module, w, h) {
  const len = w * h * 4;
  const data = module._malloc(len);
  module.HEAPU8.fill(0, data, data + len);
  const dsc = module._plat_image_make(w, h, data);
  return { dsc, pixels: () => module.HEAPU8.subarray(data, data + len) };
}
