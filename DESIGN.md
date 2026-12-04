# Design

This is the living design source of truth. Keep entries concise; add detail only
when it informs an implementation or content decision.

The playable build contains the ARC M0 mission, construction sandbox, and
Circle introduction. M1's two-faction skirmish is the active
development target; [TODO.md](TODO.md) owns task order and progress. Game-wide
rules below include accepted systems that are not yet implemented. The
mission sections describe the playable build.

## Vision

_Citadels of the Unquiet World_ is an approachable science-fantasy real-time
strategy game. Players build bases, control territory, assemble combined-arms
forces, and fight across a living world that becomes progressively more hostile.
The title remains tentative until a formal trademark review is warranted.

## Setting and story

Humanity is beginning interstellar exploration when an alarming signal draws the
Anomaly Response Command to a damaged frontier world. ARC encounters the Circle
of Repose, an elven pilgrimage that arrived first in response to a prophecy
commanding it to quiet the Unquiet.

Neither expedition initially understands the world's citadels, lost caches, or
ancient inhabitants. ARC seeks to secure and exploit them; the Circle believes
they are essential to its pilgrimage. Each side first treats the other as the
central antagonist.

The expeditions' meeting is humanity's first known contact with another
intelligent people. The player is an abstract battlefield leader rather than
a named protagonist.

The mid-to-late campaign reveals the Everwake: ancient inhabitants who changed
themselves into deathless demonic forms, devastated their world, and were
imprisoned by the citadels. They call their transformation ascension and call
the player the Chainbearer. ARC and the Circle must eventually cooperate against
the crisis their conflict helped release.

## Gameplay pillars

1. **Readable combined-arms warfare** — classic base building, production,
   scouting, counters, and positional tactics.
2. **Meaningfully asymmetric factions** — factions differ in economy,
   infrastructure, mobility, defense, and battlefield tools.
3. **A living hostile world** — ancient sites, unstable wards, corruption, and
   world events create strategic decisions beyond attacking the opponent.
4. **Approachable strategic depth** — scouting, planning, and map control
   matter more than extreme actions-per-minute.
5. **Small playable core first** — expand only after the basic RTS loop is
   fun.

## Requirements and scope

- 3D world with an isometric/top-down strategy camera.
- Visual readability over photorealism.
- Desktop first: Windows and macOS through Tauri.
- The core remains browser-runnable, including compact phone and tablet
  landscape layouts with touch-style input.
- Linux/SteamOS and native Android and iOS builds are future targets.
- Eventual small-session multiplayer, roughly 2-8 players; no massively
  multiplayer features.
- Data-driven game content to support balancing, campaigns, and eventual mods.
- Original setting, names, art, and lore.

## Technical direction

- Native packaging: Tauri 2
- Web build: Vite
- Package manager: npm
- Language: TypeScript
- 3D rendering: Babylon.js
- Model geometry, materials, skeletons, and animations are generated offline
  into glTF 2.0 binary assets (`.glb`). Texture files, including sprite sheets,
  are generated offline into PNGs. Seeded generators are the source of truth;
  committed output must match them. The exceptions are AI-generated images
  made for this project: title and faction illustrations, the application
  icon, and tiling model surface textures that content binds to GLB
  materials. Production portraits are rendered from the models by script.
- Infantry and wolves use skeletal GLBs; vehicles and building machinery may
  use articulated node clips. Content packs reference the generated files.
  Terrain heightfields and placement transforms remain map-dependent rendering
  geometry; interface overlays remain renderer-owned.

The core game remains browser-runnable. Tauri-specific functionality must stay
behind platform-service boundaries so simulation, rendering, and UI remain
portable.

The simulation advances in fixed ticks counted from real time, independent of
rendering. Players, NPC AI, and mission scripts change actors only through
serializable commands queued for the start of the next tick. Rendering
interpolates between immutable states from the last two committed ticks. A tick
commits actor, footprint, and terrain state atomically; invalid behavior output
permanently faults the simulation and restores the last committed state.

Catch-up work is bounded per clock pump; further owed ticks stay pending until
later pumps run them. Speed changes preserve both whole and fractional owed
ticks. Render interpolation holds at the latest committed pose while catching
up. Pausing discards outstanding catch-up time; resuming starts from the
current time, so inspection and paused time never advance the mission.

See [runtime extension contracts](docs/runtime-boundaries.md) for behavior,
clock, and resource ownership boundaries.

### UI module ownership

- UI features own their markup, behavior, styles, and cleanup through explicit
  mount roots, view data, and semantic callbacks. Use plain TypeScript, DOM,
  native dialogs, and feature CSS through Vite.
- The application owns mission loading, replacement, restart, and persistence
  operations. Dialogs own panel transitions, focus, dismissal, and pause/resume
  coordination. Session code owns simulation, rendering, and world controls;
  UI reads content and player-visible state through those existing boundaries.
- Keep one content-driven sidebar for both factions. Share base controls and
  layout classes; keep feature details and compact rules with their owners.
  The document owns the shell, canvases, and feature mount points.
- Sidebar sections create native elements in TypeScript and own adjacent CSS.
  Content defines catalogs, labels, costs, and capabilities; player-visible
  state determines relevant actions and their availability. Keep nodes stable
  across updates. Session controls receive explicit typed element references
  and submit commands through the existing simulation boundary.
- Preserve headless preparation, lazy renderer startup, deterministic gameplay,
  and platform-service isolation.

[UI ownership](docs/ui-ownership.md) defines the module interfaces, lifetime
contracts, and behavior checks.

## Mission terminology

- A campaign is a faction's long-form narrative and progression.
- A story point is a campaign beat that may contain dialogue, choices, and one
  or more missions.
- A mission is one authored, playable scenario. It owns objectives, scripts,
  result, free play, saves, restart, and replay.
- A scenario is the immutable authored setup from which a mission starts.
- A session is one continuous runtime instance of a mission. It is not the
  general name for playable content.

## Core mission

The traditional RTS loop is to establish a base, gather resources, construct
production, train forces, scout, expand, and defeat mission opposition. The
world may also contain neutral or local forces, unknown structures, objectives,
and environmental pressure rather than only conventional faction bases.

Resource denial is a strategy for both players and faction AI: disrupting
gatherers, delivery buildings, or resource access reduces future spending and
reinforcements. Existing stockpiles and forces remain available, so income loss
does not automatically end an offensive.

## Factions

### Anomaly Response Command

ARC is the human military expedition sent to investigate the signal. Its
identity centers on machines, explosives, artificial intelligence, disciplined
organization, industry, and connected infrastructure. Its campaign addresses the
player as **Commander** and is the recommended first campaign.

Its selected early names are **Command Center**, **Materials Refinery**,
**Harvester**, **Field Barracks**, **Trooper**, **Scout**, **Medic**, and
**Mechanic**.

### Circle of Repose

The Circle is an elven pilgrimage, not all elven civilization. The elves are a
post-industrial, interstellar people attuned to nature; their ships, structures,
and vehicles are alive. The Circle cultivates rather than extracts and addresses
the player as **Guide** or **Guide of the Circle**. Its campaign is intended for
players with more RTS familiarity.

Its selected parallel names are **Heartgrove**, **Lifebloom Conservatory**,
**Cultivator**, **Musterhall**, **Sentinel**, **Wayfinder**, **Healer**, and
**Artificer**.

### The Everwake

The Everwake are the concealed world antagonists and remain non-playable. ARC
and the Circle do not initially know what the Unquiet are. The Everwake's
identity, self-name, and demonic nature are revealed only in the middle or later
story.

## Ownership and relationships

- An actor's controlling owner is independent of its faction type. Faction
  type identifies its roster, capabilities, construction rules, and
  presentation; ownership identifies the participant that controls it.
- Commands are authorized against the issuing owner's actors. Construction
  creates actors for the issuing owner; trained units inherit their producer's
  owner. Using allied headquarters does not change ownership. Mission-script
  command authority is specified separately by the scenario.
- An owner may control multiple bases and actors from one or several faction
  types. Separate owners may also cooperate as allies. Missions may use either
  arrangement or combine them.
- A base's infrastructure queue and capacity belong to its central headquarters,
  a Command Center or Heartgrove. One owner may operate several independent
  bases. Unit-training queues belong to individual production buildings.
  Each operational headquarters roots its own base. An additional headquarters
  uses an eligible existing base's construction queue until completed, then
  supplies its own queue and baseline capacity. Emergency recovery is the
  skirmish-specific exception below.
- New construction is automatically assigned to the nearest eligible,
  operational headquarters; stable actor IDs break equal-distance ties. The
  building retains that base affiliation when support networks overlap or a
  closer headquarters becomes available. Its repair and upgrade work uses the
  assigned headquarters' infrastructure queue.
- An eligible headquarters must be compatible with the building's faction
  rules and satisfy that faction's infrastructure conditions. ARC requires a
  support connection; the Circle does not require a support chain. Headquarters
  handle only their owner's work by default. Scenarios may separately permit
  access to compatible allied headquarters' infrastructure queues, independently
  of support coverage sharing. Jobs then compete for the allied headquarters'
  slots; the building keeps its owner, whose available resource balances pay for
  the work.
