import { deepFreeze } from "../simulation/actor";
import { validateAiProfile } from "../simulation/director";
import { validateCultivationSiteTuning } from "../simulation/cultivation";
import { validateMovementProfile } from "../simulation/navigation";
import {
  hasOwn,
  isCount,
  isId,
  isIdList,
  isNonnegative,
  isOneOf,
  isRecord,
} from "../simulation/validation";
import { validateAudioBindings, validateAudioContent } from "./audio";
import {
  ATTACK_EFFECT_STYLES,
  RUBBLE_PROP_IDS,
  isRgb,
  validateActorPresentation,
  validateMaterialsStages,
  validateModelGraphics,
} from "./presentation";
import { validateSurfaceBindings, validateSurfaceStyle } from "./surfaces";
import { validateTerrainStyle } from "./terrain-style";
import { validateTextureClip } from "./texture-clip";

import type { ActorDefinition } from "../simulation/actor";
import type { CultivationSiteTuning } from "../simulation/cultivation";
import type { AiProfile } from "../simulation/director";
import type { MovementProfile } from "../simulation/navigation";
import type { AudioBindings, AudioContent } from "./audio";
import type {
  ActorGraphics,
  ActorPresentation,
  MaterialsStage,
  ModelGraphics,
  Rgb,
} from "./presentation";
import type { SurfaceStyle } from "./surfaces";
import type { TerrainStyle } from "./terrain-style";
import type { TextureClip } from "./texture-clip";

const FORMAT = "cotuw-content";
const CONTENT_FORMAT_VERSION = 5;

/** Names a content pack and the version whose rules a mission uses. */
export type ContentReference = { id: string; version: number };

export type ViewStyle = {
  clearColor: Rgb;
  /** Distinct colors that mark each owner's actors, in mission owner order. */
  ownerColors: readonly Rgb[];
  lighting: {
    skyColor: Rgb;
    groundColor: Rgb;
    sunColor: Rgb;
    sunDirection: [number, number, number];
    skyIntensity: number;
    sunIntensity: number;
  };
};

const PROP_IDS = [
  "foundation",
  "scaffold",
  ...RUBBLE_PROP_IDS,
  "materials-mound",
  "cultivation-site",
  "salvage",
  // Each attack style draws its hits with the prop of the same name.
  ...ATTACK_EFFECT_STYLES,
  "rocket-impact",
  "smoke",
  "fire",
  "wound",
  "leaf",
  "fragment",
  "leak",
  "bird",
  "regeneration",
] as const;

export type PropId = (typeof PROP_IDS)[number];

/** Shared rules and presentation that mission files name by ID and version. */
export type ContentPack = ContentReference & {
  audio?: AudioContent;
  name: string;
  /** Player-facing faction names, keyed by simulation faction ID. */
  factionNames?: Readonly<Record<string, string>>;
  actors: readonly ActorDefinition[];
  /** Building definition IDs excluded from skirmish survival requirements. */
  skirmishExcludedBuildingIds?: readonly string[];
  movementProfiles: readonly MovementProfile[];
  /** Tuning for cultivation sites that assembled maps create. */
  cultivationSite: CultivationSiteTuning;
  /** Behavior that scenarios assign to AI-controlled owners. */
  aiProfiles?: readonly AiProfile[];
  presentation: Readonly<Record<string, ActorPresentation>>;
  /** Sprite-sheet frame sequences that textures name by ID. */
  clips?: Readonly<Record<string, TextureClip>>;
  /**
   * Shared meshes for foundations, scaffolds, resources, salvage, debris,
   * weapon and damage effects, and ambient birds.
   */
  props?: Partial<Record<PropId, ModelGraphics>>;
  /** Descending fullness cutoffs; the last stage starts above zero. */
  materialsStages?: readonly MaterialsStage[];
  /** Textures that GLB materials bind to by name. */
  surfaces?: SurfaceStyle;
  terrain: TerrainStyle;
  view: ViewStyle;
};

/** Every GLB the pack names, from actor, building, and prop graphics. */
export function packModels(
  pack: Pick<ContentPack, "presentation" | "props">,
): (ActorGraphics | ModelGraphics)[] {
  return [
    ...Object.values(pack.presentation).flatMap(({ model, building }) => [
      ...(isRecord(model) && "glb" in model && isRecord(model.glb)
        ? [model.glb]
        : []),
      ...(isRecord(building?.glb) ? [building.glb] : []),
    ]),
    ...Object.values(pack.props ?? {}),
  ];
}

/** Each owner's distinct color, in mission owner order. */
export function ownerColors(
  owners: readonly { id: string }[],
  { ownerColors: colors }: Pick<ViewStyle, "ownerColors">,
): ReadonlyMap<string, Rgb> {
  if (owners.length > colors.length)
    throw new RangeError("The owner palette needs a color for every owner.");
  return new Map(owners.map(({ id }, index) => [id, colors[index]!]));
}

/** A faction's display name, if the pack provides one. */
export function factionName(
  pack: Pick<ContentPack, "factionNames">,
  faction: string | undefined,
): string | undefined {
  return faction !== undefined &&
    pack.factionNames &&
    hasOwn(pack.factionNames, faction)
    ? pack.factionNames[faction]
    : undefined;
}

