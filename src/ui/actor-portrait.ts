import "./actor-portrait.css";

import arcDemolitionTrooper from "./portraits/arc-demolition-trooper.jpg";
import arcFieldBarracks from "./portraits/arc-field-barracks.jpg";
import arcMechanic from "./portraits/arc-mechanic.jpg";
import arcMedic from "./portraits/arc-medic.jpg";
import arcRelayStation from "./portraits/arc-relay-station.jpg";
import arcScout from "./portraits/arc-scout.jpg";
import arcSentryTurret from "./portraits/arc-sentry-turret.jpg";
import arcTrooper from "./portraits/arc-trooper.jpg";
import circleArtificer from "./portraits/circle-artificer.jpg";
import circleBriarRam from "./portraits/circle-briar-ram.jpg";
import circleConservatory from "./portraits/circle-conservatory.jpg";
import circleConstructNursery from "./portraits/circle-construct-nursery.jpg";
import circleCultivator from "./portraits/circle-cultivator.jpg";
import circleHealer from "./portraits/circle-healer.jpg";
import circleHeartgrove from "./portraits/circle-heartgrove.jpg";
import circleMusterhall from "./portraits/circle-musterhall.jpg";
import circleSentinel from "./portraits/circle-sentinel.jpg";
import circleThornspire from "./portraits/circle-thornspire.jpg";
import circleWayfinder from "./portraits/circle-wayfinder.jpg";
import harvester from "./portraits/harvester.jpg";
import headquarters from "./portraits/headquarters.jpg";
import refinery from "./portraits/refinery.jpg";

import type { PortraitId } from "../content/presentation";
import type { ActorDefinition } from "../simulation/actor";

/** The generic illustration for a gameplay role without authored art. */
function rolePortrait(definition: ActorDefinition): PortraitId {
  if (definition.footprint) {
    if (definition.refinery) return "refinery";
    return definition.support?.root ? "headquarters" : "building";
  }
  if (definition.harvesting) return "harvester";
  return definition.weapon ? "armed" : "unarmed";
}

type FallbackPortraitId = "building" | "armed" | "unarmed";
/** Portraits baked from 3D renders by `npm run portraits`. */
export type BakedPortraitId = Exclude<PortraitId, FallbackPortraitId>;

const PORTRAIT_IMAGES: Record<BakedPortraitId, string> = {
  headquarters,
  refinery,
  harvester,
  "arc-field-barracks": arcFieldBarracks,
  "arc-relay-station": arcRelayStation,
  "arc-sentry-turret": arcSentryTurret,
  "arc-trooper": arcTrooper,
  "arc-scout": arcScout,
  "arc-medic": arcMedic,
  "arc-mechanic": arcMechanic,
  "arc-demolition-trooper": arcDemolitionTrooper,
  "circle-heartgrove": circleHeartgrove,
  "circle-conservatory": circleConservatory,
  "circle-musterhall": circleMusterhall,
  "circle-construct-nursery": circleConstructNursery,
  "circle-thornspire": circleThornspire,
  "circle-briar-ram": circleBriarRam,
  "circle-cultivator": circleCultivator,
  "circle-sentinel": circleSentinel,
  "circle-wayfinder": circleWayfinder,
  "circle-healer": circleHealer,
  "circle-artificer": circleArtificer,
};

const FOUNDATION = `
  <path fill="#233e42" d="M12 57 63 36 110 57 60 77Z"/>
  <path fill="#567875" d="M20 32 61 16 100 32 59 49Z"/>
  <path fill="#304c50" d="M20 32 59 49 59 69 20 51Z"/>
  <path fill="#42625f" d="M59 49 100 32 100 51 59 69Z"/>
  <path fill="#dab76e" d="M25 43 53 55 53 59 25 47Z"/>`;
const infantry = (vest: string, gear: string) => `
  <ellipse fill="#152b31" cx="62" cy="73" rx="30" ry="5"/>
  <path stroke="#6e8983" stroke-width="11" d="M51 48 45 72M68 48 76 72"/>
  <path fill="${vest}" d="M43 27 60 22 78 29 72 52 48 52Z"/>
  <path stroke="#adc1b5" stroke-width="8" d="M46 31 34 48M75 32 87 45"/>
  <path fill="#a6bbb0" d="M46 13Q60 0 74 13V24L60 30 46 24Z"/>
  <path fill="#1d424b" d="M49 16H72V22H49Z"/>${gear}`;

/** Generic role fallback SVGs for custom actors without baked renders. */
const FALLBACK_SVGS: Record<FallbackPortraitId, string> = {
  building: `${FOUNDATION}
    <path fill="#152b31" d="M68 47 89 38 89 54 68 63Z"/>
    <path stroke="#b9cac0" stroke-width="3" d="M29 27 43 32M38 23 53 28"/>
    <path stroke="#dab76e" stroke-width="3" d="M87 25V7"/>
    <path fill="#dab76e" d="M88 7 105 10 88 15Z"/>`,
  armed: infantry(
    "#77938a",
    `<path stroke="#142a30" stroke-width="7" d="M37 43 93 34"/>
     <path stroke="#dab76e" stroke-width="3" d="M90 34 103 32"/>`,
  ),
  unarmed: infantry(
    "#dab76e",
    `<path fill="#19353d" d="M38 38H51V47H38ZM59 38H72V47H59Z"/>
     <path stroke="#9fc2c5" stroke-width="2" d="M75 14 81 3"/>`,
  ),
};

/** A decorative illustration for a production card. */
export function createActorPortrait(
  definition: ActorDefinition,
  portrait?: PortraitId,
): HTMLElement | SVGSVGElement {
  return createPortrait(portrait ?? rolePortrait(definition));
}

/** A decorative illustration selected directly by its authored ID. */
export function createPortrait(id: PortraitId): HTMLElement | SVGSVGElement {
  if (id in PORTRAIT_IMAGES) {
    const img = document.createElement("img");
    img.classList.add("actor-portrait");
    img.setAttribute("data-portrait", id);
    img.src = PORTRAIT_IMAGES[id as BakedPortraitId];
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.width = 240;
    img.height = 160;
    return img;
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 120 80");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("actor-portrait");
  svg.setAttribute("data-portrait", id);
  svg.innerHTML = FALLBACK_SVGS[id as FallbackPortraitId];
  return svg;
}
