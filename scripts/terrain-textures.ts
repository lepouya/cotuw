import {
  blendPixel,
  clamp,
  createFrame,
  drawDisc,
  fractalNoise as periodicFractalNoise,
  gradientNoise as periodicGradientNoise,
  mix,
  mixRgba,
  packSheet,
  sampleHeight as periodicSampleHeight,
  seededRandom,
  shadeHeight as periodicShadeHeight,
  smoothstep,
  TERRAIN_LIGHT as LIGHT,
} from "./sprite-sheet.ts";

import type { PNG } from "pngjs";
import type { Frame, Rgba } from "./sprite-sheet.ts";

const PERIOD = 1023;
const gradientNoise = (seed: number, cells: number) =>
  periodicGradientNoise(PERIOD, seed, cells);
const fractalNoise = (seed: number, cells: number, octaves: number) =>
  periodicFractalNoise(PERIOD, seed, cells, octaves);
const sampleHeight = (height: (x: number, y: number) => number) =>
  periodicSampleHeight(PERIOD, height);
const shadeHeight = (
  map: Float32Array,
  x: number,
  y: number,
  step: number,
  relief: number,
) => periodicShadeHeight(map, PERIOD, x, y, step, relief);

/** Seeded, periodic value noise with smooth interpolation between samples. */
function valueNoise(seed: number, cells: number) {
  const random = seededRandom(seed);
  const grid = Array.from({ length: cells * cells }, () => random());
  const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)]!;
  return (x: number, y: number) => {
    const u = (x / PERIOD) * cells;
    const v = (y / PERIOD) * cells;
    const ix = Math.floor(u);
    const iy = Math.floor(v);
    const tx = smoothstep(0, 1, u - ix);
    const ty = smoothstep(0, 1, v - iy);
    return mix(
      mix(at(ix, iy), at(ix + 1, iy), tx),
      mix(at(ix, iy + 1), at(ix + 1, iy + 1), tx),
      ty,
    );
  };
}

/** Offsets coordinates by smooth noise so features wander instead of lining up. */
function warp(seed: number, pixels: number) {
  const along = fractalNoise(seed, 3, 3);
  const across = fractalNoise(seed + 16, 3, 3);
  return (x: number, y: number) =>
    [x + along(x, y) * pixels, y + across(x, y) * pixels] as const;
}

function fill(frame: Frame, color: (x: number, y: number) => Rgba) {
  for (let y = 0; y < PERIOD; y++)
    for (let x = 0; x < PERIOD; x++) {
      const index = (y * PERIOD + x) * 4;
      const value = color(x, y);
      const alpha = value[3];
      for (let channel = 0; channel < 3; channel++)
        frame.pixels[index + channel] = clamp(value[channel]!, 0, 1) * alpha;
      frame.pixels[index + 3] = alpha;
    }
}

/**
 * Draws a lit, irregular stone over a soft drop shadow. Stones crossing an
 * edge wrap, so the frame stays seamless.
 */
function drawStone(
  frame: Frame,
  x: number,
  y: number,
  radius: number,
  [red, green, blue, alpha]: Rgba,
  random: () => number,
) {
  const lobes = [2, 3, 5].map((count) => ({
    count,
    size: (random() * 0.3) / count,
    phase: random() * Math.PI * 2,
  }));
  const squash = 0.6 + random() * 0.4;
  const angle = random() * Math.PI;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  /** Distance from the center and the outline's distance in that direction. */
  const outline = (dx: number, dy: number) => {
    const along = dx * cos + dy * sin;
    const across = (dy * cos - dx * sin) / squash;
    const theta = Math.atan2(across, along);
    const edge =
      radius *
      (1 +
        lobes.reduce(
          (sum, { count, size, phase }) =>
            sum + size * Math.cos(count * theta + phase),
          0,
        ));
    return [Math.hypot(along, across), edge] as const;
  };
  const reach = Math.ceil(radius * 1.5 + 3);
  const left = Math.floor(x - reach);
  const top = Math.floor(y - reach);
  for (let py = top; py <= top + reach * 2; py++)
    for (let px = left; px <= left + reach * 2; px++) {
      const [distance, edge] = outline(px - 0.3 - x, py - 0.1 - y);
      const coverage = clamp((edge + 1.2 - distance) / 2, 0, 1);
      if (coverage > 0)
        blendPixel(frame, px, py, [0.09, 0.07, 0.05, alpha * 0.45], coverage);
    }
  for (let py = top; py <= top + reach * 2; py++)
    for (let px = left; px <= left + reach * 2; px++) {
      const dx = px + 0.5 - x;
      const dy = py + 0.5 - y;
      const [distance, edge] = outline(dx, dy);
      const coverage = clamp(edge + 0.5 - distance, 0, 1);
      if (coverage === 0) continue;
      // A dome normal from the share of the way to the outline.
      const reachShare = Math.min(1, distance / edge);
      const scale = distance > 0 ? reachShare / distance : 0;
      const normal = [
        dx * scale,
        dy * scale,
        Math.sqrt(1 - reachShare * reachShare),
      ];
      const lit = Math.max(
        0,
        normal.reduce((sum, value, axis) => sum + value * LIGHT[axis]!, 0),
      );
      const shade = 0.5 + lit * 0.7;
      blendPixel(
        frame,
        px,
        py,
        [red * shade, green * shade, blue * shade, alpha],
        coverage,
      );
    }
}

