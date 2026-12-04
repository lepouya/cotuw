import {
  hasOwn,
  isCount,
  isId,
  isNonnegative,
  isPositive,
  isRecord,
} from "../simulation/validation";

/** Each audio scene's playback shares this voice budget. */
export const AUDIO_VOICE_LIMIT = 24;
const MAX_STEP_DELAY = 60;
const MAX_SEQUENCE_STEPS = AUDIO_VOICE_LIMIT;

type AudioClip = { url: string; loop: boolean };

export type AudioCue = {
  /** Variants play in rotation; they all loop or all play once. */
  clips: readonly string[];
  gain: number;
  /** Real seconds before a one-shot cue can start again. */
  cooldown: number;
  voices: number;
  priority: number;
  /** World cues fade out at this range; player feedback and music omit it. */
  range?: number;
  /** World gain multiplier for unselected objects; defaults to one. */
  unselectedGain?: number;
};

export type AudioStep = { cue: string; at?: number };

/** Named event sequences and state loops; an empty sequence is silent. */
export type AudioBindings = {
  events?: Readonly<Record<string, readonly AudioStep[]>>;
  loops?: Readonly<Record<string, string | null>>;
};

type MusicArrangement = {
  /** Looping theme for the title screen or a faction's campaign navigation. */
  title?: string;
  default: string;
  combat?: string;
  /** The loops share a duration and musical timeline. */
  synchronized?: boolean;
};

export type AudioContent = {
  clips: Readonly<Record<string, AudioClip>>;
  cues: Readonly<Record<string, AudioCue>>;
  /** Global player feedback, emitted without an object. */
  events: NonNullable<AudioBindings["events"]>;
  /** Object bindings that apply where a definition names no override. */
  defaults?: AudioBindings;
  /** The player's faction replaces global events it names. */
  factions?: Readonly<
    Record<string, { events: NonNullable<AudioBindings["events"]> }>
  >;
  music?: MusicArrangement & {
    holdSeconds: number;
    factions?: Readonly<Record<string, MusicArrangement>>;
  };
};

/** A faction's own entry, ignoring inherited object keys. */
const factionEntry = <T>(
  entries: Readonly<Record<string, T>> | undefined,
  faction: string | undefined,
): T | undefined =>
  faction && entries && hasOwn(entries, faction) ? entries[faction] : undefined;

/** Global events with the player's faction overrides applied. */
export function feedbackForFaction(
  audio: AudioContent | undefined,
  faction?: string,
): NonNullable<AudioBindings["events"]> {
  return {
    ...audio?.events,
    ...factionEntry(audio?.factions, faction)?.events,
  };
}

export function musicForFaction(
  audio: AudioContent | undefined,
  faction?: string,
): MusicArrangement | undefined {
  const music = audio?.music;
  return factionEntry(music?.factions, faction) ?? music;
}

/**
 * Menu and campaign navigation music cue. With no faction, returns the shared
 * title theme; with a faction, returns that faction's title or exploration cue.
 */
export function menuMusicForFaction(
  audio: AudioContent | undefined,
  faction?: string,
): string | undefined {
  const music = audio?.music;
  if (!music) return undefined;
  if (!faction) return music.title;
  const entry = factionEntry(music.factions, faction);
  return entry?.title ?? entry?.default ?? music.default;
}

type Invalid = (problem: string) => Error;

/** Whether a validated cue's clips loop. */
const cueLoops = (audio: AudioContent, cue: string) =>
  audio.clips[audio.cues[cue]!.clips[0]!]!.loop;

