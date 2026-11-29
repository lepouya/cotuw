// Tiling surface textures applied to loaded GLB materials that content binds.
import {
  Color3,
  PBRMaterial,
  RawTexture,
  Texture,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";

import type { AbstractMesh, BaseTexture, Scene } from "@babylonjs/core";
import type { ResolvedSurface } from "../content/surfaces";

type CachedTexture = {
  albedo?: Texture;
  detail?: BaseTexture;
  bump?: BaseTexture;
  settled: boolean;
  ready: Promise<void>;
};

const DERIVED_MAP_SIZE = 256;

// Scene-scoped textures live outside AssetContainer.textures and are disposed
// when their scene disposes, so unloading one container cannot free shared maps.
const sceneCaches = new WeakMap<Scene, Map<string, CachedTexture>>();

function wrapTexture<T extends BaseTexture>(texture: T): T {
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  return texture;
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
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  return new Promise((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

function sampleLuminance(image: HTMLImageElement, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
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
  return { lumas, minLuma, maxLuma };
}

function buildBumpPixels(
  lumas: Float32Array,
  size: number,
  strength: number,
): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  const luma = (x: number, y: number) =>
    lumas[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (luma(x + 1, y) - luma(x - 1, y)) * strength;
      const dy = (luma(x, y + 1) - luma(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      pixels[idx] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      pixels[idx + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      pixels[idx + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      pixels[idx + 3] = 255;
    }
  }
  return pixels;
}

function buildDetailPixels(
  lumas: Float32Array,
  minLuma: number,
  maxLuma: number,
): Uint8Array {
  const pixels = new Uint8Array(lumas.length * 4);
  const span = Math.max(0.05, maxLuma - minLuma);
  // Remap luminance to [0.62, 1.0] so surface detail reads clearly without muddying hues.
  for (let i = 0; i < lumas.length; i++) {
    const shade = Math.round(
      (0.62 + ((lumas[i]! - minLuma) / span) * 0.38) * 255,
    );
    const idx = i * 4;
    pixels[idx] = shade;
    pixels[idx + 1] = shade;
    pixels[idx + 2] = shade;
    pixels[idx + 3] = 255;
  }
  return pixels;
}

function createTiledRawTexture(
  pixels: Uint8Array,
  size: number,
  scene: Scene,
): BaseTexture {
  return wrapTexture(
    RawTexture.CreateRGBATexture(pixels, size, size, scene, true, false),
  );
}

/** Derives tileable normal and bright neutral detail maps in one canvas pass. */
async function buildSurfaceMaps(
  scene: Scene,
  url: string,
  strength: number,
): Promise<{ bump?: BaseTexture; detail?: BaseTexture }> {
  if (typeof Image === "undefined" || typeof document === "undefined")
    return {};
  const image = await loadImage(url);
  if (scene.isDisposed) return {};
  const sampled = sampleLuminance(image, DERIVED_MAP_SIZE);
  if (!sampled) return {};
  const { lumas, minLuma, maxLuma } = sampled;
  return {
    bump:
      strength > 0
        ? createTiledRawTexture(
            buildBumpPixels(lumas, DERIVED_MAP_SIZE, strength),
            DERIVED_MAP_SIZE,
            scene,
          )
        : undefined,
    detail: createTiledRawTexture(
      buildDetailPixels(lumas, minLuma, maxLuma),
      DERIVED_MAP_SIZE,
      scene,
    ),
  };
}

function getCachedTexture(
  scene: Scene,
  { url, relief }: ResolvedSurface,
): CachedTexture {
  let cache = sceneCaches.get(scene);
  if (!cache) {
    const created = new Map<string, CachedTexture>();
    cache = created;
    sceneCaches.set(scene, created);
    scene.onDisposeObservable.addOnce(() => {
      for (const entry of created.values()) {
        entry.albedo?.dispose();
        entry.detail?.dispose();
        entry.bump?.dispose();
      }
      created.clear();
    });
  }
  const key = `${url}#${relief}`;
  const existing = cache.get(key);
  if (existing) return existing;
  const entry: CachedTexture = {
    settled: false,
    ready: buildSurfaceMaps(scene, url, relief)
      .then(({ bump, detail }) => {
        entry.bump = bump;
        entry.detail = detail;
      })
      // Missing maps leave the authored look; the model still loads.
      .catch((error) => console.warn(`Surface maps failed for ${url}.`, error))
      .finally(() => {
        entry.settled = true;
      }),
  };
  cache.set(key, entry);
  return entry;
}

/**
 * Applies bound surface textures to loaded GLB materials by name. No-ops in
 * headless environments without a DOM canvas.
 */
export function applyModelSurfaces(
  scene: Scene,
  meshes: readonly AbstractMesh[],
  surfaces: ReadonlyMap<string, ResolvedSurface>,
): Promise<void> {
  if (!surfaces.size || typeof document === "undefined" || scene.isDisposed)
    return Promise.resolve();
  const pending: Promise<void>[] = [];
  const configured = new Set<PBRMaterial>();
  for (const mesh of meshes) {
    if (mesh.getTotalVertices() === 0) continue;
    const material = mesh.material;
    if (!(material instanceof PBRMaterial)) continue;
    const surface = surfaces.get(material.name);
    if (!surface) continue;
    applyBoxUVs(mesh, surface.uvScale);
    if (configured.has(material)) continue;
    configured.add(material);
    const cached = getCachedTexture(scene, surface);
    if (surface.tint) {
      cached.albedo ??= wrapTexture(
        new Texture(surface.url, scene, false, false),
      );
      material.albedoTexture = cached.albedo;
      material.albedoColor = Color3.FromArray(surface.tint).toLinearSpace();
    }
    if (surface.metallic !== undefined) material.metallic = surface.metallic;
    if (surface.roughness !== undefined) material.roughness = surface.roughness;
    const applyDerived = () => {
      if (scene.isDisposed) return;
      if (cached.bump) material.bumpTexture = cached.bump;
      if (surface.detail && cached.detail)
        material.albedoTexture = cached.detail;
    };
    if (cached.settled) applyDerived();
    else pending.push(cached.ready.then(applyDerived));
  }
  return Promise.all(pending).then(() => {});
}
