import { expect, test } from "vitest";

import { testScene } from "./helpers/scene";
import { TerrainMap } from "../src/map";
import { createTilePlacedActor } from "../src/simulation/placement";
import { createTilePlacedActorViewRegistry } from "../src/render/tile-placed-actor-view";
import { createCommandCenterDetails } from "../src/render/command-center";

import type { ActorDefinition } from "../src/simulation/actor";

const definition: ActorDefinition = {
  id: "corner",
  behaviorId: "idle",
  footprint: {
    layer: "surface",
    occupiedTiles: [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 0, z: 1 },
    ],
    blocksMovement: true,
  },
  placement: { terrainTypeIds: ["plain"], maxSlope: 1 },
};

const placed = (
  map: TerrainMap,
  actorId: string,
  x: number,
  z: number,
  quarterTurns?: number,
) =>
  createTilePlacedActor(
    map,
    definition,
    { actorId, origin: { x, z }, quarterTurns },
    "player",
  );

test("failed building cleanup releases the remaining views and materials once", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 8, height: 8, tileSize: 1 });
  const fault = new Error("building cleanup failed");
  let released = 0;
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([
      [
        definition.id,
        {
          height: 1,
          color: [0.2, 0.4, 0.6],
          createDetails: () => ({
            update: () => {},
            dispose: () => {
              released++;
              throw fault;
            },
          }),
        },
      ],
    ]),
  );
  views.update([1, 4].map((x) => placed(map, `building-${x}`, x, 2)));
  views.setSelectedActor("building-1");
  const roots = scene.transformNodes.filter(({ name }) =>
    name.startsWith("tile-placed-actor-"),
  );
  const materials = scene.materials.filter(({ name }) =>
    name.startsWith("tile-placed-actor-"),
  );
  expect(materials.length).toBeGreaterThan(0);
  expect(() => views.dispose()).toThrow(fault);
  expect(released).toBe(2);
  expect(roots.every((root) => root.isDisposed())).toBe(true);
  expect(
    materials.every((material) => !scene.materials.includes(material)),
  ).toBe(true);
  expect(scene.getMeshByName("building-selection-outline")).toBeNull();
  expect(() => views.dispose()).not.toThrow();
  expect(released).toBe(2);
});

test("a failed detail setup releases partial geometry and owns its materials", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 8, height: 8, tileSize: 1 });
  const fault = new Error("material setup failed");
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([
      [
        definition.id,
        {
          height: 1,
          color: [0.2, 0.4, 0.6],
          createDetails: (_root, _placement, shared) => {
            shared("broken", () => {
              throw fault;
            });
            throw new Error("unreachable");
          },
        },
      ],
    ]),
  );
  const update = () => views.update([placed(map, "building", 2, 2)]);
  expect(update).toThrow(fault);
  expect(update).toThrow(fault);
  expect(
    scene.materials.filter(({ name }) => name.endsWith("-broken")),
  ).toEqual([]);
  expect(
    scene.getTransformNodeByName("tile-placed-actor-building-root"),
  ).toBeNull();
  expect(
    scene.meshes.filter(({ name }) =>
      name.startsWith("tile-placed-actor-building-"),
    ),
  ).toEqual([]);
  views.dispose();
  expect(
    scene.materials.filter(({ name }) => name.startsWith("tile-placed-actor-")),
  ).toEqual([]);
});

test("draws irregular rotated footprints on slopes at small tile sizes", () => {
  const scene = testScene();
  const map = new TerrainMap({
    width: 6,
    height: 6,
    tileSize: 0.05,
    createHeight: (x) => x * 0.01,
  });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([["corner", { height: 0.1, color: [0.2, 0.4, 0.6] }]]),
  );
  const actor = placed(map, "object", 3, 3, 1);
  views.update([actor]);
  const root = scene.getTransformNodeByName("tile-placed-actor-object-root")!;
  const columns = root.getChildMeshes();
  expect(columns.map(({ name }) => name).sort()).toEqual([
    "tile-placed-actor-object-tile-3-2",
    "tile-placed-actor-object-tile-3-3",
    "tile-placed-actor-object-tile-4-3",
  ]);
  for (const column of columns) {
    column.computeWorldMatrix(true);
    const bounds = column.getBoundingInfo().boundingBox;
    expect(bounds.maximumWorld.x - bounds.minimumWorld.x).toBeGreaterThan(0);
    expect(bounds.maximumWorld.x - bounds.minimumWorld.x).toBeLessThanOrEqual(
      map.tileSize + 1e-8,
    );
    expect(bounds.maximumWorld.z - bounds.minimumWorld.z).toBeGreaterThan(0);
    expect(bounds.maximumWorld.y).toBeCloseTo(0.15);
  }
  views.update([actor]);
  expect(scene.getTransformNodeByName(root.name)).toBe(root);
  views.update([]);
  expect(root.isDisposed()).toBe(true);
  expect(columns.every((column) => column.isDisposed())).toBe(true);
  views.dispose();
});

