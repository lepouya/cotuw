// Shared faction surface textures applied to loaded GLB building and unit materials.
import {
  Color3,
  PBRMaterial,
  RawTexture,
  Texture,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";

import arcArmorUrl from "./textures/arc-armor.jpg";
import arcClothUrl from "./textures/arc-cloth.jpg";
import arcTrimUrl from "./textures/arc-trim.jpg";
import circleBarkUrl from "./textures/circle-bark.jpg";
import circleCanopyUrl from "./textures/circle-canopy.jpg";
import circleClothUrl from "./textures/circle-cloth.jpg";
import wolfFurUrl from "./textures/wolf-fur.jpg";

import type { AbstractMesh, BaseTexture, Scene } from "@babylonjs/core";

type TextureKey =
  | "arcArmor"
  | "arcCloth"
  | "arcTrim"
  | "circleBark"
  | "circleCanopy"
  | "circleCloth"
  | "wolfFur";

type SurfaceSpec = {
  key: TextureKey;
  /** Replaces albedo with the tinted texture; omit to preserve authored colors. */
  tint?: readonly [number, number, number];
  /** Multiplies a bright neutral grayscale detail map over vertex/owner colors. */
  detailAlbedo?: boolean;
  metallic?: number;
  roughness?: number;
  uvScale: number;
};

type CachedTexture = {
  albedo?: Texture;
  detail?: BaseTexture;
  bump?: BaseTexture;
  ready: Promise<void>;
};

const TEXTURE_DEFS: Record<TextureKey, { url: string; bumpStrength: number }> =
  {
    arcArmor: { url: arcArmorUrl, bumpStrength: 2.4 },
    arcCloth: { url: arcClothUrl, bumpStrength: 2.6 },
    arcTrim: { url: arcTrimUrl, bumpStrength: 1.8 },
    circleBark: { url: circleBarkUrl, bumpStrength: 2.5 },
    circleCanopy: { url: circleCanopyUrl, bumpStrength: 2.0 },
    circleCloth: { url: circleClothUrl, bumpStrength: 2.6 },
    wolfFur: { url: wolfFurUrl, bumpStrength: 2.5 },
  };

const BIRD_PLUMAGE_SURFACE: SurfaceSpec = {
  key: "wolfFur",
  detailAlbedo: true,
  metallic: 0.0,
  roughness: 0.78,
  uvScale: 2.8,
};

const WOLF_FUR_SURFACE: SurfaceSpec = {
  key: "wolfFur",
  detailAlbedo: true,
  metallic: 0.0,
  roughness: 0.88,
  uvScale: 2.2,
};

const EXACT_SURFACES: Readonly<Record<string, SurfaceSpec>> = {
  armor: {
    key: "arcArmor",
    tint: [0.78, 0.88, 0.92],
    metallic: 0.38,
    roughness: 0.54,
    uvScale: 0.8,
  },
  trim: {
    key: "arcTrim",
    tint: [0.92, 0.95, 0.92],
    metallic: 0.25,
    roughness: 0.58,
    uvScale: 0.8,
  },
  equipment: {
    key: "arcArmor",
    tint: [0.42, 0.5, 0.54],
    metallic: 0.45,
    roughness: 0.52,
    uvScale: 0.8,
  },
  hull: {
    key: "arcArmor",
    tint: [0.68, 0.74, 0.68],
    metallic: 0.36,
    roughness: 0.56,
    uvScale: 0.8,
  },
  steel: {
    key: "arcArmor",
    tint: [0.74, 0.84, 0.88],
    metallic: 0.42,
    roughness: 0.5,
    uvScale: 0.8,
  },
  frame: {
    key: "arcArmor",
    tint: [0.42, 0.48, 0.52],
    metallic: 0.44,
    roughness: 0.54,
    uvScale: 0.9,
  },
  bay: {
    key: "arcArmor",
    tint: [0.42, 0.48, 0.52],
    metallic: 0.44,
    roughness: 0.54,
    uvScale: 0.9,
  },
  receiver: {
    key: "arcTrim",
    tint: [0.64, 0.82, 0.86],
    metallic: 0.42,
    roughness: 0.48,
    uvScale: 0.9,
  },
  safety: {
    key: "arcTrim",
    tint: [0.98, 0.72, 0.3],
    metallic: 0.2,
    roughness: 0.56,
    uvScale: 1.0,
  },
  "harvester-steel": {
    key: "arcTrim",
    tint: [0.96, 0.68, 0.28],
    metallic: 0.36,
    roughness: 0.5,
    uvScale: 1.35,
  },
  "harvester-frame": {
    key: "arcArmor",
    tint: [0.58, 0.66, 0.7],
    metallic: 0.42,
    roughness: 0.54,
    uvScale: 1.35,
  },
  "harvester-tracks": {
    key: "arcArmor",
    tint: [0.36, 0.4, 0.44],
    metallic: 0.3,
    roughness: 0.7,
    uvScale: 2.0,
  },
  "rubble-armor": {
    key: "arcArmor",
    tint: [0.7, 0.78, 0.8],
    metallic: 0.34,
    roughness: 0.66,
    uvScale: 0.9,
  },
  "rubble-metal": {
    key: "arcArmor",
    tint: [0.46, 0.52, 0.56],
    metallic: 0.4,
    roughness: 0.64,
    uvScale: 0.9,
  },
  "rubble-concrete": {
    key: "arcTrim",
    tint: [0.58, 0.58, 0.54],
    metallic: 0.08,
    roughness: 0.82,
    uvScale: 1.0,
  },
  "rubble-scorched": {
    key: "arcTrim",
    detailAlbedo: true,
    metallic: 0.12,
    roughness: 0.84,
    uvScale: 1.1,
  },
  owner: {
    key: "arcArmor",
    detailAlbedo: true,
    metallic: 0.26,
    roughness: 0.5,
    uvScale: 1.0,
  },
  "harvester-owner": {
    key: "arcArmor",
    detailAlbedo: true,
    metallic: 0.28,
    roughness: 0.48,
    uvScale: 1.4,
  },
  "ram-owner": {
    key: "circleBark",
    detailAlbedo: true,
    metallic: 0.06,
    roughness: 0.58,
    uvScale: 1.2,
  },
  "scaffold-frame": {
    key: "arcArmor",
    detailAlbedo: true,
    metallic: 0.46,
    roughness: 0.52,
    uvScale: 1.4,
  },
  "scaffold-fittings": {
    key: "arcTrim",
    detailAlbedo: true,
    metallic: 0.42,
    roughness: 0.48,
    uvScale: 1.6,
  },
  "scaffold-safety": {
    key: "arcTrim",
    detailAlbedo: true,
    metallic: 0.18,
    roughness: 0.56,
    uvScale: 1.6,
  },
  "ram-armor": {
    key: "circleBark",
    tint: [0.98, 0.92, 0.76],
    metallic: 0.04,
    roughness: 0.62,
    uvScale: 1.1,
  },
  "ram-bark": {
    key: "circleBark",
    tint: [0.56, 0.42, 0.28],
    metallic: 0.04,
    roughness: 0.74,
    uvScale: 1.2,
  },
  "ram-joints": {
    key: "circleBark",
    tint: [0.42, 0.3, 0.2],
    metallic: 0.04,
    roughness: 0.78,
    uvScale: 1.4,
  },
  "salvage-shell": {
    key: "arcArmor",
    tint: [0.76, 0.82, 0.78],
    metallic: 0.38,
    roughness: 0.56,
    uvScale: 1.4,
  },
  "salvage-frame": {
    key: "arcArmor",
    tint: [0.4, 0.44, 0.48],
    metallic: 0.45,
    roughness: 0.54,
    uvScale: 1.6,
  },
  "materials-bed": {
    key: "arcTrim",
    tint: [0.44, 0.42, 0.38],
    metallic: 0.05,
    roughness: 0.88,
    uvScale: 1.2,
  },
  materials: { key: "arcTrim", uvScale: 2.0 },
  "materials-bright": { key: "arcTrim", uvScale: 2.0 },
  foundation: { key: "arcTrim", uvScale: 1.0 },
  "wolf-coat": WOLF_FUR_SURFACE,
  "wolf-fur": WOLF_FUR_SURFACE,
  "wolf-cream": WOLF_FUR_SURFACE,
  "wolf-dark": WOLF_FUR_SURFACE,
  "cultivation-site-petals": {
    key: "circleCloth",
    detailAlbedo: true,
    metallic: 0.0,
    roughness: 0.56,
    uvScale: 1.4,
  },
  plumage: BIRD_PLUMAGE_SURFACE,
  "flight-feathers": BIRD_PLUMAGE_SURFACE,
};

const SUFFIX_SURFACES: readonly (readonly [string, SurfaceSpec])[] = [
  [
    "wood",
    {
      key: "circleBark",
      tint: [0.96, 0.92, 0.82],
      metallic: 0.04,
      roughness: 0.68,
      uvScale: 0.65,
    },
  ],
  [
    "roots",
    {
      key: "circleBark",
      tint: [0.48, 0.38, 0.26],
      metallic: 0.04,
      roughness: 0.78,
      uvScale: 0.65,
    },
  ],
  [
    "leaves",
    {
      key: "circleCanopy",
      tint: [0.88, 0.98, 0.9],
      metallic: 0.04,
      roughness: 0.66,
      uvScale: 0.65,
    },
  ],
  [
    "foliage",
    {
      key: "circleCanopy",
      tint: [0.88, 0.98, 0.9],
      metallic: 0.04,
      roughness: 0.66,
      uvScale: 1.1,
    },
  ],
  [
    "splinter",
    {
      key: "circleBark",
      detailAlbedo: true,
      metallic: 0.04,
      roughness: 0.78,
      uvScale: 1.0,
    },
  ],
  [
    "wilted",
    {
      key: "circleCanopy",
      detailAlbedo: true,
      metallic: 0.04,
      roughness: 0.76,
      uvScale: 1.0,
    },
  ],
];

// Infantry use vertex/owner colors; bright neutral detail maps preserve hues.
const INFANTRY_SURFACES: Readonly<
  Record<string, Readonly<Record<string, SurfaceSpec>>>
> = {
  arc: {
    armor: {
      key: "arcArmor",
      detailAlbedo: true,
      metallic: 0.38,
      roughness: 0.44,
      uvScale: 1.8,
    },
    body: {
      key: "arcCloth",
      detailAlbedo: true,
      metallic: 0.02,
      roughness: 0.82,
      uvScale: 1.8,
    },
    owner: {
      key: "arcArmor",
      detailAlbedo: true,
      metallic: 0.24,
      roughness: 0.48,
      uvScale: 1.8,
    },
  },
  circle: {
    armor: {
      key: "circleBark",
      detailAlbedo: true,
      metallic: 0.06,
      roughness: 0.5,
      uvScale: 1.7,
    },
    body: {
      key: "circleCloth",
      detailAlbedo: true,
      metallic: 0.0,
      roughness: 0.82,
      uvScale: 1.6,
    },
    owner: {
      key: "circleCloth",
      detailAlbedo: true,
      metallic: 0.04,
      roughness: 0.62,
      uvScale: 1.6,
    },
  },
};

// Scene-scoped textures live outside AssetContainer.textures and are disposed
// when their scene disposes, so unloading one container cannot free shared maps.
const sceneCaches = new WeakMap<Scene, Map<TextureKey, CachedTexture>>();

function matchSurface(materialName: string): SurfaceSpec | undefined {
  const name = materialName.toLowerCase();
  const exact = EXACT_SURFACES[name];
  if (exact) return exact;
  const dash = name.indexOf("-");
  const lastDash = name.lastIndexOf("-");
  if (dash > 0 && lastDash > dash) {
    const faction = name.slice(0, dash);
    const part = name.slice(lastDash + 1);
    const infantry = INFANTRY_SURFACES[faction]?.[part];
    if (infantry) return infantry;
  }
  for (const [suffix, spec] of SUFFIX_SURFACES) {
    if (name === suffix || name.endsWith(`-${suffix}`)) return spec;
  }
  return undefined;
}

/** Projects uniform world-scale box UVs from each vertex's rest position. */
function applyBoxUVs(mesh: AbstractMesh, scale: number) {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
  if (!positions || !normals) return;
  mesh.computeWorldMatrix(true);
  const world = mesh.getWorldMatrix();
  // Inverse-transpose preserves normal direction under non-uniform mesh scales.
  const normalMatrix = world.clone().invert().transpose();
  const uvs = new Float32Array((positions.length / 3) * 2);
  const point = new Vector3();
  const normal = new Vector3();
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
    Vector3.TransformCoordinatesFromFloatsToRef(
      positions[i]!,
      positions[i + 1]!,
      positions[i + 2]!,
      world,
      point,
    );
    Vector3.TransformNormalFromFloatsToRef(
      normals[i]!,
      normals[i + 1]!,
      normals[i + 2]!,
      normalMatrix,
      normal,
    );
    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);
    if (ay >= ax && ay >= az) {
      uvs[j] = point.x * scale;
      uvs[j + 1] = point.z * scale;
    } else if (ax >= az) {
      uvs[j] = point.z * scale;
      uvs[j + 1] = point.y * scale;
    } else {
      uvs[j] = point.x * scale;
      uvs[j + 1] = point.y * scale;
    }
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uvs, true);
}

