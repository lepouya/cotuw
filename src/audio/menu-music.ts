import { menuMusicForFaction } from "../content/audio";

import type { AudioContent } from "../content/audio";
import type { AudioMixer, AudioVoice } from "./mixer";

const CROSSFADE_SECONDS = 1.5;
const STOP_FADE_SECONDS = 0.8;

/**
 * Plays looping title and campaign-navigation music outside an active mission.
 * Switching between the title overture and a faction preview crossfades in
 * phase along one shared musical timeline.
 */
export function createMenuMusic(
  content: AudioContent | undefined,
  mixer: AudioMixer,
) {
  let desiredCue: string | undefined;
  let current: { cueId: string; voice: AudioVoice } | undefined;
  let timelineStart: number | undefined;
  let disposed = false;

  const resolveClip = (cueId: string) => {
    if (!content) return undefined;
    const cue = content.cues[cueId];
    const clipId = cue?.clips[0];
    const clip = clipId ? content.clips[clipId] : undefined;
    return cue && clip ? { cue, clip } : undefined;
  };

  const sync = () => {
    if (disposed) return;
    if (current?.voice.ended) current = undefined;
    if (!desiredCue) return;
    if (current?.cueId === desiredCue) return;
    const resolved = resolveClip(desiredCue);
    if (!resolved) return;
    if (!mixer.isLoaded(resolved.clip.url)) {
      mixer.preload([resolved.clip.url]);
      return;
    }
    const replacing = current;
    const voice = mixer.play(resolved.clip.url, {
      bus: "music",
      loop: resolved.clip.loop,
      gain: resolved.cue.gain,
      pan: 0,
      fadeSeconds: replacing ? CROSSFADE_SECONDS : 0.6,
      ...(replacing && timelineStart !== undefined && { timelineStart }),
    });
    if (!voice) return;
    if (!replacing || timelineStart === undefined)
      timelineStart = voice.startedAt;
    replacing?.voice.stop(CROSSFADE_SECONDS);
    current = { cueId: desiredCue, voice };
  };

  const unsubscribe = mixer.onReady(sync);

  const stop = (fadeSeconds = STOP_FADE_SECONDS) => {
    desiredCue = undefined;
    timelineStart = undefined;
    current?.voice.stop(fadeSeconds);
    current = undefined;
  };

  return {
    /** Plays the shared title theme, or a faction's theme when specified. */
    show: (faction?: string) => {
      if (disposed) return;
      const cueId = menuMusicForFaction(content, faction);
      if (!cueId) {
        stop();
        return;
      }
      desiredCue = cueId;
      const resolved = resolveClip(cueId);
      if (resolved) mixer.preload([resolved.clip.url]);
      sync();
    },
    stop,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      unsubscribe();
      stop(0.1);
    },
  };
}
