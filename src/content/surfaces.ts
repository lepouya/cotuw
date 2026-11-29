// Tiling surface textures that GLB materials opt into by name.
import { isRgb } from "./presentation";
import {
  hasOwn,
  isId,
  isNonnegative,
  isPositive,
  isRecord,
} from "../simulation/validation";

import type { Rgb } from "./presentation";

export type SurfaceTexture = {
  url: string;
  /** Strength of the normal map derived from the image's luminance. */
  relief: number;
};

/** How a bound material takes a texture. */
export type SurfaceFinish = {
  texture: string;
  /** Replaces albedo with the texture in this tint. */
  tint?: Rgb;
  /** Multiplies a bright grayscale detail map over vertex and owner colors. */
  detail?: boolean;
  metallic?: number;
  roughness?: number;
  /** Texture repeats per model unit along box-projected UVs. */
  uvScale: number;
};

export type SurfaceStyle = {
  textures: Readonly<Record<string, SurfaceTexture>>;
  finishes: Readonly<Record<string, SurfaceFinish>>;
};

/** Finish IDs by GLB material name; unbound materials keep their look. */
export type SurfaceBindings = Readonly<Record<string, string>>;

export type ResolvedSurface = SurfaceFinish & SurfaceTexture;

const isUnit = (value: unknown) => isNonnegative(value) && value <= 1;

export function validateSurfaceStyle(
  style: SurfaceStyle,
  invalid: (problem: string) => Error,
): void {
  if (
    !isRecord(style) ||
    !isRecord(style.textures) ||
    !isRecord(style.finishes)
  )
    throw invalid("needs surface textures and finishes");
  for (const [id, texture] of Object.entries(style.textures))
    if (
      !isId(id) ||
      !isRecord(texture) ||
      !isId(texture.url) ||
      !isNonnegative(texture.relief)
    )
      throw invalid(`has invalid surface texture "${id}"`);
  for (const [id, finish] of Object.entries(style.finishes))
    if (
      !isId(id) ||
      !isRecord(finish) ||
      !isId(finish.texture) ||
      !hasOwn(style.textures, finish.texture) ||
      (finish.tint !== undefined && !isRgb(finish.tint)) ||
      (finish.detail !== undefined && typeof finish.detail !== "boolean") ||
      (finish.tint !== undefined && finish.detail) ||
      (finish.metallic !== undefined && !isUnit(finish.metallic)) ||
      (finish.roughness !== undefined && !isUnit(finish.roughness)) ||
      !isPositive(finish.uvScale)
    )
      throw invalid(`has invalid surface finish "${id}"`);
}

/** Throws unless every bound finish exists in the pack's style. */
export function validateSurfaceBindings(
  model: string,
  bindings: SurfaceBindings | undefined,
  style: SurfaceStyle | undefined,
  invalid: (problem: string) => Error,
): void {
  for (const finish of Object.values(bindings ?? {}))
    if (!style || !hasOwn(style.finishes, finish))
      throw invalid(`binds ${model} to unknown surface finish "${finish}"`);
}

/** Each bound material's finish with its texture, ready for a renderer. */
export function resolveSurfaces(
  style: SurfaceStyle | undefined,
  bindings: SurfaceBindings | undefined,
): ReadonlyMap<string, ResolvedSurface> {
  const resolved = new Map<string, ResolvedSurface>();
  if (!style) return resolved;
  for (const [material, id] of Object.entries(bindings ?? {})) {
    const finish = hasOwn(style.finishes, id) ? style.finishes[id] : undefined;
    const texture =
      finish && hasOwn(style.textures, finish.texture)
        ? style.textures[finish.texture]
        : undefined;
    if (finish && texture) resolved.set(material, { ...finish, ...texture });
  }
  return resolved;
}