/** Derives tileable normal and bright neutral detail maps in one canvas pass. */
async function buildSurfaceMaps(
  scene: Scene,
  url: string,
  strength: number,
): Promise<{ bump?: BaseTexture; detail?: BaseTexture }> {
  if (typeof Image === "undefined" || typeof document === "undefined")
    return {};
  const image = new Image();
  image.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
  if (scene.isDisposed) return {};
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return {};
  context.drawImage(image, 0, 0, size, size);
  const source = context.getImageData(0, 0, size, size).data;
  const lumas = new Float32Array(size * size);
  let minLuma = 1;
  let maxLuma = 0;
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const value =
      (source[idx]! * 0.299 +
        source[idx + 1]! * 0.587 +
        source[idx + 2]! * 0.114) /
      255;
    lumas[i] = value;
    if (value < minLuma) minLuma = value;
    if (value > maxLuma) maxLuma = value;
  }
  const luma = (x: number, y: number) =>
    lumas[((y + size) % size) * size + ((x + size) % size)]!;
  const span = Math.max(0.05, maxLuma - minLuma);
  const bumpPixels = new Uint8Array(size * size * 4);
  const detailPixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (luma(x + 1, y) - luma(x - 1, y)) * strength;
      const dy = (luma(x, y + 1) - luma(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      bumpPixels[idx] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      bumpPixels[idx + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      bumpPixels[idx + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      bumpPixels[idx + 3] = 255;
      // Remap luminance to [0.62, 1.0] so surface detail reads clearly without muddying hues.
      const normalized = (lumas[y * size + x]! - minLuma) / span;
      const shade = Math.round((0.62 + normalized * 0.38) * 255);
      detailPixels[idx] = shade;
      detailPixels[idx + 1] = shade;
      detailPixels[idx + 2] = shade;
      detailPixels[idx + 3] = 255;
    }
  }
  const wrap = (texture: BaseTexture) => {
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    return texture;
  };
  return {
    bump: wrap(
      RawTexture.CreateRGBATexture(bumpPixels, size, size, scene, true, false),
    ),
    detail: wrap(
      RawTexture.CreateRGBATexture(
        detailPixels,
        size,
        size,
        scene,
        true,
        false,
      ),
    ),
  };
}

function getCachedTexture(scene: Scene, key: TextureKey): CachedTexture {
  let cache = sceneCaches.get(scene);
  if (!cache) {
    cache = new Map();
    sceneCaches.set(scene, cache);
    scene.onDisposeObservable.addOnce(() => {
      for (const entry of cache!.values()) {
        entry.albedo?.dispose();
        entry.detail?.dispose();
        entry.bump?.dispose();
      }
      cache!.clear();
    });
  }
  const existing = cache.get(key);
  if (existing) return existing;
  const { url, bumpStrength } = TEXTURE_DEFS[key];
  const entry: CachedTexture = {
    ready: buildSurfaceMaps(scene, url, bumpStrength)
      .then(({ bump, detail }) => {
        entry.bump = bump;
        entry.detail = detail;
      })
      .catch(() => {}),
  };
  cache.set(key, entry);
  return entry;
}

/**
 * Applies shared faction albedo and normal textures to loaded GLB building and
 * unit materials. No-ops in headless environments without a DOM canvas.
 */
export function applyModelSurfaceTextures(
  scene: Scene,
  meshes: readonly AbstractMesh[],
): Promise<void> {
  if (typeof document === "undefined" || scene.isDisposed)
    return Promise.resolve();
  const pending: Promise<void>[] = [];
  const configured = new Set<PBRMaterial>();
  for (const mesh of meshes) {
    if (mesh.getTotalVertices() === 0) continue;
    const material = mesh.material;
    if (!(material instanceof PBRMaterial)) continue;
    const spec = matchSurface(material.name);
    if (!spec) continue;
    applyBoxUVs(mesh, spec.uvScale);
    if (configured.has(material)) continue;
    configured.add(material);
    const cached = getCachedTexture(scene, spec.key);
    if (spec.tint) {
      if (!cached.albedo) {
        const albedo = new Texture(
          TEXTURE_DEFS[spec.key].url,
          scene,
          false,
          false,
        );
        albedo.wrapU = Texture.WRAP_ADDRESSMODE;
        albedo.wrapV = Texture.WRAP_ADDRESSMODE;
        cached.albedo = albedo;
      }
      material.albedoTexture = cached.albedo;
      material.albedoColor = Color3.FromArray(spec.tint).toLinearSpace();
    }
    if (spec.metallic !== undefined) material.metallic = spec.metallic;
    if (spec.roughness !== undefined) material.roughness = spec.roughness;
    const applyDerived = () => {
      if (scene.isDisposed) return;
      if (cached.bump) material.bumpTexture = cached.bump;
      if (spec.detailAlbedo && cached.detail)
        material.albedoTexture = cached.detail;
    };
    if (cached.bump || cached.detail) applyDerived();
    else pending.push(cached.ready.then(applyDerived));
  }
  return Promise.all(pending).then(() => {});
}
