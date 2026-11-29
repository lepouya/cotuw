// Serializable presentation contracts that content validates without loading
// graphics. Renderers implement them and check the loaded assets.
import {
  hasOwn,
  isId,
  isNonnegative,
  isOneOf,
  isPositive,
  isRecord,
} from "../simulation/validation";
import { deepFreeze } from "../simulation/actor";
import { BUILDING_ACTIVITY_KINDS } from "../simulation/production";

import type { ActorDefinition } from "../simulation/actor";
import type { AudioBindings } from "./audio";
import type { SurfaceBindings } from "./surfaces";

/** Built-in presentation names accepted by authored content. */
const BUILTIN_ACTOR_MODEL_IDS = ["harvester", "wolf"] as const;
export type BuiltinActorModelId = (typeof BUILTIN_ACTOR_MODEL_IDS)[number];
const BUILTIN_BUILDING_DETAIL_IDS = [
  "barracks",
  "command-center",
  "refinery",
  "relay",
  "sentry",
] as const;
export type BuiltinBuildingDetailId =
  (typeof BUILTIN_BUILDING_DETAIL_IDS)[number];

/** One-shot building motions: committed activities and each fired shot. */
const BUILDING_MOTION_KINDS = [...BUILDING_ACTIVITY_KINDS, "attack"] as const;
export type BuildingMotionKind = (typeof BUILDING_MOTION_KINDS)[number];

const PORTRAIT_IDS = [
  "refinery",
  "headquarters",
  "building",
  "harvester",
  "armed",
  "unarmed",
  "arc-field-barracks",
  "arc-relay-station",
  "arc-sentry-turret",
  "arc-trooper",
  "arc-scout",
  "arc-medic",
  "arc-mechanic",
  "arc-demolition-trooper",
  "circle-cultivator",
  "circle-sentinel",
  "circle-wayfinder",
  "circle-heartgrove",
  "circle-conservatory",
  "circle-musterhall",
  "circle-healer",
  "circle-artificer",
  "circle-briar-ram",
  "circle-thornspire",
  "circle-construct-nursery",
] as const;
export type PortraitId = (typeof PORTRAIT_IDS)[number];

export type Rgb = [number, number, number];

/** A model-space offset, facing +Z. */
export type ModelPoint = [number, number, number];

const isModelPoint = (value: unknown): value is ModelPoint =>
  Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);

export function isRgb(value: unknown): value is Rgb {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every(
      (channel) => Number.isFinite(channel) && channel >= 0 && channel <= 1,
    )
  );
}

/**
 * Committed simulation events an actor's appearance can respond to, such as
 * with a clip or a frame effect. `attack` is each hit the actor deals, `hit`
 * each hit it survives, and `unload` each cargo delivery.
 */
export const ACTOR_TRIGGERS = ["attack", "hit", "unload"] as const;
export type ActorTrigger = (typeof ACTOR_TRIGGERS)[number];

/** Optional clips that replace idle and key exactly its pose channels. */
export const POSE_ROLES = ["run", "work", "deploy", "stow"] as const;
/**
 * Optional clips layered over the others as their difference from their
 * first frame. A trigger's clip plays once each time the trigger fires.
 */
export const LAYERED_ROLES = ["aim", ...ACTOR_TRIGGERS] as const;
/**
 * Every role that names one optional clip. Death plays once on the actor's
 * remains and holds its last frame.
 */
const OPTIONAL_ROLES = [...POSE_ROLES, ...LAYERED_ROLES, "death"] as const;
type OptionalRole = (typeof OPTIONAL_ROLES)[number];
const CLIP_ROLES = ["idle", "locomotion", "turn", ...OPTIONAL_ROLES] as const;
type ClipRole = (typeof CLIP_ROLES)[number];
const RIGS = ["skeletal", "rigid"] as const;

/** Clips by animation role. */
export type ClipRoles<T> = {
  idle: T;
  locomotion: T;
  turn?: { left: T; right: T };
} & Partial<Record<OptionalRole, T>>;

/** Authored GLB and animation configuration for one actor definition. */
export type ActorGraphics = {
  url: string;
  bounds: { radius: number; height: number };
  /** Clip names in the GLB. */
  clips: ClipRoles<string>;
  /** Ground units traveled during one locomotion clip cycle. */
  cycleDistance: number;
  rig?: (typeof RIGS)[number];
  scale?: number;
  surfaces?: SurfaceBindings;
};

