import { afterEach, expect, test, vi } from "vitest";

import { BASE_CONTENT } from "./helpers/content";
import { createMenuMusic } from "../src/audio/menu-music";
import { createAudioScene } from "../src/audio/scene";
import { createMissionAudio } from "../src/audio/mission";
import { parseContentPack } from "../src/content/content-pack";
import { readAudioSettings } from "../src/ui/audio-controls";
import { DEFAULT_AUDIO_SETTINGS } from "../src/audio/mixer";
import { createObservations } from "../src/simulation/observations";
import { createOwnerView } from "../src/simulation/owner-view";

import type { AudioMixer } from "../src/audio/mixer";
import type { OwnerRuleChecks } from "../src/simulation/owner-view";
import type { AudioContent } from "../src/content/audio";
import type { AudioEmitter, AudioScene } from "../src/audio/scene";

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllTimers();
  vi.useRealTimers();
});

function device() {
  let now = 10;
  let ready = true;
  const unloaded = new Set<string>();
  const listeners = new Set<() => void>();
  const calls: {
    url: string;
    options: Parameters<AudioMixer["play"]>[1];
    ended: boolean;
  }[] = [];
  const mixer: AudioMixer = {
    now: () => now,
    isLoaded: (url) => ready && !unloaded.has(url),
    preload: vi.fn(),
    play: (url, options) => {
      if (!ready) return;
      const call = { url, options, ended: false };
      calls.push(call);
      return {
        startedAt: now,
        get ended() {
          return call.ended;
        },
        stop: () => {
          call.ended = true;
        },
        setMix: (gain, pan) => {
          call.options.gain = gain;
          call.options.pan = pan;
        },
      };
    },
    onReady: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return {
    mixer,
    calls,
    listeners,
    time: (value: number) => {
      now = value;
    },
    ready: (value: boolean) => {
      ready = value;
      for (const listener of listeners) listener();
    },
    unload: (url: string) => unloaded.add(url),
    load: (url: string) => {
      unloaded.delete(url);
      for (const listener of listeners) listener();
    },
  };
}
const emitter = (changes: Partial<AudioEmitter> = {}): AudioEmitter => ({
  id: "worker",
  definitionId: "arc-harvester",
  position: { x: 0, z: 0 },
  states: ["moving"],
  ...changes,
});
function setup(playerFaction?: string) {
  const backend = device();
  const focus = { x: 0, z: 0 };
  const scene = createAudioScene(
    BASE_CONTENT.audio,
    BASE_CONTENT.presentation,
    backend.mixer,
    () => focus,
    playerFaction,
  );
  return { ...backend, scene, focus };
}
/** A scene on `backend` with its listener at the origin. */
const sceneOn = (
  backend: ReturnType<typeof device>,
  content: AudioContent | undefined,
  presentation: Parameters<typeof createAudioScene>[1] = {},
) =>
  createAudioScene(content, presentation, backend.mixer, () => ({
    x: 0,
    z: 0,
  }));
const economy = (production: object[] = [], harvesters: object[] = []) => ({
  stockpiles: [],
  deposited: [],
  sites: [],
  loot: [],
  harvesters,
  production,
});
const placed = {
  occupancyLayer: "surface",
  worldPosition: { x: 0, z: 0 },
  facing: 0,
};
const building = {
  ...placed,
  id: "b",
  definitionId: "arc-field-barracks",
  owner: "player",
};
const activeMusic = (calls: ReturnType<typeof device>["calls"]) =>
  calls
    .filter((call) => !call.ended && call.options.bus === "music")
    .map((call) => call.url);
const sceneSpy = () => ({
  sync: vi.fn<AudioScene["sync"]>(),
  emit: vi.fn<AudioScene["emit"]>(),
  setMusic: vi.fn<AudioScene["setMusic"]>(),
});

/** A committed mission the player reads through a real owner view. */
function committed(
  changes: object = {},
  detects: (
    owner: string,
    actor: { id?: string; actorId?: string },
  ) => boolean = () => true,
) {
  const simulation: any = {
    actors: [],
    economy: economy(),
    wrecks: [],
    attacks: [],
    buildingActivity: [],
    objectives: [],
    completedTicks: 1,
    tickSeconds: 1 / 60,
    detects,
    ...changes,
  };
  const view = createOwnerView({
    simulation,
    knowledge: {
      owner: "player",
      fog: undefined,
      knowsTile: () => true,
      seesTile: () => true,
      sites: [],
      observations: createObservations(),
    },
    faction: undefined,
    definitions: new Map(),
    rules: () => ({}) as OwnerRuleChecks,
  });
  return { simulation, view };
}

test("support loops follow the shared service activity rather than pending orders", () => {
  const scene = sceneSpy();
  const { simulation, view } = committed({
    actors: [{ ...building, definitionId: "arc-medic" }],
  });
  let active = true;
  const adapter = createMissionAudio(
    scene,
    simulation,
    {
      ...view,
      services: () =>
        active ? [{ providerId: "b", targetId: "patient" }] : [],
    },
    8,
  );
  expect(scene.sync).toHaveBeenLastCalledWith([
    expect.objectContaining({ id: "b", states: ["servicing"] }),
  ]);
  active = false;
  adapter.observe();
  expect(scene.sync).toHaveBeenLastCalledWith([
    expect.objectContaining({ id: "b", states: ["idle"] }),
  ]);
});

test("weapon impact audio uses the observed target position", () => {
  const scene = sceneSpy();
  const source = {
    ...building,
    id: "launcher",
    definitionId: "arc-demolition-trooper",
  };
  const target = { ...building, id: "target", worldPosition: { x: 5, z: 3 } };
  const { simulation, view } = committed({ actors: [source, target] });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.attacks = [{ attackerId: "launcher", targetId: "target" }];
  adapter.observe();
  expect(scene.emit).toHaveBeenCalledWith(
    "attack.impact",
    expect.objectContaining({
      id: "target",
      definitionId: "arc-demolition-trooper",
      position: target.worldPosition,
    }),
  );
});

test("preloading follows bindings and the selected arrangement, including all cue variants", () => {
  const { mixer } = device();
  const scene = createAudioScene(
    BASE_CONTENT.audio,
    {
      "circle-sentinel": BASE_CONTENT.presentation["circle-sentinel"]!,
      "circle-wayfinder": BASE_CONTENT.presentation["circle-wayfinder"]!,
      wolf: BASE_CONTENT.presentation.wolf!,
    },
    mixer,
    () => ({ x: 0, z: 0 }),
    "circle",
  );
  const urls = vi.mocked(mixer.preload).mock.calls[0]![0];
  expect(urls).toEqual(
    expect.arrayContaining([
      "assets/audio/circle-frontier.wav",
      "assets/audio/circle-ridge.wav",
      "assets/audio/circle-cast-1.wav",
      "assets/audio/circle-cast-2.wav",
      "assets/audio/wolf-attack.wav",
      "assets/audio/circle-command-invalid.wav",
      "assets/audio/damage-1.wav",
      "assets/audio/damage-2.wav",
    ]),
  );
  expect(urls).not.toContain("assets/audio/command-invalid.wav");
  expect(
    urls.some((url) =>
      /harvester|refinery|rifle|unquiet-frontier|beneath-the-ridge/.test(url),
    ),
  ).toBe(false);
  expect(new Set(urls).size).toBe(urls.length);
  scene.dispose();
});

test.each([
  ["circle", "circle-frontier", "circle-ridge"],
  ["arc", "unquiet-frontier", "beneath-the-ridge"],
  ["toString", "unquiet-frontier", "beneath-the-ridge"],
])(
  "%s selects its own exploration and combat arrangements",
  (faction, exploration, combat) => {
    const { scene, calls } = setup(faction);
    scene.sync([]);
    expect(calls.map(({ url }) => url)).toEqual([
      `assets/audio/${exploration}.wav`,
    ]);
    scene.setMusic(true);
    expect(calls[0]!.ended).toBe(true);
    expect(calls[calls.length - 1]!.url).toBe(`assets/audio/${combat}.wav`);
    scene.setMusic(false);
    expect(calls[calls.length - 1]!.url).toBe(
      `assets/audio/${exploration}.wav`,
    );
    scene.dispose();
  },
);

test("Circle casting and living damage use tonal cues without metallic impacts", () => {
  const { scene, calls } = setup("circle");
  const sentinel = emitter({
    id: "sentinel",
    definitionId: "circle-sentinel",
    states: [],
  });
  const wolf = emitter({ id: "wolf", definitionId: "wolf", states: [] });
  scene.sync([sentinel, wolf]);
  scene.emit("attack", sentinel);
  scene.emit("damage", wolf);
  expect(
    calls
      .filter(({ options }) => options.bus === "sound")
      .map(({ url }) => url),
  ).toEqual(["assets/audio/circle-cast-1.wav", "assets/audio/living-hit.wav"]);
  scene.dispose();
});

test("state loops resume when buffers arrive, without replaying past events", () => {
  const { scene, ready, calls } = setup();
  ready(false);
  scene.sync([emitter()]);
  scene.emit("command.accepted");
  expect(calls).toHaveLength(0);
  ready(true);
  expect(calls.map((call) => call.url)).toEqual(
    expect.arrayContaining([
      "assets/audio/harvester-engine.wav",
      "assets/audio/unquiet-frontier.wav",
    ]),
  );
  expect(calls.some((call) => call.url.includes("command"))).toBe(false);
  scene.update();
  expect(calls).toHaveLength(2);
});

test("paused, removed, and distant emitters release their loops", () => {
  const { scene, calls, focus } = setup();
  scene.sync([emitter()]);
  const engine = () =>
    calls.filter((call) => call.url.includes("engine") && !call.ended);
  expect(engine()).toHaveLength(1);
  focus.x = 100;
  scene.update();
  expect(engine()).toHaveLength(0);
  focus.x = 0;
  scene.update();
  expect(engine()).toHaveLength(1);
  scene.setActive(false);
  expect(engine()).toHaveLength(0);
  expect(
    calls.filter((call) => call.url.includes("frontier") && !call.ended),
  ).toHaveLength(1);
  scene.setActive(true);
  expect(engine()).toHaveLength(1);
  scene.sync([]);
  expect(engine()).toHaveLength(0);
});

test("selection mixes work loops without restarting or changing other cues", () => {
  const { scene, calls } = setup();
  const worker = emitter({ states: ["working"], position: { x: 9, z: 0 } });
  const moving = emitter({ id: "other", states: ["moving"] });
  scene.sync([worker, moving]);
  const work = calls.find((call) => call.url.includes("harvester-work"))!;
  const engine = calls.find((call) => call.url.includes("engine"))!;
  const music = calls.find((call) => call.options.bus === "music")!;
  const quiet = work.options.gain;
  const engineGain = engine.options.gain;
  const musicGain = music.options.gain;
  expect(quiet).toBeCloseTo(0.4 * 0.8 ** 2 * 0.15);
  scene.setSelection([worker.id, moving.id]);
  expect(work.options.gain).toBeCloseTo(quiet / 0.15);
  expect(work.options.pan).toBeCloseTo(0.2);
  expect(engine.options.gain).toBe(engineGain);
  expect(music.options.gain).toBe(musicGain);
  scene.setSelection([]);
  expect(work.options.gain).toBeCloseTo(quiet);
  expect(work.ended).toBe(false);
  expect(calls).toHaveLength(3);
  scene.setActive(false);
  scene.setSelection([worker.id]);
  expect(calls).toHaveLength(3);
  expect(work.ended).toBe(true);
  scene.setActive(true);
  expect(
    calls.filter(
      (call) => !call.ended && call.url.includes("harvester-work"),
    )[0]!.options.gain,
  ).toBeCloseTo(quiet / 0.15);
  scene.dispose();
  scene.setSelection([]);
  expect(calls.filter((call) => !call.ended)).toHaveLength(0);
});

test("world sequences cancel on fog loss and global player alerts remain audible", () => {
  vi.useFakeTimers();
  const { scene, calls } = setup();
  const building = emitter({
    definitionId: "arc-materials-refinery",
    states: [],
  });
  scene.sync([building]);
  scene.emit("activity.delivery", building);
  expect(calls.filter((call) => call.url.includes("door"))).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(1);
  scene.sync([]);
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(3000);
  expect(calls.filter((call) => call.url.includes("door"))).toHaveLength(1);
  expect(calls.find((call) => call.url.includes("door"))!.ended).toBe(true);
  scene.emit("alert");
  expect(calls.some((call) => call.url.endsWith("/alert.wav"))).toBe(true);
  scene.dispose();
});

test("combat variants and event bursts obey cooldown and voice limits", () => {
  const { scene, calls, time } = setup();
  const trooper = emitter({ definitionId: "arc-trooper", states: [] });
  scene.sync([trooper]);
  for (let i = 0; i < 20; i++) scene.emit("attack", trooper);
  expect(calls.filter((call) => call.url.includes("rifle"))).toHaveLength(1);
  for (let i = 1; i < 10; i++) {
    time(10 + i);
    scene.emit("attack", trooper);
  }
  expect(
    calls.filter((call) => call.url.includes("rifle")).map((call) => call.url),
  ).toEqual([
    "assets/audio/rifle-1.wav",
    "assets/audio/rifle-2.wav",
    "assets/audio/rifle-3.wav",
    "assets/audio/rifle-1.wav",
  ]);
});

test("custom action and state names need only data bindings", () => {
  const backend = device();
  const scene = sceneOn(backend, BASE_CONTENT.audio, {
    crane: {
      audio: {
        events: { lift: [{ cue: "refinery-door-open" }] },
        loops: { lifting: "harvester-work" },
      },
    },
  });
  const crane = emitter({ definitionId: "crane", states: ["lifting"] });
  scene.sync([crane]);
  scene.emit("lift", crane);
  scene.emit("constructor", crane);
  expect(backend.calls.map((call) => call.url)).toContain(
    "assets/audio/harvester-work.wav",
  );
  expect(backend.calls.map((call) => call.url)).toContain(
    "assets/audio/refinery-door-open.wav",
  );
  scene.dispose();
  backend.ready(true);
  expect(backend.calls.every((call) => call.ended)).toBe(true);
  expect(backend.listeners.size).toBe(0);
});

test("object bindings inherit pack defaults and can silence them", () => {
  const backend = device();
  const scene = sceneOn(backend, BASE_CONTENT.audio, {
    crane: {},
    silent: { audio: { events: { damage: [] } } },
  });
  const crane = emitter({ id: "crane", definitionId: "crane", states: [] });
  const silent = emitter({ id: "silent", definitionId: "silent", states: [] });
  scene.sync([crane, silent]);
  scene.emit("damage", silent);
  expect(backend.calls).toHaveLength(1);
  scene.emit("damage", crane);
  expect(backend.calls.map((call) => call.url)).toContain(
    "assets/audio/damage-1.wav",
  );
});

test("full voice budgets replace the lowest-priority one-shot", () => {
  const backend = device();
  const cue = { clips: ["a"], gain: 1, cooldown: 0, voices: 24 };
  const content: AudioContent = {
    clips: { a: { url: "a", loop: false } },
    cues: {
      low: { ...cue, priority: 1 },
      lowest: { ...cue, priority: 0 },
      high: { ...cue, priority: 2 },
    },
    events: {
      low: [{ cue: "low" }],
      lowest: [{ cue: "lowest" }],
      high: [{ cue: "high" }],
    },
  };
  const scene = sceneOn(backend, content);
  for (let i = 0; i < 24; i++) scene.emit(i === 12 ? "lowest" : "low");
  scene.emit("lowest");
  expect(backend.calls).toHaveLength(24);
  scene.emit("high");
  expect(backend.calls).toHaveLength(25);
  expect(backend.calls.filter((call) => call.ended)).toEqual([
    backend.calls[12],
  ]);
});

test("music switches without leaving the previous track running", () => {
  const { scene, calls } = setup();
  scene.update();
  scene.setMusic(true);
  scene.setMusic(false);
  expect(calls.filter((call) => !call.ended).map((call) => call.url)).toEqual([
    "assets/audio/unquiet-frontier.wav",
  ]);
  expect(calls.every((call) => call.options.bus === "music")).toBe(true);
  expect(calls.every((call) => call.options.timelineStart === undefined)).toBe(
    true,
  );
});

test("Circle music keeps its timeline when swapping to a late combat buffer and back", () => {
  const { scene, calls, time, unload, load } = setup("circle");
  const combat = "assets/audio/circle-ridge.wav";
  const exploration = "assets/audio/circle-frontier.wav";
  unload(combat);
  scene.update();
  time(30);
  scene.setMusic(true);
  expect(activeMusic(calls)).toEqual([exploration]);
  time(33);
  load(combat);
  expect(activeMusic(calls)).toEqual([combat]);
  time(65);
  scene.setMusic(false);
  expect(activeMusic(calls)).toEqual([exploration]);
  expect(
    calls.map(({ options: { timelineStart, fadeSeconds } }) => ({
      timelineStart,
      fadeSeconds,
    })),
  ).toEqual([
    { timelineStart: undefined, fadeSeconds: undefined },
    { timelineStart: 10, fadeSeconds: 0.35 },
    { timelineStart: 10, fadeSeconds: 0.35 },
  ]);
});

test.each([
  (pack: any) => {
    pack.audio.cues.rifle.clips = ["constructor"];
  },
  (pack: any) => {
    pack.audio.cues.rifle.gain = 2;
  },
  ...[-0.1, 1.1, null, "0.2"].map((value) => (pack: any) => {
    pack.audio.cues["harvester-work"].unselectedGain = value;
  }),
  (pack: any) => {
    pack.audio.cues["victory"].unselectedGain = 0.2;
  },
  (pack: any) => {
    pack.audio.cues.rifle.voices = 25;
  },
  (pack: any) => {
    pack.audio.clips["rifle-1"].loop = true;
  },
  (pack: any) => {
    pack.audio.music.default = "rifle";
  },
  (pack: any) => {
    pack.audio.music.factions = { circle: { default: "rifle" } };
  },
  (pack: any) => {
    pack.audio.music.factions.circle.synchronized = "true";
  },
  (pack: any) => {
    pack.audio.music.factions = { circle: null };
  },
  (pack: any) => {
    pack.audio.music.factions = [];
  },
  (pack: any) => {
    pack.presentation["arc-harvester"].audio.loops.moving = "damage";
  },
  (pack: any) => {
    pack.presentation["arc-harvester"].audio.events = {
      bad: [{ cue: "harvester-work" }],
    };
  },
  (pack: any) => {
    pack.audio.defaults.loops = { moving: "damage" };
  },
  (pack: any) => {
    pack.audio.factions.circle.events["command.accepted"] = [
      { cue: "circle-growth" },
    ];
  },
  (pack: any) => {
    pack.audio.factions.circle = { loops: {} };
  },
  (pack: any) => {
    pack.presentation["arc-materials-refinery"].audio.events[
      "activity.delivery"
    ][1].at = -1;
  },
])(
  "content validation rejects invalid audio references and policies %i",
  (edit) => {
    const pack: any = structuredClone(BASE_CONTENT);
    edit(pack);
    expect(() => parseContentPack(JSON.stringify(pack))).toThrow(/audio/i);
  },
);

test("old content packs remain silent and valid", () => {
  const pack: any = structuredClone(BASE_CONTENT);
  delete pack.audio;
  for (const presentation of Object.values(pack.presentation) as any[])
    delete presentation.audio;
  expect(parseContentPack(JSON.stringify(pack)).audio).toBeUndefined();
});

test("invalid saved volume preferences fall back safely", () => {
  for (const source of [
    null,
    "bad",
    "null",
    '{"sound":{"volume":2,"muted":false}}',
  ])
    expect(readAudioSettings(source)).toEqual(DEFAULT_AUDIO_SETTINGS);
  const value = {
    master: { volume: 0.3, muted: true },
    sound: { volume: 0.2, muted: true },
    music: { volume: 0, muted: false },
  };
  expect(readAudioSettings(JSON.stringify(value))).toEqual(value);
  for (const master of [
    null,
    { volume: -1, muted: false },
    { volume: 1, muted: "false" },
  ])
    expect(readAudioSettings(JSON.stringify({ ...value, master }))).toEqual(
      DEFAULT_AUDIO_SETTINGS,
    );
});

test("committed observations group commands, baseline loads, and queue starts", () => {
  const scene = sceneSpy();
  const { simulation, view } = committed({
    actors: [{ ...building, definitionId: "barracks" }],
    economy: economy([{ producerId: "b", actorId: "one", completedTicks: 3 }]),
    objectives: [{ id: "goal", status: "complete" }],
    result: { kind: "victory" },
    completedTicks: 100,
  });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  expect(scene.emit).not.toHaveBeenCalled();
  adapter.observe(
    Array.from({ length: 5 }, (_, i) => ({
      tick: 100,
      issuer: { owner: "player" },
      command: { kind: "stop" as const, actorId: String(i) },
      accepted: true,
    })),
  );
  expect(scene.emit).toHaveBeenCalledTimes(1);
  expect(scene.emit).toHaveBeenCalledWith("command.accepted");
  scene.emit = vi.fn();
  simulation.economy = economy([
    { producerId: "b", actorId: "one", completedTicks: 3 },
    { producerId: "b", actorId: "two", completedTicks: 0 },
  ]);
  adapter.observe();
  expect(scene.emit).not.toHaveBeenCalled();
  simulation.economy = economy([
    { producerId: "b", actorId: "two", completedTicks: 1 },
  ]);
  adapter.observe();
  expect(scene.emit).toHaveBeenCalledWith(
    "production.start",
    expect.objectContaining({ id: "b" }),
  );
  scene.emit = vi.fn();
  adapter.observe();
  expect(scene.emit).not.toHaveBeenCalled();
});

test("production completion uses the committed exit participant and player's faction", () => {
  const { scene, calls } = setup("circle");
  const { simulation, view } = committed({
    actors: [building],
    economy: economy([{ actorId: "unit", producerId: "b", completedTicks: 1 }]),
  });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.actors = [
    building,
    { ...building, id: "unit", definitionId: "arc-trooper" },
  ];
  simulation.economy = economy();
  simulation.buildingActivity = [
    { buildingId: "b", kind: "exit", actorId: "unit" },
  ];
  adapter.observe();
  expect(
    calls.filter((call) => call.url.endsWith("/circle-unit-trained.wav")),
  ).toHaveLength(1);
  adapter.observe();
  expect(
    calls.filter((call) => call.url.endsWith("/circle-unit-trained.wav")),
  ).toHaveLength(1);
});

test("instant production still emits training start and completion once", () => {
  const { scene, calls } = setup();
  const { simulation, view } = committed({ actors: [building] });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.actors = [
    building,
    { ...building, id: "unit", definitionId: "arc-trooper" },
  ];
  simulation.buildingActivity = [
    { buildingId: "b", kind: "exit", actorId: "unit" },
  ];
  adapter.observe([
    {
      tick: 1,
      issuer: { owner: "player" },
      accepted: true,
      command: {
        kind: "train-unit",
        actorId: "unit",
        producerId: "b",
        definitionId: "arc-trooper",
      },
    },
  ]);
  expect(
    calls.filter((call) => call.url.includes("training-start")),
  ).toHaveLength(1);
  expect(
    calls.filter((call) => call.url.includes("unit-trained")),
  ).toHaveLength(1);
});

test("hidden attacks stay silent while own damage and alerts trigger combat music", () => {
  const { scene, calls, time } = setup();
  const { simulation, view } = committed(
    {
      actors: [
        { ...placed, id: "hidden", definitionId: "wolf", owner: "wildlife" },
        {
          ...placed,
          id: "own",
          definitionId: "arc-harvester",
          owner: "player",
        },
      ],
      completedTicks: 0,
    },
    () => false,
  );
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.attacks = [{ attackerId: "hidden", targetId: "own" }];
  adapter.observe([], [{ priority: "high" }]);
  expect(calls.some((call) => call.url.includes("wolf-attack"))).toBe(false);
  expect(calls.some((call) => call.url.includes("damage"))).toBe(true);
  expect(calls.some((call) => call.url.endsWith("/alert.wav"))).toBe(true);
  expect(activeMusic(calls)).toEqual(["assets/audio/beneath-the-ridge.wav"]);
  simulation.attacks = [];
  simulation.completedTicks = 481;
  time(19);
  adapter.observe();
  expect(activeMusic(calls)).toEqual(["assets/audio/unquiet-frontier.wav"]);
});

test("other owners' queues stay silent and their fights set combat music only when seen", () => {
  const { scene, calls } = setup();
  const barracks = (id: string) => ({
    ...placed,
    id,
    definitionId: "arc-field-barracks",
    owner: "rival",
  });
  const jobs = (suffix: string) =>
    ["hidden", "seen"].map((producerId) => ({
      actorId: `${producerId}-unit${suffix}`,
      producerId,
      completedTicks: 1,
      totalTicks: 10,
    }));
  const { simulation, view } = committed(
    {
      actors: [barracks("hidden"), barracks("seen")],
      economy: economy(jobs("")),
    },
    (_owner, { id }) => id?.startsWith("seen") ?? false,
  );
  // Loaded jobs establish a baseline; new jobs must start here.
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.economy = economy(jobs("-2"));
  simulation.attacks = [{ attackerId: "hidden-unit", targetId: "hidden" }];
  simulation.actors = [
    ...simulation.actors,
    {
      ...placed,
      id: "hidden-unit",
      definitionId: "arc-trooper",
      owner: "rival",
    },
    { ...placed, id: "seen-unit", definitionId: "arc-trooper", owner: "rival" },
  ];
  simulation.buildingActivity = [
    { buildingId: "hidden", kind: "exit", actorId: "hidden-unit" },
    { buildingId: "seen", kind: "exit", actorId: "seen-unit" },
  ];
  adapter.observe();
  expect(
    calls.some((call) =>
      ["training-start", "unit-trained", "/alert.wav"].some((cue) =>
        call.url.includes(cue),
      ),
    ),
  ).toBe(false);
  expect(activeMusic(calls)).toEqual(["assets/audio/unquiet-frontier.wav"]);
  simulation.attacks = [{ attackerId: "hidden-unit", targetId: "seen" }];
  adapter.observe();
  expect(activeMusic(calls)).toEqual(["assets/audio/beneath-the-ridge.wav"]);
});

test("only shown actors become emitters, with their visible work as states", () => {
  const scene = sceneSpy();
  const actor = (id: string, owner: string) => ({
    ...placed,
    id,
    owner,
    definitionId: "arc-harvester",
  });
  const { simulation, view } = committed(
    {
      actors: [actor("seen", "rival"), actor("hidden", "rival")],
      economy: economy(
        [],
        [
          { actorId: "seen", phase: "gathering" },
          { actorId: "hidden", phase: "gathering" },
        ],
      ),
    },
    (_owner, { id }) => id === "seen",
  );
  const adapter = createMissionAudio(scene, simulation, view, 8);
  expect(scene.sync).toHaveBeenLastCalledWith([
    expect.objectContaining({ id: "seen", states: ["working"] }),
  ]);
  expect([...view.workingIds()]).toEqual(["seen"]);
  scene.emit = vi.fn();
  simulation.attacks = [{ attackerId: "hidden", targetId: "absent" }];
  adapter.observe();
  expect(scene.emit).not.toHaveBeenCalled();
});

test("lethal hits sound from detected remains, and hidden remains stay silent", () => {
  const scene = sceneSpy();
  const remains = (actorId: string) => ({
    actorId,
    definitionId: "wolf",
    owner: "wildlife",
    worldPosition: { x: 3, z: 4 },
    facing: 0,
    tick: 1,
  });
  const { simulation, view } = committed(
    {},
    (_owner, wreck: { actorId?: string }) => wreck.actorId === "seen",
  );
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.wrecks = [remains("seen"), remains("hidden")];
  simulation.actors = [];
  simulation.attacks = [
    { attackerId: "absent", targetId: "seen" },
    { attackerId: "absent", targetId: "hidden" },
  ];
  adapter.observe();
  const synced = vi.mocked(scene.sync).mock.lastCall![0];
  expect(synced.map(({ id }) => id)).toEqual(["seen"]);
  expect(scene.emit).toHaveBeenCalledTimes(1);
  expect(scene.emit).toHaveBeenCalledWith(
    "damage",
    expect.objectContaining({ id: "seen", position: { x: 3, z: 4 } }),
  );
  expect(scene.setMusic).toHaveBeenLastCalledWith(true);
});

test("per-cue budgets hand loops to nearer emitters", () => {
  const { scene, calls, focus } = setup();
  const workers = Array.from({ length: 7 }, (_, i) =>
    emitter({ id: `worker-${i}`, position: { x: i === 6 ? 20 : i, z: 0 } }),
  );
  scene.sync(workers);
  const engines = calls.filter((call) => call.url.includes("engine"));
  expect(engines).toHaveLength(6);
  focus.x = 20;
  scene.update();
  expect(engines[0]!.ended).toBe(true);
  const active = calls.filter(
    (call) => call.url.includes("engine") && !call.ended,
  );
  expect(active).toHaveLength(6);
  expect(
    active.some(
      (call) =>
        call.options.gain ===
        BASE_CONTENT.audio!.cues["harvester-engine"]!.gain,
    ),
  ).toBe(true);
  scene.dispose();
});

test("selected world emitters receive loop slots before nearer unselected ones", () => {
  const { scene, calls } = setup();
  const workers = Array.from({ length: 7 }, (_, i) =>
    emitter({
      id: `worker-${i}`,
      states: ["working"],
      position: { x: i, z: 0 },
    }),
  );
  scene.sync(workers);
  scene.setSelection(["worker-6"]);
  const active = () =>
    calls.filter((call) => !call.ended && call.url.includes("harvester-work"));
  expect(active()).toHaveLength(6);
  expect(active().some((call) => call.options.pan === 6 / 45)).toBe(true);
  scene.setSelection([]);
  expect(active()).toHaveLength(6);
  expect(active().some((call) => call.options.pan === 6 / 45)).toBe(false);
  scene.setSelection(["worker-6"]);
  scene.sync(workers.filter((worker) => worker.id !== "worker-6"));
  expect(active().some((call) => call.options.pan === 6 / 45)).toBe(false);
  scene.sync(
    workers.map((worker) =>
      worker.id === "worker-6"
        ? { ...worker, position: { x: 100, z: 0 } }
        : worker,
    ),
  );
  expect(active()).toHaveLength(6);
  expect(active().some((call) => call.options.pan === 0.8)).toBe(false);
  scene.dispose();
});

test("missing variants do not silence ready variants or consume their rotation", () => {
  const { scene, mixer, calls, time } = setup();
  const play = mixer.play;
  mixer.play = (url, options) =>
    url.endsWith("rifle-1.wav") ? undefined : play(url, options);
  const unit = emitter({ definitionId: "arc-trooper", states: [] });
  scene.sync([unit]);
  for (let i = 0; i < 3; i++) {
    time(10 + i);
    scene.emit("attack", unit);
  }
  expect(
    calls.filter((call) => call.url.includes("rifle")).map((call) => call.url),
  ).toEqual([
    "assets/audio/rifle-2.wav",
    "assets/audio/rifle-3.wav",
    "assets/audio/rifle-2.wav",
  ]);
  scene.dispose();
});

test("state loops can start with a ready variant while another is unavailable", () => {
  const backend = device();
  const play = backend.mixer.play;
  backend.mixer.play = (url, options) =>
    url === "missing" ? undefined : play(url, options);
  const content: AudioContent = {
    clips: {
      missing: { url: "missing", loop: true },
      ready: { url: "ready", loop: true },
    },
    cues: {
      hum: {
        clips: ["missing", "ready"],
        gain: 1,
        cooldown: 0,
        voices: 1,
        priority: 0,
        range: 45,
      },
    },
    events: {},
    defaults: { loops: { moving: "hum" } },
  };
  const scene = sceneOn(backend, content);
  scene.sync([emitter()]);
  expect(backend.calls.map((call) => call.url)).toEqual(["ready"]);
  scene.update();
  expect(backend.calls).toHaveLength(1);
  scene.dispose();
});

test("unloaded loop cues do not starve playable loops or restart them on updates", () => {
  const backend = device();
  const loaded = new Set(["ready"]);
  backend.mixer.isLoaded = (url) => loaded.has(url);
  const play = backend.mixer.play;
  backend.mixer.play = (url, options) =>
    loaded.has(url) ? play(url, options) : undefined;
  const cue = { gain: 1, cooldown: 0, voices: 12, priority: 0, range: 45 };
  const content: AudioContent = {
    clips: {
      missing: { url: "missing", loop: true },
      ready: { url: "ready", loop: true },
    },
    cues: {
      missing: { ...cue, clips: ["missing"] },
      ready: { ...cue, clips: ["ready"] },
    },
    events: {},
  };
  const scene = sceneOn(backend, content, {
    missing: { audio: { loops: { moving: "missing" } } },
    ready: { audio: { loops: { moving: "ready" } } },
  });
  const workers = [
    ...Array.from({ length: 12 }, (_, i) =>
      emitter({ id: `missing-${i}`, definitionId: "missing" }),
    ),
    emitter({ id: "ready", definitionId: "ready", position: { x: 1, z: 0 } }),
  ];
  scene.sync(workers);
  expect(backend.calls.map((call) => call.url)).toEqual(["ready"]);
  for (let i = 0; i < 10; i++) scene.update();
  expect(backend.calls).toHaveLength(1);
  loaded.add("missing");
  backend.ready(true);
  expect(
    backend.calls.filter((call) => !call.ended && call.url === "missing"),
  ).toHaveLength(12);
  expect(backend.calls[0]!.ended).toBe(true);
  scene.dispose();
});

test("saturated cues do not consume unused slots for other loop types", () => {
  const { scene, calls } = setup();
  scene.sync([
    ...Array.from({ length: 13 }, (_, i) =>
      emitter({ id: `worker-${i}`, position: { x: i, z: 0 } }),
    ),
    emitter({ id: "drill", states: ["working"], position: { x: 14, z: 0 } }),
  ]);
  expect(calls.filter((call) => call.url.includes("engine"))).toHaveLength(6);
  expect(
    calls.filter((call) => call.url.includes("harvester-work")),
  ).toHaveLength(1);
  scene.dispose();
});

test("state aliases share a loop and changing aliases keeps it running", () => {
  const backend = device();
  const scene = sceneOn(backend, BASE_CONTENT.audio, {
    crane: {
      audio: {
        loops: { moving: "harvester-engine", working: "harvester-engine" },
      },
    },
  });
  const crane = emitter({
    definitionId: "crane",
    states: ["moving", "working", "moving"],
  });
  scene.sync([crane]);
  scene.sync([{ ...crane, states: ["working"] }]);
  expect(
    backend.calls.filter((call) => call.url.includes("engine")),
  ).toHaveLength(1);
  expect(
    backend.calls.filter((call) => call.url.includes("engine"))[0]!.ended,
  ).toBe(false);
  scene.dispose();
});

test("object definitions can explicitly silence an inherited state loop", () => {
  const backend = device();
  const audio = structuredClone(BASE_CONTENT.audio!);
  audio.defaults = { loops: { moving: "harvester-engine" } };
  const scene = sceneOn(backend, audio, {
    silent: { audio: { loops: { moving: null } } },
  });
  scene.sync([emitter({ definitionId: "silent" })]);
  expect(backend.calls.some((call) => call.url.includes("engine"))).toBe(false);
  const pack: any = structuredClone(BASE_CONTENT);
  pack.presentation["arc-harvester"].audio.loops.moving = null;
  expect(() => parseContentPack(JSON.stringify(pack))).not.toThrow();
  scene.dispose();
});

test("player readiness feedback survives a popup pause while world sound stops", () => {
  const { scene, calls } = setup();
  const unit = emitter();
  scene.sync([unit]);
  scene.emit("trained");
  scene.setActive(false);
  scene.sync([]);
  const readiness = calls.find((call) => call.url.includes("unit-trained"))!;
  expect(readiness.ended).toBe(false);
  expect(calls.find((call) => call.url.includes("engine"))!.ended).toBe(true);
  scene.dispose();
  expect(readiness.ended).toBe(true);
});

test("a missing high-priority clip does not evict an audible voice", () => {
  const backend = device();
  const cue = { clips: ["a"], gain: 1, cooldown: 0, voices: 24 };
  const content: AudioContent = {
    clips: { a: { url: "a", loop: false } },
    cues: { low: { ...cue, priority: 0 }, high: { ...cue, priority: 1 } },
    events: { low: [{ cue: "low" }], high: [{ cue: "high" }] },
  };
  const scene = sceneOn(backend, content);
  for (let i = 0; i < 24; i++) scene.emit("low");
  backend.ready(false);
  scene.emit("high");
  expect(backend.calls.filter((call) => !call.ended)).toHaveLength(24);
  scene.dispose();
});

test("repeated sequence cues acquire voices only when each step is due", () => {
  vi.useFakeTimers();
  const backend = device();
  const content: AudioContent = {
    clips: { a: { url: "a", loop: false } },
    cues: {
      beep: { clips: ["a"], gain: 1, cooldown: 0.1, voices: 1, priority: 1 },
    },
    events: {
      pattern: [
        { cue: "beep" },
        { cue: "beep", at: 0.5 },
        { cue: "beep", at: 1 },
      ],
    },
  };
  const scene = sceneOn(backend, content);
  scene.emit("pattern");
  expect(backend.calls).toHaveLength(1);
  for (const at of [10.5, 11]) {
    backend.calls[backend.calls.length - 1]!.ended = true;
    backend.time(at);
    vi.advanceTimersByTime(500);
  }
  expect(backend.calls).toHaveLength(3);
  scene.dispose();
});

test("world deferred steps use current positions and cancel on pause or disposal", () => {
  vi.useFakeTimers();
  const { scene, calls } = setup();
  const building = emitter({
    definitionId: "arc-materials-refinery",
    states: [],
  });
  scene.sync([building]);
  scene.emit("activity.delivery", building);
  scene.sync([{ ...building, position: { x: 20, z: 0 } }]);
  vi.advanceTimersByTime(2550);
  const close = calls.find((call) => call.url.includes("door-close"))!;
  expect(close.options.pan).toBeGreaterThan(0);
  scene.emit("activity.exit", building);
  expect(vi.getTimerCount()).toBe(1);
  scene.setActive(false);
  expect(vi.getTimerCount()).toBe(0);
  scene.setActive(true);
  scene.emit("activity.exit", building);
  scene.dispose();
  expect(vi.getTimerCount()).toBe(0);
});

test("deferred bursts are bounded and do not replay missing steps on readiness", () => {
  vi.useFakeTimers();
  const backend = device();
  backend.ready(false);
  const content: AudioContent = {
    clips: { a: { url: "a", loop: false } },
    cues: {
      beep: { clips: ["a"], gain: 1, cooldown: 0, voices: 24, priority: 1 },
    },
    events: { pattern: [{ cue: "beep", at: 1 }] },
  };
  const scene = sceneOn(backend, content);
  for (let i = 0; i < 1000; i++) scene.emit("pattern");
  expect(vi.getTimerCount()).toBe(96);
  vi.advanceTimersByTime(1000);
  backend.ready(true);
  expect(backend.calls).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(0);
  scene.dispose();
});

test("mission result cues take priority over a full player-feedback mix", () => {
  const backend = device();
  const audio = structuredClone(BASE_CONTENT.audio!);
  audio.cues = {
    ...audio.cues,
    "command-accepted": {
      ...audio.cues["command-accepted"]!,
      cooldown: 0,
      voices: 24,
    },
  };
  const scene = sceneOn(backend, audio);
  for (let i = 0; i < 24; i++) scene.emit("command.accepted");
  scene.emit("victory");
  expect(backend.calls.some((call) => call.url.includes("victory"))).toBe(true);
  scene.dispose();
});

test.each([
  (pack: any) => {
    pack.audio.cues[""] = pack.audio.cues.rifle;
  },
  (pack: any) => {
    pack.audio.clips[""] = pack.audio.clips["rifle-1"];
  },
  (pack: any) => {
    pack.audio.events[""] = [{ cue: "rifle" }];
  },
  (pack: any) => {
    pack.audio.events.long = Array.from({ length: 25 }, () => ({
      cue: "rifle",
      at: 1,
    }));
  },
])("rejects malformed identifiers and excessive sequences %i", (edit) => {
  const pack: any = structuredClone(BASE_CONTENT);
  edit(pack);
  expect(() => parseContentPack(JSON.stringify(pack))).toThrow(/audio/i);
});

test("finished queue heads waiting at an exit do not claim the training state", () => {
  const scene = sceneSpy();
  const queued = {
    actorId: "queued",
    producerId: "b",
    completedTicks: 0,
    totalTicks: 3,
    exitBlocked: false,
  };
  const { simulation, view } = committed({
    actors: [building],
    economy: economy([
      {
        actorId: "ready",
        producerId: "b",
        completedTicks: 3,
        totalTicks: 3,
        exitBlocked: true,
      },
      queued,
    ]),
  });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  expect(scene.sync).toHaveBeenLastCalledWith([
    expect.objectContaining({ states: ["idle"] }),
  ]);
  simulation.economy = economy([{ ...queued, completedTicks: 1 }]);
  adapter.observe();
  expect(scene.sync).toHaveBeenLastCalledWith([
    expect.objectContaining({ states: ["training"] }),
  ]);
});

test("deferred steps expire after a long browser stall", () => {
  vi.useFakeTimers();
  const clock = vi.spyOn(performance, "now").mockReturnValue(0);
  const backend = device();
  const content: AudioContent = {
    clips: { a: { url: "a", loop: false } },
    cues: {
      beep: { clips: ["a"], gain: 1, cooldown: 0, voices: 1, priority: 1 },
    },
    events: { pattern: [{ cue: "beep", at: 1 }] },
  };
  const scene = sceneOn(backend, content);
  scene.emit("pattern");
  clock.mockReturnValue(1000);
  vi.advanceTimersByTime(1000);
  expect(backend.calls).toHaveLength(1);
  backend.calls[0]!.ended = true;
  scene.emit("pattern");
  clock.mockReturnValue(5000);
  vi.advanceTimersByTime(1000);
  expect(backend.calls).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(0);
  scene.dispose();
  clock.mockRestore();
});

test("specific player feedback replaces routine alerts in the same tick", () => {
  const { scene, calls, time } = setup();
  const { simulation, view } = committed({
    actors: [building],
    objectives: [{ id: "goal", status: "active" }],
  });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  const played = () =>
    calls.map((call) => call.url.replace(/^.*\/|\.wav$/g, "")).sort();
  const routine = { priority: "normal", text: "ready" } as const;
  const urgent = { priority: "high", text: "attack" } as const;

  simulation.actors = [building, { ...building, id: "unit" }];
  simulation.buildingActivity = [
    { buildingId: "b", kind: "exit", actorId: "unit" },
  ];
  adapter.observe([], [routine]);
  expect(played()).not.toContain("alert");
  expect(played()).toContain("unit-trained");

  simulation.buildingActivity = [];
  time(20);
  adapter.observe([], [routine, urgent]);
  expect(played()).toContain("alert");

  calls.length = 0;
  time(30);
  simulation.objectives = [{ id: "goal", status: "complete" }];
  simulation.result = { kind: "victory" };
  adapter.observe([], [routine]);
  expect(played()).toEqual(["victory"]);
});

test("destruction sounds only for actors seen alive before their remains", () => {
  const scene = sceneSpy();
  const grove = {
    ...placed,
    id: "grove",
    definitionId: "circle-heartgrove",
    owner: "enemy",
  };
  const remains = (actorId: string) => ({
    actorId,
    definitionId: "circle-heartgrove",
    owner: "enemy",
    worldPosition: { x: 3, z: 4 },
    facing: 0,
    tick: 1,
  });
  const { simulation, view } = committed({ actors: [grove] });
  const adapter = createMissionAudio(scene, simulation, view, 8);
  simulation.actors = [];
  simulation.wrecks = [remains("grove"), remains("old")];
  adapter.observe();
  const destroyed = vi
    .mocked(scene.emit)
    .mock.calls.filter(([name]) => name === "destroyed");
  expect(destroyed).toEqual([
    ["destroyed", expect.objectContaining({ id: "grove" })],
  ]);
  adapter.observe();
  expect(
    vi.mocked(scene.emit).mock.calls.filter(([name]) => name === "destroyed"),
  ).toHaveLength(1);
});

test.each([
  ["circle", "circle-command-accepted", "circle-command-invalid"],
  ["arc", "command-accepted", "command-invalid"],
])(
  "%s player feedback selects its faction's command cues",
  (faction, accepted, invalid) => {
    const { scene, calls } = setup(faction);
    scene.emit("command.accepted");
    scene.emit("command.invalid");
    scene.emit("alert");
    expect(calls.map(({ url }) => url)).toEqual([
      `assets/audio/${accepted}.wav`,
      `assets/audio/${invalid}.wav`,
      "assets/audio/alert.wav",
    ]);
    scene.dispose();
  },
);

test("the full Circle roster binds its own weapon, impact, and service cues", () => {
  const audio = (id: string) => BASE_CONTENT.presentation[id]!.audio!;
  expect(audio("circle-thornspire").events!.attack).toEqual([
    { cue: "thornspire-cast" },
  ]);
  expect(audio("circle-briar-ram").events!.attack).toEqual([
    { cue: "ram-strike" },
  ]);
  expect(audio("circle-healer").loops!.servicing).toBe("healer-service");
  expect(audio("circle-artificer").loops!.servicing).toBe("artificer-service");
  for (const id of [
    "circle-heartgrove",
    "circle-conservatory",
    "circle-musterhall",
    "circle-construct-nursery",
    "circle-thornspire",
    "circle-briar-ram",
  ]) {
    expect(audio(id).events!.damage).toEqual([{ cue: "living-structure-hit" }]);
    expect(audio(id).events!.destroyed).toEqual([{ cue: "living-destroyed" }]);
  }
  for (const id of [
    "circle-heartgrove",
    "circle-musterhall",
    "circle-construct-nursery",
  ]) {
    expect(audio(id).events!["production.start"]).toEqual([
      { cue: "circle-production-start" },
    ]);
    expect(audio(id).events!["activity.exit"]).toEqual([
      { cue: "circle-producer-exit" },
    ]);
  }
  for (const id of ["circle-sentinel", "circle-healer", "circle-cultivator"])
    expect(audio(id).events!.damage).toEqual([{ cue: "living-hit" }]);
});

test("every mission result kind has a global audio binding", () => {
  for (const kind of ["victory", "defeat", "draw"])
    expect(BASE_CONTENT.audio!.events![kind]).toBeDefined();
});

test("Circle cultivation and construction use distinct work cues without Harvester audio", () => {
  const worker = BASE_CONTENT.presentation["circle-cultivator"]!.audio!;
  const building = BASE_CONTENT.presentation["circle-conservatory"]!.audio!;
  expect(worker.loops!.working).toBe("circle-cultivation");
  expect(building.loops!.constructing).toBe("circle-growth");
  expect(BASE_CONTENT.audio!.cues[worker.loops!.working!]!.clips).toEqual([
    "circle-cultivation",
  ]);
});

test("menu music plays the title theme and crossfades in phase for faction previews", () => {
  const audio = device();
  const menu = createMenuMusic(BASE_CONTENT.audio, audio.mixer);
  menu.show();
  expect(activeMusic(audio.calls)).toEqual(["assets/audio/citadels-theme.wav"]);
  const startedAt = audio.calls[0]!.options.timelineStart;
  expect(startedAt).toBeUndefined();

  menu.show("circle");
  expect(activeMusic(audio.calls)).toEqual([
    "assets/audio/circle-frontier.wav",
  ]);
  expect(audio.calls[1]!.options.timelineStart).toBe(10);

  menu.show("arc");
  expect(activeMusic(audio.calls)).toEqual([
    "assets/audio/unquiet-frontier.wav",
  ]);
  expect(audio.calls[2]!.options.timelineStart).toBe(10);

  menu.show();
  expect(activeMusic(audio.calls)).toEqual(["assets/audio/citadels-theme.wav"]);
  expect(audio.calls[3]!.options.timelineStart).toBe(10);

  menu.stop();
  expect(activeMusic(audio.calls)).toEqual([]);
  menu.dispose();
});

test("menu music starts automatically once the audio device unlocks", () => {
  const audio = device();
  audio.ready(false);
  const menu = createMenuMusic(BASE_CONTENT.audio, audio.mixer);
  menu.show();
  expect(activeMusic(audio.calls)).toEqual([]);
  audio.ready(true);
  expect(activeMusic(audio.calls)).toEqual(["assets/audio/citadels-theme.wav"]);
  menu.dispose();
});

test("menu music resets its timeline after an interrupted voice ends", () => {
  const audio = device();
  const menu = createMenuMusic(BASE_CONTENT.audio, audio.mixer);
  menu.show();
  audio.calls[0]!.ended = true;
  audio.time(25);
  menu.show("circle");
  expect(audio.calls[1]!.options.timelineStart).toBeUndefined();
  menu.show();
  expect(audio.calls[2]!.options.timelineStart).toBe(25);
  menu.dispose();
});

test("music.title validation requires a non-spatial looping cue", () => {
  const invalid = structuredClone(BASE_CONTENT);
  invalid.audio!.music!.title = "alert";
  expect(() => parseContentPack(JSON.stringify(invalid))).toThrow(/music/i);
});
