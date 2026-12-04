import { createCultivationSite } from "../../src/simulation/cultivation.ts";
import { percent } from "../../src/ui/cultivation-feedback.ts";
import { BASE_CONTENT, actorDefinition, costOf } from "./base-content.ts";
import { createWolfDenScenario } from "./wolf-den.ts";

const LIFEBLOOM = 150;
const sites = [
  createCultivationSite(
    "near-lifebloom",
    "Near Lifebloom",
    { x: 21, z: 51 },
    BASE_CONTENT.cultivationSite,
  ),
  createCultivationSite(
    "south-lifebloom",
    "South Lifebloom",
    { x: 23, z: 45 },
    BASE_CONTENT.cultivationSite,
  ),
];
const cargo = actorDefinition("circle-cultivator").cultivation!.capacity;
const { slowBelow, dormantBelow, recoverAt, capacity } =
  BASE_CONTENT.cultivationSite;

export const CIRCLE_WOLF_DEN = createWolfDenScenario({
  id: "circle-wolf-den",
  actors: [
    "circle-heartgrove",
    "circle-conservatory",
    "circle-musterhall",
    "circle-construct-nursery",
    "circle-thornspire",
    "circle-cultivator",
    "circle-sentinel",
    "circle-wayfinder",
    "circle-healer",
    "circle-briar-ram",
    "circle-artificer",
    "wolf",
    "alpha-wolf",
  ],
  name: "Circle introduction",
  briefing: {
    label: "Circle of Repose · Introduction",
    title: "Restore the grove, Guide",
    description:
      "Grow a grove, cultivate Lifebloom, and defeat all six wolves.",
    goalsHeading: "Establish your grove",
    goalsNote:
      "One Cultivator per site gives steady income. Rotate workers if a site runs low.",
    rules: `${LIFEBLOOM} Lifebloom · Worker-tended growth · Renewable sites · Protect your Heartgrove`,
  },
  goals: [
    {
      definitionId: "circle-cultivator",
      label: "Train a Cultivator",
      directive: `Select the Heartgrove, open Units, and train a Cultivator (${costOf("circle-cultivator")} Lifebloom).`,
    },
    {
      definitionId: "circle-conservatory",
      label: "Grow a Lifebloom Conservatory",
      directive: `Select a Cultivator, open Buildings, and grow a Conservatory (${costOf("circle-conservatory")} Lifebloom).`,
    },
    {
      definitionId: "circle-musterhall",
      label: "Grow a Musterhall",
      directive: `Gather Lifebloom, then use a Cultivator to grow a Musterhall (${costOf("circle-musterhall")} Lifebloom).`,
    },
    {
      definitionId: "circle-sentinel",
      label: "Train Sentinels",
      directive: `Select the Musterhall to train Sentinels (${costOf("circle-sentinel")} Lifebloom). Wayfinders (${costOf("circle-wayfinder")}) scout but cannot fight.`,
    },
  ],
  popups: [
    {
      id: "circle-opening",
      title: "Welcome, Guide",
      text: `Select your Heartgrove, open Units, and train a Cultivator (${costOf("circle-cultivator")} Lifebloom). Then select the Cultivator and grow a Conservatory (${costOf("circle-conservatory")} Lifebloom) from Buildings. Protect your Heartgrove while you raise a force.`,
      trigger: { kind: "actor", definitionId: "circle-heartgrove" },
    },
    {
      id: "circle-tending",
      title: "Tending growth",
      text: "Keep a Cultivator tending the building until it finishes. Moving or stopping the worker pauses growth. Select a Cultivator and choose an unfinished building to resume. Your Heartgrove grows one building at a time.",
      trigger: { kind: "placement", definitionId: "circle-conservatory" },
    },
    {
      id: "circle-cultivation",
      title: "Cultivating Lifebloom",
      text: `Select the Cultivator and choose Gather Near Lifebloom. It carries ${cargo} Lifebloom to a Conservatory and returns for more. One worker per site is sustainable. Crowding strains sites and can make them go dormant. Select a site to check its reserve.`,
      trigger: { kind: "actor", definitionId: "circle-conservatory" },
    },
    {
      id: "circle-dormancy",
      title: "Resting the land",
      text: `A worked site is running low. Below ${percent(slowBelow, capacity)}% reserve, gathering slows; at ${percent(dormantBelow, capacity)}%, the site goes dormant until it recovers to ${percent(recoverAt, capacity)}%. Move your Cultivator to another site while it rests.`,
      trigger: { kind: "site-strain" },
    },
    {
      id: "circle-army",
      title: "Gather your expedition",
      text: "Train Sentinels at the Musterhall. Wayfinders scout farther but cannot attack. Select Sentinels, choose Attack Move, and select a destination. Follow the southern path to the lone wolf, then cross the ridge to the den. Units collect gift crates on contact.",
      trigger: { kind: "actor", definitionId: "circle-musterhall" },
    },
    {
      id: "circle-healer",
      title: "Healers",
      text: "Idle Healers mend nearby wounded troops and workers. Select a Healer, then choose a wounded unit to prioritize it. Healers cannot attack. Assign Artificers to repair Briar Rams.",
      trigger: { kind: "actor", definitionId: "circle-healer" },
    },
    {
      id: "circle-thornspire",
      title: "Thornspires",
      text: `Thornspires are sturdy, short-range defenses with heavy shots (${costOf("circle-thornspire")} Lifebloom). A Cultivator must tend one until it finishes growing.`,
      trigger: { kind: "placement", definitionId: "circle-thornspire" },
    },
    {
      id: "circle-nursery",
      title: "Construct Nursery",
      text: `The Nursery grows Briar Rams (${costOf("circle-briar-ram")} Lifebloom) and trains Artificers (${costOf("circle-artificer")} Lifebloom). Rams smash buildings but struggle against troops. Escort them with Sentinels and repair them with Artificers.`,
      trigger: { kind: "actor", definitionId: "circle-construct-nursery" },
    },
  ],
  playerFaction: "circle",
  headquarters: {
    actorId: "starting-heartgrove",
    definitionId: "circle-heartgrove",
  },
  protection: {
    id: "protect-heartgrove",
    label: "Protect the Heartgrove",
    directive: "Losing it ends the mission in defeat.",
  },
  directions: {
    loneWolf:
      "Follow the southern path with Sentinels. Keep Wayfinders out of reach.",
    den: "Cross the ridge south of the split summit, then head south between the den teeth. Bring your Sentinels together against the pack.",
  },
  crossingLoot: (tile, index) => ({
    id: `circle-gift-${index + 1}`,
    name: ["Crossing gift", "Ridge gift"][index],
    tile,
    lifebloom: 25,
    collected: false,
  }),
  stockpiles: [
    { resource: "lifebloom", owners: ["player"], amount: LIFEBLOOM },
  ],
  sites: [],
  loot: [],
  cultivation: { sites },
});
