// A playable session: the mission's simulation, its views, and its controls.
// Every mission-specific rule and look comes from the mission's content pack.
import {
  collectsLoot,
  blockedWorkerIds,
  economyWorkers,
  activeSites,
  economySites,
  workersForSite,
} from "./simulation/economy";
import { factionResource } from "./simulation/resources";
import {
  attachBenchmarkProbe,
  BENCHMARK_AI_CONCERNS,
  BENCHMARK_SCENARIO_ID,
} from "./benchmark-probe";
import { measureFrames } from "./benchmark-frames";
import { resourceBalances } from "./simulation/stockpiles";
import { createSessionSimulation, missionTerrain } from "./mission-loading";
import type { BenchmarkProbe, BenchmarkProbeOptions } from "./benchmark-probe";
import type { BenchmarkTiming, FrameMeasurement } from "./benchmark-frames";
import type { LoadedMission } from "./mission-loading";
import { createAttackMoveControls } from "./ui/attack-move-controls";
import type { AttackMoveControls } from "./ui/attack-move-controls";
import { missionEnded } from "./simulation/mission-result";
import type { MissionResult } from "./simulation/mission-result";
import { serializeMission } from "./simulation/mission-file";
import type { SaveInfo } from "./simulation/mission-file";
import { rosterIncludes } from "./simulation/ownership";
import { createSupportNetworkView } from "./render/support-network";
import { createFogOverlay } from "./render/fog";
import { createContactShadows } from "./render/contact-shadows";
import { exploredFrontier } from "./render/camera-frontier";
import { contentRoles } from "./ui/content-roles";
import { createNetworkControls } from "./ui/network-controls";
import type { NetworkControls } from "./ui/network-controls";
import {
  ACTOR_REMOVAL_KINDS,
  isCommandOf,
  issuedByPlayer,
} from "./simulation/command";
import { createEconomyControls } from "./ui/economy-controls";
import {
  cultivationSiteDetails,
  growthFeedback,
  percent,
} from "./ui/cultivation-feedback";
import type { EconomyElements } from "./ui/economy-controls";
import {
  createMaterialsSitesView,
  MATERIALS_COLOR,
} from "./render/materials-sites";
import { createHealthBarView } from "./render/health-bars";
import { createWorkerBadgeView } from "./render/worker-badges";
import { createCombatEffectsView } from "./render/combat-effects";
import { createDamageEffectsView } from "./render/damage-effects";
import { createRegenerationEffectsView } from "./render/regeneration-effects";
import { createServiceEffectsView } from "./render/service-effects";
import { createAmbientBirdsView } from "./render/ambient-birds";
import { createWreckView } from "./render/wrecks";
import { createFrameEffectsView } from "./render/frame-effects";
import { WRECK_SECONDS, wreckTiles } from "./simulation/combat";
import { SIMULATION_TICK_SECONDS } from "./simulation/clock";
import { Color3, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { TerrainMap } from "./map";
import { createCommandInput } from "./render/command-input";
import { createGameView } from "./render/game-view";
import { createMinimap } from "./render/minimap";
import { ownerColors } from "./content/content-pack";
import { createOwnerMaterials } from "./render/owner-materials";
import { createMovementPathView } from "./render/movement-path";
import { createActorViewRegistry } from "./render/actor-view-registry";
import { createTilePlacedActorViewRegistry } from "./render/tile-placed-actor-view";
import { createTerrainMeshes } from "./render/terrain-mesh";
import { createSessionMap } from "./render/terrain-style";
import {
  actorAnimationState,
  extractHealthAndDamageEffects,
  extractWorkerBadges,
  extractServiceEffects,
  shotEnds,
} from "./render/session-effects";
import {
  createSessionAssets,
  waitForEnvironmentReady,
} from "./render/session-assets";
import { isTilePlacedActor, occupiedTilesFor } from "./simulation/placement";
import type { ActorTrigger, Rgb } from "./content/presentation";
import { startSimulationLoop } from "./simulation/loop";
import { createBuildingPlacement } from "./ui/building-placement";
import { createPlacementPreview } from "./render/placement-preview";
import { createUnitControls } from "./ui/unit-controls";
import { createControlGroupControls } from "./ui/control-groups";
import type { ControlGroupElements } from "./ui/control-groups";
import { createIdleWorkerControls } from "./ui/idle-workers";
import type { IdleWorkerElements } from "./ui/idle-workers";
import type { UnitTypeScope } from "./render/selection";
import type { UnitControls } from "./ui/unit-controls";
import type { CameraControls } from "./ui/camera-controls";
import { createRallyControls } from "./ui/rally-controls";
import type { RallyControls } from "./ui/rally-controls";
import { createRallyPointView } from "./render/rally-point";
import { createQueuedOrderView } from "./render/queued-orders";
import { createUnitTraining } from "./ui/unit-training";
import type { UnitTrainingControls } from "./ui/unit-training";
import { serviceProvider } from "./simulation/unit-support";
import type { RecoveryKind } from "./simulation/actor";
import type { SidebarState } from "./ui/sidebar";
import type { TopBarState } from "./ui/top-bar";
import type { DefinitionButton } from "./ui/production-action";
import { trainableUnitIds } from "./simulation/production";
import type { MissionSimulation } from "./simulation/mission";
import type { BuildingActivityKind } from "./simulation/production";

import type { GameView, GameViewOptions } from "./render/game-view";
import type { ActorAnimationState } from "./render/actor";
import type { ObservedActor } from "./simulation/owner-view";
import type { TileCoord } from "./simulation/grid";
import type { BuildingPlacementControls } from "./ui/building-placement";
import {
  createGraphicsPreferences,
  hardwareScalingLevel,
} from "./ui/graphics-preferences";
import type { GraphicsPreferences } from "./ui/graphics-preferences";
import { bindBuildingAnimationControl } from "./ui/building-animation-control";
import type { ViewStyle } from "./content/content-pack";
import { createAlertTracker } from "./ui/mission-alerts";
import type { MissionAlert } from "./ui/mission-alerts";
import { createPopupTracker } from "./ui/popups";
import { contextualMoveCommands } from "./ui/contextual-move";
import { createRadialMenu } from "./ui/radial-menu";
import { createLifetime } from "./lifetime";
import { worldKeyboardAvailable } from "./render/input-focus";
import {
  DEFAULT_KEYBOARD,
  GROUP_SHORTCUTS,
  PRODUCTION_SHORTCUTS,
} from "./ui/keyboard-preferences";
import { createWorldTools } from "./ui/world-tools";
import type { KeyboardBindings, ShortcutId } from "./ui/keyboard-preferences";
import { bindWorldShortcuts } from "./ui/world-shortcuts";
import { createAiOverlay } from "./ui/ai-overlay";
import type { ScenarioPopup } from "./simulation/mission-file";
import type { WorldPosition } from "./simulation/world";
import { createAudioScene } from "./audio/scene";
import { createMissionAudio } from "./audio/mission";
import { SILENT_AUDIO } from "./audio/mixer";
import type { AudioMixer } from "./audio/mixer";

const SITE_MINIMAP_COLOR = MATERIALS_COLOR.asArray() as Rgb;
const SALVAGE_MINIMAP_COLOR: Rgb = [0.88, 0.65, 0.2];
const SIMULATION_PUMP_MILLISECONDS = 4;
/** Bounds each pump's work while retaining longer stalls. */
const MAX_CATCH_UP_SECONDS = 5;
/** The trigger a building activity plays on the actor taking part. */
const ACTIVITY_TRIGGERS: Partial<Record<BuildingActivityKind, ActorTrigger>> = {
  delivery: "unload",
};
/** Context labels for manual support, by the target's recovery kind. */
const SERVICE_LABELS: Record<RecoveryKind, string> = {
  biological: "Heal",
  mechanical: "Repair unit",
  "living-construct": "Repair unit",
};

export type GameSession = Omit<GameView, "dispose"> & {
  simulation: MissionSimulation;
  playing: () => boolean;
  /** Finished missions and faults permit inspection only. */
  halted: () => boolean;
  /** Whether the simulation stopped on an error. */
  faulted: () => boolean;
  /** Pausing ends placement and targeting unless they are kept. */
  pause: (options?: { keepInteractions?: boolean }) => void;
  resume: () => void;
  /** Simulated seconds per real second. */
  speed: () => number;
  setSpeed: (speed: number) => void;
  /** Records a scenario popup's dismissal; rejects unknown popup IDs. */
  dismissPopup: (id: string) => void;
  /** Eases the camera to a world point. */
  focus: (point: Readonly<WorldPosition>) => void;
  /** Waits for model and texture initialization before releasing the engine. */
  disposeAsync: () => Promise<void>;
  /** The current mission as a save file. */
  save: (info: SaveInfo) => string;
  selectActor: (actorId: string | undefined, additive?: boolean) => void;
  selectActors: (actorIds: readonly string[]) => void;
  /** Selects own units of a type, adding to selection in Add units mode. */
  selectType: (definitionId: string, scope: UnitTypeScope) => void;
};

export type GameSessionControls = BuildingPlacementControls &
  UnitTrainingControls &
  RallyControls &
  NetworkControls &
  UnitControls &
  AttackMoveControls & {
    mission: LoadedMission;
    audio?: AudioMixer;
    keyboard?: KeyboardBindings;
    showBuildings?: () => void;
    activateProductionSlot?: (index: number) => boolean;
    startPaused?: boolean;
    onMenu?: () => void;
    onResult?: (result: MissionResult) => void;
    /** Runs after each simulation tick and its result, with the tick count. */
    onTick?: (tick: number) => void;
    buildings?: readonly DefinitionButton[];
    economy?: EconomyElements;
    onReady?: (session: GameSession) => void;
    onDispose?: () => void;
    /** Updates after simulation ticks or changes to controls and selection. */
    onStateChanged?: (state: SidebarState & TopBarState) => void;
    /** Reveals details for an actor the player selected or placed. */
    showActor?: (actor: ObservedActor) => void;
    /** Receives grouped alerts after each tick. */
    onAlerts?: (alerts: readonly MissionAlert[]) => void;
    /** Shows a scenario popup once each time its trigger first holds. */
    onPopup?: (popup: ScenarioPopup) => void;
    remove?: HTMLButtonElement;
    animate?: HTMLInputElement;
    graphics?: GraphicsPreferences;
    cameraControls?: Pick<CameraControls, "bind">;
    /** Lets Backquote cycle a diagnostics panel through the mission's AI owners. */
    aiOverlay?: boolean;
    controlGroups?: ControlGroupElements;
    idleWorkers?: IdleWorkerElements;
  };

declare global {
  /** Available only in COTUW_BENCHMARK builds. */
  var cotuwBenchmark:
    | {
        prepare: (
          speed: number,
          options: Omit<BenchmarkProbeOptions, "now">,
        ) => BenchmarkProbe;
        measure: (
          probe: BenchmarkProbe,
          timing: BenchmarkTiming,
        ) => Promise<FrameMeasurement>;
        /** For frame-phase profiling. */
        scene: Scene;
      }
    | undefined;
}

export async function createGameSession(
  canvas: HTMLCanvasElement,
  minimapCanvas: HTMLCanvasElement,
  controls: GameSessionControls,
): Promise<GameSession> {
  const { mission } = controls;
  const { content } = mission;
  // Probes describe one session; the canvas outlives each.
  for (const probe of [
    "modelsReady",
    "missionResult",
    "simulationFault",
    "terrainReady",
    "actorReady",
    "tilePlacedActorCount",
  ])
    delete canvas.dataset[probe];
  canvas.dataset.difficulty = mission.scenario.setup?.difficulty ?? "normal";
  const map = createSessionMap(missionTerrain(mission), content.terrain);
  const graphics = controls.graphics ?? createGraphicsPreferences();
  const view = createGameView(canvas, map, {
    ...viewOptions(content.view),
    hardwareScaling: (ratio) =>
      hardwareScalingLevel(graphics.settings().renderScale, ratio),
  });
  try {
    return await assembleGameSession(
      canvas,
      minimapCanvas,
      controls,
      map,
      view,
      graphics,
    );
  } catch (error) {
    try {
      if (!view.scene.isDisposed) view.dispose();
    } catch (cleanupError) {
      console.error("Session cleanup failed.", cleanupError);
    }
    throw error;
  }
}

async function assembleGameSession(
  canvas: HTMLCanvasElement,
  minimapCanvas: HTMLCanvasElement,
  controls: GameSessionControls,
  map: TerrainMap,
  view: GameView,
  graphics: GraphicsPreferences,
): Promise<GameSession> {
  const { mission } = controls;
  const { content, definitions } = mission;
  const lifetime = createLifetime();
  const { own } = lifetime;
  view.scene.onDisposeObservable.add(() => lifetime.dispose());
  lifetime.defer(() => controls.onDispose?.());
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Polled, because the preference can change mid-session.
  const reducedMotion = () => motionQuery.matches;
  createTerrainMeshes(view.scene, map, {
    clips: content.clips,
    reducedMotion,
  });
  const simulation = createSessionSimulation(
    mission,
    map,
    // The benchmark AI scene holds its scale while the probe trains.
    import.meta.env.COTUW_BENCHMARK &&
      mission.scenario.id === BENCHMARK_SCENARIO_ID
      ? BENCHMARK_AI_CONCERNS
      : undefined,
  );
  own(simulation);
  const presentationOf = (id: string) => content.presentation[id];
  const names = new Map(
    definitions.map(({ id }) => [id, presentationOf(id)?.name ?? id]),
  );
  const frameEffects = own(
    createFrameEffectsView(view.scene, content.clips ?? {}, reducedMotion),
  );
  const assets = own(
    createSessionAssets({
      scene: view.scene,
      content,
      definitions,
      reducedMotion,
      frameEffects,
    }),
  );
  const { appearances, buildingAppearances, propAssets } = assets;
  const colorsByOwner = ownerColors(simulation.owners, content.view);
  // Created before the views, so it outlives every mesh that uses it.
  const ownerMaterials = own(createOwnerMaterials(colorsByOwner));
  const playerOwner = simulation.playerOwner;
  const player = simulation.viewOf(playerOwner);
  const issuer = { owner: playerOwner };
  // Builds a hidden marker for every authored site; `update` shows known ones.
  const materialsView =
    simulation.economy &&
    createMaterialsSitesView(
      view.scene,
      map,
      simulation.economy,
      content.materialsStages,
    );
  if (materialsView) own(materialsView);
  const explored = ({ x, z }: TileCoord) =>
    player.knowledge.fog?.isExplored(x, z) ?? true;
  const siteOn = <T extends { tile: TileCoord }>(
    sites: readonly T[],
    point: WorldPosition,
  ) => {
    const { x, z } = map.tileAtWorldPosition(point.x, point.z);
    return sites.find((site) => site.tile.x === x && site.tile.z === z);
  };
  /** A gathering site the player knows under a world point. */
  const siteAt = (point: WorldPosition) =>
    siteOn(activeSites(player.economy()), point);
  const fogOverlay = createFogOverlay(
    view.scene,
    map,
    new Color3(...content.view.clearColor),
  );
  own(fogOverlay);
  const fog = player.knowledge.fog;
  if (fog) view.camera.setFocusLimit(exploredFrontier(map, fog));
  const definitionsById = new Map(
    definitions.map((definition) => [definition.id, definition]),
  );
  const playerResource =
    factionResource(definitions, player.faction) ?? "materials";
  const startingActor = player.actors().own[0];
  if (startingActor) {
    const { x, z } = startingActor.worldPosition;
    view.camera.focusOnPoint(new Vector3(x, 0, z));
  }
  const actorViews = createActorViewRegistry(view.scene, map, appearances, {
    isHostile: (actor) => player.relationTo(actor) === "hostile",
    ownerMaterials,
  });
  own(actorViews);
  const contactShadows = own(
    createContactShadows(
      view.scene,
      map,
      definitions,
      view.lighting.sun.direction,
    ),
  );
  const tilePlacedViews = createTilePlacedActorViewRegistry(
    view.scene,
    map,
    definitions,
    buildingAppearances,
    { reducedMotion, ownerMaterials },
  );
  own(tilePlacedViews);
  const networkView = createSupportNetworkView(view.scene, map);
  own(networkView);
  const rallyView = createRallyPointView(view.scene, map);
  own(rallyView);
  const movementPath = createMovementPathView(view.scene, map);
  own(movementPath);
  const queuedOrders = createQueuedOrderView(view.scene, map, (order) => {
    switch (order.kind) {
      case "move":
      case "attack-move":
        return order.target;
      case "gather": {
        const site = economySites(player.economy()).find(
          ({ id }) => id === order.siteId,
        );
        return site && map.tileCenter(site.tile.x, site.tile.z);
      }
      case "service":
      case "attack":
        return player.shownActor(order.targetId)?.worldPosition;
    }
  });
  own(queuedOrders);
  const healthBars = createHealthBarView(view.scene, map);
  own(healthBars);
  const workerBadges = own(createWorkerBadgeView(view.scene, map));
  const combatEffects = createCombatEffectsView(
    view.scene,
    map,
    (style) => propAssets.get(style),
    reducedMotion,
  );
  own(combatEffects);
  const damageEffects = createDamageEffectsView(
    view.scene,
    (prop) => propAssets.get(prop),
    reducedMotion,
  );
  own(damageEffects);
  const regenerationEffects = createRegenerationEffectsView(
    view.scene,
    () => propAssets.get("regeneration"),
    reducedMotion,
  );
  own(regenerationEffects);
  const serviceEffects = own(
    createServiceEffectsView(view.scene, map, reducedMotion),
  );
  const birds = createAmbientBirdsView(map, mission.scenario.flocks ?? [], {
    bird: () => propAssets.get("bird"),
    explored,
    reducedMotion,
  });
  own(birds);
  const wreckView = createWreckView(view.scene, map, {
    appearanceFor: (id) => appearances.get(id),
    // Packs without the named debris use their shared rubble.
    rubble: ({ definitionId }) => {
      const id = content.presentation[definitionId]?.building?.rubble;
      return (id && propAssets.get(id)) ?? propAssets.get("rubble");
    },
    reducedMotion,
    ownerMaterials,
    topHeightFor: ({ actorId, definitionId, tilePlacement }) =>
      tilePlacement &&
      tilePlacedViews.topHeight({ id: actorId, definitionId, tilePlacement }),
    tilesFor: (wreck) =>
      wreckTiles(wreck, definitionsById.get(wreck.definitionId)!),
  });
  own(wreckView);
  const updateWrecks = (seconds: number) =>
    wreckView.update(
      simulation.wrecks,
      (wreck) =>
        (simulation.completedTicks - wreck.tick) * simulation.tickSeconds,
      WRECK_SECONDS,
      player.shows,
      seconds,
    );
  actorViews.update(player.actors().shownMobile, 1);
  tilePlacedViews.update(player.actors().placed, player.offlineIds());
  let simulationFaulted = false;
  let playing = !controls.startPaused;
  const audioScene = own(
    createAudioScene(
      content.audio,
      Object.fromEntries(
        definitions.map(({ id }) => [id, presentationOf(id) ?? {}]),
      ),
      controls.audio ?? SILENT_AUDIO,
      () => view.camera.focusPoint,
      player.faction,
    ),
  );
  /** World sounds play only while the mission runs; music continues. */
  const syncAudioActivity = () =>
    audioScene.setActive(playing && !simulationFaulted);
  syncAudioActivity();
  const missionAudio = createMissionAudio(
    audioScene,
    simulation,
    player,
    content.audio?.music?.holdSeconds ?? 0,
  );
  /** Finished missions and faults permit inspection only. */
  const halted = () => simulationFaulted || missionEnded(simulation.result);
  const canCommand = () => playing && !halted();
  const tools = createWorldTools();
  /** Placement and faults lock selection; finished missions stay inspectable. */
  const selectionUnlocked = () =>
    tools.active !== "placement" && !simulationFaulted;
  let controlsDirty = true;
  const markChanged = () => {
    controlsDirty = true;
  };
  const showActor = (actorId: string) => {
    const actor = player.shownActor(actorId);
    if (actor) controls.showActor?.(actor);
  };
  const radial = createRadialMenu(document.body, canvas);
  own(radial);
  /** The rendered center of shown actors; undefined once none remain. */
  const cameraPointFor = (ids: readonly string[]) => {
    const points = ids.flatMap((id) => {
      const actor = player.shownActor(id);
      if (!actor) return [];
      return [
        (player.isMobile(actor) && actorViews.groundPosition(id)) ||
          actor.worldPosition,
      ];
    });
    if (!points.length) return undefined;
    const sum = (axis: "x" | "z") =>
      points.reduce((total, point) => total + point[axis], 0) / points.length;
    return new Vector3(sum("x"), 0, sum("z"));
  };
  const focusActors = (ids: readonly string[]) => {
    const point = cameraPointFor(ids);
    if (point) view.camera.glideToPoint(point);
  };
  const followableIds = (ids: readonly string[]) =>
    ids.filter((id) => {
      const actor = player.shownActor(id);
      return !!actor && player.isMobile(actor);
    });
  const followActors = (ids: readonly string[]) => {
    const tracked = followableIds(ids);
    if (tracked.length) view.camera.follow(() => cameraPointFor(tracked));
  };
  /** Own mobile units of a type, in view or anywhere on the map. */
  const unitsOfType = (definitionId: string, scope: UnitTypeScope) => {
    if (scope === "view")
      return actorViews
        .actorIdsInRect(canvas, canvas.getBoundingClientRect())
        .filter(
          (id) => player.ownMobileActor(id)?.definitionId === definitionId,
        );
    return player
      .actors()
      .ownMobile.filter(
        (actor) =>
          actor.definitionId === definitionId && player.isMobile(actor),
      )
      .map(({ id }) => id);
  };
  const ownUnitIds = () =>
    input.selectedActorIds.filter((id) => !!player.ownMobileActor(id));
  const input = createCommandInput(canvas, view.scene, {
    actorIdForMesh: (mesh) => {
      const id =
        actorViews.actorIdForMesh(mesh) ?? tilePlacedViews.actorIdForMesh(mesh);
      // Committed state, since picking asks about every mesh.
      return player.shownActor(id)?.id;
    },
    movementTargetForMesh: (mesh) => {
      const tile = materialsView?.targetTileForMesh(mesh);
      return tile && map.tileCenter(tile.x, tile.z);
    },
    actorIdsInRect: (rect) => actorViews.actorIdsInRect(canvas, rect),
    sameTypeInView: (actorId) => {
      const unit = player.ownMobileActor(actorId);
      // Picking the unit proves it is visible even if its center is clipped.
      return unit ? [unit.id, ...unitsOfType(unit.definitionId, "view")] : [];
    },
    enabled: selectionUnlocked,
    pointerEnabled: () => !view.camera.primaryPanActive,
    canCommand,
    canSelect: (id) => !!player.shownActor(id),
    groundTargetMode: () => !!groundTarget(),
    onGroundTarget: (target, queued) => groundTarget()?.choose(target, queued),
    cancelGroundTarget: () => cancelGroundTargets(),
    canMove: (actorId) => !!player.ownMobileActor(actorId),
    canIssueAttack: (actorId) => {
      const actor = player.ownActor(actorId);
      // Unarmed units take the order so the receipt can report them.
      return (
        !!actor &&
        (player.isMobile(actor) ||
          !!definitionsById.get(actor.definitionId)!.weapon)
      );
    },
    moveLabel: (target) => {
      const tile = map.tileAtWorldPosition(target.x, target.z);
      const economy = player.economy();
      if (
        economy?.loot.some(
          (loot) =>
            loot.tile.x === tile.x &&
            loot.tile.z === tile.z &&
            collectsLoot(economy, playerOwner, loot),
        )
      )
        return "Collect";
      const workers = workersForSite(economy, siteAt(target)?.id);
      if (
        workers.some(({ actorId }) => input.selectedActorIds.includes(actorId))
      )
        return "Gather";
      return undefined;
    },
    siteAt: (target) =>
      siteOn(player.economy()?.cultivation?.sites ?? [], target)?.id,
    onSiteSelectionChanged: (siteId) => {
      materialsView?.setSelectedSite(siteId);
      minimap.refreshActors();
      canvas.dataset.selectedSite = siteId ?? "";
      controlsDirty = true;
    },
    onContextMenu: radial.show,
    focusActor: (actorId) => focusActors([actorId]),
    canFollow: (actorId) => followableIds([actorId]).length > 0,
    followActor: (actorId) => followActors([actorId]),
    service: (targetId, queued) => {
      const target = player.ownActor(targetId);
      // A target has one provider, even when several are selected.
      const provider =
        target &&
        serviceProvider(
          target,
          input.selectedActorIds.flatMap((id) => player.ownActor(id) ?? []),
          definitionsById,
          player.actors().own,
        );
      if (!target || !provider) return undefined;
      const command = {
        kind: "service",
        actorId: provider.id,
        targetId,
        ...(queued && { queued }),
      } as const;
      return {
        label:
          SERVICE_LABELS[
            definitionsById.get(target.definitionId)!.recoveryKind!
          ],
        run: () => simulation.submitCommand(command, issuer),
      };
    },
    tend: (buildingId) => {
      if (!canCommand()) return undefined;
      const workerId = player.tendWorker(buildingId, input.selectedActorIds);
      return workerId
        ? () =>
            simulation.submitCommand(
              { kind: "tend", actorId: workerId, buildingId },
              issuer,
            )
        : undefined;
    },
    canAttack: (actorId) => {
      if (!canCommand()) return false;
      const actor = player.shownActor(actorId);
      return !!actor && player.relationTo(actor) === "hostile";
    },
    submitCommand: (command) => {
      if (!canCommand()) return;
      const economy = player.economy();
      if (
        (command.kind === "move" || command.kind === "group-move") &&
        economy
      ) {
        const siteId = siteAt(command.target)?.id;
        for (const order of contextualMoveCommands(
          command,
          new Set(
            workersForSite(economy, siteId).map(({ actorId }) => actorId),
          ),
          siteId,
        ))
          simulation.submitCommand(order, issuer);
        return;
      }
      simulation.submitCommand(command, issuer);
    },
    onWorldSelectionChanged: (ids) => {
      if (ids[0]) showActor(ids[0]);
    },
    onSelectionChanged: (ids) => {
      audioScene.setSelection(ids);
      const actorId = ids.length === 1 ? ids[0] : undefined;
      actorViews.setSelectedActors(ids);
      tilePlacedViews.setSelectedActor(actorId);
      movementPath.setSelectedActors(ids);
      minimap.refreshActors();
      canvas.dataset.actorSelected = String(ids.length > 0);
      canvas.dataset.selectedActors = JSON.stringify(ids);
      canvas.dataset.selectedActor = actorId ?? "";
      controlsDirty = true;
    },
  });
  own(input);
  const minimap = createMinimap(view.scene, map, view.camera, minimapCanvas, {
    fog: () => player.knowledge.fog,
    reducedMotion,
    commandMode: () => tools.active === "attackMove",
    onCommand: (target, shiftKey) => {
      if (!explored(map.tileAtWorldPosition(target.x, target.z))) return false;
      return attackMove.choose(target, shiftKey || input.queueMode);
    },
    // Structures first, so unit markers draw over them.
    actors: () => [
      ...(player.economy()?.cultivation?.sites.map((site) => ({
        id: `cultivation-${site.id}`,
        worldPosition: map.tileCenter(site.tile.x, site.tile.z),
        tiles: [site.tile],
        color: [0.68, 0.4, 0.85] as Rgb,
        selected: input.selectedSiteId === site.id,
      })) ?? []),
      ...(player
        .economy()
        ?.sites.filter((site) => site.remainingMaterials > 0)
        .map((site) => ({
          id: `materials-${site.id}`,
          worldPosition: map.tileCenter(site.tile.x, site.tile.z),
          tiles: [site.tile],
          color: SITE_MINIMAP_COLOR,
        })) ?? []),
      ...(player.economy()?.loot.map((loot) => ({
        id: `materials-${loot.id}`,
        worldPosition: map.tileCenter(loot.tile.x, loot.tile.z),
        color: SALVAGE_MINIMAP_COLOR,
      })) ?? []),
      ...player.actors().placed.map((actor) => ({
        id: actor.id,
        worldPosition: actor.worldPosition,
        tiles: occupiedTilesFor(
          actor,
          definitionsById.get(actor.definitionId)!,
        ),
        color: colorsByOwner.get(actor.owner),
        selected: input.selectedActorIds.includes(actor.id),
      })),
      ...player.actors().shownMobile.map((actor) => ({
        id: actor.id,
        worldPosition: actor.worldPosition,
        color: colorsByOwner.get(actor.owner),
        selected: input.selectedActorIds.includes(actor.id),
      })),
    ],
  });
  let pendingRemovalId: string | undefined;
  let knownControlsTick = -1;
  let knownPlacementActive = false;
  /** The selected own building, while it can be sold, removed, or cancelled. */
  const removableActor = () => {
    const actor = player.ownActor(input.selectedActorId);
    if (
      !actor ||
      !isTilePlacedActor(actor) ||
      pendingRemovalId !== undefined ||
      !canCommand() ||
      placement.active
    )
      return undefined;
    return actor;
  };
  const refreshControls = () => {
    const economy = player.economy();
    const site =
      input.selectedSiteId &&
      economy?.cultivation?.sites.find(({ id }) => id === input.selectedSiteId);
    if (controls.remove) controls.remove.disabled = !removableActor();
    placement.update();
    network.refresh();
    rally.refresh();
    attackMove.refresh();
    groups.refresh();
    idleWorkers.refresh();
    training.refresh();
    economyControls?.refresh();
    controls.onStateChanged?.({
      actors: player.actors().shown,
      ownActors: player.actors().own,
      actorVersion: simulation.actorVersion,
      selectedActorIds: input.selectedActorIds,
      selectedSite: site
        ? cultivationSiteDetails(site, player.knowledge.seesTile(site.tile))
        : undefined,
      boxMode: input.boxMode,
      additiveMode: input.additiveMode,
      queueMode: input.queueMode,
      placementActive: placement.active,
      faulted: simulationFaulted,
      paused: !playing,
      speed: loop.speed,
      elapsedSeconds: simulation.completedTicks * simulation.tickSeconds,
      following: view.camera.following,
      ...(economy && {
        balances: resourceBalances(economy, playerOwner),
        resource: playerResource,
      }),
      objectives: simulation.objectives,
      result: simulation.result,
      relationTo: player.relationTo,
    });
    knownControlsTick = simulation.completedTicks;
    knownPlacementActive = placement.active;
    controlsDirty = false;
    raisePopup();
  };
  const refreshStaleControls = () => {
    if (
      controlsDirty ||
      simulation.completedTicks !== knownControlsTick ||
      placement.active !== knownPlacementActive
    )
      refreshControls();
  };
  const popups = createPopupTracker(
    mission.scenario.popups ?? [],
    {
      ownActors: () => player.actors().own,
      cultivation: () => player.economy()?.cultivation,
      seesTile: player.knowledge.seesTile,
    },
    mission.uiState,
  );
  const raisePopup = () => {
    if (halted() || !controls.onPopup) return;
    const popup = popups.next(placement.definitionId);
    if (popup) controls.onPopup(popup);
  };
  const alertTracker = createAlertTracker({
    nameOf: (id) => names.get(id) ?? id,
    roles: contentRoles(definitions, names, { faction: player.faction }),
  });
  const observeAlerts = () => {
    const economy = player.economy();
    const { own: ownActors, ownById } = player.actors();
    const cultivation = economy?.cultivation;
    return alertTracker.observe({
      tick: simulation.completedTicks,
      tickSeconds: simulation.tickSeconds,
      actors: ownActors,
      attacks: simulation.attacks,
      wrecks: player.wrecks(),
      support: player.support(),
      objectives: simulation.objectives,
      workerIds: economyWorkers(economy).map(({ actorId }) => actorId),
      sites: cultivation?.sites
        .filter(({ tile }) => player.knowledge.seesTile(tile))
        .map((site) => ({
          id: site.id,
          name: site.name,
          dormant: site.dormant,
          reopensAt: percent(site.recoverAt, site.capacity),
          position: map.tileCenter(site.tile.x, site.tile.z),
        })),
      cultivators: cultivation?.workers,
      blockedWorkerIds: blockedWorkerIds(economy, (id) => ownById.get(id)),
      growth:
        cultivation &&
        growthFeedback(
          ownById,
          cultivation.workers,
          definitionsById,
          mission.scenario.emergencyHeadquarters,
        ),
    });
  };
  const buildings = definitions.filter(
    (definition) =>
      definition.footprint && rosterIncludes(player.faction, definition),
  );
  const placementPreview = own(
    createPlacementPreview(
      canvas,
      view.scene,
      map,
      buildings,
      buildingAppearances,
      ownerMaterials,
    ),
  );
  const placement = createBuildingPlacement(canvas, map, simulation, player, {
    preview: placementPreview,
    tools,
    buildings: buildings.map((definition) => ({
      definition,
      name: names.get(definition.id)!,
      build: controls.buildings?.find(
        ({ definitionId }) => definitionId === definition.id,
      )?.button,
    })),
    controls,
    enabled: canCommand,
    pointerEnabled: () => !view.camera.primaryPanActive,
    workerIds: () => input.selectedActorIds,
    onPlaced: (actorId) => {
      input.select(actorId);
      showActor(actorId);
    },
    onStart: (definition) => {
      groups.close();
      input.setBoxMode(false);
      input.setAdditiveMode(false);
      input.setQueueMode(false);
      // Selected workers are the candidates that will tend growth.
      if (!definition.growth) input.select(undefined);
      raisePopup();
    },
    onInvalid: () => audioScene.emit("command.invalid"),
  });
  own(placement);
  const removeSelected = () => {
    const actor = removableActor();
    if (!actor) return;
    pendingRemovalId = actor.id;
    // Economy missions refund a sale; the construction sandbox removes freely.
    const sale = player.economy() ? "sell-actor" : "remove-actor";
    simulation.submitCommand(
      {
        kind: actor.construction ? "cancel-construction" : sale,
        actorId: actor.id,
      },
      issuer,
    );
    controlsDirty = true;
    if (controls.remove) controls.remove.disabled = true;
  };
  controls.remove?.addEventListener("click", removeSelected);
  lifetime.defer(() =>
    controls.remove?.removeEventListener("click", removeSelected),
  );
  const selectedOwnActorId = () => player.ownActor(input.selectedActorId)?.id;
  const roles = (actorId: string | undefined) =>
    contentRoles(definitions, names, {
      definitionId: player.ownActor(actorId)?.definitionId,
      faction: player.faction,
    });
  const training = createUnitTraining(simulation, player, controls, {
    names,
    roles,
    selectedActorId: selectedOwnActorId,
    unitDefinitionIds: () =>
      trainableUnitIds(player.ownActor(input.selectedActorId), definitionsById),
    enabled: () => canCommand() && !placement.active,
    paused: () => !playing,
  });
  own(training);
  const attackMove = createAttackMoveControls(simulation, player, controls, {
    tools,
    selectedMobileIds: ownUnitIds,
    enabled: () => canCommand() && selectionUnlocked(),
    changed: markChanged,
    onStart: () => {
      input.setBoxMode(false);
      input.setAdditiveMode(false);
      input.cancelGesture();
    },
  });
  own(attackMove);
  const rally = createRallyControls(simulation, player, controls, {
    tools,
    changed: markChanged,
    selectedActor: () => player.ownActor(input.selectedActorId),
    isProducer: (id) => !!definitionsById.get(id)?.production,
    enabled: () => canCommand() && !placement.active,
    onStart: () => {
      input.setBoxMode(false);
      input.setAdditiveMode(false);
    },
  });
  own(rally);
  const targeting = { attackMove, rally };
  const groundTarget = () => {
    const tool = tools.active;
    return tool && tool !== "placement" ? targeting[tool] : undefined;
  };
  const cancelGroundTargets = () =>
    tools.active !== "placement" && tools.cancel();
  const network = createNetworkControls(player, controls, {
    selectedActorId: selectedOwnActorId,
    tileSize: map.tileSize,
    supportHub: (actorId) => roles(actorId).supportHub,
  });
  const economyElements = controls.economy;
  const economyControls =
    player.economy() && economyElements
      ? createEconomyControls(economyElements, simulation, {
          definitions,
          names,
          owner: playerOwner,
          faction: player.faction,
          ownActors: () => player.actors().own,
          selectedActorId: selectedOwnActorId,
          enabled: () => canCommand() && !placement.active,
          focus: (tile) => {
            const { x, z } = map.tileCenter(tile.x, tile.z);
            view.camera.glideToPoint(new Vector3(x, 0, z));
          },
          selectSite: (siteId) => {
            if (selectionUnlocked()) input.selectSite(siteId);
          },
          seesTile: player.knowledge.seesTile,
          emergencyHeadquarters: mission.scenario.emergencyHeadquarters,
          economy: player.economy,
          offlineIds: player.offlineIds,
          positionForTile: (tile) => map.tileCenter(tile.x, tile.z),
          queueMode: () => input.queueMode,
        })
      : undefined;
  if (economyControls) own(economyControls);
  view.camera.setTouchPanFilter(
    (event) =>
      selectionUnlocked() &&
      !input.boxMode &&
      // Ground targeting ignores actors, so drags from them may pan too.
      (!!groundTarget() ||
        input.actorIdAt(event.clientX, event.clientY) === undefined),
  );
  const unitControls = createUnitControls(input, controls, {
    enabled: selectionUnlocked,
    changed: markChanged,
    focus: () => focusActors(input.selectedActorIds),
    toggleFollow: () => {
      if (view.camera.following) view.camera.cancelFocus();
      else followActors(input.selectedActorIds);
    },
  });
  own(unitControls);
  const groups = own(
    createControlGroupControls(controls.controlGroups, {
      saved: mission.uiState?.controlGroups,
      commands: (id) => !!player.ownMobileActor(id),
      selectedIds: () => input.selectedActorIds,
      select: (ids) => input.selectMany(ids),
      focus: focusActors,
      enabled: selectionUnlocked,
      changed: markChanged,
    }),
  );
  const idleWorkers = own(
    createIdleWorkerControls(controls.idleWorkers, {
      idleIds: player.idleWorkerIds,
      select: (ids) => input.selectMany(ids),
      focus: focusActors,
      enabled: selectionUnlocked,
    }),
  );
  if (controls.cameraControls)
    lifetime.defer(controls.cameraControls.bind(view.camera));
  view.camera.onViewChangedObservable.add(() => {
    controlsDirty = true;
  });
  view.camera.onPanChangedObservable.add(() => {
    input.cancelGesture();
    placement.cancelGesture();
  });
  input.select(undefined);
  if (controls.animate) {
    lifetime.defer(
      bindBuildingAnimationControl(controls.animate, graphics, motionQuery),
    );
  }
  let idleSeconds = 0;
  let pickupSeconds = 0;
  let previousFrameTime = performance.now();
  let knownActorVersion = simulation.actorVersion;
  let knownWreckActorVersion = simulation.actorVersion;
  let knownSelectionTick = simulation.completedTicks;
  /**
   * Selected actors and those in recent combat show health bars. Damaged and
   * regenerating actors show the effects their presentation names.
   */
  const drawn = {
    definitions: definitionsById,
    appearances,
    presentationOf,
    groundPositionOf: (id: string) => actorViews.groundPosition(id),
    buildingTopHeightOf: tilePlacedViews.topHeight,
    roofHeightOf: tilePlacedViews.roofHeight,
    map,
  };
  const updateHealth = (frameSeconds: number) => {
    const { bars, damaged, regenerating } = extractHealthAndDamageEffects(
      player.actors().shown,
      {
        ...drawn,
        completedTicks: simulation.completedTicks,
        tickSeconds: simulation.tickSeconds,
        selectedActorIds: input.selectedActorIds,
      },
    );
    healthBars.update(bars);
    workerBadges.update(
      extractWorkerBadges(
        player.economy()?.cultivation?.workers ?? [],
        player.actors().ownMobile,
        drawn,
      ),
    );
    damageEffects.update(damaged, frameSeconds);
    regenerationEffects.update(regenerating, frameSeconds);
  };
  /** What a shown mobile actor's appearance reflects from committed state. */
  const animationStateOf = (
    actor: ObservedActor,
    gathering: ReadonlySet<string>,
  ): ActorAnimationState =>
    actorAnimationState(
      actor,
      gathering,
      definitionsById,
      player.shownActor(actor.combat?.attack?.targetId),
      map,
    );
  const cancelInteractions = () => {
    radial.close();
    input.cancelGesture();
    groups.close();
    tools.cancel();
    controlsDirty = true;
  };
  /** Ends active interactions once the session halts. */
  const haltControls = () => {
    cancelInteractions();
    placement.fault();
    training.fault();
  };
  let shownResult: MissionResult["kind"] | undefined;
  /** Campaign victory pauses; final verdicts stop the mission. */
  const showMissionResult = () => {
    const result = simulation.result;
    if (!result || result.kind === shownResult) return;
    shownResult = result.kind;
    playing = false;
    syncAudioActivity();
    if (missionEnded(result)) {
      loop.stop();
      haltControls();
    } else {
      loop.pause();
      cancelInteractions();
    }
    canvas.dataset.missionResult = result.kind;
    controls.onResult?.(result);
  };
  const loop = startSimulationLoop(simulation, {
    paused: controls.startPaused,
    pumpMilliseconds: SIMULATION_PUMP_MILLISECONDS,
    maxCatchUpSeconds: MAX_CATCH_UP_SECONDS,
    beforeTick: () =>
      actorViews.capturePreviousPoses(player.actors().shownMobile),
    onFault: () => {
      simulationFaulted = true;
      syncAudioActivity();
      haltControls();
      canvas.dataset.simulationFault = "true";
    },
    afterTick: (tickOutcomes) => {
      // Feedback covers only the player's own orders.
      const outcomes = tickOutcomes.filter(({ issuer }) =>
        issuedByPlayer(issuer, playerOwner),
      );
      // Capture a destroyed building's height before its view leaves.
      if (simulation.actorVersion !== knownWreckActorVersion) {
        updateWrecks(0);
        knownWreckActorVersion = simulation.actorVersion;
      }
      // Pose committed buildings first; completion can share a tick with
      // their first activity or shot.
      if (
        simulation.buildingActivity.length ||
        simulation.attacks.some(({ attackerId }) => {
          const actor = player.shownActor(attackerId);
          return actor && isTilePlacedActor(actor);
        })
      )
        tilePlacedViews.update(player.actors().placed, player.offlineIds());
      const shownRemains = new Map(
        player
          .wrecks()
          .map((wreck) => [wreck.actorId, { ...wreck, id: wreck.actorId }]),
      );
      const markedTargets = new Set<string>();
      for (const hit of simulation.attacks) {
        const style = presentationOf(hit.attackerDefinitionId)?.attackEffect;
        const attacker = player.shownActor(hit.attackerId);
        const target =
          player.shownActor(hit.targetId) ?? shownRemains.get(hit.targetId);
        const showFrom = !!attacker || shownRemains.has(hit.attackerId);
        const showTo = !!target;
        if (style && (showFrom || showTo))
          combatEffects.hit(hit, style, {
            ...shotEnds(hit, attacker, target, drawn),
            showFrom,
            showTo,
          });
        if (attacker) {
          actorViews.play(hit.attackerId, "attack");
          tilePlacedViews.play(hit.attackerId, "attack");
        }
        if (player.shownActor(hit.targetId))
          actorViews.play(hit.targetId, "hit");
      }
      for (const { buildingId, kind, actorId } of simulation.buildingActivity) {
        if (player.shownActor(buildingId))
          tilePlacedViews.play(buildingId, kind);
        const trigger = ACTIVITY_TRIGGERS[kind];
        if (trigger && actorId && player.shownActor(actorId))
          actorViews.play(actorId, trigger);
      }
      minimap.refreshActors();
      const alerts = observeAlerts();
      missionAudio.observe(outcomes, alerts);
      for (const alert of alerts)
        if (alert.pulse && alert.position) minimap.ping(alert.position);
      if (alerts.length) controls.onAlerts?.(alerts);
      const moveStatus = unitControls.onOutcomes(outcomes);
      if (moveStatus) canvas.dataset.moveStatus = moveStatus;
      for (const outcome of outcomes) {
        placement.onOutcome(outcome);
        training.onOutcome(outcome);
        rally.onOutcome(outcome);
        economyControls?.onOutcome(outcome);
        const { command, accepted } = outcome;
        if (command.kind === "service" && accepted) {
          const target = player.shownActor(command.targetId);
          const provider = player.shownActor(command.actorId);
          const style =
            provider && presentationOf(provider.definitionId)?.serviceEffect;
          if (target && style && !markedTargets.has(target.id)) {
            markedTargets.add(target.id);
            combatEffects.markService(target.worldPosition, style);
          }
        }
        if (command.kind === "attack") {
          const target = player.shownActor(command.targetId);
          if (accepted && target && !markedTargets.has(target.id)) {
            markedTargets.add(target.id);
            combatEffects.markTarget(target.worldPosition);
          }
        }
        if (command.kind === "move" || command.kind === "attack-move") {
          if (accepted)
            canvas.dataset.actorTarget = `${command.target.x},${command.target.z}`;
          else movementPath.showRejectedTarget(command.actorId, command.target);
        }
        const removal = isCommandOf(command, ACTOR_REMOVAL_KINDS);
        if (removal && command.actorId === pendingRemovalId)
          pendingRemovalId = undefined;
      }
      showMissionResult();
      raisePopup();
      controls.onTick?.(simulation.completedTicks);
    },
  });
  lifetime.defer(() => loop.stop());
  showMissionResult();
  // Loading a mission records its state without raising alerts.
  observeAlerts();
  // Weighted clip seeks must precede Babylon's animation evaluation.
  const renderObserver = view.scene.onBeforeAnimationsObservable.add(() => {
    loop.advance();
    audioScene.update();
    // Hostiles can leave vision without any fog change, so check every tick.
    if (
      simulation.actorVersion !== knownActorVersion ||
      simulation.completedTicks !== knownSelectionTick
    ) {
      knownSelectionTick = simulation.completedTicks;
      input.retainSelection((id) => !!player.shownActor(id));
      const { placed } = player.actors();
      tilePlacedViews.update(placed, player.offlineIds());
      canvas.dataset.tilePlacedActorCount = String(placed.length);
      minimap.refreshActors();
    }
    if (simulation.actorVersion !== knownActorVersion) {
      knownActorVersion = simulation.actorVersion;
      groups.retain();
      controlsDirty = true;
    }
    if (placement.active) placement.update();
    fogOverlay.update(fog);
    if (fog) canvas.dataset.exploredTiles = String(fog.exploredCount);
    const known = player.economy();
    if (known) materialsView?.update(known);
    refreshStaleControls();
    const frameTime = performance.now();
    const frameSeconds = (frameTime - previousFrameTime) / 1000;
    previousFrameTime = frameTime;
    const graphicsSettings = graphics.settings();
    if (!reducedMotion() && graphicsSettings.buildingAnimations) {
      idleSeconds += frameSeconds;
    }
    if (!reducedMotion()) pickupSeconds += frameSeconds;
    tilePlacedViews.animate(idleSeconds, frameSeconds);
    materialsView?.animate(pickupSeconds);
    const { shown, shownMobile } = player.actors();
    combatEffects.update(frameSeconds);
    frameEffects.update(frameSeconds);
    updateWrecks(frameSeconds);
    birds.update(frameSeconds, graphicsSettings.ambientWildlife);
    const services = player.services();
    const working = new Set([
      ...player.workingIds(),
      ...services.map(({ providerId }) => providerId),
    ]);
    actorViews.update(
      shownMobile,
      loop.tickProgress(),
      frameSeconds,
      (actor) => ({
        ...animationStateOf(actor, working),
        workPaused: !playing,
      }),
    );
    contactShadows.update(
      graphicsSettings.contactShadows ? shown : [],
      actorViews.groundPosition,
    );
    serviceEffects.update(
      extractServiceEffects(services, player.shownActor, drawn),
      playing ? frameSeconds : 0,
    );
    // Other owners' routes would reveal their intent.
    movementPath.update(player.actors().ownMobile);
    // Other factions' queues would reveal their intent.
    queuedOrders.update(
      input.selectedActorIds.flatMap((id) => player.ownActor(id) ?? []),
    );
    updateHealth(frameSeconds);
    const support = player.support();
    networkView.update(
      support,
      placement.active ||
        network.visible ||
        !!support?.nodes.some((node) => node.actorId === input.selectedActorId),
    );
    rallyView.update(player.ownActor(input.selectedActorId)?.rallyPoint);
  });
  lifetime.defer(() =>
    view.scene.onBeforeAnimationsObservable.remove(renderObserver),
  );

  view.scene.onAfterRenderObservable.addOnce(() => {
    canvas.dataset.terrainReady = "true";
    canvas.dataset.actorReady = "true";
    canvas.dataset.tilePlacedActorCount = String(player.actors().placed.length);
  });

  let disposal: Promise<void> | undefined;
  const { dispose: disposeView, ...sessionView } = view;
  const session: GameSession = {
    ...sessionView,
    simulation,
    disposeAsync: () =>
      (disposal ??= (async () => {
        try {
          session.pause();
        } finally {
          try {
            await modelsReady;
            await waitForEnvironmentReady(view.scene);
          } finally {
            if (!view.scene.isDisposed) disposeView();
          }
        }
      })()),
    playing: () => playing,
    halted,
    faulted: () => simulationFaulted,
    pause: ({ keepInteractions = false } = {}) => {
      if (keepInteractions) radial.close();
      else cancelInteractions();
      if (!playing) return;
      playing = false;
      syncAudioActivity();
      controlsDirty = true;
      loop.pause();
    },
    resume: () => {
      if (halted() || disposal || playing) return;
      // Paused rendering settles to committed poses; resume must not rewind.
      actorViews.capturePreviousPoses(player.actors().shownMobile);
      playing = true;
      syncAudioActivity();
      controlsDirty = true;
      loop.resume();
    },
    speed: () => loop.speed,
    setSpeed: (speed) => {
      loop.setSpeed(speed);
      controlsDirty = true;
    },
    dismissPopup: (id) => {
      popups.dismiss(id);
      controlsDirty = true;
    },
    focus: (point) =>
      view.camera.glideToPoint(new Vector3(point.x, 0, point.z)),
    save: (info) =>
      serializeMission(
        mission.scenario,
        simulation.snapshot(),
        SIMULATION_TICK_SECONDS,
        { save: info, uiState: uiState() },
      ),
    selectActor: (actorId, additive = false) => {
      if (!selectionUnlocked()) return;
      input.select(
        player.shownActor(actorId)?.id,
        additive || input.additiveMode,
      );
    },
    selectActors: (ids) => {
      if (!selectionUnlocked()) return;
      input.selectMany(ids.filter((id) => !!player.shownActor(id)));
    },
    selectType: (definitionId, scope) => {
      if (!selectionUnlocked()) return;
      const ids = unitsOfType(definitionId, scope);
      if (ids.length) input.selectMany(ids, input.additiveMode);
    },
  };
  /** Player interface state for a save, absent while there is none. */
  const uiState = () => {
    const state = { ...popups.uiState(), ...groups.uiState() };
    return Object.keys(state).length ? state : undefined;
  };
  const modelsReady = assets.load({
    onBuildingUpdated: () => {
      tilePlacedViews.update(player.actors().placed, player.offlineIds());
    },
    onActorAppearanceUpdated: () => {
      actorViews.update(player.actors().shownMobile, loop.tickProgress());
      updateWrecks(0);
    },
    onPropLoaded: (id, asset) => {
      if (id === "cultivation-site") materialsView?.setCultivation(asset);
      else if (id === "materials-mound") materialsView?.setMound(asset);
      else if (id === "salvage") materialsView?.setSalvage(asset);
    },
    onModelsReady: () => {
      canvas.dataset.modelsReady = "true";
    },
  });
  const aiControllers = mission.scenario.ai ?? [];
  const aiOverlay =
    controls.aiOverlay && aiControllers.length
      ? createAiOverlay(canvas.parentElement!, simulation, aiControllers)
      : undefined;
  if (aiOverlay) lifetime.defer(aiOverlay.dispose);
  const whilePlacing = (action: () => void) => () => {
    if (!placement.active) return false;
    action();
    return true;
  };
  const shortcuts: Partial<Record<ShortcutId, () => boolean>> = {
    attackMove: attackMove.start,
    stop: () => input.stop() > 0,
    buildings: () => {
      controls.showBuildings?.();
      return !!controls.showBuildings;
    },
    rotate: whilePlacing(placement.rotate),
    idleNext: idleWorkers.next,
    idleAll: idleWorkers.selectAll,
  };
  for (const { id, slot, operation } of GROUP_SHORTCUTS)
    shortcuts[id] = () =>
      operation === "recall"
        ? groups.recall(slot)
        : groups.store(slot, operation);
  for (const [index, { id }] of PRODUCTION_SHORTCUTS.entries())
    shortcuts[id] = () => {
      // Cards must reflect this tick; the refresh may also raise a popup.
      refreshStaleControls();
      if (!worldKeyboardAvailable(canvas.ownerDocument)) return false;
      return controls.activateProductionSlot?.(index) ?? false;
    };
  const keyboard = controls.keyboard ?? DEFAULT_KEYBOARD;
  const gameplayShortcut = (event: KeyboardEvent) => {
    const action = keyboard.actionFor(event, tools.active === "placement");
    return action !== undefined && !!shortcuts[action]?.();
  };
  lifetime.defer(
    bindWorldShortcuts(
      canvas.ownerDocument,
      {
        // Pan mode, then tools, focus, and selection precede the menu.
        Escape: [
          view.camera.cancelPan,
          whilePlacing(tools.cancel),
          groups.escape,
          () => {
            if (simulationFaulted) return false;
            if (!cancelGroundTargets() && !view.camera.cancelFocus())
              return false;
            input.cancelGesture();
            return true;
          },
          input.deselect,
          () => {
            controls.onMenu?.();
            return !!controls.onMenu;
          },
        ],
        ...(aiOverlay && {
          Backquote: [
            () => {
              aiOverlay.toggle();
              return true;
            },
          ],
        }),
      },
      gameplayShortcut,
    ),
  );
  try {
    if (import.meta.env.COTUW_BENCHMARK) {
      globalThis.cotuwBenchmark = {
        prepare: (speed, options) => {
          const probe = attachBenchmarkProbe(simulation, {
            ...options,
            now: () => performance.now(),
          });
          lifetime.defer(probe.detach);
          session.setSpeed(speed);
          session.focus(map.worldPoint(map.width / 2, map.height / 2, 0));
          return probe;
        },
        measure: (probe, timing) =>
          measureFrames(probe, simulation, canvas, timing),
        scene: view.scene,
      };
      const benchmark = globalThis.cotuwBenchmark;
      lifetime.defer(() => {
        if (globalThis.cotuwBenchmark === benchmark)
          globalThis.cotuwBenchmark = undefined;
      });
    }
    controls.onReady?.(session);
  } catch (error) {
    try {
      await session.disposeAsync();
    } catch (cleanupError) {
      console.error("Session cleanup failed.", cleanupError);
    }
    throw error;
  }
  return session;
}

function viewOptions({ clearColor, lighting }: ViewStyle): GameViewOptions {
  return {
    clearColor: new Color3(...clearColor),
    lighting: {
      ...lighting,
      skyColor: new Color3(...lighting.skyColor),
      groundColor: new Color3(...lighting.groundColor),
      sunColor: new Color3(...lighting.sunColor),
      sunDirection: new Vector3(...lighting.sunDirection),
    },
  };
}
