import { describe, expect, test } from "vitest";

import { BASE_CONTENT } from "./helpers/content";
import {
  factionName,
  ownerColors,
  parseContentPack,
} from "../src/content/content-pack";
import { terrainLayers } from "../src/render/terrain-style";
import { TerrainGrid } from "../src/simulation/terrain";

const withEdit = (edit: (pack: any) => void) => {
  const pack = structuredClone(BASE_CONTENT) as any;
  edit(pack);
  return () => parseContentPack(JSON.stringify(pack));
};

describe("content packs", () => {
  test.each([null, [], { circle: "" }, { circle: 42 }])(
    "rejects invalid faction display names: %j",
    (names) => {
      expect(
        withEdit((pack) => {
          pack.factionNames = names;
        }),
      ).toThrow("needs faction IDs with nonempty display names");
    },
  );

  test.each([{}, ["arc-relay-station", "arc-relay-station"], ["arc-scout"]])(
    "rejects skirmish exclusions that are not distinct buildings: %j",
    (ids) => {
      expect(
        withEdit((pack) => {
          pack.skirmishExcludedBuildingIds = ids;
        }),
      ).toThrow("needs distinct building IDs for skirmish exclusions");
    },
  );

  test.each<[string, (pack: any) => void, string]>([
    ["a non-list", (pack) => (pack.aiProfiles = {}), "distinct IDs"],
    [
      "repeated IDs",
      (pack) => pack.aiProfiles.push(pack.aiProfiles[0]),
      "distinct IDs",
    ],
    [
      "an invalid round time",
      (pack) => (pack.aiProfiles[0].roundSeconds = 0),
      "AI profile arc-skirmish needs",
    ],
    [
      "an unknown posture",
      (pack) => (pack.aiProfiles[0].postures.sleeping = []),
      "AI profile arc-skirmish needs",
    ],
    [
      "a negative share",
      (pack) =>
        (pack.aiProfiles[0].postures.establishing = [
          { concern: "economy", budget: -1, forces: 0 },
        ]),
      "AI profile arc-skirmish needs",
    ],
    [
      "no tuning",
      (pack) => delete pack.aiProfiles[0].tuning,
      "AI profile arc-skirmish needs",
    ],
    [
      "an unknown tuning value",
      (pack) => (pack.aiProfiles[0].tuning.offense.raidOdds = 2),
      "AI profile arc-skirmish needs",
    ],
    [
      "a missing tuning group",
      (pack) => delete pack.aiProfiles[0].tuning.operations,
      "AI profile arc-skirmish needs",
    ],
    [
      "a fractional retry limit",
      (pack) => (pack.aiProfiles[0].tuning.operations.maxRetries = 1.5),
      "AI profile arc-skirmish needs",
    ],
    [
      "a depleted share above one",
      (pack) => (pack.aiProfiles[0].tuning.operations.depletedShare = 1.1),
      "AI profile arc-skirmish needs",
    ],
    [
      "a raid minimum above its maximum",
      (pack) => (pack.aiProfiles[0].tuning.offense.raid.minUnits = 7),
      "AI profile arc-skirmish needs",
    ],
  ])("rejects AI profiles with %s", (_, edit, message) => {
    expect(withEdit(edit)).toThrow(message);
  });

  test("faction names ignore unnamed factions and inherited keys", () => {
    expect(factionName(BASE_CONTENT, "circle")).toBe("Circle of Repose");
    expect(factionName(BASE_CONTENT, "toString")).toBeUndefined();
    expect(factionName(BASE_CONTENT, undefined)).toBeUndefined();
  });

  test("owners take distinct palette colors in mission order", () => {
    const colors = ownerColors(
      [{ id: "west" }, { id: "east" }, { id: "wildlife" }],
      {
        ownerColors: [
          [0, 0, 1],
          [1, 0, 0],
          [1, 1, 0],
        ],
      },
    );
    expect([...colors]).toEqual([
      ["west", [0, 0, 1]],
      ["east", [1, 0, 0]],
      ["wildlife", [1, 1, 0]],
    ]);
  });

  test("an exhausted owner palette cannot assign duplicate colors", () => {
    expect(() =>
      ownerColors([{ id: "west" }, { id: "east" }, { id: "wildlife" }], {
        ownerColors: [
          [0, 0, 1],
          [1, 0, 0],
        ],
      }),
    ).toThrow("a color for every owner");
  });

  test("production buttons require actors that support their actions", () => {
    expect(
      withEdit((pack) => {
        pack.presentation["arc-scout"].build = {
          id: "build-scout",
          label: "Build Scout",
        };
      }),
    ).toThrow("build action without a footprint");
    expect(
      withEdit((pack) => {
        pack.presentation["arc-field-barracks"].train = {
          id: "train-barracks",
          label: "Train Barracks",
        };
      }),
    ).toThrow("train action without a mobile unit");
  });

  test.each([-1, "first", null])(
    "rejects invalid building order %j",
    (order) => {
      expect(
        withEdit((pack) => {
          pack.presentation["arc-materials-refinery"].build.order = order;
        }),
      ).toThrow("invalid building order");
    },
  );

  test.each([
    null,
    { audio: { loops: { working: "missing" } } },
    { audio: { events: { lift: [{ cue: "damage", at: -1 }] } } },
  ])(
    "unused presentation entries cannot bypass audio validation: %j",
    (entry) => {
      expect(
        withEdit((pack) => {
          pack.presentation.unused = entry;
        }),
      ).toThrow(RangeError);
    },
  );

  test.each(["constructor", "toString", "__proto__"])(
    "unstyled terrain %s has no inherited layer rules",
    (typeId) => {
      const map = new TerrainGrid({
        width: 1,
        height: 1,
        tileSize: 1,
        terrainTypeIds: [typeId],
        createTerrain: () => ({ typeId }),
      });
      expect(
        terrainLayers(BASE_CONTENT.terrain)(0, 0, map.terrainAt(0, 0), map),
      ).toEqual([]);
    },
  );

  test.each(["constructor", "toString"])(
    "actor %s needs its own presentation, not an inherited one",
    (id) => {
      expect(
        withEdit((pack) => {
          pack.actors.push({ ...pack.actors[0], id });
        }),
      ).toThrow(`needs a name and description for ${id}`);
    },
  );

  test("built-in references must be strings without implicit coercion", () => {
    expect(
      withEdit((pack) => {
        pack.presentation.wolf.model = { builtin: ["wolf"] };
      }),
    ).toThrow("unknown built-in model");
    expect(
      withEdit((pack) => {
        const building = pack.presentation["arc-field-barracks"].building;
        delete building.glb;
        building.details = ["barracks"];
      }),
    ).toThrow("unknown building details");
  });

  test.each([
    (tuning: any) => delete tuning.capacity,
    (tuning: any) => (tuning.regeneration = 0),
    (tuning: any) => (tuning.dormantBelow = tuning.slowBelow),
    (tuning: any) => (tuning.recoverAt = tuning.capacity + 1),
    (tuning: any) => (tuning.capacity = 100.0001),
  ])("rejects invalid cultivation site tuning (%#)", (edit) => {
    expect(withEdit((pack) => edit(pack.cultivationSite))).toThrow(
      "needs valid cultivationSite tuning",
    );
  });

  test("the base pack presents every actor it defines", () => {
    for (const { id } of BASE_CONTENT.actors)
      expect(BASE_CONTENT.presentation[id]?.name, id).toBeTruthy();
  });

  test("reject unknown formats, built-ins, and tile types", () => {
    expect(withEdit((pack) => (pack.formatVersion = 1))).toThrow(
      'format "cotuw-content" version 5',
    );
    expect(
      withEdit(
        (pack) => (pack.presentation.wolf.model = { builtin: "dragon" }),
      ),
    ).toThrow('unknown built-in model "dragon"');
    expect(
      withEdit(
        (pack) =>
          (pack.presentation["arc-field-barracks"].building.details = "tower"),
      ),
    ).toThrow('unknown building details "tower"');
    expect(
      withEdit((pack) => (pack.terrain.layers.rough[1].tileType = "snow")),
    ).toThrow('unknown tile type "snow"');
    expect(
      withEdit((pack) => (pack.presentation.wolf.damageEffect = "sparks")),
    ).toThrow("gives wolf an unknown damage effect");
    expect(
      withEdit(
        (pack) =>
          (pack.presentation["arc-field-barracks"].building.glb.activities = {
            parade: "exit",
          }),
      ),
    ).toThrow("needs activity clips named by activity kind");
  });

  test("reject frame effects with unknown triggers, clips, or anchors", () => {
    const trooper = (pack: any) => pack.presentation["arc-trooper"];
    expect(
      withEdit((pack) => {
        const effects = trooper(pack).frameEffects;
        effects.reload = effects.attack;
      }),
    ).toThrow("The reload frame effect for arc-trooper is invalid");
    expect(
      withEdit((pack) => (trooper(pack).frameEffects.attack.clip = "smoke")),
    ).toThrow("The attack frame effect for arc-trooper is invalid");
    expect(
      withEdit((pack) => (trooper(pack).frameEffects.attack.anchor = [0, 1])),
    ).toThrow("The attack frame effect for arc-trooper is invalid");
    expect(
      withEdit((pack) => (trooper(pack).model.glb.clips.attack = "")),
    ).toThrow("needs a URL and named clips");
  });

  test("reject frame effects on geometry that cannot play them", () => {
    expect(
      withEdit((pack) => {
        pack.presentation[
          pack.actors.find((actor: any) => actor.footprint).id
        ].frameEffects = pack.presentation["arc-trooper"].frameEffects;
      }),
    ).toThrow("needs a mobile model");
  });

  test("terrain styles follow tile types, coverage, and shore depth", () => {
    const map = new TerrainGrid({
      width: 7,
      height: 1,
      tileSize: 1,
      terrainTypeIds: ["plain", "rough", "water"],
      createTerrain: (x) => ({ typeId: ["rough", "plain"][x] ?? "water" }),
    });
    const layers = terrainLayers(BASE_CONTENT.terrain);
    const ids = (x: number) =>
      layers(x, 0, map.terrainAt(x, 0), map).map(({ type }) => type?.id);
    expect(ids(0)).toEqual(["dirt", "clutter", "grass", "rock"]);
    expect(ids(1)).toEqual(["dirt", "grass-sparse", "rock"]);
    expect(ids(2)).toEqual(["dirt", "water", "water-ripples"]);
    const waterAlpha = (x: number) =>
      layers(x, 0, map.terrainAt(x, 0), map)[1].color.a;
    expect(waterAlpha(2)).toBeLessThan(waterAlpha(6));
    const plain = new TerrainGrid({
      width: 24,
      height: 24,
      tileSize: 1,
      terrainTypeIds: ["plain"],
    });
    const sparseVariants = new Set<string>();
    for (let z = 0; z < 24; z += 4)
      for (let x = 0; x < 24; x += 4)
        for (const { type } of layers(x, z, plain.terrainAt(x, z), plain))
          if (type?.id.startsWith("grass-sparse")) sparseVariants.add(type.id);
    expect(sparseVariants).toEqual(
      new Set(["grass-sparse", "grass-sparse-b", "grass-sparse-c"]),
    );
  });
});