test("rebuilds a view when a restored placement changes under the same ID", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 6, height: 6, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map(),
  );
  views.update([placed(map, "object", 1, 1)]);
  const old = scene.getTransformNodeByName("tile-placed-actor-object-root")!;
  const oldMesh = old.getChildMeshes()[0]!;
  views.update([placed(map, "object", 3, 3, 1)]);
  expect(old.isDisposed()).toBe(true);
  expect(views.actorIdForMesh(oldMesh)).toBeUndefined();
  expect(
    scene.getMeshByName("tile-placed-actor-object-tile-4-3"),
  ).not.toBeNull();
  views.dispose();
});

test("refreshes affected buildings and selection after a terrain edit", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 8, height: 8, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map(),
  );
  const actors = [placed(map, "near", 1, 1), placed(map, "far", 5, 5)];
  views.update(actors);
  views.setSelectedActor("near");
  const near = scene.getTransformNodeByName("tile-placed-actor-near-root")!;
  const far = scene.getTransformNodeByName("tile-placed-actor-far-root")!;
  const selection = scene.getMeshByName("building-selection-outline")!;
  map.setHeight(1, 1, 0.5);
  // Placed actor membership has not changed, so only animation is called.
  views.animate(0);
  expect(near.isDisposed()).toBe(true);
  expect(selection.isDisposed()).toBe(true);
  expect(scene.getTransformNodeByName(far.name)).toBe(far);
  expect(far.isDisposed()).toBe(false);
  const column = scene.getMeshByName("tile-placed-actor-near-tile-1-1")!;
  column.computeWorldMatrix(true);
  expect(column.getBoundingInfo().boundingBox.maximumWorld.y).toBeCloseTo(2);
  views.dispose();
});

test("rebuilds an unchanged placement when restored terrain changes", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 6, height: 6, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([[definition.id, { height: 1, color: [0.2, 0.4, 0.6] }]]),
  );
  const actor = placed(map, "object", 1, 1);
  views.update([actor]);
  const old = scene.getTransformNodeByName("tile-placed-actor-object-root")!;
  const material = old.getChildMeshes()[0]!.material;
  const state = map.terrainState();
  state.heights.fill(5);
  map.restoreTerrainState(state);
  views.update([actor]);
  const root = scene.getTransformNodeByName(old.name)!;
  expect(old.isDisposed()).toBe(true);
  expect(root).not.toBe(old);
  for (const column of root.getChildMeshes()) {
    column.computeWorldMatrix(true);
    const bounds = column.getBoundingInfo().boundingBox;
    expect(bounds.minimumWorld.y).toBeCloseTo(5);
    expect(bounds.maximumWorld.y).toBeCloseTo(6);
    expect(column.material).toBe(material);
  }
  views.update([actor]);
  expect(scene.getTransformNodeByName(root.name)).toBe(root);
  views.dispose();
});

test("shares one material per definition until disposal", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 6, height: 6, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([[definition.id, { height: 1, color: [0.2, 0.4, 0.6] }]]),
  );
  views.update([placed(map, "first", 0, 0), placed(map, "second", 3, 3)]);
  const shared = scene.getMeshByName(
    "tile-placed-actor-first-tile-0-0",
  )!.material;
  expect(
    scene.getMeshByName("tile-placed-actor-second-tile-3-3")!.material,
  ).toBe(shared);
  views.update([]);
  expect(scene.materials).toContain(shared);
  views.dispose();
  expect(scene.materials).not.toContain(shared);
});

