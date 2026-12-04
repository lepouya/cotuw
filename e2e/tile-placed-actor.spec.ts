import { expect, test } from "./fixtures";
import { placeBuilding, terrainPoint } from "./page-helpers";
import { forEachProfile, PHONE_PROFILE } from "./profiles";
import { WEBKIT } from "./tags";

import type { ArcRotateCamera } from "@babylonjs/core";
import type { Page } from "@playwright/test";

async function ready(page: Page) {
  await page.goto("/?level=sandbox");
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-models-ready",
    "true",
    { timeout: 15_000 },
  );
}

async function buildingPreview(page: Page) {
  return page.evaluate(async () => {
    const { gameScene } = await import("/e2e/harness.ts");
    const scene = gameScene();
    const root = scene.getTransformNodeByName(
      "tile-placed-actor-building-preview-root",
    );
    if (!root) return null;
    const assembly = scene.getTransformNodeByName(`${root.name}-model`)!;
    const canopy = root
      .getChildMeshes()
      .find((mesh) => mesh.name.endsWith("-entry-canopy"))!;
    canopy.computeWorldMatrix(true);
    return {
      facing: assembly.rotation.y,
      transparent: root
        .getChildMeshes()
        .filter((mesh) => mesh.getTotalVertices() > 0)
        .every((mesh) => {
          if (mesh.visibility !== 0.42)
            throw new Error(`${mesh.name}: visibility ${mesh.visibility}`);
          return true;
        }),
      pickable: root.getChildMeshes().some((mesh) => mesh.isPickable),
      entranceOffset: canopy
        .getAbsolutePosition()
        .subtract(assembly.getAbsolutePosition())
        .asArray(),
    };
  });
}

test("previews, rotates, places, selects, and removes a Command Center", async ({
  page,
}) => {
  await ready(page);
  const canvas = page.locator("#game-canvas");
  await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "0");
  await page.locator("#build-command-center").click();
  const point = await terrainPoint(page, 56, 40);
  await page.mouse.move(point.x, point.y);
  await expect(canvas).toHaveAttribute("data-placement-status", "valid");
  await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "0");
  expect(await buildingPreview(page)).toMatchObject({
    facing: Math.PI,
    transparent: true,
    pickable: false,
  });
  expect((await buildingPreview(page))!.entranceOffset[2]).toBeCloseTo(-0.665);
  await page.locator("#rotate-building").click();
  await expect(canvas).toHaveAttribute("data-placement-rotation", "3");
  expect(await buildingPreview(page)).toMatchObject({
    facing: (3 * Math.PI) / 2,
    transparent: true,
    pickable: false,
  });
  expect((await buildingPreview(page))!.entranceOffset[0]).toBeCloseTo(-0.665);
  await page.mouse.click(point.x, point.y);
  await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "1");
  await expect(canvas).toHaveAttribute("data-placement-active", "false");
  expect(await buildingPreview(page)).toBeNull();
  await expect(canvas).toHaveAttribute(
    "data-selected-actor",
    "arc-command-center-prototype-1",
  );
  await expect(page.locator("#selection-details")).toHaveText(
    "Command Center · 2 × 2 · 270°",
  );
  expect(
    await page.evaluate(async () => {
      const { gameScene } = await import("/e2e/harness.ts");
      const scene = gameScene();
      const root = scene.getTransformNodeByName(
        "tile-placed-actor-arc-command-center-prototype-1-root",
      )!;
      const assembly = scene.getTransformNodeByName(`${root.name}-model`)!;
      return {
        tiles: root
          .getChildMeshes()
          .filter(
            (mesh) =>
              mesh.name.includes("-tile-") && mesh.getTotalVertices() > 0,
          ).length,
        detailCount: root.getChildMeshes().length,
        facing: assembly.rotation.y,
        selected: !!scene.getMeshByName("building-selection-outline"),
        preview: !!scene.getMeshByName("building-placement-outline"),
      };
    }),
  ).toMatchObject({
    tiles: 4,
    facing: (3 * Math.PI) / 2,
    selected: true,
    preview: false,
  });
  await page.locator("#remove-building").click();
  await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "0");
  await expect(canvas).toHaveAttribute("data-selected-actor", "");
  await expect(page.locator("#remove-building")).toBeDisabled();
});

