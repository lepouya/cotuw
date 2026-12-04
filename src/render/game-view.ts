import { Color3, Color4, Engine, Scene } from "@babylonjs/core";

import { createStrategyCamera } from "./camera";
import { watchCanvasSize } from "./canvas-size";
import { createLighting } from "./lighting";
import { createLifetime } from "../lifetime";

import type { TerrainMap } from "../map";
import type { StrategyCamera } from "./camera";
import type { GameLighting, LightingConfig } from "./lighting";

export type GameViewOptions = {
  clearColor: Color3;
  lighting: LightingConfig;
  hardwareScaling?: (devicePixelRatio: number) => number;
};

export type GameView = {
  engine: Engine;
  scene: Scene;
  camera: StrategyCamera;
  lighting: GameLighting;
  /** Stops rendering and releases the engine, scene and page listeners. */
  dispose: () => void;
};

export function createGameView(
  canvas: HTMLCanvasElement,
  map: TerrainMap,
  {
    clearColor,
    lighting: lightingConfig,
    hardwareScaling = (ratio) => 1 / ratio,
  }: GameViewOptions,
): GameView {
  const lifetime = createLifetime();
  try {
    const engine = lifetime.own(new Engine(canvas, true));
    const pixelRatio = () =>
      canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    let scaling = hardwareScaling(pixelRatio());
    engine.setHardwareScalingLevel(scaling);
    const scene = lifetime.own(new Scene(engine));
    scene.clearColor = Color4.FromColor3(clearColor);

    const suppressContextMenu = (event: Event) => event.preventDefault();
    canvas.addEventListener("contextmenu", suppressContextMenu);
    lifetime.defer(() =>
      canvas.removeEventListener("contextmenu", suppressContextMenu),
    );
    const canvasSize = lifetime.own(watchCanvasSize(canvas));

    const camera = createStrategyCamera(scene, canvas, map);
    const lighting = createLighting(scene, lightingConfig);
    engine.runRenderLoop(() => {
      const nextScaling = hardwareScaling(pixelRatio());
      const resized = canvasSize.takeChange();
      if (nextScaling !== scaling) {
        scaling = nextScaling;
        engine.setHardwareScalingLevel(scaling);
      } else if (resized) {
        engine.resize();
      }
      scene.render();
    });

    return {
      engine,
      scene,
      camera,
      lighting,
      dispose: lifetime.dispose,
    };
  } catch (error) {
    try {
      lifetime.dispose();
    } catch (cleanupError) {
      console.error("View cleanup failed.", cleanupError);
    }
    throw error;
  }
}