test("picks articulated buildings and animates without changing actor state", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 6, height: 6, tileSize: 0.5 });
  const square: ActorDefinition = {
    ...definition,
    footprint: {
      ...definition.footprint!,
      occupiedTiles: [
        { x: 0, z: 0 },
        { x: 1, z: 0 },
        { x: 0, z: 1 },
        { x: 1, z: 1 },
      ],
    },
  };
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [square],
    new Map([
      [
        square.id,
        {
          height: 0.15,
          color: [0.2, 0.4, 0.6],
          createDetails: createCommandCenterDetails,
        },
      ],
    ]),
  );
  const actor = createTilePlacedActor(
    map,
    square,
    {
      actorId: "command-center",
      origin: { x: 3, z: 3 },
      quarterTurns: 1,
    },
    "player",
  );
  const before = structuredClone(actor);
  views.update([actor]);
  const root = scene.getTransformNodeByName(
    "tile-placed-actor-command-center-root",
  )!;
  const assembly = scene.getTransformNodeByName(`${root.name}-assembly`)!;
  expect(assembly.scaling.x).toBe(0.5);
  expect(assembly.rotation.y).toBe(Math.PI / 2);
  for (const mesh of root.getChildMeshes()) {
    expect(views.actorIdForMesh(mesh)).toBe(actor.id);
    mesh.computeWorldMatrix(true);
    const bounds = mesh.getBoundingInfo().boundingBox;
    expect(bounds.minimumWorld.x).toBeGreaterThanOrEqual(0);
    expect(bounds.maximumWorld.x).toBeLessThanOrEqual(1);
    expect(bounds.minimumWorld.z).toBeGreaterThanOrEqual(-0.5);
    expect(bounds.maximumWorld.z).toBeLessThanOrEqual(0.5);
  }
  const radar = scene.getTransformNodeByName(`${root.name}-radar`)!;
  views.animate(2);
  expect(radar.rotation.y).toBeCloseTo(0.9);
  expect(actor).toEqual(before);
  views.setSelectedActor(actor.id);
  expect(scene.getMeshByName("building-selection-outline")).not.toBeNull();
  const materials = scene.materials.length;
  views.update([]);
  expect(radar.isDisposed()).toBe(true);
  expect(scene.getMeshByName("building-selection-outline")).toBeNull();
  expect(scene.materials.length).toBeLessThan(materials);
  views.dispose();
});

test("preview models tolerate map edges and keep placed materials opaque", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 6, height: 6, tileSize: 1 });
  const appearances = new Map([
    [
      definition.id,
      {
        height: 0.3,
        color: [0.2, 0.4, 0.6] as [number, number, number],
        createDetails: createCommandCenterDetails,
      },
    ],
  ]);
  const placedViews = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    appearances,
  );
  const preview = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    appearances,
    { preview: true },
  );
  placedViews.update([placed(map, "placed", 2, 2)]);
  preview.update([placed(map, "preview", 0, 0, 1)]);
  const root = scene.getTransformNodeByName("tile-placed-actor-preview-root")!;
  for (const mesh of root.getChildMeshes()) {
    expect(mesh.visibility).toBe(0.42);
    expect(mesh.isPickable).toBe(false);
    expect(preview.actorIdForMesh(mesh)).toBeUndefined();
    mesh.computeWorldMatrix(true);
    expect(
      mesh
        .getBoundingInfo()
        .boundingBox.minimumWorld.asArray()
        .every(Number.isFinite),
    ).toBe(true);
  }
  preview.dispose();
  expect(root.isDisposed()).toBe(true);
  const building = scene.getTransformNodeByName(
    "tile-placed-actor-placed-root",
  )!;
  expect(building.isDisposed()).toBe(false);
  for (const mesh of building.getChildMeshes()) expect(mesh.visibility).toBe(1);
  placedViews.dispose();
});

test("details share materials per definition until disposal", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 8, height: 8, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([
      [
        definition.id,
        {
          height: 0.3,
          color: [0.2, 0.4, 0.6] as [number, number, number],
          createDetails: createCommandCenterDetails,
        },
      ],
    ]),
  );
  views.update([placed(map, "first", 1, 2)]);
  const materials = scene.materials.length;
  views.update([placed(map, "first", 1, 2), placed(map, "second", 4, 2)]);
  expect(scene.materials.length).toBe(materials);
  const canopy = (actorId: string) =>
    scene.getMeshByName(`tile-placed-actor-${actorId}-root-entry-canopy`)!
      .material;
  expect(canopy("second")).toBe(canopy("first"));
  const shared = canopy("first")!;
  views.update([]);
  expect(scene.materials).toContain(shared);
  views.dispose();
  expect(scene.materials).not.toContain(shared);
});

