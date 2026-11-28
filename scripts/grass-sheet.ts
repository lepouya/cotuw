// Builds grass terrain clip sprite sheets: soft mossy alpine turf undercoat
// topped with wind-swaying blades, clustered by a tiling density field so
// repeats are hard to spot. Blade tips sway in a looping westerly wind.
import {
  clamp,
  createFrame,
  drawDisc,
  fractalNoise,
  mixRgba,
  packSheet,
  sampleHeight,
  seededRandom,
  shadeHeight,
  smoothstep,
} from "./sprite-sheet.ts";

import type { PNG } from "pngjs";
import type { Frame, Rgba } from "./sprite-sheet.ts";

/** Pixels before the image repeats; one cell spans `TILES_PER_REPEAT` tiles. */
const PERIOD = 383;
export const TILES_PER_REPEAT = 4;
const FRAMES = 8;
const COLUMNS = 4;
/** Disc samples per pixel of blade length, so strokes stay continuous. */
const SAMPLES_PER_PIXEL = 2;
/** Frames near the ends of each sway hold longer, like a gust easing. */
const FRAME_SECONDS = [0.18, 0.18, 0.26, 0.2, 0.18, 0.18, 0.26, 0.2];

/** The content pack's clip for every grass sheet. */
export const GRASS_CLIP = {
  columns: COLUMNS,
  rows: FRAMES / COLUMNS,
  frames: FRAME_SECONDS.map((seconds, cell) => ({ cell, seconds })),
  playback: "loop",
} as const;

type GrassStyle = {
  seed: number;
  tufts: number;
  /** Short blades scattered between tufts. */
  carpet: number;
  /** 0 spreads grass evenly; 1 leaves bare gaps between dense patches. */
  clumping: number;
  /** Maximum opacity of the mossy turf undercoat beneath blades. */
  turfAlpha: number;
};

/** Sheets by content-pack tile type: dense rough ground and lighter plains. */
export const GRASS_SHEETS: Readonly<Record<string, GrassStyle>> = {
  grass: {
    seed: 0x6a55,
    tufts: 180,
    carpet: 3600,
    clumping: 0.62,
    turfAlpha: 0.84,
  },
  "grass-sparse": {
    seed: 0x51e7,
    tufts: 34,
    carpet: 520,
    clumping: 0.94,
    turfAlpha: 0.28,
  },
  "grass-sparse-b": {
    seed: 0x73a9,
    tufts: 26,
    carpet: 400,
    clumping: 0.96,
    turfAlpha: 0.22,
  },
  "grass-sparse-c": {
    seed: 0x9c41,
    tufts: 42,
    carpet: 620,
    clumping: 0.92,
    turfAlpha: 0.34,
  },
};

type Blade = {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  bend: number;
  sway: number;
  phase: number;
  root: Rgba;
  tip: Rgba;
};

/** Builds a soft, directionally lit alpine turf/moss base shared by all frames. */
function buildTurfBase(
  style: GrassStyle,
  patch: (x: number, y: number) => number,
  density: (x: number, y: number) => number,
): Frame {
  const frame = createFrame(PERIOD);
  const fine = fractalNoise(PERIOD, style.seed + 0x203, 18, 3);
  const grain = seededRandom(style.seed + 0x307);
  const heights = sampleHeight(
    PERIOD,
    (x, y) => patch(x, y) * 0.55 + fine(x, y) * 0.45,
  );
  for (let y = 0; y < PERIOD; y++) {
    for (let x = 0; x < PERIOD; x++) {
      const h = heights[y * PERIOD + x]!;
      const coverage = clamp(density(x, y) + patch(x, y) * 0.45, 0, 1);
      const alpha =
        smoothstep(style.clumping * 0.42, 0.92, coverage) * style.turfAlpha;
      if (alpha <= 0.004) continue;
      const lit = shadeHeight(heights, PERIOD, x, y, 1, 4.2);
      const dry = smoothstep(0.75, 0.2, coverage) * 0.42;
      const tone = 0.72 + lit * 0.44 + h * 0.22 + (grain() - 0.5) * 0.06;
      const lush: Rgba = [0.22 * tone, 0.345 * tone, 0.205 * tone, alpha];
      const sage: Rgba = [0.35 * tone, 0.385 * tone, 0.23 * tone, alpha];
      const value = mixRgba(lush, sage, dry);
      const index = (y * PERIOD + x) * 4;
      for (let channel = 0; channel < 3; channel++)
        frame.pixels[index + channel] = clamp(value[channel]!, 0, 1) * alpha;
      frame.pixels[index + 3] = alpha;
    }
  }
  return frame;
}