test("rejects occupied terrain and units without changing the world, and cancels cleanly", async ({
  page,
}) => {
  await ready(page);
  const canvas = page.locator("#game-canvas");
  await placeBuilding(page, "build-command-center", 50, 40);
  await placeBuilding(page, "build-barracks", 46, 40);
  await page.locator("#tab-units").click();
  await page.locator("#train-trooper").click();
  await expect(page.locator("#unit-roster button")).toHaveCount(1);
  await page.locator("#tab-buildings").click();
  await page.locator("#build-command-center").click();
  const occupied = await terrainPoint(page, 50, 40);
  await page.mouse.move(occupied.x, occupied.y);
  await expect(canvas).toHaveAttribute(
    "data-placement-status",
    "occupancy-conflict",
  );
  await expect(page.locator("#confirm-building")).toBeDisabled();
  await page.mouse.click(occupied.x, occupied.y);
  await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "2");
  const unitTile = await page.evaluate(async () => {
    const { gameScene, prototypeTerrainMap } = await import("/e2e/harness.ts");
    const point = gameScene()
      .getTransformNodeByName("actor-trained-unit-1-root")!
      .getAbsolutePosition();
    return prototypeTerrainMap().tileAtWorldPosition(point.x, point.z);
  });
  const unit = await terrainPoint(page, unitTile.x, unitTile.z);
  await page.mouse.move(unit.x, unit.y);
  await expect(canvas).toHaveAttribute(
    "data-placement-status",
    "actor-conflict",
  );
  await page.mouse.click(unit.x, unit.y);
  await expect(canvas).toHaveAttribute("data-selected-actor", "");
  await page.keyboard.press("Escape");
  await expect(canvas).toHaveAttribute("data-placement-active", "false");
  await expect(page.locator("#build-command-center")).toBeEnabled();
  expect(await buildingPreview(page)).toBeNull();
  expect(
    await page.evaluate(async () => {
      const { gameScene } = await import("/e2e/harness.ts");
      return !!gameScene().getMeshByName("building-placement-outline");
    }),
  ).toBe(false);
});