test.each([
  [
    "non-string clip reference",
    (pack: any) => {
      pack.terrain.tileTypes.grass.graphics.clip = ["grass-sway"];
    },
    "graphics",
  ],
  [
    "an unknown surface finish binding",
    (pack: any) => {
      pack.props.foundation.surfaces = { foundation: "missing-finish" };
    },
    "surface finish",
  ],
  [
    "a surface finish with an unknown texture",
    (pack: any) => {
      pack.surfaces.finishes.foundation.texture = "missing-texture";
    },
    "surface finish",
  ],
  [
    "a surface finish that both tints and details",
    (pack: any) => {
      pack.surfaces.finishes["arc-owner"].tint = [1, 1, 1];
    },
    "surface finish",
  ],
  [
    "unknown terrain layer variant",
    (pack: any) => {
      pack.terrain.layers.plain[2].variants = ["missing-grass"];
    },
    "variants",
  ],
  [
    "terrain layer variant with another texture scale",
    (pack: any) => {
      pack.terrain.tileTypes["grass-sparse-b"].graphics.scale.u = 0.5;
    },
    "variants",
  ],
  [
    "missing lighting",
    (pack: any) => {
      delete pack.view.lighting;
    },
    "lighting",
  ],
  [
    "one owner color",
    (pack: any) => {
      pack.view.ownerColors = [[0, 0, 1]];
    },
    "two distinct owner colors",
  ],
  [
    "repeated owner colors",
    (pack: any) => {
      pack.view.ownerColors = [
        [0, 0, 1],
        [0, 0, 1],
      ];
    },
    "two distinct owner colors",
  ],
  [
    "invalid sun direction",
    (pack: any) => {
      pack.view.lighting.sunDirection = [0, 0, 0];
    },
    "sun direction",
  ],
  [
    "negative model scale",
    (pack: any) => {
      pack.presentation.wolf.model.glb.scale = -1;
    },
    "model scale",
  ],
  [
    "prototype model name",
    (pack: any) => {
      pack.presentation.wolf.model = { builtin: "constructor" };
    },
    "unknown built-in",
  ],
  [
    "missing building model",
    (pack: any) => {
      delete pack.presentation["arc-field-barracks"].building;
    },
    "geometry",
  ],
  [
    "invalid building color",
    (pack: any) => {
      pack.presentation["arc-field-barracks"].building.color = [1, 0];
    },
    "colors",
  ],
  [
    "invalid actor graphics",
    (pack: any) => {
      pack.presentation["arc-trooper"].model.glb.bounds = null;
    },
    "bounds",
  ],
  [
    "missing clips",
    (pack: any) => {
      delete pack.presentation["arc-trooper"].model.glb.clips;
    },
    "named clips",
  ],
  [
    "invalid presentation",
    (pack: any) => {
      pack.presentation = null;
    },
    "presentation",
  ],
  [
    "invalid texture clip",
    (pack: any) => {
      pack.clips["grass-sway"].frames[0].cell = 99;
    },
    "grass-sway",
  ],
  [
    "unknown texture clip",
    (pack: any) => {
      pack.terrain.tileTypes.grass.graphics.clip = "missing";
    },
    "graphics",
  ],
  [
    "clip phase without a clip",
    (pack: any) => {
      delete pack.terrain.tileTypes.grass.graphics.clip;
    },
    "graphics",
  ],
  [
    "duplicate actor",
    (pack: any) => {
      pack.actors.push(pack.actors[0]);
    },
    "actors",
  ],
  [
    "invalid movement profile",
    (pack: any) => {
      delete pack.movementProfiles[0].terrainCosts;
    },
    "profile shape",
  ],
  [
    "invalid layer list",
    (pack: any) => {
      pack.terrain.layers.plain = {};
    },
    "layer list",
  ],
  [
    "invalid layer color",
    (pack: any) => {
      pack.terrain.layers.plain[0].color = null;
    },
    "layer settings",
  ],
  [
    "invalid shore depth",
    (pack: any) => {
      pack.terrain.shore.depthTiles = 0;
    },
    "shore settings",
  ],
  [
    "invalid coverage",
    (pack: any) => {
      pack.terrain.layers.plain[1].coverage = 2;
    },
    "layer settings",
  ],
])("rejects %s when parsing content", (_name, edit, message) => {
  expect(withEdit(edit)).toThrow(message);
});

