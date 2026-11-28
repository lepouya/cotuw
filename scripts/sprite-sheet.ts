// Tools for generated texture-clip sprite sheets: tiling frames drawn with soft
// discs, packed into a grid PNG whose cells each repeat without a seam.
import { PNG } from "pngjs";

export type Rgba = readonly [number, number, number, number];

export const clamp = (value: number, min: number, max: number) =>
  value < min ? min : value > max ? max : value;

export const mix = (from: number, to: number, t: number) =>
  from + (to - from) * t;

/** Hermite easing of `value` between two edges, clamped to [0, 1]. */
export const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** `value` within `[0, period)`, so coordinates repeat every period. */
export function wrap(value: number, period: number): number {
  return ((value % period) + period) % period;
}

/** The color `t` of the way from `from` to `to`. */
export function mixRgba(from: Rgba, to: Rgba, t: number): Rgba {
  return [
    mix(from[0], to[0], t),
    mix(from[1], to[1], t),
    mix(from[2], to[2], t),
    mix(from[3], to[3], t),
  ];
}

/** A frame that repeats every `period` pixels, in premultiplied 0-1 RGBA. */
export type Frame = { period: number; pixels: Float32Array };

export function createFrame(period: number): Frame {
  return { period, pixels: new Float32Array(period * period * 4) };
}

/**
 * Composites a disc over the frame with an antialiased edge. Discs crossing
 * an edge wrap to the opposite side, so the frame tiles seamlessly.
 */
export function drawDisc(
  frame: Frame,
  x: number,
  y: number,
  radius: number,
  color: Rgba,
): void {
  const reach = Math.ceil(radius + 1);
  for (let py = Math.floor(y - reach); py <= Math.ceil(y + reach); py++)
    for (let px = Math.floor(x - reach); px <= Math.ceil(x + reach); px++) {
      const coverage = clamp(
        radius + 0.5 - Math.hypot(px + 0.5 - x, py + 0.5 - y),
        0,
        1,
      );
      if (coverage > 0) blendPixel(frame, px, py, color, coverage);
    }
}

/** Composites a straight-alpha color over one pixel, wrapping at the edges. */
export function blendPixel(
  { period, pixels }: Frame,
  px: number,
  py: number,
  [red, green, blue, alpha]: Rgba,
  coverage = 1,
): void {
  const source = alpha * coverage;
  const index = (wrap(py, period) * period + wrap(px, period)) * 4;
  const keep = 1 - source;
  pixels[index] = red * source + pixels[index]! * keep;
  pixels[index + 1] = green * source + pixels[index + 1]! * keep;
  pixels[index + 2] = blue * source + pixels[index + 2]! * keep;
  pixels[index + 3] = source + pixels[index + 3]! * keep;
}

/**
 * Packs frames into a grid, row by row from the top left. Each cell is one
 * pixel wider and taller than its period and repeats its first row and
 * column there, because terrain samples a texture's edges as the same point.
 */
export function packSheet(frames: readonly Frame[], columns: number): PNG {
  const cell = frames[0]!.period + 1;
  const rows = Math.ceil(frames.length / columns);
  const png = new PNG({ width: cell * columns, height: cell * rows });
  frames.forEach(({ period, pixels }, index) => {
    const left = (index % columns) * cell;
    const top = Math.floor(index / columns) * cell;
    for (let y = 0; y < cell; y++)
      for (let x = 0; x < cell; x++) {
        const from = ((y % period) * period + (x % period)) * 4;
        const to = ((top + y) * png.width + left + x) * 4;
        const alpha = pixels[from + 3]!;
        // PNG stores straight alpha.
        for (let channel = 0; channel < 3; channel++)
          png.data[to + channel] = Math.round(
            alpha > 0 ? (pixels[from + channel]! / alpha) * 255 : 0,
          );
        png.data[to + 3] = Math.round(alpha * 255);
      }
  });
  return png;
}

/**
 * The alpha-weighted mean color and mean alpha, rounded for a content pack's
 * `minimapColor`.
 */
export function minimapColor(png: PNG): Rgba {
  let red = 0;
  let green = 0;
  let blue = 0;
  let weight = 0;
  for (let index = 0; index < png.data.length; index += 4) {
    const alpha = png.data[index + 3]! / 255;
    red += png.data[index]! * alpha;
    green += png.data[index + 1]! * alpha;
    blue += png.data[index + 2]! * alpha;
    weight += alpha;
  }
  if (weight === 0) return [0, 0, 0, 0];
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return [
    round(red / weight / 255),
    round(green / weight / 255),
    round(blue / weight / 255),
    round(weight / (png.data.length / 4)),
  ];
}

/** Toward the upper left and above, matching the sun's usual screen side. */
export const TERRAIN_LIGHT = [-0.45, -0.55, 0.7].map(
  (value, _, all) => value / Math.hypot(...all),
);

/**
 * Seeded, periodic gradient noise, roughly within ±0.7. Unlike value noise it
 * shows no blocks along its grid.
 */
export function gradientNoise(period: number, seed: number, cells: number) {
  const random = seededRandom(seed);
  const gradients = Array.from({ length: cells * cells }, () => {
    const angle = random() * Math.PI * 2;
    return [Math.cos(angle), Math.sin(angle)] as const;
  });
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const u = (x / period) * cells;
    const v = (y / period) * cells;
    const ix = Math.floor(u);
    const iy = Math.floor(v);
    const fx = u - ix;
    const fy = v - iy;
    const dot = (cx: number, cy: number) => {
      const [gx, gy] =
        gradients[wrap(iy + cy, cells) * cells + wrap(ix + cx, cells)]!;
      return gx * (fx - cx) + gy * (fy - cy);
    };
    const tx = fade(fx);
    return mix(
      mix(dot(0, 0), dot(1, 0), tx),
      mix(dot(0, 1), dot(1, 1), tx),
      fade(fy),
    );
  };
}

/** Octaves of gradient noise, each with twice the cells and half the weight. */
export function fractalNoise(
  period: number,
  seed: number,
  cells: number,
  octaves: number,
) {
  const layers = Array.from({ length: octaves }, (_, octave) =>
    gradientNoise(period, seed + octave, cells * 2 ** octave),
  );
  return (x: number, y: number) =>
    layers.reduce((sum, layer, octave) => sum + layer(x, y) / 2 ** octave, 0);
}

/** Evaluates a periodic heightfield once into a flat buffer for fast shading. */
export function sampleHeight(
  period: number,
  height: (x: number, y: number) => number,
): Float32Array {
  const map = new Float32Array(period * period);
  for (let y = 0; y < period; y++)
    for (let x = 0; x < period; x++) map[y * period + x] = height(x, y);
  return map;
}

/** Directional lighting from a sampled periodic heightfield's normal. */
export function shadeHeight(
  map: Float32Array,
  period: number,
  x: number,
  y: number,
  step: number,
  relief: number,
): number {
  const at = (px: number, py: number) =>
    map[wrap(py, period) * period + wrap(px, period)]!;
  const dx = (at(x + step, y) - at(x - step, y)) * relief;
  const dy = (at(x, y + step) - at(x, y - step)) * relief;
  const inv = 1 / Math.hypot(dx, dy, 1);
  return Math.max(
    0,
    (-dx * TERRAIN_LIGHT[0]! - dy * TERRAIN_LIGHT[1]! + TERRAIN_LIGHT[2]!) *
      inv,
  );
}

/** A repeatable pseudo-random sequence in [0, 1), so reruns match. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
