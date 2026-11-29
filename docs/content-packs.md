# Content packs

A content pack holds the rules and presentation that missions share. Mission
files name a pack and its version in `scenario.content`. The game reads the
bundled packs through the same parser future mod packs will use.

## Files

- [`src/content/packs/base.json`](../src/content/packs/base.json) holds the
  Anomaly Response Command roster, Circle cultivation roster, and wildlife.
- [`src/content/packs.ts`](../src/content/packs.ts) lists the bundled packs.
- Change `version` whenever a change would alter how an existing save plays.
  Saves made against another version then fail to load with a clear message
  instead of continuing under different rules. Regenerate the bundled levels
  with `npm run levels` afterward so they name the new version.

## Layout

- `format` is `"cotuw-content"`; `formatVersion` is the schema version.
  Increment `formatVersion` for incompatible schema changes.
- `id`, `version`, and `name` identify the pack. The pack's `version` tracks
  gameplay compatibility independently of its schema version. Presentation-only
  edits that preserve compatibility do not require a pack-version increment.
- `actors` holds simulation actor definitions: stats, weapons, movement,
  footprints, costs, and timings. The simulation validates the ones a mission
  uses when it loads. Actor IDs must be unique, and every actor needs its
  name, description, and the model or building geometry its rules require.
- Weapons may set a nonnegative `buildingDamageBonus`, defaulting to zero,
  that each hit adds against a definition with a footprint. The
  [M1 roster](../DESIGN.md#m1-roster) defines its scaling rules.
- `materialsCost` and `lifebloomCost` are mutually exclusive common-resource
  prices. Paid jobs retain the amount; their definition selects the balance.
  `cultivation: { capacity, rate }` identifies a mobile Cultivator; a completed
  building with `cultivationDropoff: true` receives its cargo. `growth` names
  the worker and headquarters definitions for tended construction, and
  `infrastructure.slots` supplies capacity per headquarters actor.
- Mobile units with health may name `recoveryKind`: `biological`,
  `mechanical`, or `living-construct`. Unarmed providers name `restoration`
  with distinct `targetKinds` they serve, `range`, `acquisitionRadius`,
  `pursuitRadius`, and `healthPerSecond`. Distances are world units; all values
  are positive, with range no greater than acquisition and acquisition no
  greater than pursuit. Workers and buildings cannot also be providers.
- `cultivationSite` tunes cultivation sites that assembled maps create:
  `capacity`, `slowBelow`, `dormantBelow`, and `recoverAt` in resource units,
  and positive `regeneration` per second. Values use at most three decimal
  places, `dormantBelow` < `slowBelow` <= `capacity`, and `dormantBelow` <
  `recoverAt` <= `capacity`. Authored missions save each site's values.
- Optional `factionNames` maps simulation faction IDs to nonempty display
  names for the sidebar heading. Unnamed factions use a generic heading.
- Optional `skirmishExcludedBuildingIds` lists distinct building definition IDs,
  such as Relay Stations, that assembled skirmishes leave out of
  `qualifyingDefinitionIds`.
- `movementProfiles` prices each terrain type and slope for ground movement.
- Optional `aiProfiles` lists the behavior scenarios assign to AI owners. Each
  has a distinct `id`, `roundSeconds` between planning rounds, positive
  `concernsPerTick` and `commandsPerTick` limits, and `postures`. `postures`
  must include `establishing`; a posture it omits is forbidden. Each posture
  lists `{ concern, budget, forces, essential? }` by priority: `concern` names
  built-in code, and `budget` and `forces` are nonnegative relative shares.
  `tuning` holds the concerns' thresholds and timing, with distances in tiles,
  durations in seconds, and odds as strength ratios. Every value is required
  and unknown keys are rejected; `AiTuning` in `simulation/ai-tuning.ts`
  documents each one. Optional `tuning.plans` maps a listed concern to its
  build-plan section, which that concern's `planSpec` validates. A profile
  supplies sections for exactly its listed concerns with a `planSpec`.
  Each concern's plan type documents its values.
- A `forces` plan sets `rallyTowardIncome` to try rally positions offset from
  the nearest known resource site toward headquarters. `rallyTiles` lists
  the offsets in order. The fallback places rallies away from headquarters,
  measured from the producer.
- Relative asset `url` values resolve against the page. The bundled pack uses
  paths such as `assets/models/wolf.glb` to support hosting under a subpath.
- `presentation` maps actor IDs to what the player sees:
  - `name`, `description`, and optional `build` or `train` button labels.
    `build.order` optionally sets the construction card's nonnegative sort
    order; omitted values use zero, and ties retain actor definition order.
    Build actions require a footprint; train actions require movement and no
    footprint. Construction ordering does not reorder unit cards.
  - Optional `portrait` selects a production card illustration from
    `PORTRAIT_IDS` in `content/presentation.ts`. Circle actors bind distinct
    portraits. Omitted portraits fall back to a generic gameplay-role icon.
  - `attackEffect` is `"tracer"`, `"bolt"` (violet Circle focus fire),
    `"bite"`, `"strike"` (a construct's splintering melee blow), or
    `"rocket"`, a launcher streak with a `rocket-impact` burst.
    Optional `attackAnchor` is the muzzle's `[x, y, z]` in model space; on
    buildings it uses tile units above the roof. Mobile actors otherwise use
    their attack frame effect's anchor.
  - `serviceEffect` on a restoration provider is `"medical"`,
    `"mechanical"`, `"healing"` (a Circle leaf), or `"construct-repair"` (a
    thorned sprig). It selects the symbol shown on service orders and above
    actively serviced targets.
  - `damageEffect` is `"mechanical"` smoke and fire, `"biological"` drops, or
    `"living"` falling leaves and violet leaks, adding wood fragments when
    critical. Effects show at 60% health or below; absent shows none.
  - `regenerationEffect: true` shows the `regeneration` prop while a visible
    wolf is actively healing. Its idle clip freezes under reduced motion.
  - `model` is a GLB with clips under `glb`, or a built-in procedural model
    under `builtin`, such as `"wolf"`, with an optional `scale`. GLB `clips`
    name `idle`, `locomotion`, optional `run`, `turn`, `aim`, `work`,
    `deploy`, `stow`, trigger, and `death` clips, as
    [actor assets](actor-assets.md) describes. `rig` defaults to
    `"skeletal"`; `"rigid"` permits articulated models without a skin. An
    optional GLB `scale` changes the mesh size; bounds and cycle distance use
    final world units. The base pack uses generated GLBs for every actor.
  - `frameEffects` on mobile models maps a trigger to a clip played once on a
    camera-facing square. Triggers are `attack` on dealt hits, `hit` on
    surviving targets, and `unload` on cargo delivery. Each names its `clip`,
    the sheet at `url`, its `size` in world units, and an `anchor` in the
    actor's model space: `[x, y, z]` from its ground point, facing +Z.
  - `building` sets a tile-placed actor's height, colors, and optional
    built-in `details`, such as `"command-center"`, or a `glb` with `url`, an
    optional `idle` clip, optional `activities` that name a clip for `exit`,
    `delivery`, or each fired `attack`, and an optional `aimNode` yaw pivot.
    A building cannot name both kinds of art. Optional `rubble` names the
    debris prop it collapses into, `"rubble"` by default or
    `"living-rubble"`.
- Optional `audio` defines clips, cue variants, global event sequences, default
  object bindings, and exploration and combat music.
  `presentation[actorId].audio` assigns named events and state loops to one
  actor definition, overriding the defaults. See [gameplay audio](audio.md) for
  the schema, supported mission events, and extension points. Audio bindings
  are validated even on unused presentation entries.
- `props` names generated `foundation`, `scaffold`, `rubble`,
  `living-rubble`, `materials-mound`, `cultivation-site`, `leaf`,
  `fragment`, `leak`, `salvage`, `tracer`, `rocket`, `rocket-impact`, `bolt`,
  `bite`, `strike`, `smoke`, `fire`, `wound`, `regeneration`, and `bird` GLBs
  with `url` and an optional `idle` clip.
- `surfaces.textures` maps IDs to tiling images with a `url` and the `relief`
  of the normal map derived from them. `surfaces.finishes` maps IDs to a
  `texture`, its `uvScale` in repeats per model unit, optional `metallic` and
  `roughness`, and either a `tint` that replaces albedo with the texture or
  `detail: true`, which multiplies a bright grayscale detail map over vertex
  and owner colors. Any actor, building, or prop GLB may add `surfaces`,
  mapping its material names to finish IDs; unbound materials keep their
  look. The schema lives in `src/content/surfaces.ts`.
- `materialsStages` lists `{ above, scale }` in descending order. A remaining
  fraction strictly greater than `above` uses that scale. Cutoffs lie in
  `[0, 1)`, scales are positive and decrease, and the last cutoff is zero.
  The base pack has four nonempty stages; exhausted markers disappear.
  Omitting this field uses the base four-stage defaults.
- `clips` maps IDs to frame-sequenced textures. `columns` and `rows` divide a
  sprite sheet into equal cells numbered row by row from the top left.
  `frames` lists `{ cell, seconds }` in play order, and `playback` is
  `"loop"`, `"ping-pong"`, or `"once"`. Sheet dimensions must divide into
  whole-pixel cells. Clip validation and timing live in
  `src/content/texture-clip.ts`; GPU frame loading lives in
  `src/render/texture-clip.ts`.
- `terrain.tileTypes` defines textured layers. Each pins a `slot` so optional
  layers stack consistently. A layer marked `layerAlphaOnly` ignores its
  image's alpha, so the layer color alone controls opacity; the water image
  varies opacity across ripple crests. `clip` plays a clip from the sheet
  at `url`, and `clipPhase` delays each tile by `u` seconds per tile along x
  and `v` along z. Every cell must repeat without a seam. `scale` sets repeats
  per tile. Optional `slopeFade: { start, end }` fades alpha from full at grade
  `start` to none at grade `end`, measured as rise over horizontal run; an
  `end` below `start` shows the layer on steep ground only. The steepest tile
  at each shared corner sets its fade, and the minimap applies it per tile.
  Fully faded tiles draw nothing. The base grass layers fade out between grades
  0.5 and 1.25; the rock layer fades in between 0.7 and 1.4.
- `terrain.layers` lists, for each terrain type, its layers from the bottom:
  - `variation` adds a gentle per-tile tint.
  - `variants` lists alternate tile types picked per texture repeat to break
    up tiling; they must share the primary type's `slot` and `scale`.
  - `coverage` shows the layer on that share of tiles in a fixed pattern.
  - `shoreFade` fades the layer from the terrain's edge to its center using
    `terrain.shore`.
- The terrain style schema and its validation live in
  `src/content/terrain-style.ts`; `src/render/terrain-style.ts` builds each
  tile's layers from it.
- `view` sets the background color, lighting, and `ownerColors`: at least
  two distinct colors, with one for every mission owner. Colors are assigned
  in `state.owners` order and mark owners on models and minimap markers.

Built-in models and building details live in
[`builtin-models.ts`](../src/render/builtin-models.ts). Loading rejects a pack
that names one the build lacks. Parsing validates presentation, lighting,
textures, and terrain layers before a mission can use the pack. Cached packs
are immutable; editing a loaded mission cannot change another mission's rules.

## Generated sprite sheets

[`scripts/sprite-sheet.ts`](../scripts/sprite-sheet.ts) draws seamless frames
and packs them into sheets.
[`scripts/grass-sheet.ts`](../scripts/grass-sheet.ts) builds the dense and
sparse grass sheets, whose cells each span four tiles so repeats are hard to
spot. Run `npm run assets:grass` after changing it and copy the printed clip
and minimap colors into the pack.
[`scripts/muzzle-flash-sheet.ts`](../scripts/muzzle-flash-sheet.ts) builds the
muzzle flash; run `npm run assets:effects` after changing it and copy the
printed clip into the pack. Effect cells must be transparent at their edges.
The unit tests fail while a committed sheet or clip differs from what its
script builds.
