import { describe, expect, it } from "vitest";

import {
  createGraphicsPreferences,
  DEFAULT_GRAPHICS_SETTINGS,
  hardwareScalingLevel,
  readGraphicsSettings,
} from "../src/ui/graphics-preferences";

describe("graphics preferences", () => {
  it("falls back to defaults on invalid or missing storage", () => {
    expect(readGraphicsSettings(null)).toEqual(DEFAULT_GRAPHICS_SETTINGS);
    expect(readGraphicsSettings("not json")).toEqual(DEFAULT_GRAPHICS_SETTINGS);
    expect(readGraphicsSettings('{"renderScale":"constructor"}')).toEqual(
      DEFAULT_GRAPHICS_SETTINGS,
    );
    expect(
      readGraphicsSettings(
        JSON.stringify({
          renderScale: "ultra",
          contactShadows: "yes",
          ambientWildlife: false,
        }),
      ),
    ).toEqual({
      ...DEFAULT_GRAPHICS_SETTINGS,
      ambientWildlife: false,
    });
  });

  it("computes hardware scaling levels for each render scale", () => {
    expect(hardwareScalingLevel("high", 2)).toBe(0.5);
    expect(hardwareScalingLevel("high", 3)).toBe(0.5);
    expect(hardwareScalingLevel("medium", 2)).toBe(1);
    expect(hardwareScalingLevel("low", 2)).toBeCloseTo(1 / 0.75);
  });

  it("updates, notifies, persists, and resets settings", () => {
    const persisted: unknown[] = [];
    const observed: unknown[] = [];
    const prefs = createGraphicsPreferences(DEFAULT_GRAPHICS_SETTINGS, (next) =>
      persisted.push(next),
    );
    const stop = prefs.onChange((next) => observed.push(next));

    prefs.update({ renderScale: "low", contactShadows: false });
    expect(prefs.settings()).toEqual({
      ...DEFAULT_GRAPHICS_SETTINGS,
      renderScale: "low",
      contactShadows: false,
    });
    expect(persisted).toHaveLength(1);
    expect(observed).toHaveLength(1);

    // Identical updates do not persist or notify again.
    prefs.update({ renderScale: "low" });
    expect(persisted).toHaveLength(1);
    expect(observed).toHaveLength(1);

    prefs.reset();
    expect(prefs.settings()).toEqual(DEFAULT_GRAPHICS_SETTINGS);
    expect(observed).toHaveLength(2);
    prefs.reset();
    expect(observed).toHaveLength(2);
    stop();
    prefs.update({ ambientWildlife: false });
    expect(observed).toHaveLength(2);
  });
});