/** Octaves of ridged noise (`1 - |n|`) for sharp rock strata and earth clods. */
function ridgedNoise(seed: number, cells: number, octaves: number) {
  const layers = Array.from({ length: octaves }, (_, octave) =>
    gradientNoise(seed + octave * 7, cells * 2 ** octave),
  );
  return (x: number, y: number) => {
    let sum = 0;
    let weight = 0.55;
    let total = 0;
    for (const layer of layers) {
      const ridge = 1 - Math.min(1, Math.abs(layer(x, y)) * 1.45);
      sum += ridge * ridge * weight;
      total += weight;
      weight *= 0.52;
    }
    return sum / total;
  };
}

function dirt(frame: Frame) {
  const warped = warp(0xd1a0, 75);
  const broad = fractalNoise(0xd171, 5, 5);
  const clods = ridgedNoise(0xd177, 12, 4);
  const grit = fractalNoise(0xd179, 44, 3);
  const damp = fractalNoise(0xda40, 4, 3);
  const grain = seededRandom(0xd17);
  const heights = sampleHeight((x, y) => {
    const [wx, wy] = warped(x, y);
    return broad(wx, wy) * 0.45 + clods(wx, wy) * 0.4 + grit(x, y) * 0.28;
  });
  fill(frame, (x, y) => {
    const [wx, wy] = warped(x, y);
    const h = heights[y * PERIOD + x]!;
    const lit = shadeHeight(heights, x, y, 2, 3.2);
    const wet = smoothstep(-0.08, 0.36, damp(wx, wy)) * 0.48;
    const fine = (grain() - 0.5) * 0.065;
    const tone = 0.72 + lit * 0.44 + (h - 0.2) * 0.24 + fine;
    const dry: Rgba = [0.54 * tone, 0.445 * tone, 0.335 * tone, 1];
    const moist: Rgba = [0.365 * tone, 0.315 * tone, 0.255 * tone, 1];
    return mixRgba(dry, moist, wet);
  });
  const scatter = seededRandom(0x570e);
  for (let fleck = 0; fleck < 2400; fleck++) {
    const shade = scatter() * 0.16;
    drawDisc(
      frame,
      scatter() * PERIOD,
      scatter() * PERIOD,
      0.5 + scatter() * 1.4,
      [0.36 + shade, 0.31 + shade, 0.24 + shade, 0.38],
    );
  }
  for (let pebble = 0; pebble < 1100; pebble++) {
    const shade = scatter() * 0.14;
    drawStone(
      frame,
      scatter() * PERIOD,
      scatter() * PERIOD,
      1 + scatter() ** 3 * 4.2,
      [0.44 + shade, 0.4 + shade, 0.34 + shade, 0.82],
      scatter,
    );
  }
}

