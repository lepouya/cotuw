# Audio assets

Run `npm run assets:audio` to regenerate the WAV files and audition page in
`public/assets/audio`. `npm run assets` also includes them. With the development
server running, open `/assets/audio/index.html` to play scene audition presets
(title, ARC base, Circle base, skirmish battle, support/recovery, and
victory/defeat phrases) or individual cues over music and download files.
Playback requires a click or tap. Stop all silences every player and cancels
queued scene cues. Starting a second music track pauses the first; outside a
scene preset, starting a second cue pauses the first cue. Machinery loops can
play together with music and cues. The page also ships in the browser build.

## Inventory

- `ui-click` and `ui-confirm` provide short menu and HUD tones for controls
  and primary actions.
- `command-accepted` and `command-invalid`: short rising and falling synth
  signals for committed command results.
- `rifle-1`, `rifle-2`, and `rifle-3`: percussive rifle reports with different
  seeded noise and metallic overtones.
- `launcher-launch` and `launcher-impact`: a low ignition whoosh and a brief
  bass-heavy impact, with independent positional playback and voice limits.
- `medical-service`: a soft, steady airflow during active healing.
- `mechanical-service`: a soft motor bed with rhythmic tool chatter during
  active mechanical repair. Both support loops have seamless four-second
  periods and lower gains when their provider is unselected.
- `circle-cast-1` and `circle-cast-2`: soft wooden onsets, rising resonant
  tones, and brief magical echoes for the Sentinel's living focus.
- `living-hit`: leaf-like rustling, warm resonance, and a faint tonal tail
  for Circle personnel and wildlife impacts.
- `thornspire-cast`: a deeper, slower version of the living focus with a
  wooden onset and heavier body for Thornspire bolts.
- `ram-strike-1` and `ram-strike-2`: weighty wooden knocks with low thumps
  and cracking fibers for Briar Ram blows.
- `living-structure-hit`: a hollow wooden knock and bark crackle for living
  buildings and the Briar Ram.
- `living-destroyed`: spaced wood splits and a falling creak over a fading
  low resonance.
- `healer-service`: a quiet loop of overlapping bell-like fifths.
- `artificer-service`: a loop of soft wooden taps, fiber creaks, and warm
  swells. Both Circle service loops last four seconds and repeat seamlessly.
- `circle-command-accepted`, `circle-command-invalid`, and
  `circle-unit-trained`: brief bell-like chimes for Circle orders, rejected
  actions, and readiness.
- `circle-production-start`: a soft rustle, low pluck, and chime.
- `circle-producer-exit`: a creak, leaf rustle, and brief violet tone as an
  entrance parts.
- `wolf-attack`: a breathy snarl with a short jaw impact.
- `damage-1` and `damage-2`: low impacts with different metallic resonances.
- `alert`: a repeated descending two-note signal.
- `objective-complete`: a short ascending glass-note phrase.
- `victory` and `defeat`: longer resolving and descending phrases.
- `training-start`: a mechanical latch and rising signal when Barracks training
  begins.
- `unit-trained`: a short, bright readiness phrase when a unit finishes
  training.
- `harvester-work`: a four-second loop of loaded drilling and cutter chatter.
- `harvester-engine`: a four-second loop of low engine rumble and moving
  machinery. Work and engine loops have no startup or shutdown transient;
  gameplay playback fades them in and out with the corresponding state.
- `refinery-door-open` and `refinery-door-close`: motor travel, roller rattle,
  and latch sounds. Travel lasts 0.45 seconds to match the Refinery's garage
  animation; each file lasts 0.8 seconds including its tail. The delivery
  animation opens at its start and closes at 2.55 seconds. These cues also suit
  the garage's unit-exit activity.
- `citadels-theme`: title and campaign navigation overture featuring a warm
  tenor horn melody over twilight synth and reed pads, rolled harp arpeggios,
  and a slow ceremonial pulse in the shared D-minor motif.
- `unquiet-frontier`: exploration music with warm pads, glass notes, and a
  sparse low pulse.
- `beneath-the-ridge`: tension music with darker pads, a muted sequence, and
  restrained percussion.
- `circle-frontier` and `circle-ridge`: Circle arrangements of the same
  exploration and combat themes, using harmonic string plucks, breathy
  woodwinds, and wooden percussion. Combat adds interwoven notes and a
  stronger pulse. The player's faction selects the arrangement.
- `circle-cultivation`: a work loop of sparse high plucks, airy swells, and
  leaf-like rustling.
- `circle-growth`: a separate, warmer plucked phrase for active construction.

## Source and provenance

- All audio is original procedural synthesis and composition implemented in
  `scripts/audio-assets.ts` for this project. It uses no recordings, sample
  libraries, third-party melodies, pretrained audio models, or external assets.
  The repository's [LICENSE](../LICENSE) applies; no additional attribution or
  sample license is required.
- `scripts/audio-assets.ts` also owns IDs, titles, durations, music moods, and
  instrument arrangements. Each sound ID needs a recipe there; type checking
  rejects a missing one. `scripts/assets.ts` registers the generated WAVs and
  audition HTML. Generator tests compare committed bytes with fresh output.
- Files use uncompressed 16-bit little-endian PCM WAV at 32 kHz. Cues are mono
  for world positioning; music is stereo. The complete batch is about
  30 MB, with no encoder or audio package dependency.
- Noise uses explicit seeds. Instruments combine sine oscillators, filtered
  noise, amplitude envelopes, and echoes. Changing a recipe or seed changes
  the committed output after regeneration.
- All five music tracks contain sixteen bars at 80 BPM, lasting 48 seconds.
  Their shared D-minor palette uses slow chord changes so title, faction setup
  previews, exploration, and combat crossfade cleanly along one timeline. Voices
  and echo tails wrap across the loop boundary, preserving continuous ambience
  on repeat.
- One-shot cues peak at 0.72 full scale; drilling peaks at 0.42, the engine at
  0.38, and music at 0.28. The audition page starts cue volume at 70%, machinery
  at 55%, and music at 40%. These leave mix headroom but are not final
  gameplay loudness settings. Listening review remains part of tuning.

## Gameplay integration

All cues and music arrangements are assigned through the base content pack.
See [gameplay audio](audio.md) for controls, content bindings, runtime extension
points, and verification. [DESIGN.md](../DESIGN.md#audio) owns the requirements.