export function validateAudioContent(
  audio: AudioContent,
  invalid: Invalid,
): void {
  if (
    !isRecord(audio) ||
    !isRecord(audio.clips) ||
    !isRecord(audio.cues) ||
    !isRecord(audio.events)
  )
    throw invalid("needs audio clips, cues, and events");
  for (const [id, clip] of Object.entries(audio.clips))
    if (
      !isId(id) ||
      !isRecord(clip) ||
      !isId(clip.url) ||
      typeof clip.loop !== "boolean"
    )
      throw invalid(`gives audio clip "${id}" an invalid URL or loop flag`);
  for (const [id, cue] of Object.entries(audio.cues)) {
    if (
      !isId(id) ||
      !isRecord(cue) ||
      !Array.isArray(cue.clips) ||
      !cue.clips.length ||
      cue.clips.some((clip) => !isId(clip) || !hasOwn(audio.clips, clip)) ||
      new Set(cue.clips.map((clip) => audio.clips[clip]!.loop)).size !== 1
    )
      throw invalid(`gives audio cue "${id}" unknown or mixed loop clips`);
    if (
      !isNonnegative(cue.gain) ||
      cue.gain > 1 ||
      !isNonnegative(cue.cooldown) ||
      !isCount(cue.voices) ||
      cue.voices < 1 ||
      cue.voices > AUDIO_VOICE_LIMIT ||
      !isCount(cue.priority) ||
      (cue.range !== undefined && !isPositive(cue.range)) ||
      (cue.unselectedGain !== undefined &&
        (cue.range === undefined ||
          !isNonnegative(cue.unselectedGain) ||
          cue.unselectedGain > 1))
    )
      throw invalid(`gives audio cue "${id}" an invalid mix policy`);
  }
  validateAudioBindings({ events: audio.events }, audio, invalid, "events");
  if (audio.defaults !== undefined)
    validateAudioBindings(audio.defaults, audio, invalid, "defaults");
  if (audio.factions !== undefined) {
    if (!isRecord(audio.factions))
      throw invalid("gives audio factions an invalid map");
    for (const [id, faction] of Object.entries(audio.factions)) {
      if (!isId(id) || !isRecord(faction) || !isRecord(faction.events))
        throw invalid(`gives audio faction "${id}" no events`);
      validateAudioBindings(
        { events: faction.events },
        audio,
        invalid,
        `faction "${id}" events`,
      );
    }
  }
  const music = audio.music;
  const validArrangement = (value: unknown) =>
    isRecord(value) &&
    (value.synchronized === undefined ||
      typeof value.synchronized === "boolean") &&
    [
      value.default,
      value.combat ?? value.default,
      value.title ?? value.default,
    ].every(
      (id) =>
        isId(id) &&
        hasOwn(audio.cues, id) &&
        cueLoops(audio, id) &&
        audio.cues[id]!.range === undefined,
    );
  if (
    music !== undefined &&
    (!isRecord(music) ||
      !isNonnegative(music.holdSeconds) ||
      !validArrangement(music) ||
      (music.factions !== undefined &&
        (!isRecord(music.factions) ||
          Object.entries(music.factions).some(
            ([id, arrangement]) => !isId(id) || !validArrangement(arrangement),
          ))))
  )
    throw invalid("needs looping audio cues without range for music");
}

/** Checks one owner's bindings against the pack's cues. */
export function validateAudioBindings(
  bindings: AudioBindings,
  audio: AudioContent | undefined,
  invalid: Invalid,
  owner: string,
): void {
  if (!audio) throw invalid(`assigns ${owner} audio without audio content`);
  const isCue = (id: unknown, loop: boolean) =>
    isId(id) && hasOwn(audio.cues, id) && cueLoops(audio, id) === loop;
  const validStep = (step: unknown) =>
    isRecord(step) &&
    isCue(step.cue, false) &&
    (step.at === undefined ||
      (isNonnegative(step.at) && step.at <= MAX_STEP_DELAY));
  if (!isRecord(bindings)) throw invalid(`gives ${owner} invalid audio`);
  const { events = {}, loops = {} } = bindings;
  if (
    !isRecord(events) ||
    !isRecord(loops) ||
    Object.entries(events).some(
      ([name, steps]) =>
        !isId(name) ||
        !Array.isArray(steps) ||
        steps.length > MAX_SEQUENCE_STEPS ||
        !steps.every(validStep),
    ) ||
    Object.entries(loops).some(
      ([name, cue]) => !isId(name) || (cue !== null && !isCue(cue, true)),
    )
  )
    throw invalid(`gives ${owner} unknown audio cues or invalid sequences`);
}
