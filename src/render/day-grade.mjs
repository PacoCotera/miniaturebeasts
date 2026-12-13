// The day's colour grades (dawn, morning, afternoon, dusk, night, the night's trees) and the grade itself on one colour:
// the explorer's own look, in one pure file. The bake (parity/bake-day-light.mjs) snaps each grade to the walk palette;
// the Station draws Your land's whole view through them in full colour. Float red, green, blue 0..255 in and out.

export const GRADES = {
  // cool and low: blue-violet shadows, a little desaturated, a faint warm rim on the lights
  dawn: {
    saturation: 0.80, gain: 0.97, shade: [90, 135, 150], shade_amt: 0.36,
    lite: [255, 205, 160], lite_amt: 0.18, rgb: [0.94, 1.00, 1.05],
  },
  // fresh and clear: a touch cooler and brighter than midday, greens greener, blue-grey shadows
  morning: {
    saturation: 1.16, gain: 1.08, shade: [60, 105, 160], shade_amt: 0.20,
    lite: [250, 245, 190], lite_amt: 0.10, rgb: [0.93, 1.03, 1.10],
  },
  // warm gold: yellows and greens lean warm, warmer brown shadows
  afternoon: {
    saturation: 1.00, gain: 0.99, shade: [125, 85, 45], shade_amt: 0.24,
    lite: [255, 220, 120], lite_amt: 0.20, rgb: [1.08, 1.01, 0.88],
  },
  // the light running out: amber lights, plum shadows, darker and warmer than the afternoon
  dusk: {
    saturation: 0.92, gain: 0.74, shade: [88, 52, 96], shade_amt: 0.40,
    lite: [255, 170, 90], lite_amt: 0.26, rgb: [1.10, 0.96, 0.92],
  },
  // moonlit: dark and blue, the lights a pale steel, cooler than dusk
  night: {
    saturation: 0.72, gain: 0.42, shade: [20, 40, 92], shade_amt: 0.50,
    lite: [150, 180, 235], lite_amt: 0.30, rgb: [0.80, 0.96, 1.22],
  },
  // a tree at night (trunk and crown): the night's blue, a step darker, so a crown stands against the ground behind it
  crown: {
    saturation: 0.70, gain: 0.30, shade: [14, 34, 70], shade_amt: 0.55,
    lite: [110, 150, 200], lite_amt: 0.22, rgb: [0.78, 0.98, 1.18],
  },
};

const mix = (value, target, weight) => value + (target - value) * weight;

export function grade(colour, one) {
  const [red, green, blue] = colour;
  const luma = 0.299 * red + 0.587 * green + 0.114 * blue, light = luma / 255;
  const shadeWeight = (1 - light) ** 2 * one.shade_amt, liteWeight = light ** 2 * one.lite_amt;
  return colour.map((value, channel) => {
    let out = (luma + (value - luma) * one.saturation) * (one.rgb[channel] * one.gain);
    out = mix(out, one.shade[channel], shadeWeight);
    out = mix(out, one.lite[channel], liteWeight);
    return Math.max(0, Math.min(255, out));
  });
}
