import { hasOwn } from "../simulation/validation";
import {
  createSettingsStore,
  deviceSettingsStore,
  isBoolean,
  readSettings,
} from "./settings-store";

import type { SettingsSchema, SettingsStore } from "./settings-store";

const STORAGE_KEY = "cotuw.graphics.settings";

export const RENDER_SCALES = {
  high: "High (up to 2×)",
  medium: "Balanced (1×)",
  low: "Performance (0.75×)",
} as const;

export type RenderScale = keyof typeof RENDER_SCALES;

export type GraphicsSettings = Readonly<{
  renderScale: RenderScale;
  contactShadows: boolean;
  ambientWildlife: boolean;
  buildingAnimations: boolean;
}>;

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = Object.freeze({
  renderScale: "high",
  contactShadows: true,
  ambientWildlife: true,
  buildingAnimations: true,
});

export type GraphicsPreferences = SettingsStore<GraphicsSettings>;

export function isRenderScale(value: unknown): value is RenderScale {
  return typeof value === "string" && hasOwn(RENDER_SCALES, value);
}

const SCHEMA: SettingsSchema<GraphicsSettings> = {
  renderScale: isRenderScale,
  contactShadows: isBoolean,
  ambientWildlife: isBoolean,
  buildingAnimations: isBoolean,
};

/** Parses saved graphics preferences, defaulting each invalid field. */
export const readGraphicsSettings = (source: string | null) =>
  readSettings(source, DEFAULT_GRAPHICS_SETTINGS, SCHEMA);

/** Babylon hardware scaling divisor (lower is sharper, 1 is 1× CSS pixels). */
export function hardwareScalingLevel(
  scale: RenderScale,
  devicePixelRatio: number,
): number {
  if (scale === "medium") return 1;
  if (scale === "low") return 1 / 0.75;
  return 1 / Math.max(1, Math.min(devicePixelRatio, 2));
}

export const createGraphicsPreferences = (
  initial?: GraphicsSettings,
  persist?: (settings: GraphicsSettings) => void,
): GraphicsPreferences =>
  createSettingsStore(DEFAULT_GRAPHICS_SETTINGS, initial, persist);

export const deviceGraphicsPreferences = (): GraphicsPreferences =>
  deviceSettingsStore(STORAGE_KEY, DEFAULT_GRAPHICS_SETTINGS, SCHEMA);