/** Maps every clip a model names, keeping its role. */
export function mapClips<T, U>(
  clips: ClipRoles<T>,
  map: (clip: T, role: ClipRole) => U,
): ClipRoles<U> {
  const mapped: ClipRoles<U> = {
    idle: map(clips.idle, "idle"),
    locomotion: map(clips.locomotion, "locomotion"),
  };
  if (clips.turn)
    mapped.turn = {
      left: map(clips.turn.left, "turn"),
      right: map(clips.turn.right, "turn"),
    };
  for (const role of OPTIONAL_ROLES) {
    const clip = clips[role];
    if (clip !== undefined) mapped[role] = map(clip, role);
  }
  return mapped;
}

/** Every clip a model uses, in role order. */
export function clipList<T>(clips: ClipRoles<T>): T[] {
  const list: T[] = [];
  mapClips(clips, (clip) => list.push(clip));
  return list;
}

/** Checks an optional map of GLB material names to surface finish IDs. */
const isSurfaceBindings = (
  value: unknown,
): value is SurfaceBindings | undefined =>
  value === undefined ||
  (isRecord(value) &&
    Object.entries(value).every(
      ([material, finish]) => isId(material) && isId(finish),
    ));

export function validateActorGraphics(
  value: unknown,
): asserts value is ActorGraphics {
  const graphics: Partial<ActorGraphics> = isRecord(value) ? value : {};
  const { url, bounds, cycleDistance, clips } = graphics;
  if (
    !isId(url) ||
    !isRecord(clips) ||
    !isId(clips.idle) ||
    !isId(clips.locomotion) ||
    Object.keys(clips).some((role) => !isOneOf(CLIP_ROLES, role)) ||
    (clips.turn !== undefined &&
      !(isId(clips.turn?.left) && isId(clips.turn?.right))) ||
    OPTIONAL_ROLES.some(
      (role) => clips[role] !== undefined && !isId(clips[role]),
    )
  )
    throw new RangeError(`Actor model ${url} needs a URL and named clips`);
  if (!isSurfaceBindings(graphics.surfaces))
    throw new RangeError(`Actor model ${url} has invalid surface bindings`);
  if (!!clips.deploy !== !!clips.stow || (clips.deploy && !clips.work))
    throw new RangeError(
      `Actor model ${url} needs work, deploy, and stow together`,
    );
  const names = clipList(clips);
  if (new Set(names).size !== names.length)
    throw new RangeError(
      `Actor model ${url} uses one clip for multiple animation roles`,
    );
  if (graphics.rig !== undefined && !isOneOf(RIGS, graphics.rig))
    throw new RangeError(`Actor model ${url} needs a valid rig type`);
  if (graphics.scale !== undefined && !isPositive(graphics.scale))
    throw new RangeError(`Actor model ${url} needs a positive model scale`);
  if (!isPositive(cycleDistance))
    throw new RangeError(`Actor model ${url} needs a positive cycle distance`);
  if (!bounds || !isPositive(bounds.radius) || !isPositive(bounds.height))
    throw new RangeError(`Actor model ${url} needs positive finite bounds`);
}

export type ModelGraphics = {
  url: string;
  idle?: string;
  /** A model-space yaw pivot, separate from clip-controlled channels. */
  aimNode?: string;
  /**
   * Clips that play once per building motion. Each starts and ends at rest
   * and keys no channel that idle keys.
   */
  activities?: Partial<Record<BuildingMotionKind, string>>;
  surfaces?: SurfaceBindings;
};

export function validateModelGraphics(
  graphics: unknown,
): asserts graphics is ModelGraphics {
  if (
    !isRecord(graphics) ||
    !isId(graphics.url) ||
    (graphics.idle !== undefined && !isId(graphics.idle)) ||
    (graphics.aimNode !== undefined && !isId(graphics.aimNode))
  )
    throw new RangeError("A model needs a URL and a valid idle clip name");
  if (!isSurfaceBindings(graphics.surfaces))
    throw new RangeError(`Model ${graphics.url} has invalid surface bindings`);
  const activities = graphics.activities;
  if (
    activities !== undefined &&
    (!isRecord(activities) ||
      Object.entries(activities).some(
        ([kind, clip]) => !isOneOf(BUILDING_MOTION_KINDS, kind) || !isId(clip),
      ))
  )
    throw new RangeError(
      `Model ${graphics.url} needs activity clips named by activity kind`,
    );
}