/** Rebuilds a sheet the same way on every run. */
export function buildGrassSheet(style: GrassStyle): PNG {
  const random = seededRandom(style.seed);
  const between = (low: number, high: number) => low + (high - low) * random();
  // Whole waves per period keep both density and wind seamless.
  const offsets = Array.from({ length: 4 }, () => random() * Math.PI * 2);
  const wave = (x: number, y: number, fx: number, fy: number, k: number) =>
    Math.sin(((fx * x + fy * y) / PERIOD) * Math.PI * 2 + offsets[k]!);
  const patch = fractalNoise(PERIOD, style.seed + 0x101, 4, 4);
  const density = (x: number, y: number) =>
    clamp(1 - style.clumping * clamp(0.5 - patch(x, y) * 0.9, 0, 1), 0.05, 1);
  /** A point whose odds of acceptance follow the density field. */
  const place = () => {
    for (;;) {
      const x = random() * PERIOD;
      const y = random() * PERIOD;
      const dense = density(x, y);
      if (random() < dense) return { x, y, dense };
    }
  };
  /** Alpine sage-pine palette; sparser ground leans drier and warmer. */
  const colors = (
    dense: number,
    light: number,
    alpha: number,
  ): [Rgba, Rgba] => {
    const dry = (1 - dense) * 0.16 + between(-0.025, 0.025);
    return [
      [0.14 + dry, 0.245 + dry * 0.2, 0.155 + dry * 0.15, alpha],
      [0.31 + dry + light, 0.445 + light, 0.245 + dry * 0.2, alpha * 0.85],
    ];
  };
  const windPhase = (x: number, y: number) =>
    0.27 * wave(x, y, 1, 1, 3) + 0.1 * wave(x, y, 2, -1, 1);
  const blades: Blade[] = [];
  const shades: { x: number; y: number }[] = [];
  for (let index = 0; index < style.carpet; index++) {
    const { x, y, dense } = place();
    const [root, tip] = colors(dense, -0.04, 0.58);
    blades.push({
      x,
      y,
      angle: between(0, Math.PI * 2),
      length: between(3.5, 8.5),
      width: between(0.55, 0.95),
      bend: between(-0.35, 0.35),
      sway: between(0.5, 1.8),
      phase: windPhase(x, y) + between(-0.14, 0.14),
      root,
      tip,
    });
  }
  for (let tuft = 0; tuft < style.tufts; tuft++) {
    const { x, y, dense } = place();
    shades.push({ x, y });
    const phase = windPhase(x, y);
    const heading = between(-Math.PI, Math.PI);
    const [root, tip] = colors(dense, between(-0.03, 0.07), 0.72);
    const count = Math.floor(between(7, 13));
    for (let blade = 0; blade < count; blade++)
      blades.push({
        x: x + between(-4.5, 4.5),
        y: y + between(-4.5, 4.5),
        angle: heading + between(-1.45, 1.45),
        length: between(8, 17),
        width: between(0.75, 1.25),
        bend: between(-0.45, 0.45),
        sway: between(2.5, 5.8),
        phase,
        root,
        tip,
      });
  }

  const turfBase = buildTurfBase(style, patch, density);
  const frames: Frame[] = Array.from({ length: FRAMES }, (_, index) => {
    const frame: Frame = {
      period: PERIOD,
      pixels: new Float32Array(turfBase.pixels),
    };
    // Soft shade grounds each tuft.
    for (const { x, y } of shades)
      for (let radius = 7; radius > 2; radius -= 2)
        drawDisc(frame, x, y, radius, [0.1, 0.16, 0.1, 0.08]);
    for (const blade of blades) {
      const dx = Math.cos(blade.angle);
      const dy = Math.sin(blade.angle);
      // Tips bend sideways by `bend` and downwind by the frame's gust.
      const tipX = blade.x + dx * blade.length - dy * blade.bend * blade.length;
      const tipY = blade.y + dy * blade.length + dx * blade.bend * blade.length;
      const gust =
        Math.sin(((index / FRAMES) * 2 + blade.phase) * Math.PI) * blade.sway;
      const steps = Math.ceil(blade.length * SAMPLES_PER_PIXEL);
      for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        const color = mixRgba(blade.root, blade.tip, t);
        // Bows the blade sideways between its root and tip.
        const curl = blade.bend * blade.length * 0.4 * t * (1 - t);
        drawDisc(
          frame,
          blade.x + (tipX - blade.x) * t - dy * curl + gust * t * t,
          blade.y + (tipY - blade.y) * t + dx * curl - gust * t * t * 0.32,
          blade.width * (1 - t) + 0.35,
          color,
        );
      }
    }
    return frame;
  });

  return packSheet(frames, COLUMNS);
}
