import { describe, expect, it, vi } from "vitest";

import { attachUiFeedback } from "../src/ui/ui-feedback";

import type { AudioMixer, AudioPlayOptions } from "../src/audio/mixer";
import type { AudioContent } from "../src/content/audio";

const TEST_AUDIO: AudioContent = {
  clips: {
    "ui-click": { url: "assets/audio/ui-click.wav", loop: false },
    "ui-confirm": { url: "assets/audio/ui-confirm.wav", loop: false },
    victory: { url: "assets/audio/victory.wav", loop: false },
  },
  cues: {
    "ui-click": {
      clips: ["ui-click"],
      gain: 0.42,
      cooldown: 0.04,
      voices: 3,
      priority: 4,
    },
    "ui-confirm": {
      clips: ["ui-confirm"],
      gain: 0.48,
      cooldown: 0.06,
      voices: 2,
      priority: 4,
    },
    victory: {
      clips: ["victory"],
      gain: 0.8,
      cooldown: 0,
      voices: 1,
      priority: 8,
    },
  },
  events: {
    "ui.click": [{ cue: "ui-click" }],
    "ui.confirm": [{ cue: "ui-confirm" }],
    "mission.victory": [{ cue: "victory" }],
  },
};

class FakeElement {
  classList: { contains: (name: string) => boolean };
  private attributes: Record<string, string>;
  disabled: boolean;
  private selectors: Set<string>;
  constructor({
    classes = [],
    attributes = {},
    disabled = false,
    selectors = [],
  }: {
    classes?: string[];
    attributes?: Record<string, string>;
    disabled?: boolean;
    selectors?: string[];
  }) {
    this.classList = { contains: (name) => classes.includes(name) };
    this.attributes = attributes;
    this.disabled = disabled;
    this.selectors = new Set(selectors);
  }
  closest(selector: string) {
    return selector.split(",").some((part) => this.selectors.has(part.trim()))
      ? this
      : null;
  }
  matches(selector: string) {
    return selector === ":disabled" && this.disabled;
  }
  getAttribute(name: string) {
    return this.attributes[name] ?? null;
  }
}

function fakeEnvironment(reducedMotion = false) {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const vibrate = vi.fn();
  const document = {
    defaultView: {
      matchMedia: () => ({ matches: reducedMotion }),
      navigator: { vibrate },
    },
    addEventListener(
      type: string,
      listener: (event: unknown) => void,
      options?: { signal?: AbortSignal },
    ) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
      options?.signal?.addEventListener("abort", () => set.delete(listener));
    },
  };
  const dispatch = (type: string, target: unknown) => {
    for (const listener of listeners.get(type) ?? []) listener({ target });
  };
  return { document: document as unknown as Document, dispatch, vibrate };
}

describe("ui feedback", () => {
  it("plays click and confirm cues, respects cooldown and disabled state, and disposes", () => {
    const originalElement = globalThis.Element;
    const originalSelect = globalThis.HTMLSelectElement;
    globalThis.Element = FakeElement as unknown as typeof Element;
    globalThis.HTMLSelectElement =
      FakeElement as unknown as typeof HTMLSelectElement;
    try {
      const preloaded: string[] = [];
      const played: { url: string; options: AudioPlayOptions }[] = [];
      const stop = vi.fn();
      let time = 100;
      const mixer: AudioMixer = {
        now: () => time / 1000,
        isLoaded: () => true,
        preload: (urls) => preloaded.push(...urls),
        play: (url, options) => {
          played.push({ url, options });
          return {
            startedAt: time / 1000,
            ended: false,
            setMix: () => {},
            stop,
          };
        },
        onReady: () => () => {},
      };
      const env = fakeEnvironment(false);
      const feedback = attachUiFeedback(env.document, mixer, {
        audio: TEST_AUDIO,
        now: () => time,
      });

      expect(preloaded).toEqual([
        "assets/audio/ui-click.wav",
        "assets/audio/ui-confirm.wav",
      ]);

      const button = new FakeElement({ selectors: ["button"] });
      env.dispatch("click", button);
      expect(played).toHaveLength(1);
      expect(played[0]).toMatchObject({
        url: "assets/audio/ui-click.wav",
        options: { bus: "sound", gain: 0.42, loop: false, pan: 0 },
      });
      expect(env.vibrate).toHaveBeenLastCalledWith(8);

      // Within cooldown, repeated click is ignored.
      time += 10;
      env.dispatch("click", button);
      expect(played).toHaveLength(1);

      // Primary action plays confirm cue and longer haptic pulse.
      time += 50;
      const primary = new FakeElement({
        selectors: ["button"],
        classes: ["primary-action"],
      });
      env.dispatch("click", primary);
      expect(played).toHaveLength(2);
      expect(played[1]!.url).toBe("assets/audio/ui-confirm.wav");
      expect(env.vibrate).toHaveBeenLastCalledWith(14);

      // Disabled controls stay silent.
      time += 50;
      const disabled = new FakeElement({
        selectors: ["button"],
        disabled: true,
      });
      env.dispatch("click", disabled);
      expect(played).toHaveLength(2);

      // Disposing removes listeners.
      feedback.dispose();
      expect(stop).toHaveBeenCalledTimes(2);
      time += 50;
      env.dispatch("click", button);
      expect(played).toHaveLength(2);
    } finally {
      globalThis.Element = originalElement;
      globalThis.HTMLSelectElement = originalSelect;
    }
  });

  it("skips haptics when prefers-reduced-motion is enabled", () => {
    const originalElement = globalThis.Element;
    globalThis.Element = FakeElement as unknown as typeof Element;
    try {
      const mixer: AudioMixer = {
        now: () => 0,
        isLoaded: () => true,
        preload: () => {},
        play: () => undefined,
        onReady: () => () => {},
      };
      const env = fakeEnvironment(true);
      const feedback = attachUiFeedback(env.document, mixer, {
        audio: TEST_AUDIO,
        now: () => 100,
      });
      env.dispatch("click", new FakeElement({ selectors: ["button"] }));
      expect(env.vibrate).not.toHaveBeenCalled();
      feedback.dispose();
    } finally {
      globalThis.Element = originalElement;
    }
  });
});
