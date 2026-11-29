import fs from "node:fs";
import { expect, test } from "vitest";

import { BASE_CONTENT } from "./helpers/content";
import { packModels } from "../src/content/content-pack";
import { resolveSurfaces } from "../src/content/surfaces";

/** Material names stored in a committed GLB's JSON chunk. */
function glbMaterials(url: string): string[] {
  const bytes = fs.readFileSync(`public/${url}`);
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + length).toString());
  return (json.materials ?? []).map(({ name }: { name: string }) => name);
}

// Bindings name generated materials, so a generator rename must update them.
test("surface bindings name materials their GLB contains", () => {
  for (const { url, surfaces } of packModels(BASE_CONTENT)) {
    const materials = glbMaterials(url);
    for (const material of Object.keys(surfaces ?? {}))
      expect(materials, `${url} ${material}`).toContain(material);
  }
});

test("every non-effect GLB binds a surface", () => {
  const untextured = packModels(BASE_CONTENT)
    .filter(({ surfaces }) => !Object.keys(surfaces ?? {}).length)
    .map(({ url }) => url.slice(url.lastIndexOf("/") + 1));
  expect(untextured.sort()).toEqual([
    "bite.glb",
    "bolt.glb",
    "fire.glb",
    "fragment.glb",
    "leaf.glb",
    "leak.glb",
    "regeneration.glb",
    "rocket-impact.glb",
    "rocket.glb",
    "smoke.glb",
    "tracer.glb",
    "wound.glb",
  ]);
});

test("every base-pack surface texture and finish is used", () => {
  const surfaces = BASE_CONTENT.surfaces!;
  const usedFinishes = new Set(
    packModels(BASE_CONTENT).flatMap(({ surfaces }) =>
      Object.values(surfaces ?? {}),
    ),
  );
  const usedTextures = new Set(
    [...usedFinishes].map((finish) => surfaces.finishes[finish]!.texture),
  );
  expect(Object.keys(surfaces.finishes).sort()).toEqual(
    [...usedFinishes].sort(),
  );
  expect(Object.keys(surfaces.textures).sort()).toEqual(
    [...usedTextures].sort(),
  );
});

test("resolveSurfaces merges bound finishes and ignores unknown or prototype keys", () => {
  const style = {
    textures: { steel: { url: "assets/textures/arc-armor.jpg", relief: 2 } },
    finishes: { hull: { texture: "steel", uvScale: 1, detail: true } },
  };
  const resolved = resolveSurfaces(style, {
    hull: "hull",
    missing: "unknown",
    proto: "toString",
  });
  expect([...resolved.entries()]).toEqual([
    [
      "hull",
      {
        texture: "steel",
        url: "assets/textures/arc-armor.jpg",
        relief: 2,
        uvScale: 1,
        detail: true,
      },
    ],
  ]);
  expect(resolveSurfaces(undefined, { hull: "hull" }).size).toBe(0);
});