function water(frame: Frame) {
  const broad = valueNoise(0xd171, 4);
  const medium = fractalNoise(0x5011, 8, 3);
  fill(frame, (x, y) => {
    const swell = broad(x, y);
    const chop = medium(x, y);
    const ripple = Math.sin(
      ((y * 9 + x * 2) / PERIOD + swell * 1.12 + chop * 0.29) * Math.PI * 2,
    );
    const crest = smoothstep(0.6, 1, ripple) * smoothstep(-0.29, 0.35, chop);
    const shade = (swell - 0.5) * 0.09 + crest * 0.3;
    return [0.13 + shade, 0.41 + shade, 0.5 + shade, 0.12 + crest * 0.73];
  });
}

/** Clusters of stones, larger at each cluster's heart, plus loose strays. */
function clutter(frame: Frame) {
  const scatter = seededRandom(0xc107);
  const stone = (x: number, y: number, radius: number) => {
    const shade = scatter() * 0.16;
    drawStone(
      frame,
      x,
      y,
      radius,
      [0.43 + shade, 0.43 + shade, 0.38 + shade, 1],
      scatter,
    );
  };
  for (let cluster = 0; cluster < 84; cluster++) {
    const x = scatter() * PERIOD;
    const y = scatter() * PERIOD;
    stone(x, y, 7 + scatter() * 6);
    const count = 3 + Math.floor(scatter() * 7);
    for (let index = 0; index < count; index++) {
      const angle = scatter() * Math.PI * 2;
      const distance = scatter() * 22;
      stone(
        x + Math.cos(angle) * distance,
        y + Math.sin(angle) * distance,
        (2 + scatter() * 7) * (1 - distance / 40),
      );
    }
  }
  for (let stray = 0; stray < 240; stray++)
    stone(scatter() * PERIOD, scatter() * PERIOD, 1.5 + scatter() ** 2 * 5);
}

/** Fractured alpine slate and granite strata with moss crevices, for steep ground. */
function rock(frame: Frame) {
  const warped = warp(0x70c0, 65);
  const strata = ridgedNoise(0x70c1, 4, 5);
  const fracture = ridgedNoise(0x70c3, 12, 4);
  const detail = fractalNoise(0x70c2, 16, 4);
  const mossNoise = fractalNoise(0x70c8, 7, 3);
  const grain = seededRandom(0x70c5);
  const heights = sampleHeight((x, y) => {
    const [wx, wy] = warped(x, y);
    // Anisotropic strata bands cross-cut by jagged fractures (integer multipliers keep tiling seamless).
    const band = strata(wx, wy * 2);
    const shelf =
      Math.floor(band * 5) / 5 + (band * 5 - Math.floor(band * 5)) ** 1.6 / 5;
    return shelf * 0.56 + fracture(wx, wy) * 0.34 + detail(x, y) * 0.24;
  });
  fill(frame, (x, y) => {
    const [wx, wy] = warped(x, y);
    const h = heights[y * PERIOD + x]!;
    const lit = shadeHeight(heights, x, y, 2, 5.2);
    const crevice = smoothstep(0.32, 0.14, h) * 0.34;
    const speckle = (grain() - 0.5) * 0.065;
    const tone =
      (0.62 + lit * 0.54 + (h - 0.45) * 0.36 + speckle) * (1 - crevice);
    // Cool twilight alpine slate in shadows, slightly warmer granite on ridges.
    const cool: Rgba = [0.35 * tone, 0.4 * tone, 0.44 * tone, 1];
    const warm: Rgba = [0.54 * tone, 0.53 * tone, 0.49 * tone, 1];
    const base = mixRgba(cool, warm, smoothstep(0.35, 0.85, lit));
    const moss =
      smoothstep(0.18, 0.45, mossNoise(wx, wy)) *
      smoothstep(0.55, 0.22, h) *
      0.55;
    return mixRgba(base, [0.33 * tone, 0.42 * tone, 0.3 * tone, 1], moss);
  });
}

const BUILDERS = { dirt, water, clutter, rock };

type TerrainTexture = keyof typeof BUILDERS;
export const TERRAIN_TEXTURES = Object.keys(BUILDERS) as TerrainTexture[];

/** Builds original terrain pixels without reading an image or editor source. */
export function buildTerrainTexture(kind: TerrainTexture): PNG {
  const frame = createFrame(PERIOD);
  BUILDERS[kind](frame);
  return packSheet([frame], 1);
}
