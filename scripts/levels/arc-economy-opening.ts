// The economy opening's authored content, baked into its level file.
import { costOf } from "./base-content.ts";
import { createWolfDenScenario } from "./wolf-den.ts";

import type { ResourceLoot } from "../../src/simulation/economy.ts";
import type { MaterialsSite } from "../../src/simulation/harvesting.ts";
import type { TileCoord } from "../../src/simulation/grid.ts";

/** One named patch of 200-Materials tiles, numbered in authored order. */
const patch = (
  id: string,
  name: string,
  tiles: readonly TileCoord[],
): MaterialsSite[] =>
  tiles.map((tile, index) => ({
    id: `${id}-${index + 1}`,
    name,
    tile,
    initialMaterials: 200,
    remainingMaterials: 200,
  }));

const salvage = (id: string, name: string, tile: TileCoord): ResourceLoot => ({
  id,
  name,
  tile,
  materials: 25,
  collected: false,
});

const MATERIALS = 150;

export const ECONOMY_SCENARIO = createWolfDenScenario({
  id: "arc-economy-opening",
  name: "Clear the wolf threat",
  briefing: {
    label: "ARC · Introduction",
    title: "Clear the wolf threat",
    description: "Build a base, train a squad, and defeat all six wolves.",
    goalsHeading: "Getting started",
    goalsNote: "Victory unlocks free play.",
    rules: `${MATERIALS} Materials · Connected support network · Sell buildings for half cost`,
  },
  goals: [
    {
      definitionId: "arc-materials-refinery",
      label: "Build a Materials Refinery",
      directive: `Open Buildings and place a Refinery near your Command Center (${costOf("arc-materials-refinery")} Materials).`,
    },
    {
      definitionId: "arc-harvester",
      label: "Produce a Harvester",
      directive: `Select the Refinery, open Units, and build a Harvester (${costOf("arc-harvester")} Materials), then send it to Near Materials.`,
    },
    {
      definitionId: "arc-field-barracks",
      label: "Build a Field Barracks",
      directive: `Gather Materials, then build a Field Barracks inside your support network (${costOf("arc-field-barracks")} Materials).`,
    },
    {
      definitionId: "arc-trooper",
      label: "Train Troopers",
      directive: `Select the Barracks to train Troopers (${costOf("arc-trooper")} Materials). Use Attack Move to advance.`,
    },
  ],
  popups: [
    {
      id: "command-basics",
      title: "Welcome, Commander",
      text: `Open Buildings and place a Materials Refinery near your Command Center (${costOf("arc-materials-refinery")} Materials), then build a Harvester (${costOf("arc-harvester")} Materials) from its Units tab. Protect your Command Center while you raise a force to clear the wolves.`,
      trigger: { kind: "actor", definitionId: "arc-command-center-prototype" },
    },
    {
      id: "support-network",
      title: "Support Network",
      text: "Place buildings inside the support radius of a completed building linked to your Command Center. Disconnected buildings pause construction, training, and deliveries until reconnected.",
      trigger: { kind: "placement", definitionId: "arc-materials-refinery" },
    },
    {
      id: "harvester-operations",
      title: "Harvester Operations",
      text: "Select the Harvester and choose the blue Near Materials patch or the Gather command. It delivers to a Refinery and returns for more. Move it to a new patch when one runs dry. Units collect salvage crates on contact.",
      trigger: { kind: "actor", definitionId: "arc-harvester" },
    },
    {
      id: "barracks-training",
      title: "Barracks & Training",
      text: "Select the Barracks and open Units to train Troopers and Scouts. Scouts see farther but cannot attack. Use Rally Point to send new units to a spot. Cancel a training order for a full refund.",
      trigger: { kind: "actor", definitionId: "arc-field-barracks" },
    },
    {
      id: "scouting",
      title: "Scouting & Combat",
      text: "Select a unit, then click or tap the ground to move. Keep Scouts clear of wolves. Box-select Troopers, choose Attack Move, and select a destination. Follow the southern path to the lone wolf, then cross the ridge to the den.",
      trigger: { kind: "actor", definitionId: "arc-scout" },
    },
  ],
  playerFaction: "arc",
  headquarters: {
    actorId: "starting-command-center",
    definitionId: "arc-command-center-prototype",
  },
  protection: {
    id: "protect-command-center",
    label: "Protect the Command Center",
    directive: "Losing it ends the mission in defeat.",
  },
  directions: {
    loneWolf:
      "Follow the southern path. One Trooper can handle this wolf; Scouts cannot attack.",
    den: "Collect the salvage past the lone wolf for extra Troopers. Cross the ridge south of the split summit, then head south between the den teeth. Bring several Troopers to clear the pack and its alpha.",
  },
  crossingLoot: (tile, index) =>
    salvage(`salvage-${index + 2}`, "Crossing salvage", tile),
  stockpiles: [
    { resource: "materials", owners: ["player"], amount: MATERIALS },
  ],
  sites: [
    ...patch("near-materials", "Near Materials", [
      { x: 21, z: 51 },
      { x: 22, z: 51 },
      { x: 21, z: 52 },
      { x: 22, z: 52 },
    ]),
    ...patch("south-materials", "South Materials", [
      { x: 25, z: 43 },
      { x: 26, z: 43 },
    ]),
  ],
  loot: [salvage("salvage-1", "Materials salvage", { x: 26, z: 53 })],
});