/** A content pack clip shown once on a camera-facing square. */
export type FrameEffect = {
  clip: string;
  /** The clip's sprite sheet. */
  url: string;
  /** Edge length in world units. */
  size: number;
  /** In the actor's model space: from its ground point, facing +Z. */
  anchor: ModelPoint;
};

export type FrameEffects = Partial<Record<ActorTrigger, FrameEffect>>;

/** Throws unless each effect names a trigger, a known clip, and a placement. */
function validateFrameEffects(
  actorId: string,
  effects: unknown,
  clips: Readonly<Record<string, unknown>>,
): asserts effects is FrameEffects {
  if (!isRecord(effects))
    throw new RangeError(`Frame effects for ${actorId} are invalid.`);
  for (const [trigger, effect] of Object.entries(effects))
    if (
      !isOneOf(ACTOR_TRIGGERS, trigger) ||
      !isRecord(effect) ||
      !isId(effect.clip) ||
      !hasOwn(clips, effect.clip) ||
      !isId(effect.url) ||
      !isPositive(effect.size) ||
      !isModelPoint(effect.anchor)
    )
      throw new RangeError(
        `The ${trigger} frame effect for ${actorId} is invalid.`,
      );
}

/** Debris props that destroyed buildings can collapse into. */
export const RUBBLE_PROP_IDS = ["rubble", "living-rubble"] as const;
export type RubblePropId = (typeof RUBBLE_PROP_IDS)[number];

/** How an attacker's hits are drawn. */
export const ATTACK_EFFECT_STYLES = [
  "tracer",
  "bite",
  "bolt",
  "rocket",
  "strike",
] as const;
export type AttackEffectStyle = (typeof ATTACK_EFFECT_STYLES)[number];

/** How a support unit's active service is drawn at its target. */
const SERVICE_EFFECT_STYLES = [
  "medical",
  "mechanical",
  "healing",
  "construct-repair",
] as const;
export type ServiceEffectStyle = (typeof SERVICE_EFFECT_STYLES)[number];

/** How damage on an actor is drawn. */
const DAMAGE_EFFECT_STYLES = ["mechanical", "biological", "living"] as const;
export type DamageEffectStyle = (typeof DAMAGE_EFFECT_STYLES)[number];

/** A marker scale for remaining fractions strictly greater than `above`. */
export type MaterialsStage = { readonly above: number; readonly scale: number };

export const DEFAULT_MATERIALS_STAGES: readonly MaterialsStage[] = deepFreeze([
  { above: 0.75, scale: 1 },
  { above: 0.5, scale: 0.8375 },
  { above: 0.25, scale: 0.675 },
  { above: 0, scale: 0.5125 },
]);

const isFraction = (value: unknown): value is number =>
  typeof value === "number" && value >= 0 && value < 1;

/** Cutoffs in [0, 1) descend to zero while scales shrink. */
export function validateMaterialsStages(
  stages: unknown,
): asserts stages is MaterialsStage[] {
  if (
    !Array.isArray(stages) ||
    stages[stages.length - 1]?.above !== 0 ||
    stages.some(
      (stage, index) =>
        !isRecord(stage) ||
        !isFraction(stage.above) ||
        !isPositive(stage.scale) ||
        (index > 0 &&
          (stage.above >= stages[index - 1].above ||
            stage.scale >= stages[index - 1].scale)),
    )
  )
    throw new RangeError(
      "Materials stages need descending thresholds ending at zero and positive descending scales.",
    );
}

/** A GLB asset, or a built-in procedural model at an optional scale. */
type ActorModel =
  { glb: ActorGraphics } | { builtin: BuiltinActorModelId; scale?: number };

/** How the player sees and commands one actor definition. */
export type ActorPresentation = {
  audio?: AudioBindings;
  name: string;
  description: string;
  portrait?: PortraitId;
  build?: { id: string; label: string; order?: number };
  train?: { id: string; label: string };
  attackEffect?: AttackEffectStyle;
  /** Where shots leave the model; buildings use tile units above the roof. */
  attackAnchor?: ModelPoint;
  /** How damage shows once health drops; absent shows none. */
  damageEffect?: DamageEffectStyle;
  regenerationEffect?: boolean;
  serviceEffect?: ServiceEffectStyle;
  model?: ActorModel;
  frameEffects?: FrameEffects;
  building?: {
    height: number;
    color: Rgb;
    /** A built-in set of articulated parts. */
    details?: BuiltinBuildingDetailId;
    glb?: ModelGraphics;
    /** The debris prop it collapses into; defaults to `rubble`. */
    rubble?: RubblePropId;
  };
};

