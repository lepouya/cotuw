import {
  AbstractMesh,
  AnimationGroup,
  LoadAssetContainerAsync,
  Matrix,
  MeshBuilder,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { RegisterSceneLoaderPlugin } from "@babylonjs/core/Loading/sceneLoader.js";
import { GLTFFileLoaderMetadata } from "@babylonjs/loaders/glTF/glTFFileLoader.metadata.js";

import { validateModelGraphics } from "../content/presentation";
import { resolveSurfaces } from "../content/surfaces";
import { applyModelSurfaces } from "./model-textures";
import type { ModelGraphics } from "../content/presentation";
import type { ResolvedSurface, SurfaceStyle } from "../content/surfaces";

import type { AssetContainer, Material, Scene } from "@babylonjs/core";
import type {
  BuildingMotions,
  TilePlacedActorDetailsFactory,
} from "./tile-placed-actor-view";

// Generated eyes and weapon effects use unlit materials.
RegisterSceneLoaderPlugin({
  ...GLTFFileLoaderMetadata,
  createPlugin: async (options) => {
    const [
      { GLTFFileLoader, RegisterGLTF2Loader },
      { RegisterInstancedMesh },
      { RegisterKHR_materials_unlit },
    ] = await Promise.all([
      import("@babylonjs/loaders/glTF/2.0/glTFLoader.pure.js"),
      import("@babylonjs/core/Meshes/instancedMesh.pure.js"),
      import("@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_unlit.pure.js"),
    ]);
    RegisterInstancedMesh();
    RegisterGLTF2Loader();
    RegisterKHR_materials_unlit();
    return new GLTFFileLoader(options[GLTFFileLoaderMetadata.name]);
  },
});

export type ModelInstance = {
  root: TransformNode;
  pose: (seconds: number) => void;
  activities?: BuildingMotions;
  /** Turns the aim node toward a heading in the instance root's space. */
  aim?: (heading: number) => void;
  dispose: () => void;
};
export type ModelAsset = {
  /** Highest point above the origin at rest, in model units. */
  topHeight?: number;
  /** Duration of the idle loop, when the asset has one. */
  loopSeconds?: number;
  /** Instances share materials; clone a material before editing it. */
  instantiate: (name: string) => ModelInstance;
  dispose: () => void;
};

/** Includes a mesh root as well as its descendants. */
export function hierarchyMeshes(root: TransformNode): AbstractMesh[] {
  return [
    ...(root instanceof AbstractMesh ? [root] : []),
    ...root.getChildMeshes(),
  ];
}

/** Strips the instance prefix before matching authored part names. */
export function modelPartName(root: TransformNode, mesh: AbstractMesh): string {
  const prefix = `${root.name}-`;
  return mesh.name.startsWith(prefix)
    ? mesh.name.slice(prefix.length)
    : mesh.name;
}

/**
 * Loads a GLB and checks it with `prepare`, releasing it if that throws, then
 * textures its bound `surfaces`.
 */
export async function loadContainer<T>(
  scene: Scene,
  url: string,
  prepare: (assets: AssetContainer) => T,
  surfaces: ReadonlyMap<string, ResolvedSurface> = new Map(),
): Promise<{ assets: AssetContainer; prepared: T }> {
  // Source instances ignore material replacement, even when later cloned.
  const assets = await LoadAssetContainerAsync(url, scene, {
    pluginOptions: { gltf: { createInstances: false } },
  });
  try {
    const prepared = prepare(assets);
    await applyModelSurfaces(scene, assets.meshes, surfaces);
    return { assets, prepared };
  } catch (error) {
    assets.dispose();
    throw error;
  }
}

/**
 * Finds a named clip that animates only the container's own nodes, with
 * finite frames and one shared positive frame rate.
 */
export function findClip(
  assets: AssetContainer,
  name: string,
  invalid: (problem: string) => Error,
): AnimationGroup {
  const matches = assets.animationGroups.filter((each) => each.name === name);
  const found = matches[0];
  if (!found) throw invalid(`is missing clip ${name}`);
  if (matches.length > 1) throw invalid(`has multiple clips named ${name}`);
  const owned = new Set<unknown>([...assets.transformNodes, ...assets.meshes]);
  for (const manager of new Set(
    assets.meshes.flatMap((mesh) => mesh.morphTargetManager ?? []),
  ))
    for (let index = 0; index < manager.numTargets; index++)
      owned.add(manager.getTarget(index));
  // Instances retarget clips by clone, so an outside target would animate the
  // shared original.
  for (const { target } of found.targetedAnimations)
    if (!owned.has(target))
      throw invalid(`clip ${name} animates ${target?.name ?? "a target"}`);
  if (clipChannels(found).size !== found.targetedAnimations.length)
    throw invalid(`clip ${name} keys a channel more than once`);
  for (const { animation } of found.targetedAnimations) {
    const keys = animation.getKeys();
    if (
      keys.length === 0 ||
      keys.some((key, index) => {
        const values = [
          key.value,
          ...(key.inTangent === undefined ? [] : [key.inTangent]),
          ...(key.outTangent === undefined ? [] : [key.outTangent]),
        ].flatMap((value) =>
          typeof value === "number" ? [value] : (value?.asArray?.() ?? [NaN]),
        );
        return (
          !Number.isFinite(key.frame) ||
          (index > 0 && key.frame <= keys[index - 1]!.frame) ||
          !values.every(Number.isFinite)
        );
      })
    )
      throw invalid(`clip ${name} needs ordered finite keys and values`);
  }
  const rates = found.targetedAnimations.map(
    ({ animation }) => animation.framePerSecond,
  );
  if (
    !Number.isFinite(found.from) ||
    !Number.isFinite(found.to) ||
    found.to < found.from ||
    rates.length === 0 ||
    rates.some(
      (rate) => !Number.isFinite(rate) || rate <= 0 || rate !== rates[0],
    )
  )
    throw invalid(
      `clip ${name} needs finite frames and a shared positive frame rate`,
    );
  return found;
}

/** `findClip` for a clip that must span more than one frame. */
export function findTimedClip(
  assets: AssetContainer,
  name: string,
  invalid: (problem: string) => Error,
): AnimationGroup {
  const found = findClip(assets, name, invalid);
  if (!(found.to > found.from))
    throw invalid(`clip ${name} needs more than one frame`);
  return found;
}

/** A one-shot clip must start and finish at its model's authored rest pose. */
export function findRestClip(
  assets: AssetContainer,
  name: string,
  invalid: (problem: string) => Error,
): AnimationGroup {
  const clip = findTimedClip(assets, name, invalid);
  for (const { target, animation } of clip.targetedAnimations) {
    const rest = animation.targetPropertyPath.reduce(
      (value, key) => value?.[key],
      target,
    );
    const atRest = (frame: number) =>
      sameAnimationValue(
        rest,
        animation.evaluate(frame),
        animation.targetProperty === "rotationQuaternion",
      );
    if (!atRest(clip.from) || !atRest(clip.to))
      throw invalid(`clip ${name} must start and end at rest`);
  }
  return clip;
}

/** A layered one-shot must remove its offset before its weight drops. */
export function findReturningClip(
  assets: AssetContainer,
  name: string,
  invalid: (problem: string) => Error,
): AnimationGroup {
  const clip = findTimedClip(assets, name, invalid);
  for (const { animation } of clip.targetedAnimations)
    if (
      !sameAnimationValue(
        animation.evaluate(clip.from),
        animation.evaluate(clip.to),
        animation.targetProperty === "rotationQuaternion",
      )
    )
      throw invalid(`clip ${name} must return to its starting pose`);
  return clip;
}

type AnimationValue = number | { asArray?: () => number[] } | null | undefined;

function sameAnimationValue(
  left: AnimationValue,
  right: AnimationValue,
  quaternion: boolean,
) {
  const components = (value: AnimationValue): number[] =>
    typeof value === "number" ? [value] : (value?.asArray?.() ?? []);
  const expected = components(left);
  const actual = components(right);
  const matches = (sign: number) =>
    expected.length > 0 &&
    actual.length === expected.length &&
    actual.every(
      (value, index) => Math.abs(value * sign - expected[index]!) <= 1e-5,
    );
  // Opposite quaternion signs describe the same rotation.
  return matches(1) || (quaternion && matches(-1));
}

/** The node properties a clip keys, as comparable strings. */
export function clipChannels(clip: AnimationGroup): Set<string> {
  return new Set(
    clip.targetedAnimations.map(
      ({ target, animation }) =>
        `${target.uniqueId}:${animation.targetProperty}`,
    ),
  );
}

/** A clip's length at its shared frame rate, which `findClip` checks. */
export function clipSeconds(group: AnimationGroup): number {
  return (group.to - group.from) / clipFrameRate(group);
}

function clipFrameRate(group: AnimationGroup): number {
  return group.targetedAnimations[0]!.animation.framePerSecond;
}

/** Seeks a paused clip `seconds` in, wrapping or holding its last frame. */
function seekClip(group: AnimationGroup, seconds: number, loop: boolean) {
  const span = group.to - group.from;
  const frames = Math.max(0, seconds) * clipFrameRate(group);
  group.goToFrame(
    group.from + (loop ? frames % span : Math.min(frames, span)),
    true,
  );
}

/**
 * Clones a container's nodes under a new root with only the given clips;
 * `clipFor` finds a source clip's clone. Instances share the container's
 * materials.
 */
export function instantiateContainer(
  assets: AssetContainer,
  name: string,
  clips: readonly AnimationGroup[],
) {
  const sources = assets.animationGroups.filter((group) =>
    clips.includes(group),
  );
  const entries = assets.instantiateModelsToScene(
    (source) => `${name}-${source}`,
    false,
    {
      doNotInstantiate: true,
      predicate: (entity) =>
        !(entity instanceof AnimationGroup) || clips.includes(entity),
    },
  );
  const root = new TransformNode(name, assets.scene);
  for (const node of entries.rootNodes) node.parent = root;
  // Empty glTF roots need no place in the active-mesh list.
  for (const mesh of root.getChildMeshes())
    if (mesh.getTotalVertices() === 0) mesh.isVisible = false;
  // Babylon clones morph managers but does not dispose them with the meshes.
  const morphManagers = new Set(
    root.getChildMeshes().flatMap((mesh) => mesh.morphTargetManager ?? []),
  );
  return {
    root,
    clipFor: (source: AnimationGroup) =>
      entries.animationGroups[sources.indexOf(source)]!,
    dispose: () => {
      entries.dispose();
      root.dispose();
      for (const manager of morphManagers) manager.dispose();
      morphManagers.clear();
    },
  };
}

/** Wraps renderer-built geometry as a model instance without clips. */
export function staticInstance(root: TransformNode): ModelInstance {
  return { root, pose: () => {}, dispose: () => root.dispose() };
}

/** A unit-cube model, or a unit box in `material` until it loads. */
export function unitCubeInstance(
  asset: ModelAsset | undefined,
  name: string,
  material: Material,
  scene: Scene,
): ModelInstance {
  if (asset) return asset.instantiate(name);
  const box = MeshBuilder.CreateBox(name, {}, scene);
  box.material = material;
  return staticInstance(box);
}

/** Loads static or articulated geometry; instances own their animation state. */
export async function loadModelAsset(
  scene: Scene,
  graphics: ModelGraphics,
  surfaces?: SurfaceStyle,
): Promise<ModelAsset> {
  validateModelGraphics(graphics);
  const { assets, prepared } = await loadContainer(
    scene,
    graphics.url,
    (assets) => {
      const invalid = (problem: string) =>
        new Error(`Model ${graphics.url} ${problem}`);
      if (!assets.meshes.some((mesh) => mesh.getTotalVertices() > 0))
        throw invalid("has no geometry");
      const idle =
        graphics.idle === undefined
          ? undefined
          : findTimedClip(assets, graphics.idle, invalid);
      const idleChannels = idle ? clipChannels(idle) : new Set<string>();
      const activities = Object.entries(graphics.activities ?? {}).map(
        ([kind, name]) => {
          const clip = findRestClip(assets, name!, invalid);
          if ([...clipChannels(clip)].some((each) => idleChannels.has(each)))
            throw invalid(`clip ${name} keys a channel that idle keys`);
          return [kind, clip] as const;
        },
      );
      const aimNodes = graphics.aimNode
        ? assets.getNodes().filter((node) => node.name === graphics.aimNode)
        : [];
      if (
        graphics.aimNode &&
        (aimNodes.length !== 1 || !(aimNodes[0] instanceof TransformNode))
      )
        throw invalid(`needs one aim node named ${graphics.aimNode}`);
      const aim = aimNodes[0];
      if (
        aim &&
        assets.animationGroups.some((group) =>
          group.targetedAnimations.some(({ target }) => target === aim),
        )
      )
        throw invalid("aim node must not be controlled by animation");
      for (const group of assets.animationGroups) group.stop();
      const topHeight = Math.max(
        ...assets.meshes
          .filter((mesh) => mesh.getTotalVertices() > 0)
          .map((mesh) => {
            mesh.computeWorldMatrix(true);
            return mesh.getBoundingInfo().boundingBox.maximumWorld.y;
          }),
      );
      return { idle, activities, topHeight };
    },
    resolveSurfaces(surfaces, graphics.surfaces),
  );
  const { idle, activities } = prepared;
  const used = [...(idle ? [idle] : []), ...activities.map(([, clip]) => clip)];
  return {
    topHeight: prepared.topHeight,
    loopSeconds: idle && clipSeconds(idle),
    instantiate: (name) => {
      const { root, clipFor, dispose } = instantiateContainer(
        assets,
        name,
        used,
      );
      const clone = (source: AnimationGroup) => {
        const group = clipFor(source);
        group.start(true);
        group.pause();
        group.goToFrame(group.from);
        return group;
      };
      const group = idle && clone(idle);
      const aim =
        graphics.aimNode &&
        (root
          .getDescendants()
          .find((node) => node.name === `${name}-${graphics.aimNode}`) as
          TransformNode | undefined);
      return {
        root,
        pose: (seconds) => {
          if (group) seekClip(group, seconds, true);
        },
        ...(aim && {
          aim: (heading: number) => {
            // Imported GLBs can reflect an axis when converting handedness.
            const direction = Vector3.TransformNormal(
              new Vector3(Math.sin(heading), 0, Math.cos(heading)),
              root.computeWorldMatrix(true),
            );
            const parent = aim.parent as TransformNode;
            const local = Vector3.TransformNormal(
              direction,
              Matrix.Invert(parent.computeWorldMatrix(true)),
            );
            aim.rotationQuaternion = null;
            aim.rotation.y = Math.atan2(local.x, local.z);
          },
        }),
        activities: Object.fromEntries(
          activities.map(([kind, source]) => {
            const motion = clone(source);
            return [
              kind,
              {
                seconds: clipSeconds(motion),
                pose: (seconds: number) => seekClip(motion, seconds, false),
              },
            ];
          }),
        ),
        dispose,
      };
    },
    dispose: () => assets.dispose(),
  };
}

/** Seats generated building art above the terrain-conforming foundation. */
export function modelBuildingDetails(
  asset: ModelAsset,
): TilePlacedActorDetailsFactory {
  return (root, placement) => {
    const instance = asset.instantiate(`${root.name}-model`);
    instance.root.parent = root;
    instance.root.position.set(
      placement.center.x,
      placement.roof,
      placement.center.z,
    );
    instance.root.rotation.y = placement.facing;
    instance.root.scaling.setAll(placement.tileSize);
    instance.pose(0);
    return {
      update: instance.pose,
      loopSeconds: asset.loopSeconds,
      activities: instance.activities,
      aim:
        instance.aim &&
        ((heading) => instance.aim!(heading - placement.facing)),
      dispose: instance.dispose,
    };
  };
}