test("selects a constructed building and freezes idle equipment when disabled", async ({
  page,
}) => {
  await ready(page);
  await placeBuilding(page, "build-command-center", 50, 40);

  const point = await page.evaluate(async () => {
    const { EngineStore, projectToCanvas } = await import("/e2e/harness.ts");
    const engine = EngineStore.Instances[0];
    const scene = engine.scenes[0];
    const mesh = scene
      .getTransformNodeByName(
        "tile-placed-actor-arc-command-center-prototype-1-root",
      )!
      .getChildMeshes()
      .find(({ name }) => name.endsWith("-command-cabin"))!;
    mesh.computeWorldMatrix(true);
    const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas")!;
    return projectToCanvas(scene, canvas, mesh.getAbsolutePosition());
  });
  await page.mouse.click(point.x, point.y);
  await page.mouse.click(point.x, point.y);
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-selected-actor",
    "arc-command-center-prototype-1",
  );
  await page.locator("#tab-buildings").click();
  await page.locator("#tab-goals").click();
  await page.locator("#open-menu").click();
  await page.locator("#open-options").click();
  const scale = page.locator("#graphics-render-scale");
  const graphicsAnimations = page.locator("#graphics-building-animations");
  await graphicsAnimations.uncheck();
  await scale.selectOption("medium");
  await page.evaluate(() => {
    // Simulate moving the window to a higher-density display.
    Object.defineProperty(window, "devicePixelRatio", { value: 2 });
    window.dispatchEvent(new Event("resize"));
  });
  const hardwareScaling = () =>
    page.evaluate(async () => {
      const { gameScene } = await import("/e2e/harness.ts");
      return gameScene().getEngine().getHardwareScalingLevel();
    });
  await expect.poll(hardwareScaling).toBe(1);
  await scale.selectOption("high");
  await expect.poll(hardwareScaling).toBe(0.5);
  await page.locator("#cancel-options").click();
  await page.locator("#resume-mission").click();
  await expect(page.locator("#animate-building")).not.toBeChecked();
  const angle = () =>
    page.evaluate(async () => {
      const { gameScene } = await import("/e2e/harness.ts");
      return gameScene()
        .getTransformNodeByName(
          "tile-placed-actor-arc-command-center-prototype-1-root",
        )!
        .getChildTransformNodes()
        .find((node) => node.name.endsWith("-radar"))!
        .rotationQuaternion!.asArray();
    });
  const frozen = await angle();
  await page.waitForTimeout(150);
  expect(await angle()).toEqual(frozen);
  await page.locator("#animate-building").check();
  await expect.poll(angle).not.toEqual(frozen);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#animate-building")).toBeDisabled();
  await page.waitForTimeout(100);
  const reduced = await angle();
  await page.waitForTimeout(150);
  expect(await angle()).toEqual(reduced);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("#animate-building")).toBeEnabled();
  await expect.poll(angle).not.toEqual(reduced);
  await page.locator("#open-menu").click();
  await page.locator("#open-options").click();
  await expect(graphicsAnimations).toBeChecked();
});

forEachProfile([PHONE_PROFILE], () => {
  test(
    "touch previews before explicit confirmation",
    { tag: WEBKIT },
    async ({ page }) => {
      await ready(page);
      await page.locator("#build-command-center").tap();
      const point = await terrainPoint(page, 56, 40);
      await page.touchscreen.tap(point.x, point.y);
      const canvas = page.locator("#game-canvas");
      await expect(canvas).toHaveAttribute("data-placement-status", "valid");
      await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "0");
      await page.locator("#rotate-building").tap();
      await page.locator("#confirm-building").tap();
      await expect(canvas).toHaveAttribute("data-tile-placed-actor-count", "1");
    },
  );
});

test("previews reject water, mountain walls, and the playable-map boundary", async ({
  page,
}) => {
  await ready(page);
  await page.locator("#build-command-center").click();
  for (const { x, z, reason } of [
    { x: 43, z: 59, reason: "disallowed-terrain" },
    { x: 63, z: 21, reason: "unbuildable-terrain" },
    { x: 2, z: 5, reason: "out-of-bounds" },
  ]) {
    await page.evaluate(
      async ({ x, z }) => {
        const { gameScene, frames, prototypeTerrainMap, terrainTileCenter } =
          await import("/e2e/harness.ts");
        const scene = gameScene();
        const camera = scene.activeCamera as ArcRotateCamera;
        camera.alpha = -Math.PI / 4;
        camera.setTarget(
          terrainTileCenter(prototypeTerrainMap(), x, z),
          false,
          false,
          true,
        );
        await frames(2);
      },
      { x, z },
    );
    const point = await terrainPoint(page, x, z);
    await page.mouse.move(point.x, point.y);
    await expect(page.locator("#game-canvas")).toHaveAttribute(
      "data-placement-status",
      reason,
    );
    await expect(page.locator("#confirm-building")).toBeDisabled();
    expect(await buildingPreview(page)).toMatchObject({
      transparent: true,
      pickable: false,
    });
    await page.mouse.click(point.x, point.y);
    await expect(page.locator("#game-canvas")).toHaveAttribute(
      "data-tile-placed-actor-count",
      "0",
    );
  }
  await page.locator("#cancel-building").click();
  await expect(page.locator("#game-canvas")).toHaveAttribute(
    "data-placement-active",
    "false",
  );
});