test("offline buildings dim locally, stop machinery, and restore shared materials", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 8, height: 8, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map([
      [
        definition.id,
        {
          height: 0.3,
          color: [0.2, 0.4, 0.6],
          createDetails: createCommandCenterDetails,
        },
      ],
    ]),
  );
  const actors = [1, 4].map((x, i) => placed(map, `building-${i}`, x, 2));
  views.update(actors);
  const materialCount = scene.materials.length;
  views.update(actors, new Set(["building-0"]));
  const offline = scene.getMeshByName(
    "tile-placed-actor-building-0-root-front-window-0",
  )!;
  const live = scene.getMeshByName(
    "tile-placed-actor-building-1-root-front-window-0",
  )!;
  expect(offline.material).not.toBe(live.material);
  expect(
    scene.getMeshByName("tile-placed-actor-building-0-root-offline"),
  ).not.toBeNull();
  views.animate(3);
  expect(
    scene.getTransformNodeByName("tile-placed-actor-building-0-root-radar")!
      .rotation.y,
  ).toBe(0);
  expect(
    scene.getTransformNodeByName("tile-placed-actor-building-1-root-radar")!
      .rotation.y,
  ).toBeGreaterThan(0);
  views.update(actors, new Set());
  expect(
    scene.getMeshByName("tile-placed-actor-building-0-root-offline"),
  ).toBeNull();
  expect(scene.materials.length).toBe(materialCount);
  expect(scene.getMeshByName(offline.name)!.material).toBe(live.material);
  views.dispose();
});

test("repair badges follow jobs without rebuilding buildings and release their views", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 8, height: 8, tileSize: 1 });
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [definition],
    new Map(),
  );
  const actor = placed(map, "repairing", 2, 2);
  const name = `repair-badge-${actor.id}`;
  views.update([actor]);
  const building = scene.getTransformNodeByName(
    `tile-placed-actor-${actor.id}-root`,
  );
  expect(scene.getTransformNodeByName(name)).toBeNull();

  actor.repair = {
    missingHealth: 10,
    completedSteps: 0,
    paidCost: 0,
    priority: 1,
    queuedTick: 0,
    active: true,
  };
  views.update([actor]);
  const badge = scene.getTransformNodeByName(name)!;
  const wrench = scene.getMeshByName(`${name}-wrench`)!;
  const activeMaterial = wrench.material;
  expect(badge.parent).toBe(building);
  expect(badge.getChildMeshes().every((mesh) => !mesh.isPickable)).toBe(true);
  expect(scene.getMeshByName(`${name}-pause-1`)!.isEnabled()).toBe(false);

  actor.repair.active = false;
  views.update([actor]);
  expect(wrench.material).not.toBe(activeMaterial);
  expect(scene.getMeshByName(`${name}-pause-1`)!.isEnabled()).toBe(true);
  expect(
    scene.getTransformNodeByName(`tile-placed-actor-${actor.id}-root`),
  ).toBe(building);

  delete actor.repair;
  views.update([actor]);
  expect(badge.isDisposed()).toBe(true);
  expect(scene.getTransformNodeByName(name)).toBeNull();
  views.update([{ ...actor, repair: { active: true } }]);
  const restored = scene.getTransformNodeByName(name)!;
  views.update([]);
  expect(restored.isDisposed()).toBe(true);
  views.dispose();
  expect(scene.materials).not.toContain(activeMaterial);
});

test("previewing a production building overhanging the map border does not throw", () => {
  const scene = testScene();
  const map = new TerrainMap({ width: 6, height: 6, tileSize: 1 });
  const producer: ActorDefinition = {
    ...definition,
    id: "preview-refinery",
    production: { unitDefinitionIds: ["worker"] },
  };
  const views = createTilePlacedActorViewRegistry(
    scene,
    map,
    [producer],
    new Map([[producer.id, { height: 1, color: [0.3, 0.5, 0.7] }]]),
    { preview: true },
  );
  // Origin on the far edge puts part of the multi-tile footprint outside [0, 6).
  const offMap = createTilePlacedActor(
    map,
    producer,
    { actorId: "building-preview", origin: { x: 5, z: 5 }, quarterTurns: 0 },
    "player",
  );
  expect(() => views.update([offMap])).not.toThrow();
  expect(
    scene.getMeshByName("tile-placed-actor-building-preview-root-exit-arrow"),
  ).not.toBeNull();
  const inBounds = createTilePlacedActor(
    map,
    producer,
    { actorId: "building-preview", origin: { x: 2, z: 2 }, quarterTurns: 0 },
    "player",
  );
  expect(() => views.update([inBounds])).not.toThrow();
  views.dispose();
});