/** Checks presentation eagerly; missions validate the actor rules they use. */
export function parseContentPack(source: string): ContentPack {
  let pack;
  try {
    pack = JSON.parse(source);
  } catch {
    throw new RangeError("This content pack is not valid JSON.");
  }
  if (pack?.format !== FORMAT || pack.formatVersion !== CONTENT_FORMAT_VERSION)
    throw new RangeError(
      `Content packs use format "${FORMAT}" version ${CONTENT_FORMAT_VERSION}.`,
    );
  const invalid = (problem: string) =>
    new RangeError(`Content pack ${pack.id} ${problem}.`);
  if (
    !isId(pack.id) ||
    !isCount(pack.version) ||
    !isId(pack.name) ||
    !Array.isArray(pack.actors) ||
    pack.actors.some(
      (actor: ActorDefinition) => !actor || !isId(actor.behaviorId),
    ) ||
    !isIdList(pack.actors.map((actor: ActorDefinition) => actor.id)) ||
    !Array.isArray(pack.movementProfiles) ||
    pack.movementProfiles.some((profile: MovementProfile) => !profile) ||
    !isIdList(
      pack.movementProfiles.map((profile: MovementProfile) => profile.id),
    ) ||
    !isRecord(pack.presentation) ||
    !isRecord(pack.terrain?.tileTypes) ||
    !isRecord(pack.terrain?.layers) ||
    !isRgb(pack.view?.clearColor)
  )
    throw invalid(
      "needs an id, version, actors, movementProfiles, presentation, terrain, and view",
    );
  for (const profile of pack.movementProfiles) validateMovementProfile(profile);
  try {
    validateCultivationSiteTuning(pack.cultivationSite);
  } catch {
    throw invalid("needs valid cultivationSite tuning");
  }
  if (
    pack.aiProfiles !== undefined &&
    (!Array.isArray(pack.aiProfiles) ||
      !isIdList(pack.aiProfiles.map((profile: AiProfile) => profile?.id)))
  )
    throw invalid("needs aiProfiles with distinct IDs");
  for (const profile of pack.aiProfiles ?? []) validateAiProfile(profile);
  if (
    pack.factionNames !== undefined &&
    (!isRecord(pack.factionNames) ||
      Object.entries(pack.factionNames).some(
        ([id, name]) => !isId(id) || !isId(name),
      ))
  )
    throw invalid("needs faction IDs with nonempty display names");
  const excluded = pack.skirmishExcludedBuildingIds;
  if (
    excluded !== undefined &&
    (!isIdList(excluded) ||
      excluded.some(
        (id) =>
          !pack.actors.some(
            (actor: ActorDefinition) => actor.id === id && actor.footprint,
          ),
      ))
  )
    throw invalid("needs distinct building IDs for skirmish exclusions");
  const lighting = pack.view.lighting;
  if (
    !lighting ||
    ![lighting.skyColor, lighting.groundColor, lighting.sunColor].every(
      isRgb,
    ) ||
    !Array.isArray(lighting.sunDirection) ||
    lighting.sunDirection.length !== 3 ||
    !lighting.sunDirection.every(Number.isFinite) ||
    lighting.sunDirection.every((value: number) => value === 0) ||
    !isNonnegative(lighting.skyIntensity) ||
    !isNonnegative(lighting.sunIntensity)
  )
    throw invalid(
      "needs valid lighting colors, intensities, and sun direction",
    );
  const colors = pack.view.ownerColors;
  if (
    !Array.isArray(colors) ||
    colors.length < 2 ||
    !colors.every(isRgb) ||
    new Set(colors.map(String)).size !== colors.length
  )
    throw invalid("needs at least two distinct owner colors");

  if (pack.clips !== undefined && !isRecord(pack.clips))
    throw invalid("needs clips keyed by ID");
  for (const [id, clip] of Object.entries(pack.clips ?? {}))
    validateTextureClip(id, clip);
  const buttonIds = new Set<string>();
  if (pack.audio !== undefined) validateAudioContent(pack.audio, invalid);
  for (const [id, presentation] of Object.entries(pack.presentation)) {
    if (!isId(id) || !isRecord(presentation))
      throw invalid(`gives ${id} invalid presentation`);
    if (presentation.audio !== undefined)
      validateAudioBindings(
        presentation.audio as AudioBindings,
        pack.audio,
        invalid,
        id,
      );
  }
  for (const actor of pack.actors)
    validateActorPresentation(
      actor,
      hasOwn(pack.presentation, actor.id)
        ? pack.presentation[actor.id]
        : undefined,
      pack.clips ?? {},
      buttonIds,
      invalid,
    );
  if (pack.props !== undefined && !isRecord(pack.props))
    throw invalid("needs props keyed by ID");
  for (const [id, graphics] of Object.entries(pack.props ?? {})) {
    if (!isOneOf(PROP_IDS, id)) throw invalid(`has an unknown prop ${id}`);
    validateModelGraphics(graphics);
  }
  if (pack.materialsStages !== undefined)
    validateMaterialsStages(pack.materialsStages);
  if (pack.surfaces !== undefined) validateSurfaceStyle(pack.surfaces, invalid);
  for (const { url, surfaces } of packModels(pack))
    validateSurfaceBindings(url, surfaces, pack.surfaces, invalid);
  validateTerrainStyle(pack.terrain, pack.clips ?? {}, invalid);
  return deepFreeze(pack);
}