- If its headquarters is destroyed or becomes ineligible and the mission
  continues, a surviving building automatically joins the nearest eligible,
  operational headquarters.
  Outstanding infrastructure work keeps its payment, progress, and priority,
  and follows the receiving headquarters' slot limits. If none is eligible,
  work pauses until one becomes available. Training queues remain on their
  surviving producers and follow their normal operational requirements.
  The M1 skirmish permits the narrow headquarters-recovery exception in
  [skirmish results](#m1-skirmish-results).
- Each pair of distinct owners has one mutual relationship: allied, neutral,
  or hostile. Matching faction types do not imply an alliance, and different
  faction types do not imply hostility. Fixed teams can be expressed through
  these owner-to-owner relationships. A pair without an authored relationship
  is neutral. Mission behavior may restrain a hostile force from initiating
  attacks without changing its relationship.
- Units do not automatically engage neutral owners, and ordinary Attack orders
  cannot provoke hostility. A mission event or explicit mission decision must
  first change the relationship to hostile.
- Allied owners share vision and detection under the existing rules without
  gaining control over one another's actors.
- Every actor has exactly one owner. Neutral actors, such as wildlife, belong
  to an owner of their own rather than to no owner.
- Under fog of war every owner, including AI-controlled ones, has its own
  vision and detection. No owner may act on events it has no way of seeing.
- Vision, exploration, observations, and private economic and queue state are
  scoped by owner. Other owners' actors are inspected through detection rules;
  sharing a service does not grant command authority over their actors or jobs.
- Owner rule previews use owned and detected actors, remembered building
  footprints, known resources, and debris the owner currently sees. Unseen
  changes cannot affect a preview. Previews are advisory: commands still
  validate against the actual world and may fail on an unseen obstruction,
  without spending resources or interrupting a worker.
- Loot pays its whole reward once to the owner of the nearest mobile unit
  reaching it, with stable actor IDs breaking ties. Owners holding no
  stockpile of its resource, such as wildlife, cannot collect it.
- Objectives identify relevant owners independently of faction type. A rule
  may also restrict faction types or name specific actor IDs. Skirmish result
  conditions, including rebuilt headquarters, are specified separately.
- Mission events may form or break alliances and change owner pairs between
  allied, neutral, and hostile during play. A change updates both directions
  together through the deterministic simulation boundary and is preserved in
  saves. Relationship changes do not transfer actor ownership or faction type.
- Ending an alliance stops shared live vision and detection, resource sharing,
  construction support, and allied headquarters queue access between those
  owners. Shared pools separate under the division rules below. Learned terrain
  remains explored. Buildings whose headquarters becomes ineligible
  automatically reassign under the same preservation and capacity rules as
  headquarters loss; work pauses if no eligible headquarters remains. AI
  operations reassess under the existing operation rules.
- These game-wide rules support opposing forces of the same faction type,
  reluctant allies, joint bases, and future team or cooperative play. M1's
  player-facing matchup remains ARC versus Circle.

The [M1 checklist](TODO.md) tracks implementation of these ownership rules.

## Economy and construction

- The full game uses three parallel resource roles with faction-specific names
  and collection presentation.
- ARC's common resource is **Industrial Materials** or **Materials**; the
  Circle's is **Lifebloom** or **Bloom**.
- ARC's rare resource is **Strategic Catalysts** or **Catalysts**; the Circle's
  is **Ley Resonance** or **Resonance**.
- The exotic Everwake resource has no selected name. It is absent from the UI,
  tracking, and spending until the story reveal, then funds rare adaptations of
  Everwake capabilities from relics, lost caches, and citadels. Earlier ancient
  discoveries are story events rather than currency sources.
- One worker gathers both common and rare yields from data-driven sites: ARC's
  **Harvester** returns to a **Materials Refinery**, while the Circle's
  **Cultivator** returns to a **Lifebloom Conservatory**.
- ARC extracts faster but exhausts or permanently damages its sources. Circle
  cultivation is slower and renewable, with limited throughput and temporary
  dormancy and recovery under heavy use. Exact rates and capacities are tunable.
- Circle sites hold a renewable reserve that replenishes over time, including
  during active cultivation. Workers draw from that reserve; modest use can
  remain sustainable, while heavier use drains it toward dormancy. Output
  falls as the reserve approaches exhaustion, providing an incentive to rest
  or rotate sites. A site becomes dormant at a low reserve threshold, stopping
  cultivation before complete exhaustion.
- Initial Circle dormancy thresholds are 10% reserve to enter dormancy and 60%
  to reopen. Dormant sites replenish automatically without a worker, payment,
  manual reactivation, or additional cooldown timer. Thresholds are data-driven
  tuning values.
- Cultivation runs at full speed from 60% to 100% reserve. Below 60%, speed
  declines linearly to 50% just above the 10% dormancy threshold. Slowing
  cultivation increases cargo-filling time without changing the site's
  common-to-rare yield ratio. These are initial data-driven tuning values.
  Sites show Healthy, Strained, or Dormant states; a dormant site remains
  Dormant throughout recovery until it reopens at 60%.
- Clicking a known cultivation site selects it when no selected unit can
  receive a move order. Otherwise Cultivators gather and other selected
  movers go there. Selected sites show a reserve bar and percentage,
  cultivation efficiency, and state. Site summaries mark remembered values as
  last seen, and dormant sites show the reserve needed to reopen. Workers
  assigned to a dormant site can wait for recovery. A visible site entering
  dormancy while the player's Cultivators are assigned to it produces one
  notification per transition. The common-to-rare yield ratio remains hidden.
- Cultivators waiting for recovery, unable to deliver, or on a blocked route
  show distinct overhead badges. Growing buildings and their tending workers
  name the same state: growing, untended, without an eligible headquarters,
  tending route blocked, worker travelling, or waiting for capacity.
- Cultivation sites have no fixed worker limit or aggregate output cap. Each
  active Cultivator contributes at the site's reserve-adjusted rate, and all
  cultivation draws from the same site reserve. Light use can be sustainable;
  concentrating workers increases immediate output and can force dormancy.
- Initial site capacity is 100 reserve units, regenerating 1 unit per second
  up to capacity. Each Cultivator gathers 1 resource unit per second at full
  speed, consuming an equal amount of reserve, and carries 30 resource units.
  One Cultivator is sustainable; heavier simultaneous cultivation can drain
  the site. Dormant recovery from 10% to 60% takes 50 seconds. These values
  are data-driven starting points to refine with the Circle introduction.
- Cultivators retain their assigned site through dormancy. They deliver any
  partial cargo to a Conservatory, then wait at a reachable position near the
  site and resume cultivation automatically when it reopens. They do not seek
  another site automatically; changing sites requires a manual order.
- For each delivery trip, Cultivators automatically choose the reachable
  Conservatory belonging to their owner with the lowest terrain-adjusted
  walking cost to an entrance, breaking ties by building ID. They have no
  fixed Conservatory assignment. If none is reachable, they retain their
  cargo and show a blocked-delivery warning.
- Move, Stop, and construction orders interrupt cultivation immediately while
  preserving cargo, without a delivery detour. A new Gather order at another
  site delivers existing cargo before beginning cultivation there. Explicit
  interruption ends the prior cultivation order; resuming requires a new
  Gather order. Dormancy keeps Gather active, so orders queued behind it wait
  through dormancy and recovery.
- Sites have an internal common-to-rare yield ratio. Starting sites favor
  common resources; richer rare yields encourage expansion. Scouting provides
  no quality grade or exact ratio; players learn from collected output. A
  contextual tip may explain mixed yields when first encountered.
- Resources use unlimited global stockpiles per owner by default. Materials
  and Lifebloom remain distinct balances even when one owner controls both
  faction types; Catalysts and Resonance follow the same rule when available.
  Deposited resources are not tied to storage buildings and survive building
  loss.
- Scenarios may explicitly enable shared resource pools, including for future
  cooperative play. Each pool holds one resource type; Materials and Lifebloom
  cannot fund one another's costs. An alliance alone does not pool resources;
  allies pool when the scenario also grants resource sharing between them.
  Owners joined through sharing allies belong to the same pools, which cover
  every resource type their members hold. Multiplayer remains outside M1.
- When a shared resource pool separates, its remaining balance is divided
  equally among its owners by default. Scenarios may specify a different
  division. Previous spending is not reversed, and division preserves the
  remaining total. Stable owner IDs resolve indivisible remainders.
- Construction pays its full cost and reserves its footprint on placement,
  including queued work. Cancelling unfinished construction gives a full refund.
- ARC places blueprints directly within construction support. No builder unit
  is required.
- Circle construction requires continuous tending by a Cultivator at the
  growing building. Tending commits the worker instead of gathering. Growth
  advances only while its assigned Cultivator is present and the job has an
  available Heartgrove infrastructure slot. Only one Cultivator tends a
  building at a time; extra workers do not accelerate growth.
- Losing the tending worker or its ability to reach tending range pauses
  growth without losing payment or progress. Untended work yields its slot.
  The player selects a replacement Cultivator and issues Tend on the unfinished
  building to resume without paying construction costs again, under the normal
  infrastructure queue rules. Replacement is manual. Completion releases the
  tending assignment.
- Cultivators may grow Circle buildings on explored, valid terrain they can
  reach, without growth-area coverage or a chain of supporting buildings.
  Ordinary footprint, terrain, and occupancy rules still apply.
- Completed Circle buildings operate and provide vision independently of a
  Heartgrove support chain. Construction, repair, and upgrades still use the
  assigned eligible operational Heartgrove's infrastructure slots. Losing that
  headquarters triggers the normal reassignment rules; without an eligible
  replacement, infrastructure work pauses while completed buildings continue
  their normal operations.
- A Lifebloom Conservatory serves multiple Cultivators without a worker-slot
  limit. Sustainable income depends on cultivation-site throughput, travel,
  and dormancy rather than a per-Conservatory worker cap. More Conservatories
  improve delivery routes and provide redundancy.
- Heartgroves train Cultivators through normal paid, timed unit production.
  Their training queues are independent of infrastructure slots. Conservatories
  receive cultivated resources and do not produce Cultivators.
- Completed ARC buildings require an unbroken support chain to the **Command
  Center**. Disconnected buildings stop operating, extending support, and
  providing active vision; interrupted work pauses with progress preserved.
- Construction support is owner-specific by default. Scenarios may explicitly
  enable support sharing between allied owners. Shared ARC support lets allied
  ARC buildings link, extend placement coverage, and connect to an allied
  Command Center. Other faction types do not supply ARC construction support.
  An alliance alone does not enable support sharing, and support sharing does
  not grant control over allied actors or pool resources.
- Some remote outposts and unknown ancient structures require an ARC network
  connection to become usable. They remain unidentified as Everwake technology
  before the reveal. Claimable structures are outside M1.
- Buildings and fully deployed mobile structures may be sold. Mobile units and
  vehicles may not. The refund is half the resources invested in construction
  and completed installed upgrades, multiplied by the current-health fraction
  and independently rounded down for each resource. Campaign unlocks do not
  count as investment. Temporary shields and bonus health do not increase the
  ordinary health fraction, which is clamped to zero through one.

## Repair and healing

- ARC uses a **Medic** for human units and a **Mechanic** for mobile machines
  and vehicles. The Circle uses a **Healer** for biological units and an
  **Artificer** for mobile living constructs and vehicles.
- Support units are unarmed. They automatically service a nearby eligible unit
  while idle, or prioritize a manually selected target, and consume no faction
  resources.
- Idle support selects the nearest damaged eligible unit within its
  acquisition radius. Automatic service never replaces a manual order.
  One support unit services one target at a time, and only one provider may
  service a target. It stops within range and follows a moving target only
  within a bounded pursuit distance. Move or Stop replaces service; damage
  alone does not cancel it. Ranges and rates are data-driven.
- Unit support serves owned mobile units with the matching recovery kind.
  Providers cannot service themselves, buildings, other owners, or destroyed
  units. Medics can heal other Medics and Mechanics as personnel.
- A manual priority must name a damaged eligible target within pursuit reach.
  Existing providers keep their targets; a conflicting manual order rejects
  without changing either provider. Simultaneous automatic choices order
  providers by actor ID; equally near targets break ties by actor ID.
- Service ends when the target reaches full health or becomes ineligible.
  Automatic support resumes while idle. Queued orders take precedence over
  acquiring another target. Stop suppresses automatic support for its command
  tick; it may resume on the next tick.
- Pursuit is bounded around where service began. Releasing a target beyond
  that limit stops the provider in place. It skips that target automatically
  until the target returns within acquisition radius of that original point,
  reaches full health, or is destroyed. A new manual priority can assign the
  target again with a new pursuit origin.
- Blocked service retains its target and waits for target movement or
  navigation changes before retrying. A queued order may replace blocked work.
  Support restores health after combat resolves deaths and before movement;
  damage alone does not interrupt surviving providers or their targets.
- A building uses contextual **Repair** without a builder. Each simulated
  second, a paid repair step restores up to 1% of maximum health, with a
  smaller final step. Charge for that step before applying its health.
- Repairing 100% health costs 50% of the building's original common-resource
  cost. Each job records its starting missing-health amount; later damage does
  not enlarge it. Only one repair job may be outstanding per building. Damage
  does not cancel repair or stop an otherwise operational building.
- Repair costs that amount multiplied by the starting missing-health fraction,
  using only common resources. Nothing is paid or reserved up front. Cumulative
  charges round up to whole resource units; each step pays only the increase
  over prior cumulative charges. Restoring the recorded amount costs the
  rounded job price.
  Repair steps occur on shared simulation-second boundaries while active.
  Explicit recovery can finish repair early; repair pays only for health its
  own steps restore and releases its slot once the building is fully healed.
- Unaffordable or disconnected repair pauses and later resumes. Cancellation
  keeps restored health because unpaid future ticks require no refund. One
  grouped alert explains an unaffordable pause without repeating each second.
- Repair jobs drawing from the same balance pay oldest first each second.
  An unaffordable job and later repair jobs pause for that second, preserving
  their priority and progress. The UI shows priority and resource drain;
  cancelling and restarting moves a repair to the back of the payment queue.
- Each Command Center or Heartgrove owns its base's infrastructure queue and
  capacity, shared by construction, building repair, and building upgrades.
  Each headquarters has one baseline slot; ARC Command Center upgrades may
  add slots to that headquarters. Unit training uses each production building's
  own queue and does not consume infrastructure slots.
- Infrastructure jobs start in priority order. Blocked jobs yield their slots
  without losing payment, progress, or priority. Becoming eligible again does
  not preempt active work; the job waits for an available slot.
- Deployable actors have a stable unit-serviced or infrastructure-serviced
  policy that never changes with mode. Infrastructure repair requires the actor
  to be fully deployed and connected or operating as a network root.
- Player actors have no universal passive regeneration or standard recovery
  structure. Actor, upgrade, aura, or scripted regeneration is an explicit
  exception and updates the veterancy damage ledger normally.
- Destroyed actors are not repaired, healed, or revived by these systems.

## Building upgrades

- Upgrades are installed on individual building actors through their context
  menu or sidebar. Building types have a finite, data-driven number of tiers,
  and some buildings have no upgrades.
- Tiers form a strictly linear sequence and require the preceding tier. There
  are no mutually exclusive building-upgrade branches; broader branching choices
  belong to the separate research system.
- Upgrades never change a building's tile footprint, anchor, orientation, or
  collision. They may add visible modules, animation, lighting, textures, and
  other tier details. The installed tier appears in the sidebar and beside the
  building's world-space health or status display.
- A transformation requiring a different footprint is a separate building type
  rather than an upgrade tier.
- Campaign progression unlocks the maximum tier available for each building
  type. Installed upgrades remain local to the current mission and do not carry
  into later missions; a mission script may explicitly place an upgraded
  building.
- Replacements begin unupgraded unless scripted. Deployable buildings retain
  their installed upgrades when changing modes.
- An upgrade may improve its building or provide a capability to its owner's
  compatible actors while that building remains operational. Sharing a faction
  type does not give another owner the upgrade. Selling or destroying the
  building removes its installed effects.
- Command Center upgrades may add infrastructure slots to that headquarters or
  extend construction range; Barracks upgrades may unlock advanced units;
  Radar upgrades may extend range or add detectable kinds. Building upgrades
  remain distinct from permanent research and technology-tree progression.
- Mission saves store installed tiers and in-progress upgrade state. Campaign
  saves store the maximum tiers unlocked by campaign progression.
- The full upgrade cost is paid when it enters its base headquarters'
  infrastructure queue. Active upgrading consumes one slot, while waiting work
  does not. Each building may have only one waiting or active upgrade.
- A completed building cannot have repair and upgrade work waiting or active at
  the same time. Starting either requires cancelling the other under its normal
  cancellation rules.
- A building operates at its last completed tier during upgrading. New effects
  apply only at completion. Disconnection pauses the work and yields its slot;
  damage does not interrupt it.
- Completing any upgrade fully restores the building to its current maximum
  health. A tier may explicitly change maximum health; an unusual reduction
  clamps current health to the new maximum. Cancelling provides no healing.
- Upgrades do not increase the repair-price basis. A full repair continues to
  cost 50% of the base common-resource construction cost. Upgrade spending
  increases resale investment but not repair price.
- Cancelling an unfinished upgrade gives a full refund and preserves the last
  completed tier. Selling or undeploying requires cancellation first.
  Destruction loses the paid upgrade cost.
- Infrastructure-capacity changes apply immediately. If active work exceeds the
  new limit, the oldest jobs continue and newer excess jobs pause with their
  progress, payment, and original priority preserved. A stable job ID resolves
  equal-time ties, and one grouped warning reports the capacity loss.
- Individual building tiers, effects, costs, timing, and presentation remain
  content and balance decisions. Building upgrades are outside M1.

## Mod support

- Initial mod support covers data and content: units, buildings, upgrades,
  factions, balance, maps, campaigns, objectives, visual assets, audio, and
  localization. Base-game content uses the same public schemas wherever
  practical.
- Mods author mission behavior through deterministic, sandboxed events and
  actions. They cannot run arbitrary JavaScript or native code, access
  unrestricted platform services, or initially provide unrestricted interface
  extensions.
- The public mod schema is a living compatibility contract that must be
  revisited as game data evolves without weakening deterministic simulation,
  save compatibility, browser portability, or security.
- Single-player provides a modding console, bound to backtick by default and
  rebindable, with an on-screen Advanced or Developer menu alternative. Opening
  it pauses by default. It provides history, autocomplete, help, and clear
  errors while exposing approved inspection and deterministic command APIs,
  never an unrestricted code or operating-system shell.
- Read-only console use has no progression consequence. The first state-changing
  command warns the player and permanently marks that mission session and its
  derived saves as modified. Those saves remain usable but cannot award official
  completion, achievements, or progression unlocks; returning to a clean save or
  restart restores eligibility.
- A mod may be an ordinary directory during development. Distribution uses a
  ZIP-compatible `.cotuwmod` archive with a required manifest containing its
  stable namespaced ID, metadata, semantic version, license, compatibility
  ranges, dependencies, conflicts, and content roots.
- Package paths cannot escape the package boundary. Browser and desktop builds
  use the same format, validate before activation, and leave invalid packages
  installed but disabled with actionable errors.
- Package format is independent of distribution source, allowing local files, a
  future workshop, and third-party repositories to distribute the same bundle.
- Mod support and the deferred map editor remain independent features.

## Controls and interface

- Normal launch opens a title screen with New mission, Load, Options, and Exit.
  No mission runs until the player starts or loads one. Options shares the
  in-game settings. Main menu releases the current mission and returns
  to this screen. Exit closes the desktop app; browsers show a close-tab
  message. The title screen shows the game version.
  The title and mission loading screens share a frontier valley illustration
  with an ARC outpost and a Circle grove. Loading shows an indeterminate
  indicator that stays still under reduced motion.
  The application icon and browser favicon frame a ringed ancient citadel spire
  and glowing teal portal against twilight alpine peaks inside a thin
  bronze-slate border so it remains legible on dark and light surfaces.
  The in-game frame carries the same twilight-slate and gilded-bronze palette:
  the top bar groups Menu and a recessed speed tray on the left with the
  resource readout, mission clock, and alerts anchored on the right; the
  command sidebar tints its header subtly by player faction (cool steel-teal
  for ARC, deep forest-slate for Circle) and keeps Goals in its own header
  column on compact viewports; and the minimap sits inside a gilded-bronze
  bezel with subtle inner corner ticks.
  Introductory guides, production cards, tooltips, Goals entries, shortcut
  keycaps, camera controls, radial menus, and notification toasts share the
  same twilight-slate surfaces, gilded accents, and serif headings where they
  frame player decisions.
  Pause, Save, Load, Options, and result/summary dialogs share this modal
  styling, with gilded primary actions, dark twilight inputs and sliders,
  framed summary tables and chart cards, and distinct Victory (gilded-emerald)
  versus Defeat (muted crimson) result accents.
  Explicit `?level=<scenario ID>` links open bundled levels for development.
  New mission opens the setup screen described in the Circle development
  slice, with independent difficulty and faction choices. The faction cards
  show each headquarters portrait and the opening objectives for that mode.
- Primary click selects or issues the contextual default command. Clicking a
  selected actor keeps it selected. Primary drag box-selects friendly mobile
  units. Shift-click toggles individual units; Shift-drag adds boxed units.
  Buildings remain individually selected and cannot join a mobile group.
  Box selection tests stable ground-level anchors, independent of animated
  model bounds, weapons, and effects.
- Stop cancels selected mobile actors' orders without clearing selection.
  Clear removes selection without changing orders. Selection is client UI state.
- Shift-commands, and commands in the touch Queue Orders mode, append Move,
  Attack Move, Attack, Gather, and Collect orders to each selected unit's
  queue; Done leaves the mode, and a queued Attack Move target keeps Attack
  Move mode open. Accepted unqueued commands and Stop replace the current
  order and clear the queue. A unit starts its next order at the start of the
  tick after its current one ends; a blocked route counts as ended, and a
  rejected order gives way to the next. ARC harvesting continues until its
  site runs out, so orders behind a Gather wait until then. Circle cultivation
  continues through dormancy and recovery; dormancy does not advance its
  queue. Units cannot queue orders they could never carry out, such as an
  unarmed attack. Queues are saved mission state.
  Selected units preview them as dashed legs with rings at destinations,
  crosses on attack targets, and diamonds on Gather sites.
- Touch and on-screen controls provide persistent Box select and Add units
  modes. Box select must be disabled before a terrain tap issues movement.
- Secondary click opens a radial context menu. Secondary drag pans; Shift plus
  secondary drag rotates. Every secondary action has an on-screen alternative.
- The radial menu rings the clicked point with the target's applicable commands.
  The primary click's default comes first and is highlighted: Attack for
  detected hostiles with movers selected, Select and Add to or Remove from group
  for actors, Move with Attack Move for ground, and Clear selection when nothing
  selected can move or commands wait for resuming, preceded there by Select
  site on a known cultivation site. Actor targets end with
  Focus, and Follow for mobile actors. Move reads Gather on a
  Materials site for a selected Harvester and Collect on salvage; in a mixed
  group, Harvesters gather while the other units move there. An action, Escape,
  or a press outside closes it. A world press that closes it issues no command,
  and Escape closes it before clearing selection. It also opens in Pan mode.
- Pan mode reserves primary and one-finger world gestures for navigation,
  preserving selection and pending commands. In Pan mode, scrolling pans;
  Ctrl-scroll zooms. Outside Pan mode, scrolling zooms.
  Pan mode keeps a chosen construction footprint fixed.
- When the world is focused, Space plus primary drag temporarily pans, and
  arrow keys pan continuously. Escape exits Pan mode before clearing selection.
  Keyboard navigation stops on lost focus; direct pans have no momentum.
  World shortcuts yield to form fields and dialogs. Losing window focus or
  hiding the page abandons gestures and held navigation keys.
- Mouse hover pans within 16 pixels of a world-view edge after a short dwell.
  Corners pan diagonally at the same screen speed. Edge panning is enabled by
  default and has an on-screen toggle. It stops over controls, outside the
  world, during pressed-button gestures, in dialogs, and on lost window focus.
  Touch and pen input never start edge panning.
- Touch uses taps, one-finger empty-world panning, explicit box-selection and
  queued-order modes, and on-screen camera controls.
- Building placement shows a semi-transparent model at its proposed position
  and orientation alongside the terrain footprint and placement validity.
- Move, Attack, Attack Move, Clear, Gather, Collect, Board, Unload, Focus, and
  Follow appear only where applicable and use shape as well as color.
- A selected mobile actor with an active route shows a ground-hugging dotted
  path to its resolved destination. If that destination differs from the
  requested point, the requested point uses a distinct blocked marker. A
  rejected move order briefly shows the same marker at its target.
- The camera provides orthographic Isometric, Top-down, Grid, and Reset View
  presets. Isometric faces the nearest diagonal and Grid the nearest cardinal
  direction at the default pitch, breaking ties toward Rotate right. Top-down
  looks straight down with north up. Reset View restores the default pitch and
  heading. Presets keep the zoom and retain the focal point where the
  [fog rules](#fog-stealth-and-detection) allow it.
- A View button beside the camera cluster opens the presets and closes after
  one is chosen, an outside press, or moving focus elsewhere. Escape closes
  this popup before acting on the world selection. Rotate left and right turn
  a quarter turn between the active preset's headings, or by 22.5 degrees
  without one. Manual rotation or tilt leaves the preset.
- Preset, focus, and rotation changes ease over 0.3 seconds unless reduced
  motion is enabled; conflicting rotation or tilt input interrupts them.
- Focus glides to the selection's center. Follow keeps easing toward the
  center of the mobile actors it started with. Panning, another focus, or
  Escape ends Follow, and Escape ends a focus glide or Follow before clearing
  selection; zoom, rotation, and presets do not end it. Follow ends where
  its actors were last shown once all are gone or undetected. The sidebar's
  selection controls and the radial menu on actors offer both.
- Initial and reset views look 22.5 degrees east of north (NNE).
- Camera zoom is measured in visible tile rows so framing is independent of map
  and tile size. New views show roughly 24 rows or fit a smaller map; resizing
  preserves the player's zoom.
- The left sidebar splits its available height between production above and
  selection below, with independent scrolling. Buildings and Units tabs use
  illustrated cards with names and resource costs; hover or keyboard focus
  reveals descriptions, footprint or speed, work duration, and unavailable
  reasons. Disabled cards still expose their explanations. Card focus follows
  changes in availability. Unavailable cards also explain themselves on touch.
  Explanations stay within the viewport and consume Escape before world
  commands. The lower panel always shows selection details, health, contextual
  actions, and that building's production queue. Construction queues belong to
  Buildings. Active placement controls occupy their own row above the orders
  toolbar; idle placement controls stay hidden. Construction cards follow the
  content pack's build order, with ARC's Materials Refinery before the Field
  Barracks. Units shows only the selected owned building's trainable units,
  including unavailable orders with explanations. With no production building
  selected, it prompts selection on the map. Units also provides collapsible
  field unit and resource lists. The sidebar header's Goals button toggles
  Goals in place of the production tabs, and the top bar's objective opens it.
  Selecting a friendly production building opens Units without hiding
  selection details. The orders toolbar stays below both scrolling panels and
  remains visible as their content grows. Tab arrows, Home, and End navigate
  the production tabs.
  Field Barracks, Relay Station, and Sentry Turret cards have distinct
  portraits showing their entrance, antenna mast, and twin gun barrels.
- The top bar owns the game menu, resources, objectives, alerts, elapsed mission
  time, and single-player pause and speed controls. The left holds Menu, Pause,
  and ½×, 1×, 2×, and 4× speed. The center shows the first unfinished victory
  objective with progress, or the result, and opens Goals. The right shows
  the player's resource, elapsed simulation time, and the alert history toggle
  with its unread count. Compact screens reduce the objective and resource
  label to symbols. Speed changes only how many fixed ticks run per real second;
  missions start at 1×. Changing speed preserves fractional tick progress.
- Alerts report attacks, losses, completed construction and training, units
  whose routes become blocked, disconnected and reconnected buildings,
  objective results, and Circle cultivation changes: worked-site dormancy,
  Cultivators that cannot deliver, and growth left untended or without an
  eligible headquarters. They appear as brief non-modal toasts and stay in the
  alert history; entries with a location glide the camera there. Hits on the
  same kind of target, Harvester, building, or unit, form one attack until 15
  simulated seconds pass without one. Attacks, losses, failures,
  disconnections, and blocked deliveries are high priority, and Harvester
  attacks also pulse on the minimap. Normal toasts yield space to active
  high-priority alerts. Alerts derive from committed state and never pause
  simulation.
- Scenario popups explain a mechanic the first time their trigger holds: while
  placing a building type, or once the player owns a completed actor type. A
  popup pauses single-player until dismissed and keeps an active placement.
  Actor triggers are checked after committed ticks, independently of rendering.
  Dismissals save with the mission as player interface state, so loading
  never repeats one and restarting shows them again. Short action prompts
  guide ARC's opening: build a Refinery and Harvester, connect support, gather
  Materials, train and rally units, then scout and use Attack Move against the
  wolves.
- The game menu pauses a single-player mission and offers Save, Quicksave,
  Load, Options, Restart, and Main menu; its Load panel lists saves and imports
  files. F5 quicksaves, F9 loads the quicksave, and F10 opens the menu; with a
  modifier held, these keys stay with the host, as in Ctrl+F5's hard reload.
  Escape opens the menu after closing contextual UI, canceling active world
  tools, ending camera modes, and clearing selection. In the menu, Escape backs
  out of a panel, then closes the menu, preserving whether the mission was
  paused. An available continue action, such as Resume, leads the menu. Options
  opens on Graphics, with tabs for Audio and Key bindings. Graphics
  preferences apply immediately and persist on the device. Render scale uses
  device pixels up to 2×, 1× CSS pixels, or 0.75× CSS pixels. Contact shadows,
  ambient wildlife, and building idle animations can be toggled independently.
  Goals shares the idle animation toggle. System reduced motion pauses idle
  animation without changing the saved preference. Mission menus name the
  difficulty, including right after loading a save.
- The minimap is north-up, distinguishes explored terrain from current vision,
  respects detection, supports camera navigation, and accepts commands only in
  an explicit command mode.
- Every owner has a distinct color from the content pack's palette, in
  mission owner order. Minimap markers and reserved model areas use it, so
  owners of the same faction stay distinguishable.

### M1 control groups

- Provide ten manually assigned groups numbered 1 through 9 and 0, containing
  the player's owned mobile units. A unit may belong to multiple groups.
  Buildings retain individual selection and do not join control groups in M1.
- Recalling a group replaces selection without moving the camera. Recalling
  it twice quickly focuses the camera on its surviving members. Destroyed
  members drop out; newly trained units join only through manual assignment.
- An on-screen Groups panel provides numbered recall buttons and explicit
  Assign, Add, and Clear actions for touch and pointer users. Each action
  applies to the next group chosen by button or number key. Escape cancels a
  pending action or closes the panel. Building placement closes the panel.
  Closing the panel cancels its action.
- Number-row keys recall groups; a quick repeated press selects and focuses.
  Ctrl+Shift+number replaces that group's membership with the selected units;
  Shift+number adds selected units. Clear uses the Groups panel. These defaults
  use Control on every platform, including Mac, and match in browser and
  desktop builds to avoid browser tab shortcuts.
- Save group membership with the mission as player interface state. Loading
  restores surviving mobile members still owned by the player. Starting a new
  mission or restarting clears groups. Groups do not affect simulation
  outcomes; loading uses current keyboard preferences rather than saved keys.

### M1 idle-worker controls

- Period selects and focuses the next owned idle Harvester or Cultivator;
  repeated presses cycle through them. Shift+Period selects all idle workers
  without moving the camera. An Idle workers button shows their count and
  cycles through them, with **Select idle** for selecting them all.
- Idle workers have no active work assignment or pending orders. A Harvester's
  Refinery affiliation alone does not make it busy. Workers stopped
  manually or finished with an exhausted ARC site qualify, including those
  carrying resources. Cultivators waiting for site recovery, workers awaiting
  a delivery route, and workers assigned to paused construction retain their
  assignments and show their waiting or blocked status instead. A Harvester
  that loses its Refinery during a patch assignment awaits a delivery route;
  one with no patch assignment is idle.

### M1 matching-unit selection

- Double-clicking an owned mobile unit selects all owned mobile units of that
  exact type in the current view. Shift-double-click adds those units to the
  current selection. Buildings retain individual selection.
- The selection panel shows one entry per selected mobile-unit type with its
  selected count. Each entry offers Same type in view and Same type across map
  actions, naming the exact type affected. These work with mixed selections
  and touch or pointer input. An action replaces selection by default; Add
  units mode adds its matches while retaining other selected types. Map-wide
  selection requires the explicit across-map action.

### M1 command shortcuts

- A enters Attack Move targeting; a destination click or tap submits the order.
  Shift-click appends the destination and keeps targeting open for more queued
  waypoints. Escape or Cancel leaves targeting without issuing an order.
- S stops selected mobile units immediately, cancelling active and queued
  orders while retaining selection. Attack Move, Stop, and Cancel retain
  on-screen actions for touch and pointer users.
- B opens the construction panel. Q, W, E, R, and T choose its first through
  fifth building cards, followed by normal placement. Selecting a production
  building opens its training panel, where the same keys queue one unit from
  the corresponding card. Keys act on the active production panel.
- Circle construction requires a selected Cultivator. Without one, its cards
  explain that a Cultivator must be selected. If several are selected, assign
  the nearest selected worker that can reach the site, with stable actor IDs
  breaking distance ties. Highlight the chosen worker in the placement
  preview. It travels to the site and tends under the normal interruption and
  infrastructure rules. A worker's death or new order pauses its construction;
  select a replacement and issue Tend on the unfinished building to resume.
  Tend has on-screen and radial-menu actions.
- Cards display their shortcuts. Unavailable cards retain their positions and
  key assignments. Both factions use the same menu-position pattern, with
  clicking and tapping available for every card.
- During building placement, R rotates the footprint. Card shortcuts wait
  until placement finishes or is cancelled.
- Command shortcuts yield to dialogs and text fields.

### M1 keyboard preferences

- M1 includes basic keyboard rebinding in Options for gameplay actions and
  production-card slots. The actions are Attack Move, Stop, opening Buildings,
  placement rotation, the five production slots, both idle-worker actions, and
  each group recall, add, and assign action. Camera navigation, menu,
  quicksave, quickload, Escape, and diagnostics keep fixed keys.
- Gameplay defaults follow physical key positions. Letter and punctuation
  names in these defaults refer to the US QWERTY layout; labels show the
  corresponding keys on the player's layout. Production slots retain their
  five adjacent positions, and groups use the ten number-row positions even
  where those keys produce other characters. Options supports automatic layout
  labels and manual US QWERTY, French AZERTY, and German QWERTZ labels. When
  automatic labels are unavailable, hints use recorded characters where
  available and US key-position labels otherwise.
- Buttons and cards show current bindings. Reject conflicts between actions
  active in the same context and show the existing action. Keep host-reserved
  chords available to the host and offer Reset to defaults.
- Bindings are player preferences shared across missions, independent of
  mission saves.

### Game-wide interface requirements

These accepted targets include features not yet available in the playable
build. TODO.md owns milestone delivery; current controls are described above.

- Provide an option for primary clicks on non-friendly targets to open the
  radial menu with the default action highlighted, enabled by default on mobile.
- Hovered actors show contextual health; an Always Show Health Bars setting
  shows friendly and detected actors while respecting fog. Selected friendlies
  use rings or building brackets; hostile/neutral inspection uses distinct
  segmented shapes. Feedback must remain readable without color alone.
- Remembered buildings use visibly muted last-known silhouettes without live
  health updates. Minimap icons distinguish units, buildings, memories, and
  coarse sensor contacts; a rotated camera footprint shows heading. Keep
  network detail and exact health off the default minimap.
- Tactical pause permits inspection and queued commands, with execution on
  resume. Multiplayer menus do not pause and must say Game continues online;
  multiplayer disables single-player pause/speed controls.
- Wheel zoom anchors under the pointer, pinch at its midpoint, and on-screen
  or keyboard plus/minus at the view center. Portrait layouts request rotation;
  compact landscape play must not require hover, a keyboard, or secondary input.

## Maps and world systems

- Mobile units use continuous world positions; the tile grid defines terrain,
  pathfinding, building placement, and stationary footprints.
- Heightfield terrain uses a shared grid of corner heights. Each tile has an
  ordered stack of color- or texture-backed visual layers with independent RGBA
  tint and optional edge feathering. A layer may pin itself to a fixed slot so
  that layers only some tiles carry do not shift the stack out of alignment
  between neighbors. Tile and map-boundary lines are optional debug overlays.
- Terrain textures repeat by wrapping, so generated tiles must have matching
  opposite edges. Vegetation layers fade out on steep grades to avoid stretching
  blades over cliff faces, and a rock layer fades in to cover hillsides and
  cliffs. Slope fading changes rendering only.
- Tile type IDs resolve one canonical visual definition. Conflicting definitions
  with the same ID are invalid content.
- Scrolling textures and frame-based texture clips are rendering effects and
  do not enter deterministic terrain state. A content pack's clips play cells
  of a sprite sheet laid out as an equal grid, numbered row by row. Each frame
  names its cell and duration, and a clip loops, ping-pongs without repeating
  its end frames, or plays once and holds its last frame. A tile type names a
  clip and its sheet, and may lag each tile's playback by its position so
  motion rolls across the terrain; lags round to eighths of a cycle. Reduced
  motion holds the first frame. Generated sheets come from scripts that tests
  check against the committed images.
- A mission owns its simulation terrain: corner heights and tile terrain. They
  change only through terrain commands at the start of a tick, so saves and
  replays capture every edit. A terrain command applies whole or is rejected.
  Only mission scripts issue terrain commands; players and AI cannot.
- Terrain changes report affected tile bounds. Renderers batch those reports by
  frame and rebuild only affected chunks while preserving shared material and
  texture state.
- The wolf-den and skirmish mountain walls rise three world units above their
  base terrain and block surface movement and building placement. The
  wolf-den landmarks have independently authored summit elevations.
- Wolf-den borders rise into mountains on the north and east and into rock
  elsewhere. Skirmish borders rise into rock, with water beside the lakes
  nearest the north and south edges. The sandbox border is rising rock.
- Terrain provides per-profile passability, slope limits, and movement costs.
  Routes minimize estimated travel time and recalculate when blockers change.
  - A tile's terrain type sets its cost or blocks it for each profile. A map
    declares its terrain types, and edits cannot introduce undeclared ones.
    Every declared type must be priced by every profile that moves on it.
    Slope up to the profile's limit raises cost linearly; steeper tiles are
    blocked unless authored as passable. Out-of-bounds tiles block every
    profile.
  - Routes step between the eight neighboring tiles, and a diagonal step needs
    both tiles beside it passable. The route is then straightened wherever a
    direct segment crosses only passable tiles and is no slower.
  - An actor on an edge or corner shared with a passable tile stands on that
    tile. An actor standing on a blocked tile may step off it to a neighbor.
  - A target the actor cannot reach resolves to the reachable tile closest to
    it. If no tile is closer than the actor's own, a new order is rejected and
    any current order continues. A recalculated order finishes at the center
    of the actor's own tile only if that tile was already its destination;
    otherwise it waits as blocked.
  - A route recalculates when a navigation change touches it. Blocked orders
    and orders that stop short of their target recalculate after any
    navigation change. A route that meets a blocker its checks missed
    recalculates once that tick, then waits as blocked. Presentation-only
    terrain edits are not navigation changes.
  - Region reachability decides whether a new unleashed order is accepted;
    its route is searched just before the tick's movement. New routes share
    a fixed per-tick search budget, and owners take turns for it, so a large
    group order departs over a few ticks instead of stalling one. Each
    owner's longest-waiting routes go first. An actor whose route waits holds
    still. Leashed orders and recalculations of existing routes search at
    once.
- A group move is one serializable command resolved at the start of a tick.
  Units receive distinct reachable tile-center destinations near the requested
  point, using their own profiles and occupancy layers. Stable actor IDs order
  assignment; distance to the click, distance to the unit, then tile order break
  slot ties. Units retain their own speeds rather than waiting for the group.
  Destinations avoid unselected units and assigned same-layer destinations.
  An actor without an available destination keeps its current order. An
  unreachable click uses separate approach positions and blocked-target
  feedback; an approach position must be nearer the click than the unit is.
- Movement definitions author a separation radius independently of visual
  bounds.
  Friendly contact correction runs after movement, cannot cross blocked terrain,
  and is bounded by half that tick's actual travel for moving units. Passing
  units yield to stopped units; overlapping idle units separate gradually.
- Friendly mobile actors use soft separation. Detected opponents are hard local
  blockers; physical contact with an undetected same-layer opponent forces a
  temporary reveal.
- Movement profiles and occupancy layers are separate. Initial layers are
  **surface**, **air**, and **subterranean**. Watercraft and amphibious units
  remain on the surface layer. An actor's current occupancy layer is runtime
  state so explicit takeoff, landing, burrowing, and emerging can change it.
- Footprints define occupied tile offsets, an occupancy layer, and whether
  they block movement. Runtime occupancy is keyed by stable actor ID. Placement
  and removal update every footprint tile atomically.
- Buildings and other tile-placed objects use the actor identity and lifecycle.
  Actor definitions own optional footprint and terrain-placement rules; a
  definition with a footprint cannot also define movement. A tile-placed actor
  adds an origin and clockwise quarter-turn rotation, matching `facing`, to
  ordinary actor state. The simulation derives its position and facing from
  that placement. Surface placement rejects map bounds, unbuildable or
  disallowed terrain, excessive slope, occupied footprints, and ground units.
- Terrain edits that change a footprint tile or one of its corner heights are
  rejected, so a placed footprint keeps satisfying its placement rules.
- Actor identities and placed origins, rotations, and layers stay fixed during
  ordinary behavior updates. Footprint definitions require placed runtime
  state. Placement commands carry only the actor ID, definition, origin, and
  rotation, and report their tick-time rejection reason.
- Occupancy is a derived spatial index, separate from terrain, rebuilt from
  tile-placed actors when a mission starts, loads, or faults. Saves do not store
  a second authoritative copy of footprint state. Initialization validates an
  isolated candidate world before changing live terrain or occupancy.
  Restoration validates footprints without replaying placement-time ground-unit
  exclusion; units may cross nonblocking objects. Occupancy consumers receive
  only read-only queries. Renderer-owned appearance catalogs remain outside
  actor definitions used by the simulation.
- A mission owns its occupancy-based terrain-edit constraint and releases it
  on disposal. Occupancy indexes do not register terrain rules themselves.
- Terrain queries, edits, serialization, and navigation use a renderer-neutral
  grid. Babylon map helpers add visual layers, vectors, and render
  notifications. Edits and restoration reject noninteger coordinates, nonfinite
  heights, and invalid terrain flags before changing state.
- The playable map uses an irregular mask within a rectangular data grid. Camera
  bounds follow explored terrain and do not expose the full map early.
- Every map keeps at least four out-of-bounds tiles between playable ground
  and the grid edge. Each map dresses its border as rising rock, mountains, or
  water. The border follows normal fog and exploration, so scouts reveal it.
  With fog enabled, the outer edge of the scenery fades into the background.
  The border gives the camera more framing room.
- Worn earth paths lead across muted grass and through cool, fractured
  rock walls. Rough ground carries denser tufts and loose stone clusters.
  Shallow water shows the bed through the shore and gives way to broken teal
  ripples. Rocky scenery outside the playable mask carries less grass, and
  scenic water uses a cooler tint. Grass bends in staggered gusts and water
  scrolls in two layers. Reduced motion holds both still.

### Special movement and transport

These accepted systems are outside M1. They constrain future actor and save
models without requiring implementation in the ground-only skirmish.

- Use one air and one subterranean occupancy layer, with normal same-layer
  separation and opposing blockers. Rendered altitude and depth are not
  tactical bands. Out-of-bounds terrain blocks every layer; the surface
  passability override affects only surface actors.
- Air profiles ignore ordinary surface terrain, slopes, and footprints but
  respect authored air blockers. Takeoff and landing are explicit transitions;
  landing requires a valid surface footprint.
- Burrowed actors ignore surface obstacles but respect subterranean blockers.
  Emerging requires free surface space. A surface destination resolves to a
  valid nearby emergence point, then ordinary surface movement.
- Watercraft traverse water; amphibious profiles traverse land and water,
  crossing valid shorelines without changing layers. Shore cliffs may block
  transitions. Watercraft production requires a valid water location.
- Mixed-layer groups use each actor's profile and stable layer-specific
  selection anchor. Friendly burrowed units have selectable markers; a radial
  list disambiguates overlapping actors. Loaded passengers use the manifest
  instead of world selection.
- Weapons declare targetable layers and default to surface-only. Ranges use
  horizontal distance. Layer changes that invalidate a target end firing and
  use normal last-known-target behavior. Incapable selected units retain their
  orders when other members attack.
- Transport is a reusable, data-driven capability; an APC is one planned use.
  Capacity, passenger eligibility, and boarding time are authored. Board sends
  passengers to a stopped transport's boarding radius.
- Loaded passengers leave world occupancy and pathfinding. They cannot attack,
  provide vision, or receive world commands. A sidebar manifest shows their
  identities, health, and veterancy. Transport weapons remain actor-specific.
- Boarding and unloading preserve identity, owner, health, veterancy, and other
  persistent state without healing or resetting passengers. Unload targets a
  location and uses nearby individually traversable positions; insufficient
  space pauses or rejects unloading with feedback.
- Destruction attempts a deterministic emergency unload. Each emerging
  passenger takes 50% of maximum health as damage; survivors are briefly
  stunned for an authored duration. Passengers without valid nearby space die.
  An otherwise sellable transport must be empty.

### Oversized and deployable actors

These systems are outside M1.

- Oversized actors have selection areas larger than one tile and separate
  authored movement clearance. Paths require clearance along their full length,
  using a conservative circle or capsule while mobile and an exact footprint
  while deployed. Small friendlies may yield without crossing obstacles.
- Deployability is independent of size. One identity, owner, health, veterancy,
  and persistent state survive mobile, transitioning, and deployed modes.
- Deploy opens a nearby grid-snapped position/rotation preview. The actor moves
  there, aligns, stops, and starts a timed transition, reserving the full
  footprint. Normal terrain, slope, bounds, occupancy, and authored support
  requirements apply.
- Move cancels unfinished deployment without a resource penalty. Definitions
  declare whether completed deployment is reversible, and confirmation explains
  permanent deployment. Undeployment takes time and retains the footprint
  until completion. Saves preserve transition progress and reservations.
- Capabilities declare mobile, deployed, or both modes. Deploying retains
  stationary mobile capabilities; undeploying retains deployed functions until
  completion, except network participation. Production and other persistent
  work pause while their required capability is unavailable.
- Deployed network roles are none, consumer, relay, or root. Participation
  begins at deployment completion and ends when undeployment begins. Preview
  downstream outages before undeploying. Reversible actors may undeploy while
  disconnected; queued work survives.
- Damage does not automatically cancel transitions or heal on mode changes.
  Destruction cancels transitions/production, removes network participation,
  and releases reservations, leaving ordinary nonblocking remains.
- Mission-critical identity persists across modes. Sale requires full
  deployment, no transition or passengers, and permission from the mission.
  Ordinary health-scaled refunds apply; combat destruction gives no refund.

## Actor animation

- Actor animation is presentation. It follows committed simulation state and
  real time, never changes simulation state, and saves nothing; loading
  rebuilds it.
- Triggers are committed simulation events an actor's appearance responds to.
  `attack` fires with each hit the actor deals, as a shot or a bite. `hit`
  fires on surviving targets after damage commits; lethal hits go directly to
  death. `unload` fires on the Harvester that delivers cargo. Repeated triggers
  between rendered frames coalesce, and another hit restarts the reaction.
- An actor's GLB supplies skeletal or articulated clips by role: idle,
  locomotion, optional run, left and right turn leans, aim, work, deploy,
  stow, one per trigger, and death. Rendered movement blends idle, locomotion,
  and leans. Wolves use their run clip during pursuit and trot otherwise.
  Troopers hold the aim pose while their detected target is within rifle range.
  A trigger plays its clip once, layered over the others as its difference
  from its first frame. Remains play the death clip once from destruction and
  hold its last frame, so remains older than the clip, as after loading, show
  that frame. Without a death clip, remains lie on their side.
  Remains stay 60 simulation seconds, and building debris holds its footprint
  that long. Fallen units leave view after 30 seconds. When more than 25
  fallen units would show, older ones fade out early over five seconds.
  Fallen units mute and weather their materials while keeping recognizable
  owner hues, and extinguish active visors, lamps, and magical focuses so
  surviving actors and rebuilding routes stand out clearly. Infantry death
  clips collapse into an asymmetric, grounded slump.
  The Harvester lowers its collector into the work loop when gathering starts
  and stows it when gathering ends. Reversing a transition keeps its current
  collector position. Loading settles into the current work or idle pose.
  Unloading tips its hopper without delaying delivery or the next route.
  Generated amber and green lamps preserve its state when motion is reduced.
- Frame effects play a content pack's texture clip once on a camera-facing
  square anchored in the actor's model space, so they turn with it. An actor's
  presentation names them by trigger. Trooper and Demolition Trooper flashes
  play on `attack`.
- Reduced motion skips trigger clips, settles collector transitions, holds
  locomotion on its first frame and aim at its held pose, suppresses turn
  leans, holds frame effects on their first frame, and shows death clips' last
  frame at once. Death overrides all live animation.

## Building and ambient presentation

- Warm directional light and cool sky fill shape buildings, units, and the
  terrain. Soft, terrain-following contact shadows sit beneath visible surface
  actors and follow their footprint or rendered movement.
- Neutral salvage appears as a hovering, rotating recovery case with a
  faceted shell, dark carry handles, and amber locator lights on its lid and
  sides. The lights distinguish it from resource deposits and building rubble.
- Building presentation follows committed simulation state and real time,
  never changes simulation state, and saves nothing. Building activities are
  committed per-tick events: `exit` when a produced unit leaves its producer,
  and `delivery` when a Harvester unloads at its Refinery.
- A building GLB supplies a looping idle clip and an optional clip per
  activity. Activity clips start and end at rest, play once per activity, and
  key no channel that idle keys; a new activity replaces one in progress.
  Blueprints and disconnected buildings play neither. The Command Center
  turns its sensor array. The Barracks slides its entrance open for each
  trained unit. The Refinery rolls its garage door up for each Harvester it
  produces, and for each delivery also runs its press and raises a green
  processing lamp.
  Activity time survives terrain and asset refreshes; disconnection or actor
  removal clears it.
- Relay antennas sweep and their signal lamps pulse while operational.
  Sentry Turrets turn a separate yaw pivot toward their committed aim and
  recoil with twin muzzle flashes per shot. Generated models preserve this
  aiming independently of idle and firing clips. Construction, disconnection,
  and reduced motion hold operational animation at rest.
- ARC construction shows three equal stages of progress: the foundation inside a
  scaffold at half the building's height, then the building cut off at half
  height inside a full scaffold, then the whole building inside the scaffold.
  Blueprints stay translucent under their progress bar, and completion removes
  the scaffold.
- Owned buildings with repair jobs show a camera-facing wrench above the
  model. Active repairs use green; queued, disconnected, or unaffordable
  repairs use amber with pause marks. Completion or cancellation removes the
  badge. The badge remains still under reduced motion and rebuilds on loading.
- Actors whose presentation names a damage effect show it at 60% health or
  less and more strongly at 30% or less. Mechanical actors, such as ARC
  buildings and Harvesters, release translucent, curled smoke puffs with
  darker bases and ash-gray tops. Moderate damage emits intermittent puffs.
  Critical damage emits a dense column above swept flames with pale bases,
  orange tips, and rising embers.
  Infantry and wolves shed tapered crimson drops with a coral highlight.
  Moderate damage sheds occasional drops, and critical damage sheds larger,
  more frequent drops. Size, frequency, and fire also convey severity.
- Wolves whose presentation enables regeneration show three green arcs
  around their feet and rising mint crosses while actively healing at home.
  The effect follows the idle pose, stays still under reduced motion, and
  disappears when healing stops, the wolf becomes hidden, or it is destroyed.
  Loading rebuilds it from the wolf's current state.
- Destroyed buildings collapse: their debris slumps from building height to
  rubble over 0.8 seconds.
- Missions may author bird flocks that circle a point at a fixed altitude
  above the highest terrain under their loop. Birds hide over unexplored
  terrain. Clearance includes the flock's varying radii and refreshes after
  terrain edits.
- Ambient birds have dark bodies, fanned tails, and slate flight feathers.
  The outer wings flex slightly after the shoulders on each beat.
- Reduced motion skips activity clips, holds damage effects and birds still,
  preserves a visible damage cue during emission gaps, and shows collapsed
  debris at once.

## Audio

- Essential sound effects cover accepted commands, invalid actions, attacks,
  damage, alerts, objective completion, victory, defeat, and training start and
  completion. The ARC slice adds Harvester work and movement and Refinery
  garage doors.
  Sounds reinforce the visual feedback; every core action remains usable when
  muted.
- Gameplay sounds follow committed simulation events without changing
  simulation state or timing. Loading rebuilds current audio activity without
  replaying past events. Group commands and repeated combat events must not
  produce an overwhelming stack of sounds.
- World sounds respect fog and detection and must not reveal hidden hostiles.
  Player alerts remain audible for events involving the player's own actors.
- Master volume defaults to 50% and scales sound and music together. Volume
  sliders and accessible mute icons work in compact touch layouts. Playback
  starts after player interaction in the browser; unavailable or blocked audio
  must not prevent the mission from running.
- Title/campaign navigation, exploration, and combat music share one D-minor
  motif and loop with separate volume and mute controls. Choosing a faction in
  mission setup previews its arrangement in phase; gameplay music stays below
  gameplay cues in the mix and continues while paused, while world sounds stop
  and player feedback remains audible. Menu controls save preferences on the
  device.
- Content packs assign cue variants, cooldowns, voice limits, spatial ranges,
  unselected gain multipliers, timed event sequences, and state loops.
  Harvester work is quieter when unselected. Selected audible objects take
  precedence within world loop limits. A presentation adapter translates
  committed mission changes into generic named events and emitter states.
  Audio playback remains outside deterministic simulation; see
  [gameplay audio](docs/audio.md) for extension points.
- Use original or appropriately licensed audio and document asset provenance.
  Voice acting and a final soundtrack are deferred.
- The initial asset palette uses atmospheric synths, sparse percussion, and
  crisp gameplay cues. Original offline generators produce PCM WAV cues and
  looping exploration and tension music; see
  [audio assets](docs/audio-assets.md) for inventory, provenance, and audition.

## Fog, stealth, and detection

- Terrain is **Unexplored**, **Explored**, or currently **Visible**. Actor
  detection is a separate owner-scoped state with allied sharing.
- Missions begin unexplored except for what starting actors see. Explored
  terrain is saved mission state; current vision is derived from actors after
  every tick and after loading.
- Actor definitions author a vision radius. A tile is visible when its center
  is within the radius and the sightline from 1.5 units above the observer's
  ground to 0.5 units above the tile's ground clears the terrain heightfield.
  Ridges and cliffs therefore hide what lies behind them, while high ground
  near its rim sees over lower obstructions. Units and buildings do not
  occlude vision.
- Mobile units see from their tile's center; buildings see from their
  footprint center. Unfinished buildings and disconnected ARC buildings provide
  no vision. Completed Circle buildings do not require a support chain for
  vision.
- Unexplored terrain is covered in the background color on the main view and
  minimap. Explored terrain outside current vision is dimmed toward slate
  blue while keeping roads and landforms readable. Fog edges soften inward,
  and scenic borders fade over the final two tiles of the map.
- Some explored tile must stay within the central third of the view, measured
  along the screen's axes on the ground plane. Panning, focus, Follow,
  minimap navigation, zoom, rotation, Reset View, and resizing move the view
  the least distance that restores this. Zooming out still shows only
  darkness beyond explored terrain.
- Move orders may enter unexplored terrain. Building footprints and rally
  points must be explored.
- Every owner keeps its own explored terrain and a saved memory of what it
  has seen. It remembers non-allied actors at their last-seen state and tick:
  a building until its footprint is seen empty, and a unit until it is seen
  again or its remains are seen. Units that leave sight and unobserved
  destruction leave stale reports. Resource sites keep their last-seen
  yields, and loot stays known until its tile is seen without it. Player
  presentation of sites and loot uses this memory.
- Concealment categories are **Exposed**, **Camouflaged**, **Cloaked**, and the
  layer-derived **Subterranean** category.
- Detection has no levels. It matches authored signature type, concealment
  category, occupancy layer, and range deterministically.
- Detectors may provide full detection in current vision or a coarse sensor
  contact through fog. Radar, sonar, magical detectors, quantum locks, and traps
  share this capability model.
- Direct targeting requires full detection. Compatible Attack Ground, line,
  projectile, and area effects can strike undetected actors through blind fire.
- Attacking, using hostile abilities, taking blind damage, or making physical
  contact normally suppresses concealment for three seconds. Ordinary reveal
  does not itself bypass fog or line of sight.
- Allies share vision, detections, sensor contacts, and temporary reveals but
  never unit control.
- A friendly concealed actor shows when at least one opponent fully detects it,
  but never identifies the detector, its channel, or its coverage.

The following concealment and sensor rules are outside M1:

- Camouflaged actors are visible to ordinary observers only within an authored
  proximity radius. Cloaked actors require a compatible detector or reveal.
  Invisible is presentation terminology for Cloaked.
- Subterranean concealment applies to observers outside that layer; the actor's
  authored ordinary category still governs observers capable of seeing it.
- Detectors match any supported signature, category, layer, and range; one
  compatible channel suffices. Upgrades add range, precision, or compatibility,
  never detection levels. Detection loss has an authored grace period.
- Sensor contacts are coarse, deterministic markers without type, exact
  position, health, or rank. They cannot be selected as actors, followed, or
  used as movement blockers. Operating a detector does not inherently reveal it.
- Committed attacks still resolve after detection loss. Projectiles use their
  authored guidance without hidden position updates. Blind fire never snaps to
  an undetected actor and requires compatible impact geometry and target layer.
- Attack Ground may target a sensor contact over unexplored terrain without
  revealing it or enabling arbitrary commands elsewhere in unexplored space.
- Movement, boarding, and unloading do not inherently reveal concealment.
  Repeated revealing actions refresh the duration; authored capabilities may
  override defaults. Ordinary reveal suppresses concealment but still requires
  vision. Damage outside vision gives only a coarse impact ping; explicit
  advanced effects may grant detection through fog.
- A friendly Detected status reveals no detector or channel. Show forced-reveal
  duration, and use persistent status rather than repeated notifications.
  Becoming a sensor contact alone does not notify the owner unless observable.

## Campaign

- The player chooses ARC or the Circle and remains with that side throughout its
  campaign. Both campaigns show different perspectives on the same crisis.
- ARC and the Circle do not know about one another before their first conflict
  over a citadel or lost cache. Each initially understands the other, not the
  Everwake, as its main opponent.
- The factions eventually ally. In single-player the other faction remains an AI
  ally; future cooperative play may assign it to another player.
- Both campaigns are immediately available. ARC is labeled **Recommended First
  Campaign** and the Circle **Advanced Campaign**.
- Easy, Normal, and Hard are independent of campaign choice. Easy multiplies
  enemy health and damage by `sqrt(0.5)`; Hard uses `sqrt(2)`; Normal is the
  baseline. Other behavior is unchanged unless explicitly revised.
- Campaign saves store a default difficulty; each mission offers a one-mission
  override without changing that default. Normal is the initial default.
  Change Difficulty and Restart reconstructs a mission rather than rescaling
  an ongoing battle. Existing saves retain their effective difficulty.
- Every difficulty grants the same progression, story, resources, and unlocks.
  Campaign records retain each mission's highest completed difficulty; higher
  settings satisfy lower completion records. Difficulty achievements may use
  those records without gating gameplay content.
- Single-player campaign missions offer optional free play after victory or
  defeat, using surviving forces and the battlefield as they stand. After a
  defeat, label the action Continue free play - mission failed. The recorded
  outcome and summary remain fixed; later play cannot turn that defeat into
  campaign completion or progression. A successful attempt requires restarting
  or loading an earlier save.
- A campaign mission's earned victory stays recorded for progression. Defeat
  later in post-victory free play cannot revoke it.

## Combat and veterancy

- Direct and automatic attacks require detected compatible targets belonging
  to hostile owners. Attack Move engages compatible detected hostiles and
  resumes its route afterward.
- Damage, cadence, acquisition, pursuit, line of fire, and targetable occupancy
  layers are data-driven and deterministic.
- Combat actors and armed defensive structures earn one kill when at least 35%
  of a destroyed target's remaining unrecovered damage ledger is theirs. At most
  two contributors can qualify.
- Healing removes damage contributions proportionally. Dead contributors remain
  in the denominator but cannot receive promotions.
- Veterancy is mission-local: 10 kills grants +25% base damage; 25 adds +25%
  base attack speed; 50 raises damage to +50%; 100 raises speed to +50%; 200
  raises both to +75%.
- Count actual health removed, excluding overkill. Damage from persistent
  hazards and temporary summons credits their persistent creator. No qualifying
  contributor means no kill credit; unarmed actors cannot earn it.
- Rank bonuses add percentage points of unmodified base stats. Attack speed
  increases attacks per time, rather than reducing intervals by that percentage.
  Veterancy multiplies other modifiers and never changes range, movement, or
  health. Save kill counts and ranks; replacements start at zero unless
  scripted.
- Five purpose-made SVG badges use one stripe, two stripes, one chevron, two
  chevrons, and a star. Show them beside friendly and detected opposing veterans
  without obscuring other status markers or revealing hidden actors.

## Mission setup

- Starting conditions are authored per owner. Scenarios support both sides
  establishing their bases together, or one or both sides beginning with a
  completed or partially constructed base. Headquarters establishment is also
  scenario-specific: a side may begin with an operational headquarters or a
  mobile base that must establish itself. Neither is a universal default.
- Mobile-base starts use the accepted deployable-actor rules. Their
  implementation remains outside M1's selected scope.
- Scenarios may script aspects of base expansion alongside autonomous
  base-building AI, under the shared mission behavior and simulation rules.
- Initial setup directly authors starting actors, resource balances, and
  construction progress. During play, ordinary scripted expansion pays normal
  costs and uses normal build times, infrastructure queues, placement, and
  support rules. Free resources, reinforcements, or completed installations
  are separate, explicit story-event grants through validated deterministic
  simulation actions.
- M1's skirmish uses one authored battlefield with two fixed starting areas,
  each able to accommodate either faction. At launch, setup assembly assigns
  owners and faction types to slots and supplies faction-specific starting
  assets, resources, and AI profiles. Terrain, routes, and expansion sites stay
  the same across assignments. Both assignments are available for verification.
- The two starts are point-mirrored: the east start, its starting buildings,
  and its expansion sites are the west turned a half turn about the map
  center. AI owners turn new buildings and their placement search with their
  headquarters, and every AI owner plans on the same ticks, so mirrored owners
  make identical opening decisions.
- Both M1 skirmish owners begin at the same simulation tick with one
  operational headquarters: an ARC Command Center or Circle Heartgrove. Each
  receives enough starting resources to establish income through normal play.
  ARC constructs a Refinery and produces its Harvester; Circle trains a
  Cultivator at the Heartgrove, then grows a Conservatory. No preplaced worker
  is required. Economy buildings, production buildings, defenses, and armies
  are developed during the match.
- Starting packages use the amounts in
  [M1 resources and progression](#m1-resources-and-progression), covering the
  first worker and drop-off building. They are data-driven and verified against
  normal costs; this opening does not constrain other scenarios' starts.
- Every expansion area and start slot holds both Materials and Lifebloom
  sites, whichever factions are assigned, so sites never depend on the matchup.
- Setup assembly runs at launch and produces a resolved tick-0 mission file
  through the shared validation and loading path. Restart reassembles the
  opening from the launch choices, including faction-to-slot assignments and
  difficulty. Saves preserve those choices alongside runtime state so loading
  and restarting cannot silently choose a different opening.

## Mission behavior

- Common mission logic uses data-driven triggers and actions. Complex campaign
  missions and story sequences may use mission-specific TypeScript modules in
  the codebase, independent of rendering and platform services.
- Scenario events fire once when their trigger holds at the end of a tick,
  in authored order, and their effects apply from the next tick. Current
  triggers are elapsed simulation time and objective completion; the current
  action sets an owner pair's relationship and allied sharing. A defeat
  stops events.
- Mission code reads deterministic simulation state and uses the shared event,
  action, and command boundaries. Player choices enter through serializable
  commands; persistent story state is explicit simulation data.
- Events can change AI behavior profiles, posture permissions, and priorities,
  assign goals, change mutual owner relationships, and issue ordinary commands.
  Negotiation outcomes can change relationships, offensive pressure, or both.
  These are separate effects. Actors obey shared movement, perception, and
  combat rules.
- Ordinary scripted goals express intent; the AI chooses forces, routes,
  timing, and tactics and responds to threats or infeasible goals. Mandatory
  story goals may override normal strategic priorities, with authored
  completion, failure, and cancellation conditions. They respect mission
  permissions and shared simulation rules.
- Scenarios declare which AI-controlled owners their scripts may command.
  Direct orders to player-owned actors are disabled by default and require
  explicit scenario permission, which may restrict the actors or scripted
  sequence. All orders use the normal command rules. Story grants are
  separately authorized and do not grant direct control over their recipients.

## NPC AI

- NPCs use the same movement, pathfinding, targeting, visibility, damage, and
  command systems as player-controlled actors.
- Actor behavior is deterministic and serializable. Stable identifiers resolve
  equal choices. Encounter coordinators share goals or alerts while individual
  actors execute movement and combat.
- Faction AI adds a strategic director and group controllers above actor
  behavior. The director assigns priorities, budgets, and forces; groups
  execute operations. M0 wolves use only actor and encounter control.

### Faction strategy

Building, economy, scouting, defense, military production, aggression,
expansion, technology, and recovery run concurrently. Strategic postures change
priorities and allocations:

- **Establishing:** secure basic income, support, production, and protection.
- **Developing:** grow income, production, technology, and map access.
- **Pressuring:** pursue opportunities through probes, raids, or attacks.
- **Defending:** reinforce threatened assets or mandatory objectives.
- **Recovering:** regroup survivors and restore essential capacity after losses.

Posture selection and spending follow these rules:

- Choose posture from observed conditions, mission goals, and available
  capacity. Urgent threats can trigger defense immediately; other changes need
  sustained conditions. Defense ends after threats stay low for a tunable
  interval.
- Each AI faction uses a data-driven mission profile controlling posture
  permissions and emphasis. Missions may disable offensive pressure; earlier
  missions use gentler behavior. Profiles are independent of Easy, Normal, and
  Hard combat scaling.
- Content packs hold AI profiles, and a scenario names one for each
  AI-controlled owner. A profile lists each permitted posture's concerns by
  priority, with shares of resources and fielded units.
- A concern keeps its unspent share while its posture lasts, so it can save for
  a costly purchase. A concern with nothing left to buy releases its share, or
  the part beyond a reserve it keeps, for redistribution by weight. Essential
  concerns may also spend lower-priority shares and take units from
  non-essential concerns.
- Protect essential income and immediate defense, then allocate remaining
  resources and units through the profile. Crises reduce optional commitments,
  use reserves, and prompt reassessment of active attacks.
- Recovery saves enough to restart income from nothing. If income stops and
  the owner cannot pay to restart it, recovery sells buildings even while
  defending. It sells only buildings that neither root a base nor earn income,
  largest refund first. A sale must return a positive amount of a resource
  needed for the restart. Offline construction and paused worker training do
  not count as restarting income.
- Losing every headquarters before the owner can pay for a replacement is a
  genuine losing position; the AI does not bank for it.
- A faction with offensive pressure disabled defends locally when attacked.
  Wider retaliation requires an explicit mission rule or event.
- Resource-denial operations target known economic opportunities when the
  profile permits aggression. Income loss prompts protection and recovery.
- Remember observed enemies, economic sites, and threats with last-seen
  positions and observation ticks. Older reports become uncertain and prompt
  fresh scouting. Hidden positions, enemy stockpiles, production queues, and
  unobserved destruction stay unknown. Operations can investigate remembered
  locations; attacks require current detection.
- AI factions know the authored map: terrain, routes, and resource site
  locations. Enemy actors and current site yields require observation.

### Faction operations

- Operations have objectives, assigned forces, and completion, failure, and
  cancellation conditions. Confirmed completion releases survivors for new
  assignments; loss of detection alone does not confirm success.
- Lost contact prompts investigation of the last-known location. End or
  redirect an optional operation if the search finds no viable objective.
- Blocked routes prompt replanning with bounded retries or waiting. Losses and
  newly observed threats prompt a viability check and retreat, regrouping, or
  permitted reinforcement.
- Profile or relationship changes trigger reassessment. Cancel operations no
  longer permitted and give survivors valid follow-up assignments.
- Mandatory operations follow authored failure and cancellation rules and
  report when they cannot proceed. Search limits, retry limits, retreat
  thresholds, reinforcement budgets, and follow-up destinations are tunable or
  mission-authored.

### M1 ARC AI plan

Counts, shares, and thresholds below are profile tuning values.

- Each build-plan concern owns a tuning section and validates it. A profile
  supplies sections only for the concerns it lists.
- Expansion uses Relay Stations and Refineries; the AI builds no second
  Command Center in M1. Once home Refineries are staffed while developing or
  pressuring, it expands once to the nearest scouted deposit away from known
  enemies. Further expansions follow when worked deposits fall below a
  remaining share, up to a limit. Broken support chains are restored before
  new sites are taken, once no enemy building or visible armed enemy is near
  the deposit. An expansion that loses its Refineries there is abandoned.
- Sentry Turrets guard remote Refineries as they come online. A hit on a
  Refinery or its Harvester also prompts a guard, even if the attacker
  escapes sight.
- Local defense groups return to their rally as soon as no detected armed
  enemy is near an owned building or worker. The defending posture holds
  through its configured calm period.
- Building repair runs in every posture after establishing, including
  defending. It reserves the unpaid cost and yields its headquarters slot
  to waiting construction.
- Army training keeps a share of Demolition Troopers, raised once enemy
  static defenses are observed. Attacks take whatever units are free.
- Medics are trained in proportion to infantry and accompany attacks, raids,
  and defense without counting toward group strength. Mechanics stay near
  Refineries and Harvesters unless they can also service the army.
- When defending or recovering and home units cannot meet the threat at
  defense odds, the AI recalls operations that are assembling or not yet
  engaged near their target. Engaged operations that are not outmatched
  continue.

### M1 Circle AI plan

Counts, shares, and thresholds below are profile tuning values. The
[ARC plan](#m1-arc-ai-plan)'s concern tuning, local defense, repair, and
recall rules apply unchanged.

- Each known Lifebloom site takes at most a set number of Cultivators. New
  and idle Cultivators go to the healthiest reachable site near a
  Conservatory, using last-seen reserves. If a site turns Dormant or its
  route is blocked, Cultivators move to a known open site they can reach
  with room, or keep their assignment if none is available.
- Growth borrows the nearest Cultivator that can reach the building and
  returns it to cultivation on completion. Untended growth gets a new tender
  in the same way.
- Expansion grows Conservatories beside other Lifebloom sites once home sites
  are full, away from known enemies. The AI grows no second Heartgrove in M1
  apart from emergency replacement, which needs a surviving Cultivator.
- Thornspires guard remote Conservatories, and a raid on a Conservatory or
  its Cultivators prompts one.
- Army training keeps a share of Briar Rams, raised once enemy static
  defenses are observed. A producer waits while the unit furthest below its
  share trains elsewhere, so the Nursery's Rams are funded. Healers follow
  biological units. Artificers follow Rams.
- The Musterhall comes before the Construct Nursery. Production ranks with
  income ahead of expansion, so lost producers regrow first. The opening
  funds the Musterhall after the first Conservatory and Cultivator.
- Army producers rally near the home Lifebloom site so newly trained
  Sentinels can intercept raids on Cultivators.
- Each faction's income plan reports the price to restart income from its
  current state and whether that restart is underway. Recovery reserves and
  sells against that report.

### M0 wolves

- Wolves use idle-at-home, alerted, pursuing, attacking, investigating,
  returning-home, and regenerating states, with no economy or strategic
  director.
- Each encounter has a fixed circular territory with an authored center and
  tunable hard leash radius. The lone wolf has its own territory; the five den
  wolves share one. Each wolf returns to its own authored home inside it.
- Wolves engage personally detected hostiles within their own sight and leash.
  Terrain obstructs sight under the shared visibility rules. The alpha detects
  farther than normal wolves; exact ranges remain tunable.
- Retain a valid target. Otherwise choose the nearest personally detected,
  reachable hostile within the leash, using stable actor ID for equal choices.
  Wolves do not prioritize valuable or injured targets or coordinate focus fire.
- Losing personal detection ends pursuit and starts return home. A confirmed
  destroyed or invalid target ends the attack; engage another detected,
  reachable hostile if available, otherwise return. Unobserved destruction
  grants no knowledge. Temporary route blockage uses the movement rules below.
- Fresh detection of a reachable hostile inside the leash interrupts return,
  investigation, or regeneration and starts combat.
- Damage stops regeneration and raises an alert at the wounded wolf's position
  without revealing an unseen attacker. Damage alone does not divert return
  or move a wolf from home.
- Regenerate only at authored home after the out-of-combat delay. Wolves retain
  damage during combat and pursuit. Dead wolves remain dead and do not respawn.

### M0 wolf alerts

- Fresh personal enemy sightings and incoming damage can originate alerts.
  Each alert has a stable ID and a fixed snapshot of its originating wolf's
  position. Observing another wolf's alert prompts investigation of that origin.
- Alerts propagate through individual wolf sight and terrain sightlines. Relays
  preserve the original ID and position. Each wolf responds at most once per
  alert; observing or relaying it again cannot restart investigation.
- Personal enemy detection takes priority. Otherwise retain an active
  investigation. With no target or investigation, choose the nearest observed,
  unhandled, unexpired alert reachable inside the leash, using stable alert ID
  for equal choices. A new eligible alert can interrupt return or regeneration.
- Alert lifetime runs from creation; relays do not refresh it. Expiry prevents
  new responses without cancelling an investigation already underway.
- At the origin, check for enemies for a short interval, then return home if
  none are personally detected. The encounter rests when survivors are home
  with no targets, investigations, or pending eligible alerts.
- Alert investigation and combat never override the hard leash. Alert lifetime
  and investigation duration remain tunable.

### M0 wolf movement

- Temporarily blocked pursuit or investigation permits a short wait and
  replanning inside the leash. After a tunable interval without progress,
  abandon the approach and return home.
- Remember failed approaches until target movement or relevant navigation
  changes permit another attempt. Handled alerts remain handled.
- If home is blocked, approach the closest reachable waiting point inside the
  territory with deterministic tie-breaking. Keep authored home as the goal
  and retry when conditions change. Waiting wolves cannot regenerate short of
  home, but can respond to fresh threats and eligible alerts.

### M0 wolf implementation contract

- Content supplies normal and alpha detection ranges, homes and territories,
  leash radii, alert lifetime, investigation wait, blocked retry and
  stalled-time limits, arrival tolerance, combat values, and regeneration delay
  and rate.
- Saves preserve wolf state and assignments, targets, home and territory
  references, health, combat and regeneration timing, active routes and bounds,
  investigation progress, failed approaches, and retry timing.
- Saved alerts retain IDs, creation and expiry ticks, origins, propagation
  state, response history, and the next alert ID. Loading preserves
  continuation and cannot duplicate an alert or restart a handled response.
  Personal vision and derived encounter-rest status are reconstructed.

## Construction and training sandbox

- `/?level=sandbox` starts without actors or fog. Place Command Centers and
  Field Barracks, then train Troopers and Scouts from the selected barracks.
- Construction and training are instant and free, without queues or support
  requirements. Invalid placement and blocked exits reject normally.
- Goals count buildings and units; there is no victory or defeat condition.
  Sidebar, placement, rotation, and touch controls use the ordinary interface.

## ARC economy and production

- Each Materials Refinery has one paid or fielded Harvester slot. An empty slot
  accepts a paid new Harvester or an unassigned survivor. More simultaneous
  Harvesters require more Refineries. No replacements are free.
- Harvesters carry 100 Materials and take 60 seconds to fill a load, plus
  travel.
  They gather the assigned tile, then explored resource tiles within two tiles
  on each axis. Choose tiles by distance from the assignment, then row and
  column; stable worker IDs allocate shared yields. Income arrives on delivery.
- Move and Stop preserve cargo while interrupting collection. A new patch order
  delivers existing cargo first; Return cargo works after Stop. Exhaustion
  delivers the final partial load and waits for a new assignment. Blocked routes
  wait for navigation changes or a new order.
- Refinery loss stops Harvester automation and frees the survivor for another
  empty slot, preserving cargo. Disconnection retains the assignment but blocks
  delivery. Economic stalls explain replacement, loot, or sale options without
  declaring defeat. Harvester attacks receive high-priority alerts and pulses.
- Completed ARC nodes link when either center is within the other's support
  radius. Command Centers root the network; blueprints do not relay support.
  Placement tests the blueprint center against connected coverage. Redundant
  paths preserve support; rootless clusters are disconnected.
- Support overlays appear during placement, building selection, and Network
  View. Active areas/links are solid; broken connections are dashed with
  crosses.
  Offline buildings dim, stop machinery, lose active vision, and show a crossed
  power badge. Grouped outage/restoration alerts focus affected buildings.
- Production pays the full cost on admission and permits five outstanding orders
  per producer, including its active order, subject to worker-slot constraints.
  Cancellation refunds fully until the unit enters play, including completed
  work waiting for an exit. Producer loss discards paid work without a refund.
- Training exits on a free, passable orthogonally adjacent tile, preferring the
  rotated entrance side, distance to the producer center, then tile order.
  A placement arrow shows that entrance. Blocked paid production waits;
  instant sandbox training rejects. Same-tick spawns use separate tiles.
- Creation IDs exclude live, retired, and queued creations, including restored
  commands. Previews reserve nothing; rejected requests leave IDs available.
- Each producer saves one optional ground rally point. Set Rally Point enters
  targeting; Cancel or Escape exits. Points require explored ground passable
  for every trainable unit and clear of footprints. Clear restores
  exit-and-idle.
  New units exit first, then move normally toward the current rally point.
  Show its flag only while the producer is selected.
- Resource sites and uncollected loot reserve placement; depletion releases
  resource tiles. Markers use four descending nonempty scales, choosing the
  smaller stage at an exact cutoff and disappearing at depletion. Materials
  deposits show tilted blue ore blades emerging from a fractured rock bed.
  Salvage hovers above its tile and pays on contact without delivery.
- Costs, timings, footprints, support/vision radii, and actor statistics live
  in the [base content pack](src/content/packs/base.json). The authored
  [wolf-den level](scripts/levels/wolf-den.ts) owns terrain and encounter
  positions. Initial skirmish stocks follow
  [M1 resources](#m1-resources-and-progression).

## Combat rules

- Every unit and building definition authors maximum health. Current health is
  saved actor state and is absent while undamaged. Only actors with health can
  be targeted, damaged, or destroyed.
- A weapon authors fixed damage, a damage type, a range, and a cooldown. Range
  runs from the attacker's center to the target's footprint or body edge.
  Weapons hit hostile actors on their own occupancy layer. Damage types are
  reserved for armor matchups such as kinetic versus energy; every type
  currently deals full damage. Armed buildings use the same weapon data as
  mobile attackers; defenses are part of the M1 roster.
- A tick applies commands, then resolves combat in actor-ID order, then moves
  actors, updates the economy, and separates units. Every hit in a tick applies
  together, so simultaneous attackers both land; actors left at zero health are
  destroyed before movement. A shot needs range and line of fire: the terrain
  sightline from 1.2 units above the attacker to 0.5 above the target, and no
  blocking footprint other than the attacker's or target's. Units do not block
  shots. Armed buildings aim without changing their placement facing and do not
  chase targets; they give up an order whose target is out of range, out of
  line of fire, or hidden.
- **Attack** targets a detected hostile. Move and Stop cancel it. Attackers
  stop, face the target, and fire whenever the weapon is ready; out of range or
  line of fire they chase, replanning once the target moves a tile from the
  route's end. A point no route approaches is retried only after the target
  moves away from it or navigation changes. A lost target is chased to its
  last-known position; an explicit attack then ends there, while automatic
  engagements end at once. Destruction outside vision does not end a
  last-known search; visible remains confirm the target's destruction.
- **Attack Move** keeps each mobile unit's resolved destination while it engages
  the nearest detected compatible hostile. It uses the guard's acquisition
  radius, or weapon range without a guard rule, and stable ID breaks ties.
  Unarmed group members move without engaging. Lost targets are investigated
  at their last-known position; combat ending resumes the destination without
  returning to a guard post. Move, Stop, and direct Attack replace the order,
  as does a territory heading home. A blocked destination keeps its retry state
  until navigation changes or a new command. Harvester automation replaces
  Attack Move. Destinations, investigations, and retries survive saving.
- **Attack Move** has an on-screen targeting action and Cancel; Esc exits
  targeting. A terrain click or tap submits the order. The minimap submits it
  only on explored ground while targeting; otherwise it navigates the camera.
  Minimap drags pan without submitting an order.
  Orange dashes and a diamond distinguish aggressive routes and destinations;
  the diamond remains during combat. M1 assigns A to enter targeting.
- Idle armed units with a guard rule engage the nearest detected hostile
  within their acquisition radius and their post's chase radius, stable ID
  breaking ties. They return to their post when it dies, hides, or was last
  seen beyond the chase radius from that post. A unit waiting on a blocked
  route counts as idle. Any armed actor without an order fires at a detected
  attacker that hit it in the previous tick and is in range, without leaving
  its route.
- Guards ignore hostiles while their route back proceeds. A blocked return
  keeps its point and retries after navigation changes; the guard may fight
  meanwhile. Move, Stop, and Attack replace a guard's return.
- Territorial NPCs use the [wolf state machine](#m0-wolves), personal sight,
  shared encounter territories, and visible-wolf alert propagation. All routes
  and contact correction respect the hard leash. Blocked homes keep their
  authored goal and approach a reachable waiting point without regenerating.
- Destruction gives no refund and leaves remains for 60 seconds: a fallen unit
  or corpse, or building debris that blocks placement on its footprint until it
  clears. Remains never block movement or shots and cannot be selected.
  Hostile and neutral remains are shown only within current vision.
- Clicking or tapping a visible hostile with friendly units or an owned armed
  building selected orders the selection to attack it; unarmed units keep
  their orders and the receipt reports them. Otherwise the click selects the
  hostile for inspection with a red segmented ring. Undetected hostiles are
  not drawn, listed, or selectable.
  Visible hostile buildings allow inspection; building actions, queues, and
  support overlays belong to the player's faction.
- Five-segment health bars show above selected actors and above actors that
  dealt or took damage in the last three seconds, then fade over one second.
  The fill drains continuously and turns amber at 60% and red at 30%. The
  sidebar shows exact health for one selected actor. Rifle hits draw a brief
  tracer. Wolf and alpha bites flash three curved coral claw marks across
  the target at the angle of the strike. Accepted attack orders flash a red
  target marker.
- Combat values and wolf timers are data-driven in the base content pack.
  On Normal, one Trooper must defeat one normal wolf, a Scout must not, and
  the five-wolf den requires multiple Troopers.
- Wolves have a dark saddle, pale cheek and throat ruff, pointed ears, and a
  low brush tail. The legs flex through a diagonal trot and a longer gallop
  in pursuit. The jaw opens during a bite, the head and tail recoil on a hit,
  and the legs fold as the wolf falls onto its side. The alpha uses the
  same model and clips at 125% scale.
- The ARC introduction protects its authored starting Command Center.
  Destruction records defeat, applies all simultaneous hits, then stops
  movement and economy. Economic stalls and other losses do not declare defeat.
  Loaded defeats remain ended; inspection permits selection and camera movement.
- Mission objectives are data. A `destroy` objective completes when combat
  destroys all its targets; a `protect` objective fails when combat destroys
  any of them. Removals and sales never count. The result derives from
  objective state: the earliest failure is a defeat, with stable objective ID
  breaking same-tick ties. Otherwise completing every `destroy` objective is
  victory. The opening protects the starting Command Center and authors two
  destruction objectives: defeat the lone wolf and clear all five den wolves.
  Progress and resolution ticks survive corpse cleanup and saving. Command
  Center destruction takes priority over victory when they occur in the same
  tick.
- Goals show objective progress and preparation using current actor counts;
  recommended preparation is not a victory requirement. Victory pauses and
  offers Continue free play, Restart, Load, and Main menu. A loaded victory
  opens the same panel. The protected headquarters remains critical in free
  play.
- Saves preserve health, weapon cooldowns, building aim, attack destinations,
  returns and their retry state, route bounds, remains, and the complete
  [wolf and alert state](#m0-wolf-implementation-contract).
  Combat destinations and remains must lie within mission bounds.

## Milestone 0 playable slice

The M0 mission is the playable ARC introduction. It is canon-compatible and
standalone, not the canonical first campaign mission or a scripted tutorial.
Its rules remain the acceptance baseline for that mission during M1 work.

- A fixed **Command Center** starts in a safe map-edge pocket.
- Starting Materials cover a **Materials Refinery** and its separately paid
  first **Harvester**. Each Refinery has one Harvester slot. The player gathers
  finite Materials, builds a **Field Barracks**, and trains **Troopers** and
  **Scouts**.
- The compact branching map includes buildable ground, a traversable slope, an
  impassable ridge, rough slow terrain, a narrow route, landmarks, and ordinary
  Materials loot sufficient for roughly two or three Troopers.
- Fog hides the map. Scouts move faster and see farther but are too fragile to
  defeat the lone wolf.
- One Trooper can defeat the first lone wolf. Four normal wolves and one
  125%-scale alpha occupy a den and require multiple Troopers.
- The den occupies a secluded mountain enclosure using the existing ranges,
  with a chokepoint entrance. The lone wolf guards the outside approach.
  Layout, sightlines, and encounter ranges keep den wolves, including the
  alpha, from observing the lone wolf's alerts.
- Defeating all six wolves completes the objective. The player may continue in
  free play afterward.
- Command Center destruction or a failed mandatory objective causes hard defeat.
  Economic or military dead ends remain player-judged soft defeats.
- A successful run takes about 5 to 10 minutes. M0 does not lengthen it by
  slowing gathering, production, or movement, and it is not a hard timer.
  RTS-familiar first-time players can finish using only the in-game guidance.
- M0 includes contextual notifications, full save/load/restart coverage,
  compact landscape browser UI checks, and contextual guides for command
  basics, support coverage, harvesting, Barracks training, and scouting.
- Essential gameplay sound effects and background music are included as defined
  in [Audio](#audio).
- M0 excludes the Circle, Everwake, rare and exotic resources, repair, healing,
  upgrades, veterancy, stealth, special movement layers, oversized deployables,
  multiplayer, native mobile builds, a map editor, mod management, and the
  modding console.

## Milestone 1 planning direction

M1 targets a small single-player ARC-versus-Circle skirmish with a
base-building AI opponent. Either faction is playable, with enough buildings
and units to establish and sustain a base. Circle play includes its core
roster and a distinct construction or cultivation mechanic.

- M0's mission remains ARC's introduction. A short Circle introductory
  scenario teaches its economy and construction before the skirmish.
- The Circle introduction uses the wolf-den map and wildlife encounters
  with Circle-specific resources and guidance.
- The skirmish mission-start dialog selects ARC or Circle and Easy, Normal,
  or Hard difficulty. Faction choice and difficulty are independent.
- The ARC mirror matchup is available through development links for AI
  verification.
- M1 adds control groups, an idle-worker control, double-click and
  select-all-of-type selection, and keyboard bindings for Attack Move,
  production, and building actions, each with a touch alternative.
- UI work covers modular ownership of dialogs, sidebars, markup, and styles.
- External playtesting and incorporating feedback are part of the milestone.

The [M1 checklist](TODO.md#milestone-1) owns implementation order and
acceptance progress. The following sections define the selected scope.

### Circle introduction

- The Circle introduction uses the shared wolf-den map and six-wolf
  objectives. It starts with a Heartgrove and 150 Lifebloom, without workers
  or troops. Train a Cultivator, tend a Conservatory, cultivate, grow a
  Musterhall, fight with Sentinels, and scout with Wayfinders. Normal costs,
  timings, tending, infrastructure, fog, and dormancy rules apply.
- Two cultivation sites support staffing, rotation, travel, and recovery
  decisions. Circle preparation goals and contextual guides explain the loop.
  Two gifts beyond the lone wolf grant 25 Lifebloom each, collected once by
  mobile units and persisted in saves; they do not fund the opening.
- Guides cover the opening, tending, cultivation, site strain, the army, and
  first contact with Healers, Thornspires, and the Construct Nursery. The
  strain guide appears once when a visible site assigned to one of the
  player's Cultivators is Strained or Dormant. It explains slowing,
  dormancy, automatic recovery, and rotating to the other site. Healers,
  Thornspires, and the Nursery's Briar Rams and Artificers have no dedicated
  goals.
- Like M0, the introduction targets a successful run of about 5 to 10
  minutes for RTS-familiar first-time players using only in-game guidance.
  Gifts and site placement shape the pace.
- Losing the starting Heartgrove ends this mission in defeat. Victory permits
  free play; restart restores the authored opening.
- New mission offers independent Mission (Introduction or Skirmish), Faction
  (ARC or Circle), and Easy/Normal/Hard choices, defaulting to Introduction
  and Normal. A skirmish places the player's faction against the other
  faction under its standard AI profile. Launch picks the player's start slot
  at random and records it in the launch choices, so restart keeps it.
  Development links also assemble mirrors and chosen slots.
- Owners, economies, headquarters queues, command authority, visibility, and
  persistence use the shared foundations. Faction AI and playtest acceptance
  remain in [TODO.md](TODO.md#e-circle-playable-loop-and-introduction).
- Wolves validate movement, scouting, combat readability, and basic durability.
  Structure counters, defense breaking, support, AI, and match pacing require
  focused encounters and full skirmishes rather than wolf-only acceptance.

### M1 roster

- Troopers are general-purpose ranged infantry. Sentinels are tougher ranged
  infantry with shorter reach than Troopers. Troopers benefit from maintaining
  distance and concentrated fire; Sentinels withstand more punishment while
  advancing and protecting assault constructs. Both threaten exposed
  specialists and support units. Relative costs, speed, and durability are
  tuned through matches.
- Scouts and Wayfinders are fast, fragile, unarmed exploration specialists
  with substantially more vision than basic infantry. Scouts train at the
  Field Barracks; Wayfinders train at the Musterhall. Both use ordinary vision
  to discover routes and resources and observe enemy positions and expansion.
  Their speed, sight, health, and cost are independently tunable.
- Each faction adds one defense-breaking combat specialist. Specialists
  threaten structures but are inefficient against mobile troops. Both use
  ordinary single-target attacks with low damage against mobile units and a
  data-driven damage bonus against buildings, including defenses, producers,
  and economic structures. Exact damage, bonuses, and cadence are match-tuning
  values. Splash damage, siege deployment, and activated siege abilities are
  outside M1.
- ARC's **Demolition Trooper** is fragile, slow-firing infantry with a portable
  heavy launcher that outranges basic defenses. The Field Barracks trains it,
  and Medics restore its health.
- Launcher shots show an amber pressure ring, a brief smoke-and-ember streak,
  and an impact burst, with distinct ignition and impact sounds. Visuals follow
  committed hits without adding travel time or splash damage. A visible impact
  draws no trail toward a hidden shooter. Reduced motion holds effect shapes
  while they fade.
- Building damage bonuses are additive per hit, apply to unfinished buildings
  too, and precede difficulty scaling. Buildings are actors whose definitions
  have a footprint; mobile targets take only the weapon's base damage.
- M1 includes Medics for ARC personnel and Mechanics for Harvesters, following
  the normal support rules. Both train at the Field Barracks and share its
  production queue with Troopers, Scouts, and Demolition Troopers. Surviving
  Harvesters can recover from raid damage through Mechanic support; buildings
  use their separate paid Repair action.
- Active Medic and Mechanic service uses role-specific tool gestures with
  subtle effects on the target. Healing and mechanical repair have distinct
  cues. Approaching or blocked providers show no active work effect. Reduced
  motion holds a still service cue while health restoration is active.
- The Circle's **Briar Ram** is a tougher, slower living assault construct
  that approaches and batters structures. Sentinels protect its approach;
  committing it to an assault carries more risk than ranged bombardment.
- The Circle's Heartgrove trains Cultivators. The 75-Lifebloom Musterhall
  trains Sentinels, Wayfinders, and Healers. The **Construct Nursery** grows
  Briar Rams and trains Artificers through its own unit-production queue.
  Investing in the Nursery opens the construct assault force without
  occupying the Musterhall's queue and leaves room for future construct types.
- M1 includes Artificers to repair Briar Rams under the normal support
  rules. Healers restore biological units rather than living constructs.
- Basic troops protect specialists and threaten exposed enemy specialists.
  Static defenses protect economic sites against small raids. This gives
  mixed armies a way to attack defended positions.
- ARC's Sentry Turret is a relatively fragile, rapid-fire defense with moderate
  range. Overlapping coverage protects approaches. The Circle's Thornspire is
  a tougher living defense with shorter range and slower, heavier shots.
  Both use single-target attacks, automatically engage detected hostiles, and
  accept manual attack targets. Normal faction construction and repair rules
  apply, including ARC support connections and Cultivator tending for growth.
  Growing Thornspires do not fire.
- Weapon reach runs from an armed building's center but to a building target's
  edge, so a defense's footprint shortens its effective reach against ranged
  attackers. The Thornspire occupies one tile, letting its shorter range still
  answer Troopers that attack it.
- Demolition Troopers outrange these basic defenses. Briar Rams can withstand
  defensive fire long enough to approach and attack. A lone Briar Ram defeats
  a lone Thornspire, while two Sentinels, costing less than a Ram, defeat an
  exposed Ram.
- ARC's Relay Station is an inexpensive, unarmed building with a larger
  support radius than ordinary structures. It extends the connected network
  toward resource sites and forward positions. Losing an upstream connection
  can disable downstream buildings. Relays extend coverage; infrastructure
  capacity remains with Command Centers.
- Connected ARC expansion and worker-led Circle expansion are a core
  play-style difference. Circle expansion uses Cultivators and existing
  buildings without a dedicated expansion structure in M1. Additional
  Heartgroves provide independent infrastructure queues when needed.
- Resource costs follow the common-resource scope below. Combat statistics
  and costs are refined through playable matches.

### M1 ARC presentation

- The Command Center is a low armored communications post with a raised
  entrance, angled side armor, and a rotating roof array. Owner markings
  sit on the roof, entrance canopy, side armor, and array tips so the
  building reads from several camera angles.
- The Materials Refinery has a recessed loading bay with a roll-up door and
  amber approach markings. An owner-marked silo and a roof-mounted fan and
  press distinguish the processing hall from the Command Center.
- The Harvester has wide guarded treads, a glazed cab with owner markings on
  the roof and track guards, and a front collector. Its open rear hopper tips
  to discharge cargo at the Refinery. A destroyed Harvester rolls onto one
  tread with its collector hanging crooked and its hopper twisted open.
- The Field Barracks has low, armored dormitory wings with banded windows.
  A raised owner-marked entrance separates them. Its doors slide into the
  wings when troops deploy, and pale lights mark the threshold.
- ARC foundations use pale beveled slabs over dark footings. Their joints
  trace the tile grid across footprints. Construction scaffolds leave the
  building visible between slate rails and diagonal braces. Amber collars
  and rail ends mark the frame corners at gameplay zoom.
- The Relay Station has a low equipment cabinet and a braced mast with
  two angled receiver panels that sweep together. Owner markings run along
  the cabinet rails and outer panel edges. A pale cyan console lamp pulses
  below the mast.
- The Sentry Turret has a low braced deck and a swiveling armored head with
  paired barrels and a pale cyan sight. Owner markings run along the deck
  rails and the head's angled side plates.
- Destroyed ARC buildings leave low piles of fractured concrete, slate
  armor panels, and bent metal framing. Scorched fragments sit between the
  larger pieces within the footprint.
- Troopers wear faceted copper-brown armor over charcoal fatigues, with a
  cyan visor and owner markings on the helmet, shoulders, and pack. They
  keep the rifle braced in both hands while moving and lean into their aim.
- Trooper and Sentry tracers shade from amber at the muzzle to a pale,
  tapered tip at the target. Trooper rifles flash with a compact pale core
  and uneven amber spikes that shrink as the sparks scatter.
- Demolition Troopers wear faceted charcoal armor with amber visors. A
  shoulder launcher with a faceted shroud and pale muzzle rim sets their
  silhouette. Owner markings sit on the armor, launcher, and rear rack
  with twin rocket tubes. They keep the launcher braced while moving.
  The production portrait shows the same kit. The muzzle flash opens into
  an uneven amber ring with embers and curling exhaust. Their shots leave a
  scalloped smoke wake behind a tapered amber streak with a pale leading tip.
  Impacts bloom into a pale fireball with tapered amber sparks and a low
  ring of ash.
- Scouts wear light sand-colored armor over slate fatigues, with paired
  cyan optics and an antenna on the radio pack. Owner markings sit on the
  helmet, shoulder tabs, and pack. They are unarmed and swing their arms
  freely while moving.
- Medics wear pale faceted armor over dark teal fatigues. Teal medical
  crosses mark the chest, field pack, and carry case. Owner markings sit on
  the helmet, shoulders, and pack. They raise a wrist scanner to treat
  wounded personnel.
- Mechanics wear ochre work armor, braced tool harnesses, and brimmed hard
  hats with amber lamps. Twin service tanks flank the pack's owner mark.
  They work an open-ended wrench to repair mobile machines.

### M1 Circle presentation

- Use sculpted living architecture: deliberately grown arches, curved
  structural ribs, layered bark or leaf plates, and clear entrances. Each
  building has a purposeful silhouette readable at the strategy camera's
  distance. Cultivated precision expresses an advanced interstellar people.
- Use warm, pale living wood for structural ribs, darker roots and joints,
  deep green foliage, and restrained violet light for magical activity.
  Reserve clear areas for owner colors, separate from faction materials.
- The Heartgrove has a pale branching trunk and a broad crown of overlapping
  pointed leaves. Curved roots frame an open hall beneath the crown. Violet
  lights flank the entrance, and owner markings sit on the front and side
  arches.
- The Lifebloom Conservatory has a low bower of pointed leaves and pale ribs.
  Its open front exposes the violet collection basin, and the side ribs
  carry owner markings.
- Neutral cultivation sites have three lavender rosettes on curved stems
  above a low fan of pointed leaves. The tallest bloom has a pulsing violet
  center. The clump shrinks as its reserve falls, and dormant sites appear
  smaller until they reopen.
- The Musterhall has an elongated vault of pale ribs and overlapping pointed
  leaves. A raised arch carries owner markings over the infantry entrance,
  and violet lights flank the threshold.
- The Construct Nursery has a recessed seed bed under curved wooden ribs
  and layered leaf wings. Owner markings sit above the entrance, on both
  sides, and on the rear arch. Leaf gates swing outward and violet light
  swells at the wide threshold when a construct deploys. The building
  portrait shows the open cradle and its paired wings.
- The Thornspire has three curved ribs, pointed green plates, and a violet
  focus between the ribs. Owner markings sit on each rib. Its four crown
  leaves open around the casting focus to fire a heavy magical bolt.
- Personnel have slender elven proportions, visible pointed ears, exposed
  faces, long tunics, flowing mantles, and circlets. Grown leaf-shaped armor
  and curved artifacts share the buildings' style. Clothing, equipment, and
  posture distinguish roles at gameplay scale.
- Sentinels have broad, overlapping pale leaf armor over deep green split
  tunics and mantles. Shoulder plates and mantle fasteners carry owner
  markings. Two curved branches of pale living wood cradle the violet core
  of a focus held in both hands. Sentinels lean into each cast, and the bolt
  starts at the focus.
- Sentinel and Thornspire bolts carry a pale lilac core braided with two
  violet strands. Four curved petals flare at the target. Reduced motion
  holds the braid and petals still while the bolt fades.
- Wayfinders wear light green hooded mantles with pale leaf clasps. The hood
  frames the face and leaves the ears visible. They carry a slender living
  wood stave with a violet waystone in one hand and swing the other arm
  while moving. The mantle and sash carry owner markings. They are unarmed.
- Cultivators wear short olive mantles and pale harness straps. They carry
  a ribbed seed pod on their backs and a forked growth tool with a violet
  focus between its tines.
- Healers wear long, split pale mantles over jade tunics with owner
  markings on the front stoles, sash, and back folds. The mantle tails
  sway while moving. Healers are unarmed and lift open palms with violet
  inlays when healing. The production portrait shows the same garb and
  gesture.
- Artificers wear fitted russet work tunics, pale harnesses, and paired
  belt pouches. A bentwood frame cradles a violet grafting pod on their
  backs. The harness and frame carry owner markings. They are unarmed
  and carry a short shaping awl, bracing with the other hand as they tend
  constructs. The production portrait shows the same kit.
- Active Healer service shows a leaf cue at the target and Artificer service a
  thorned sprig, distinct from ARC's cross and wrench. Healers raise open
  palms; Artificers lean in to shape the construct. Reduced motion holds the
  cue still.
- The Briar Ram is a heavy quadruped with a low, broad body, four thick
  bent root legs, and pale overlapping wood plates edged in green. Curved
  thorns frame its low brow, and violet light shows through gaps beneath the
  shoulders. Owner markings sit on the brow, shoulder plates, and rear shell.
  It walks with a diagonal gait and lunges with its head at melee range. Each
  blow throws a fan of bark-edged pale splinters through two violet arcs at
  the target. The production portrait shows the layered shell and curved thorns.
- Circle construction has three stages, each covering one third of progress:
  roots establish and the central structure emerges; ribs and arches rise;
  then armor plates, leaves, and canopy elements unfold into the mature form.
- Small growth motions and restrained violet pulses show active tending.
  Paused construction retains its form, stops growth motion, and shows a
  paused indicator. The full reserved footprint and progress bar remain
  visible throughout. Loading derives the stage from saved progress.
- Living buildings and the Briar Ram show cracked wood plates, occasional
  falling leaves with pointed tips and ochre edges, and curling violet wisps
  at 60% health or below. Each wisp fades as its pale lilac center rises.
  At 30% or below, show deeper splits, drooping foliage, more frequent
  falling leaves, pale wood splinters with a dark bark edge, and an unstable,
  flickering core. Broken shapes and falling material convey severity
  alongside light effects. These cues recede as repair restores health.
  Circle building ribs show forked cracks at moderate damage and wider
  splits with pale exposed wood and hanging leaf tips at critical damage.
  The Briar Ram's back plates show forked cracks at moderate damage and
  jagged splits with raised pale edges at critical damage. Models supply
  the broken shapes as named damage meshes selected by severity. Runtime
  emitters add leaves, fragments, and violet leaks. Critical damage meshes
  include flickering lights.
- Circle buildings collapse into pale snapped ribs, intertwined dark roots,
  and overlapping fallen leaf plates. Violet embers at the breaks fade after
  the debris settles. The Briar Ram's legs buckle and its body settles into
  an inert husk. Personnel retain biological hit reactions and fallen bodies.
- Circle producers play an exit activity as each unit leaves: entrance arches
  part with a brief violet pulse. Production start plays a soft rustle and
  tone.
- Circle sound effects combine wooden impacts, leaf-like rustling, and clear
  musical tones. Orders and readiness use brief, distinct chimes; cultivation
  and growth use soft rustling over a warm, gently pulsing tone.
- Sentinel casting combines a soft wooden onset, rising harmonic bloom, and
  short magical tail; Thornspire fire uses a deeper, heavier version.
  Biological impacts use soft rustling and warm resonance. Briar Ram strikes
  use weighty wooden impacts and cracking fibers. Healing and construct repair
  use soft harmonic patterns distinct from weapon sounds. Destruction uses
  splitting wood and fading low resonance on Circle buildings and the Briar
  Ram; ARC destruction remains silent in M1. Living buildings and the Ram take
  wooden impacts; personnel keep biological impacts.
- The player's faction selects command and readiness feedback cues, as it
  selects music. Circle feedback uses chimes; unmapped factions use the shared
  cues.
- Keep sounds brief and limit overlapping work loops so a busy base remains
  comfortable to hear. Voice acting remains deferred.
- ARC and Circle share musical themes with faction arrangements. M1 adds one
  Circle exploration loop and one combat loop using soft plucked tones, airy
  sustained notes, and wooden percussion. Exploration is spacious and
  contemplative; combat adds a stronger pulse and denser percussion. The
  player's chosen faction selects the arrangement. Circle music crossfades at
  the same point in the phrase when combat begins or ends. Music stays below
  gameplay cues in the mix.
- The direction fits the offline GLB and WAV pipeline: seeded curved geometry
  and layered plates, humanoid and quadruped rigs, articulated clips, and
  original synthesis and composition. The full roster uses generated models
  and audio, with progress-selected growth forms, living damage and debris,
  and faction music selection.

### M1 resources and progression

- M1 uses common resources only: Materials for ARC and Lifebloom for Circle.
  All selected units and buildings use their faction's common resource,
  including Demolition Troopers, Briar Rams, and Construct Nurseries.
- Catalysts, Resonance, and mixed-yield collection are deferred beyond M1.
  Expansion remains useful for fresh ARC deposits and distributing Circle
  cultivation across renewable sites.
- Each selected unit is available once its assigned producer is operational,
  subject to ordinary costs, queue capacity, and worker-assignment rules.
  Building upgrades and permanent research are deferred beyond M1. Investment
  in income, producers, expansion, and forces provides progression.
- Headquarters retain one baseline infrastructure slot each. Adding another
  headquarters creates its own infrastructure queue and baseline capacity.
- ARC's initial skirmish balance is 150 Materials, covering a Materials
  Refinery at 100 and its Harvester at 50.
- Circle's initial skirmish balance is 150 Lifebloom, covering a Cultivator at
  50 and a Lifebloom Conservatory at 100.
- Each opening stockpile covers exactly its first worker and drop-off
  building. Player and AI use the same starting package for their chosen
  faction. Costs and starting balances are data-driven initial tuning values;
  adjust them together so the opening remains affordable through normal play.

### M1 skirmish results

- A side is eliminated when its owner has no qualifying completed buildings
  remaining. If exactly one owner is eliminated, the other wins. Surviving
  mobile units do not prevent elimination, avoiding a search for hidden units
  after their base is gone.
- Evaluate both owners' elimination once at the end of each simulation tick,
  after commands, simultaneous combat damage, and construction updates.
  Count surviving qualifying buildings completed by that checkpoint. If both
  owners have none, record a draw. Actor-processing order does not decide the
  outcome. Record the result and final statistics together, then freeze.
- ARC's qualifying types are Command Centers, Materials Refineries, Field
  Barracks, and Sentry Turrets. Circle's are Heartgroves, Conservatories,
  Musterhalls, Construct Nurseries, and Thornspires. Relay Stations do not
  count. Walls are outside M1's roster.
- Defensive buildings count because they can help surviving forces win from
  a stranded position. Revisit their inclusion through skirmish playtesting.
- Qualifying buildings count even when disconnected or otherwise inactive,
  including buildings completed during play and replacement headquarters.
  Losing the original headquarters alone does not eliminate an owner with
  another qualifying completed building.
- Unfinished construction does not prevent elimination. A replacement
  headquarters completed during the tick can keep its owner in the match even
  if the last earlier qualifying building is lost that tick. Normal tending,
  support, and infrastructure requirements still apply; paused jobs do not
  receive free completion. Sales use the same end-of-tick checkpoint, so an
  owner with no qualifying buildings then is eliminated. Unfinished blueprints
  cannot prolong a decided match.
- Economic stalls and weak surviving forces remain player-judged soft defeats;
  they do not eliminate an owner while a qualifying completed building remains.
- After losing its last operational headquarters, a surviving side may run
  one emergency replacement-headquarters construction job at a time without
  headquarters infrastructure capacity. It pays normal costs and uses normal
  build time. Other infrastructure work remains paused until an eligible
  operational headquarters becomes available.
- ARC may place that replacement Command Center within the usual support
  radius of a surviving owned, completed building, even when disconnected.
  Circle requires a surviving Cultivator to tend the replacement Heartgrove
  under normal placement rules. Completion restores normal infrastructure
  operation. This exception applies to the M1 skirmish.
- Victory, defeat, and draw end the M1 skirmish at its result tick and show
  the match summary in a tabbed results panel. Overview lists milestones,
  totals, and peaks for both owners. Graphs compares their histories. The
  battlefield remains frozen for camera and selection inspection. Offer Save,
  Restart, Load, and Main menu, without post-match free play. Named saves and
  Quicksave remain available for every outcome.
  The result and summary remain fixed. Loading a finished skirmish preserves
  that result; restarting begins a fresh match with the same setup.
- M1 skirmishes autosave at match start and every five simulation minutes
  while in progress. A tick ending the match does not overwrite Autosave,
  preserving its latest pre-result checkpoint. Manual saves, Quicksave, and
  Autosave remain separate entries. Loading a finished save restores frozen
  inspection; loading an in-progress save permits another attempt.

### M1 match summary

- Record each owner's milestones once, using simulation ticks. Display a
  milestone that never occurs as Not reached. The same definitions drive
  player summaries, headless AI reports, and playtest timing.
- First income is the first positive delivery of harvested or cultivated
  resources. Starting stocks, refunds, sales, and loot do not count.
- Military production ready is the first operational Field Barracks,
  Musterhall, or Construct Nursery. First combat unit is the first armed
  mobile unit entering play through normal production; workers, scouts, and
  support units do not count.
- First expansion is the first positive delivery containing resources
  gathered outside the owner's starting resource area. The authored map
  identifies starting resource sites for each start position; other sites
  qualify. A new headquarters or drop-off building is not required. Record
  the delivery tick, preserving cargo source attribution through site changes
  and saves.
- First engagement is the first positive damage an owner deals to or receives
  from the opposing owner. First base attack is the first positive damage it
  deals to an opposing building, including defenses, relays, and unfinished
  structures. Attack orders without damage do not count. Wildlife and neutral
  actors do not trigger these opponent-specific milestones.
- Track living mobile-unit counts and completed-building counts per owner,
  including defenses and relays regardless of elimination eligibility. Also
  track explored and currently visible map-tile counts. Explored tiles measure
  discovered terrain; currently visible tiles measure active vision coverage.
- Sample histories every five seconds of simulation time, with an initial
  sample and a final sample at the result. Milestones retain exact ticks.
  Saves preserve histories. Post-match comparison graphs show both owners;
  opponent histories are unavailable during play under normal visibility rules.
- Resources gathered counts harvested or cultivated resources deposited into
  stockpiles, excluding starting stocks, carried cargo, loot, sales, and
  refunds.
- Resources spent counts payments for construction, training, and repair,
  minus cancellation refunds. Sale proceeds do not erase earlier spending.
- Units produced counts units entering play through normal production,
  including workers and support units. Starting units and direct story grants
  do not count. Buildings completed counts normal construction completions,
  including replacement headquarters, excluding starting buildings and direct
  story grants.
- Combat losses counts owned units and buildings destroyed in combat,
  including unfinished construction. Sales and cancellations do not count.
- Peak army size is the maximum simultaneous count of living, armed mobile
  units, excluding defenses, workers, scouts, and support units. Track counters
  and peaks exactly through simulation events and ticks, independently of
  graph sampling. All recorded metrics stop at the result tick.

### M1 pacing and acceptance

- Normal M1 skirmishes target 15 to 25 minutes of simulation time at 1x speed,
  excluding pauses and loading, for both faction matchups. This is a balance
  target rather than a mission timer; longer matches may continue. Repeated
  stalemates prompt review of the map, AI, defenses, and economy.
- M1 AI has a four-minute opening grace period before initiating offensive
  operations. It establishes income, builds forces, and scouts during that
  period; local defense is allowed immediately.
- Initial development windows for an undisturbed Normal AI use whole-minute
  markers: first income around minutes 1 to 2, military production ready
  around minutes 2 to 4, first combat unit around minutes 3 to 5, and first
  expansion income around minutes 5 to 8. Earlier development is acceptable;
  these windows do not force waiting. Disruption can delay development, and
  factions may reach different parts of the windows. Preserve exact milestone
  ticks for analysis while using whole-minute targets for reporting.
- Pacing tuning toward the target adjusts AI behavior, such as assault
  thresholds, home reserves, and regrouping after failed attacks, rather
  than economy rates, costs, or building durability.
- In normal, undisrupted play, target a first small raid against an observed
  opportunity around minutes 4 to 6 and a first substantial base assault around
  minutes 8 to 12. Use normally produced forces and observed targets. Losses,
  income disruption, or urgent defense can delay attacks. These are initial
  tuning targets for both factions rather than forced attack deadlines.
- Operation timing targets do not redefine the damage-based first engagement
  and first base-attack metrics; an earlier raid can damage a building.
- M1 includes Easy, Normal, and Hard using the existing enemy health and damage
  scaling: sqrt(0.5), 1, and sqrt(2), respectively. Difficulty does not change
  starting stocks, roster availability, AI profiles, or opening grace. Normal
  remains the pacing and balance baseline.
- Enemies are the owners outside the player's alliance at launch. Their damage
  is multiplied and incoming damage divided, so health bars keep each
  definition's maximum. Regeneration, repair, and healing restore displayed
  health, so they keep their share of an enemy's scaled health.
- Resolved mission setup and saves preserve faction choice, difficulty, and
  effective scaling. Restart uses the same choices. Existing saves retain
  their original difficulty.
- The headless baseline has 12 cases: either player faction, either start
  position, and all three difficulties. Both sides are AI-controlled; one
  stands in for the player while the opponent receives the selected enemy
  scaling. Each faction uses its standard skirmish AI profile.
- Normal cases establish pacing. Easy and Hard verify scaling, completed
  matches, and save/load behavior. Recovery and disruption cases are tested
  separately from the baseline matrix.
- Headless baseline cases have a 30-minute simulation-time cutoff. A case
  without a result at that limit is reported as Incomplete / stalled and fails
  the automated completion check. Preserve its state, milestones, and AI
  diagnostics for investigation. The cutoff belongs to the test runner;
  player-controlled matches continue under normal elimination rules.
- Benchmark scenes use a 5:1 mobile-unit-to-building ratio across both owners:
  200 mobile units and 40 buildings for the normal workload, and 400 mobile
  units and 80 buildings for stress testing. Units include workers, scouts,
  support, and combat actors. Exercise movement, pathfinding, gathering,
  combat, vision, and AI together.
- The normal workload must meet the agreed performance budgets. The stress
  workload measures degradation and exposes bottlenecks. These counts define
  benchmark scale; gameplay population limits remain a separate decision.
- The desktop performance reference is the development Mac laptop with an
  Apple M3 Pro and 18 GB memory. M1 performance acceptance uses this Mac.
- Phone and tablet browser layout and touch-input checks remain in M1.
  Physical mobile-device performance targets are deferred beyond M1.
- Measure the normal workload in production browser and packaged macOS builds
  at 1920 x 1080 actual render resolution. Target 60 FPS at 1x speed, with 95%
  of frames completing within 20 ms. Include active movement, gathering,
  combat, vision, and AI.
- Keep 60 simulation ticks per simulation second. For the normal workload,
  95% of simulation ticks should complete within 4 ms and 99% within 8 ms.
  At 2x speed, sustain 120 ticks per real second without a growing backlog
  and report rendering performance. Stress-case performance is diagnostic
  rather than subject to these same acceptance thresholds.

## Persistence

- Levels and mission saves share one human-readable JSON format. A level is a
  mission file at tick 0. Every mission starts by loading a file, including
  bundled levels. The [mission-file guide](docs/mission-files.md) documents
  the layout for hand editing.
- Mission files carry the scenario's authored data, such as terrain,
  objectives, briefing, and goals, beside the runtime snapshot. They name a
  shared content pack and its version, and may list the pack's actors they
  use. Loading rejects unknown packs, other pack versions, other file
  versions, and other tick rates, but accepts any content the simulation
  validates, so hand-edited levels and saves load as written.
- Content packs hold actor definitions, movement profiles, presentation,
  terrain styling, and lighting as JSON in the schema mods will use, as
  [content packs](docs/content-packs.md) documents. Session code holds no
  mission-specific rules. Behaviors and procedural models that data cannot
  express are built-in code that packs name by ID.
- Terrain and fog are stored as text rows from north to south with a tile
  legend, and heights as one number row per corner row. Missions without fog
  have the whole map known.
- Bundled levels are generated from authoring scripts by `npm run levels`,
  which replaces hand edits to those files.
- Actor IDs are stable and never reassigned within a mission, including after
  saving and loading.
- Mission files preserve objective IDs, rules, targets, defeated target IDs,
  and resolution ticks. M0 derives victory or defeat from those objectives.
  M1 preserves owner elimination, victory, defeat or draw, and the fixed result
  summary. Objective progress must match the definitions in the same file.
- Mission files carry their scenario popups and the IDs the player dismissed,
  and any ambient bird flocks.
- Mission saving provides manual save, load, restart, one rolling quicksave,
  and one rolling autosave. Loading begins paused. Restart reloads the level
  with the mission's scenario ID at its chosen difficulty, and reassembles
  skirmishes from their launch choices. Loading a level file makes it that
  scenario's restart level for the session. A tick-0 file with save metadata
  remains a save and does not replace that level. M1 saves preserve the launch
  choices required to reproduce their opening on restart.
- Manual saves form a named list without a count limit. Each entry shows its
  kind (Manual, Quick, or Auto), name, mission name, elapsed time, and
  timestamp. The quicksave and autosave replace only themselves.
- M0 autosaves when an objective completes and disables saving after defeat,
  so neither rolling save captures a lost M0 mission. Saving after a simulation
  fault is unavailable. M1 skirmishes permit named saves and Quicksave after
  every result; their start and five-minute autosaves preserve an in-progress
  recovery checkpoint under the skirmish rules. Each scenario declares which
  of these save policies it follows.
- Platform services own storage. Browsers keep saves in local storage and
  exchange files by download and upload; the desktop build keeps saves as
  files in its app data folder and uses native file dialogs.
  Save writes and deletions finish in request order. Desktop library writes
  replace the previous file only after the new file has been written.
- Mission and campaign saves are separate schemas. A mission save owns one
  mission snapshot; a campaign save owns longer-lived choices and progression.
- Authoritative simulation state is serialized. Rendering objects, navigation
  caches, effects, and platform handles are reconstructed.
- M1 saves also carry control groups as player interface state outside the
  authoritative simulation snapshot. Keyboard bindings stay in device
  preferences and are not restored from a mission save.
- Saves preserve actor owners, effective relationships, sharing permissions,
  pool balances and membership, base affiliations, infrastructure queues,
  Cultivator tending assignments, and owner-scoped exploration and
  observations.
- Mission and AI state includes goals, assignments, observations, plans,
  cooldowns, deterministic random state when used, and persistent story flags,
  timers, and branches. Events retain progress, completed one-time triggers,
  pending actions, and effective behavior profiles. Loading resumes without
  repeating completed events. Executable code comes from the game build;
  content definitions come from the content pack version the mission names.
- A mission snapshot includes simulation terrain and its navigation version.
  An actor's active route is simulation state, so a loaded mission continues
  every move exactly as an uninterrupted one would, without recalculating.
- As deferred systems are implemented, saves must preserve passenger
  identities, occupancy transitions, deployment state and reservations,
  veterancy, temporary reveals, and authoritative detection effects.
- Incompatible saves fail with a clear explanation. M0 guarantees same-build
  round-tripping without requiring cross-build migration. M1 is not required
  to load M0 saves, including distributed playtest saves. The ARC introduction
  remains playable from bundled levels authored for the current build.
- M1 development may break compatibility with earlier M1 builds. Migrations,
  legacy formats, and older rulesets are not required. Each build must reliably
  save and load its own authoritative state with deterministic continuation.
- Compatible updates, including presentation-only changes, preserve save
  compatibility. Application build changes alone do not invalidate saves.
- Increment the mission-file version for incompatible persisted-state, command,
  or built-in simulation changes. Increment the content-pack schema's
  `formatVersion` for incompatible pack-schema changes, and a pack's `version`
  when its rules or balance change how an existing save plays. Keep only the
  current supported formats and rulesets; mismatches fail explicitly.
- Apply version changes with the corresponding implementation, update validation
  and format documentation, and regenerate bundled levels to match.
- Incompatible saves remain listed with an **Incompatible** label, an
  explanation of the mismatch, and an option to delete them. A failed load
  leaves the current mission and stored save unchanged. Incompatibility alone
  never deletes or rewrites a save. Quicksave and autosave retain their normal
  rolling replacement behavior.

## Open decisions

Resolve these when their scope becomes active; they do not reopen accepted
rules. M1 implementation choices and tuning belong to its tasks in TODO.md.

- **Factions and campaigns:** full rosters/counters, technology, missions, and
  faction motifs beyond M1; alliance-only units and later skirmish modes.
- **Story:** signal origin, the meaning of the Unquiet in the prophecy, citadel
  and cache functions, Everwake reveal details, and exotic resource name/uses.
  Player-title usage, Circle leadership, and early Everwake address remain open.
- **Economy:** resource transfer/trading, collection-site ownership, population
  or command caps, worker scouting value, combat-wreck salvage, and mixed-yield
  balance.
- **World:** campaign map scale/palettes, neutral systems, world-event cadence,
  escalation, and corruption's spread and counterplay.
- **Presentation:** accessibility tuning, final art/audio, and concealment,
  sensor-contact, and other future status readability.
- **Progression:** permanent research/technology trees, campaign save fields,
  and committing mission results to campaign progression.
- **Sharing:** multi-owner pool membership and partial alliance breakup beyond
  equal balance division; historical strategic-report sharing and uncertainty
  beyond live allied vision/detection.
- **Mission behavior:** conflicting simultaneous actions and missing targets;
  faction profiles, build plans, layouts, composition, budgets, thresholds,
  and planning cadence. Profile candidates include offensive permission and
  grace, operation limits, home reserves, response/pursuit range, scouting and
  development priorities, posture stability, and retaliation permissions.
- **Mods:** installation/discovery/storage, enablement profiles, browser limits,
  deterministic dependency/load-order/override rules, save mod manifests,
  compatibility and missing mods, schema tooling, trust/signing/permissions,
  distribution, and exact console APIs.
- **Multiplayer:** session/lobby/network/replay rules and cooperative
  difficulty.
  Begin after the single-player campaign and AI are proven. Native mobile
  delivery and a player-facing map editor remain later work; authoring needs
  should shape the editor when full scenarios are being produced.