/**
 * Throws unless an actor's presentation is complete for its rules. `buttonIds`
 * collects the pack's action IDs, which must stay unique across actors.
 */
export function validateActorPresentation(
  actor: ActorDefinition,
  presentation: ActorPresentation | undefined,
  clips: Readonly<Record<string, unknown>>,
  buttonIds: Set<string>,
  invalid: (problem: string) => Error,
): void {
  if (
    !presentation ||
    !isId(presentation.name) ||
    typeof presentation.description !== "string"
  )
    throw invalid(`needs a name and description for ${actor.id}`);
  if (
    presentation.portrait !== undefined &&
    !isOneOf(PORTRAIT_IDS, presentation.portrait)
  )
    throw invalid(`gives ${actor.id} an unknown portrait`);
  for (const action of [presentation.build, presentation.train]) {
    if (
      action !== undefined &&
      (!action ||
        !isId(action.id) ||
        !isId(action.label) ||
        buttonIds.has(action.id))
    )
      throw invalid(`gives ${actor.id} an invalid or duplicate button ID`);
    if (action) buttonIds.add(action.id);
  }
  if (
    presentation.build?.order !== undefined &&
    !isNonnegative(presentation.build.order)
  )
    throw invalid(`gives ${actor.id} an invalid building order`);
  if (presentation.build && !actor.footprint)
    throw invalid(`gives ${actor.id} a build action without a footprint`);
  if (presentation.train && (!actor.movement || actor.footprint))
    throw invalid(`gives ${actor.id} a train action without a mobile unit`);
  if (
    presentation.attackEffect !== undefined &&
    !isOneOf(ATTACK_EFFECT_STYLES, presentation.attackEffect)
  )
    throw invalid(`gives ${actor.id} an unknown attack effect`);
  if (
    presentation.attackAnchor !== undefined &&
    !isModelPoint(presentation.attackAnchor)
  )
    throw invalid(`gives ${actor.id} an invalid attack anchor`);
  if (
    presentation.damageEffect !== undefined &&
    !isOneOf(DAMAGE_EFFECT_STYLES, presentation.damageEffect)
  )
    throw invalid(`gives ${actor.id} an unknown damage effect`);
  if (
    presentation.regenerationEffect !== undefined &&
    typeof presentation.regenerationEffect !== "boolean"
  )
    throw invalid(`gives ${actor.id} an invalid regeneration effect`);
  if (
    presentation.serviceEffect !== undefined &&
    (!actor.restoration ||
      !isOneOf(SERVICE_EFFECT_STYLES, presentation.serviceEffect))
  )
    throw invalid(`gives ${actor.id} an invalid service effect`);
  const model = presentation.model;
  if (model !== undefined) {
    if (!isRecord(model) || "glb" in model === "builtin" in model)
      throw invalid(`gives ${actor.id} an invalid model`);
    if ("glb" in model) validateActorGraphics(model.glb);
    else {
      if (!isOneOf(BUILTIN_ACTOR_MODEL_IDS, model.builtin))
        throw invalid(
          `gives ${actor.id} an unknown built-in model "${model.builtin}"`,
        );
      if (model.scale !== undefined && !isPositive(model.scale))
        throw invalid(`gives ${actor.id} an invalid model scale`);
    }
  }
  if (presentation.frameEffects !== undefined) {
    if (!model || actor.footprint)
      throw invalid(`needs a mobile model for ${actor.id}'s frame effects`);
    validateFrameEffects(actor.id, presentation.frameEffects, clips);
  }
  const building = presentation.building;
  if (building !== undefined) {
    if (!building || !isPositive(building.height) || !isRgb(building.color))
      throw invalid(`gives ${actor.id} invalid building colors or height`);
    if (
      building.details !== undefined &&
      !isOneOf(BUILTIN_BUILDING_DETAIL_IDS, building.details)
    )
      throw invalid(
        `gives ${actor.id} unknown building details "${building.details}"`,
      );
    if (
      building.rubble !== undefined &&
      !isOneOf(RUBBLE_PROP_IDS, building.rubble)
    )
      throw invalid(`gives ${actor.id} unknown rubble "${building.rubble}"`);
    if (building.glb !== undefined) {
      validateModelGraphics(building.glb);
      if (building.details !== undefined)
        throw invalid(`gives ${actor.id} multiple building models`);
    }
  }
  if (actor.footprint ? !building : actor.movement && !model)
    throw invalid(`needs presentation for ${actor.id}'s geometry`);
}