test("cached content cannot be mutated without changing its version", () => {
  expect(() => {
    (BASE_CONTENT.presentation.wolf as any).name = "Changed";
  }).toThrow();
  expect(() => {
    (BASE_CONTENT.movementProfiles[0].terrainCosts as any).plain = 20;
  }).toThrow();
});

test.each([
  { start: -1, end: 1 },
  { start: 1, end: -1 },
  { start: 1, end: 1 },
  { start: "0.5", end: 1.25 },
  { start: 0.5 },
  null,
])("rejects invalid slope fading %j", (slopeFade) => {
  expect(
    withEdit((pack) => {
      pack.terrain.tileTypes.grass.slopeFade = slopeFade;
    }),
  ).toThrow('invalid terrain tile type "grass"');
});

test("rejects unknown and repeated actor animation roles before loading assets", () => {
  expect(
    withEdit((pack) => {
      pack.presentation["arc-trooper"].model.glb.clips.walk = "walk";
    }),
  ).toThrow("needs a URL and named clips");
  expect(
    withEdit((pack) => {
      const clips = pack.presentation["arc-trooper"].model.glb.clips;
      clips.locomotion = clips.idle;
    }),
  ).toThrow("uses one clip for multiple animation roles");
});

test("Materials presentation accepts tunable stages and rejects gaps or ambiguous ordering", () => {
  expect(
    withEdit((pack) => {
      pack.materialsStages = [
        { above: 0.6, scale: 1 },
        { above: 0, scale: 0.5 },
      ];
    })(),
  ).toBeTruthy();
  for (const stages of [
    [],
    [{ above: 0.2, scale: 1 }],
    [
      { above: 1, scale: 1 },
      { above: 0, scale: 0.5 },
    ],
    [
      { above: 0.2, scale: 0.5 },
      { above: 0, scale: 1 },
    ],
    [
      { above: 0.5, scale: 1 },
      { above: 0.5, scale: 0.6 },
      { above: 0, scale: 0.2 },
    ],
    [{ above: 0, scale: -1 }],
  ])
    expect(
      withEdit((pack) => {
        pack.materialsStages = stages;
      }),
    ).toThrow("descending thresholds");
});

test("rejects a non-boolean regeneration effect", () => {
  expect(
    withEdit((pack) => {
      pack.presentation.wolf.regenerationEffect = "yes";
    }),
  ).toThrow("invalid regeneration effect");
});

test.each(["unknown", "", ["circle-sentinel"]])(
  "rejects unknown portrait bindings: %j",
  (portrait) => {
    expect(
      withEdit((pack) => {
        pack.presentation["circle-sentinel"].portrait = portrait;
      }),
    ).toThrow("unknown portrait");
  },
);

test("accepts terrain layer variants whose implicit scale matches explicit unit scale", () => {
  expect(
    withEdit((pack) => {
      delete pack.terrain.tileTypes["grass-sparse"].graphics.scale;
      pack.terrain.tileTypes["grass-sparse-b"].graphics.scale = { u: 1, v: 1 };
      delete pack.terrain.tileTypes["grass-sparse-c"].graphics.scale;
    }),
  ).not.toThrow();
});
