# Citadels of the Unquiet World

_Citadels of the Unquiet World_ is a science-fantasy real-time strategy game.

Humanity's Anomaly Response Command follows an alarming signal to a living,
damaged world and encounters the elven Circle of Repose. Their struggle over
its citadels and lost technology begins humanity's first contact and helps
awaken the deathless Everwake, eventually requiring an uneasy alliance.

The playable build contains both factions' introductions, a construction
sandbox, and ARC-versus-Circle skirmishes with a base-building AI opponent.
Follow [TODO.md](TODO.md) for active tasks, dependencies, and progress.

## Play the prototype

The title screen offers **New mission**, **Load**, **Options**, and **Exit**.
New mission lets you choose Introduction or Skirmish, ARC or Circle, and Easy,
Normal, or Hard. Introductions take you through each faction's wolf-den
mission. Skirmish pits you against the other faction's AI from either start.
Options provides graphics and audio controls, keyboard layouts, and key
rebinding. Preferences persist on this device. Leaving a mission through
**Main menu** returns to the title screen. Exit closes the desktop app;
browsers show a close-tab message.

For ARC, follow the in-game guides. Build a Materials Refinery
and its Harvester, gather Materials, then build a Field Barracks and train
Troopers and Scouts. Defeat the lone wolf and all five den wolves while
protecting your Command Center. Victory allows continued free play.
Relay Stations extend ARC's connected support toward remote sites. Sentry
Turrets protect nearby approaches while connected; select one and click or
tap a visible enemy to prioritize it.
Select a damaged building and choose **Repair** to restore it through its
headquarters' shared construction capacity. Repair pays as it works and pauses
when disconnected or short of resources. **Cancel repair** keeps restored
health.
Repairing buildings show a wrench badge; amber pause marks indicate waiting
work.
Field Barracks also train Medics to heal personnel and Mechanics to repair
surviving Harvesters. Idle providers service nearby damaged units for free;
select one and click or tap an eligible damaged unit to prioritize it.
Demolition Troopers share the Barracks queue. They outrange Sentry Turrets
and deal heavy building damage; protect them from enemy infantry with Troopers.

Click or tap to select and command. Drag a box to select units; touch uses
**Box select**. Double-click a unit to select its type in view, or use the
selection panel's **In view** and **Across map**. Shift-double-click or enable
**Add units** to keep the current selection. `Ctrl`+`Shift`+number assigns a
control group, including on Mac. `Shift`+number adds to it, and number recalls
it. Press twice to focus.
**Groups** offers the same on screen. `.` cycles idle workers and `Shift`+`.`
selects them all, as do **Idle workers** and **Select idle**. **Pan** enables
camera dragging, and **View** offers camera presets. **Goals** shows objectives
and preparation. **Menu**, `F10`, or `Esc` opens save, load, restart, audio,
and Main menu controls. `Esc` first cancels active tools or clears selection.
On a US QWERTY layout, `A` starts Attack Move targeting, `S` stops selected
units, and `B` opens Buildings. `Q/W/E/R/T` activate the first five
cards in the open production panel. While placing a building, `R` rotates
it. Hold Shift when choosing an Attack Move destination to queue waypoints.
Choose **½×**, **1×**, **2×**, or **4×** in the top bar to change game speed.
`F5` quicksaves and `F9` quickloads. Loading starts paused for inspection.

## Development

Install Node.js 26 and Rust for desktop development, then run:

```sh
npm install
npm run dev            # browser
npm run tauri dev      # desktop
npm run check          # quick checks before finishing or committing
npm run check:full     # full acceptance and release checks
npm run build          # production browser build
npm run tauri build    # desktop app and bundles
npm run playtest:build # browser playtest bundle with build manifest
```

Open `/?level=sandbox` for free construction and training. Explicit
`?level=<scenario ID>` links open a bundled level directly for development.
Use `/?level=skirmish-map` to inspect the rough M1 battlefield the same way.
Use `/?skirmish=arc-circle&player=east&difficulty=hard` to start an assembled
skirmish. Add `&ai=west:arc-skirmish` to let the ARC AI build its base,
train forces, scout, defend, raid observed income, attack known bases, and
rebuild after losses. Use `/?skirmish=arc-circle&ai=east:circle-skirmish`
to play ARC against the Circle AI.
Development AI links offer a diagnostics overlay; Backquote cycles AI owners,
then hides it.
Choose Circle in New mission or use `/?level=circle-wolf-den` to play the
[Circle introduction](DESIGN.md#circle-introduction). Follow the in-game
guides to tend buildings, cultivate Lifebloom, and train an expedition.
Musterhalls also train Healers for Circle personnel. Construct Nurseries grow
Briar Rams, slow living constructs that batter buildings, and train
Artificers to repair them. Thornspires are tough, shorter-range living
defenses.

Levels and assets are generated from source and committed, apart from
AI-generated illustrations and surface textures made for this project.
`npm run levels` rebuilds bundled levels, replacing hand edits;
`npm run assets` rebuilds all art and audio. The full check verifies that
committed assets match their generators. Checks print concise summaries and
save details in `.checks/`; browser automation is silent. See
[verification](docs/verification.md) for focused and watch runs.

## Documentation

- [Design](DESIGN.md): vision, locked rules, milestone scope, and open
  decisions.
- [Design questionnaire](docs/design-questionnaire.md): supporting design
  discussions retained for review.
- [TODO](TODO.md): remaining milestone work, dependencies, progress, and
  acceptance gates for the two-faction skirmish.
- [Verification](docs/verification.md): automated checks and demo acceptance.
- [Architecture review](docs/architecture-review.md): review tools and workflow.
- [Runtime boundaries](docs/runtime-boundaries.md): simulation and resource
  ownership contracts.
- [UI ownership](docs/ui-ownership.md): feature boundaries, lifetimes, and
  behavior checks.
- [Mission files](docs/mission-files.md): level and save format and hand
  editing.
- [Content packs](docs/content-packs.md): shared rules and presentation data.
- [Actor assets](docs/actor-assets.md): model, texture, and animation contracts.
- [Audio assets](docs/audio-assets.md): inventory, generators, and provenance.
- [Gameplay audio](docs/audio.md): playback, settings, and extension points.

## Working principles

- Start with a small playable RTS core, then expand.
- Keep the deterministic game simulation separate from rendering and platform
  APIs.
- Keep content data-driven to support balancing, campaigns, and eventual mods.
- Keep the core browser-runnable. Treat multiplayer and native mobile delivery
  as planned constraints rather than initial scope.
- Respect players: no predatory cash shop, microtransactions, clickbait, false
  advertising, rug-pulls, or other deceptive design and business practices.
