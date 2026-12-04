import { createAudioScene } from "../audio/scene";
import { currentContentPack } from "../content/packs";

import type { AudioMixer } from "../audio/mixer";
import type { AudioContent } from "../content/audio";

const HAPTIC_COOLDOWN_MS = 40;
/** Global audio events and their haptic pulse lengths. */
const HAPTIC_MS = { "ui.click": 8, "ui.confirm": 14 } as const;

type FeedbackEvent = keyof typeof HAPTIC_MS;

export type UiFeedbackOptions = {
  audio?: AudioContent;
  now?: () => number;
};

function enabledControl(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest("button, summary, input[type='checkbox']");
  return control &&
    !control.matches(":disabled") &&
    control.getAttribute("aria-disabled") !== "true"
    ? control
    : null;
}

function vibrate(ms: number, view: Window | null) {
  if (view?.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try {
    view?.navigator?.vibrate?.(ms);
  } catch {
    // Haptics are optional and unavailable on most desktop hosts.
  }
}

/**
 * Plays the content pack's `ui.click` and `ui.confirm` events, with optional
 * haptics, for menu and HUD controls. Sound bus volume and mute apply.
 */
export function attachUiFeedback(
  document: Document,
  mixer: AudioMixer,
  {
    audio = currentContentPack("base").audio,
    now = () => performance.now(),
  }: UiFeedbackOptions = {},
) {
  // Only UI events: music and gameplay cues belong to menu and mission players.
  const uiEvents =
    audio &&
    Object.fromEntries(
      Object.entries(audio.events).filter(([event]) => event in HAPTIC_MS),
    );
  const sounds = createAudioScene(
    audio && uiEvents
      ? { clips: audio.clips, cues: audio.cues, events: uiEvents }
      : undefined,
    {},
    mixer,
    () => ({ x: 0, z: 0 }),
  );
  const controller = new AbortController();
  let lastHapticAt = -Infinity;

  const trigger = (event: FeedbackEvent) => {
    sounds.emit(event);
    const at = now();
    if (at - lastHapticAt < HAPTIC_COOLDOWN_MS) return;
    lastHapticAt = at;
    vibrate(HAPTIC_MS[event], document.defaultView);
  };
  const listen = { capture: true, signal: controller.signal };
  document.addEventListener(
    "click",
    ({ target }) => {
      const control = enabledControl(target);
      if (!control) return;
      trigger(
        control.classList.contains("primary-action")
          ? "ui.confirm"
          : "ui.click",
      );
    },
    listen,
  );
  document.addEventListener(
    "change",
    ({ target }) => {
      if (target instanceof HTMLSelectElement && !target.disabled)
        trigger("ui.click");
    },
    listen,
  );

  return {
    dispose: () => {
      controller.abort();
      sounds.dispose();
    },
  };
}
