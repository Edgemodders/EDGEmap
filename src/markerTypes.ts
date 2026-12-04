// The kinds of marker a map can hold. A type's id is the game's own name for it (a value of
// gamedataMappinVariant), since that is what the bake writes; the groups follow the game's map
// filter list. The glyphs are EDGEmap's own drawings (24 x 24 paths), not the game's icons.

export interface MarkerGroup {
  id: string;
  name: string;
  color: string;
}

export interface MarkerType {
  /** The game's variant name. */
  id: string;
  name: string;
  group: string;
  /** An SVG path in a 24 x 24 box, stroked. */
  glyph: string;
}

export const MARKER_GROUPS: MarkerGroup[] = [
  { id: "travel", name: "Fast travel", color: "#5ef6ff" },
  { id: "quests", name: "Jobs", color: "#ffd740" },
  { id: "vendors", name: "Vendors", color: "#5ef6ff" },
  { id: "services", name: "Services", color: "#5ef6ff" },
  { id: "homes", name: "Apartments and vehicles", color: "#7dffb0" },
  { id: "activities", name: "Activities", color: "#ff6b6b" },
  { id: "places", name: "Places", color: "#f2919c" },
];

const PIN = "M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z";
const DIAMOND = "M12 3l8 9-8 9-8-9z";
const SQUARE = "M5 5h14v14H5z";
const HEX = "M12 3l8 4.5v9L12 21l-8-4.5v-9z";
const CIRCLE = "M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z";
const TRI = "M12 4l9 16H3z";

export const MARKER_TYPES: MarkerType[] = [
  { id: "FastTravelVariant", name: "Fast travel point", group: "travel", glyph: `${PIN} M9.5 10l2.5-2.5 2.5 2.5 M12 7.5v6` },
  { id: "Zzz17_NCARTVariant", name: "Metro station", group: "travel", glyph: `${SQUARE} M8 16l1-8h6l1 8 M8.5 12h7` },
  { id: "DefaultQuestVariant", name: "Job", group: "quests", glyph: `${DIAMOND} M12 8v5 M12 15.5v.5` },
  { id: "QuestGiverVariant", name: "Job giver", group: "quests", glyph: `${DIAMOND} M10 9.5a2 2 0 1 1 2 2v1.5 M12 15.5v.5` },
  { id: "FixerVariant", name: "Fixer", group: "quests", glyph: `${DIAMOND} M9 12h6 M12 9v6` },
  { id: "Zzz06_NCPDGigVariant", name: "Gig", group: "quests", glyph: `${DIAMOND} M9.5 14l2.5-5 2.5 5` },
  { id: "ServicePointGunsVariant", name: "Weapons", group: "vendors", glyph: `${HEX} M7.5 10h9v2h-5l-1 3h-2z` },
  { id: "ServicePointClothesVariant", name: "Clothes", group: "vendors", glyph: `${HEX} M9 8l-2.5 2 1.5 2 1-.5V16h6v-4.5l1 .5 1.5-2L15 8l-3 1.5z` },
  { id: "ServicePointRipperdocVariant", name: "Ripperdoc", group: "vendors", glyph: `${HEX} M12 8v8 M8 12h8` },
  { id: "ServicePointMedsVariant", name: "Medpoint", group: "vendors", glyph: `${HEX} M10 8h4v2.5h2.5v3H14V16h-4v-2.5H7.5v-3H10z` },
  { id: "ServicePointFoodVariant", name: "Food", group: "vendors", glyph: `${HEX} M9 8v3a1.5 1.5 0 0 0 3 0V8 M10.500 11.500V16 M15 8v8` },
  { id: "ServicePointBarVariant", name: "Bar", group: "vendors", glyph: `${HEX} M8 8.5h8l-4 4.5z M12 13v3 M10 16h4` },
  { id: "ServicePointTechVariant", name: "Netrunner", group: "vendors", glyph: `${HEX} M9 9h6v6H9z M12 6.5V9 M12 15v2.5 M6.500 12H9 M15 12h2.5` },
  { id: "ServicePointJunkVariant", name: "Junk shop", group: "vendors", glyph: `${HEX} M8.5 10h7l-1 6h-5z M10.500 10V8h3v2` },
  { id: "ServicePointCyberwareVariant", name: "Cyberware", group: "vendors", glyph: `${HEX} M9 15V9l3 3 3-3v6` },
  { id: "Zzz14_ServicePointBlackMarketVariant", name: "Black market", group: "vendors", glyph: `${HEX} M8.5 9l7 6 M15.500 9l-7 6` },
  { id: "WanderingMerchantVariant", name: "Wandering merchant", group: "vendors", glyph: `${HEX} M8 14h8l-1-4H9z M10 16.500v.5 M14 16.500v.5` },
  { id: "ServicePointDropPointVariant", name: "Drop point", group: "services", glyph: `${SQUARE} M12 8v7 M9 12l3 3 3-3` },
  { id: "ServicePointMeleeTrainerVariant", name: "Melee trainer", group: "services", glyph: `${SQUARE} M8 16l8-8 M13 8h3v3` },
  { id: "ServicePointNetTrainerVariant", name: "Netrunning trainer", group: "services", glyph: `${SQUARE} M8 9l3 3-3 3 M12.500 15H16` },
  { id: "ServicePointProstituteVariant", name: "Joytoy", group: "services", glyph: `${SQUARE} M12 16s-4-2.6-4-5.2A2.2 2.2 0 0 1 12 9.500a2.2 2.2 0 0 1 4 1.3C16 13.400 12 16 12 16z` },
  { id: "Zzz21_ServicePointGlamdocVariant", name: "Glamdoc", group: "services", glyph: `${SQUARE} M9 8l6 8 M15 8l-6 8 M8 16h2 M14 16h2` },
  { id: "ApartmentVariant", name: "Apartment", group: "homes", glyph: `${CIRCLE} M8 12.500l4-4 4 4 M9.500 11.500V16h5v-4.5` },
  { id: "Zzz05_ApartmentToPurchaseVariant", name: "Apartment for sale", group: "homes", glyph: `${CIRCLE} M8 12.500l4-4 4 4 M12 12v4 M10.500 14h3` },
  { id: "Zzz07_PlayerStashVariant", name: "Stash", group: "homes", glyph: `${CIRCLE} M8 10h8v6H8z M8 12.500h8 M11 12.500v1.5h2v-1.5` },
  { id: "VehicleVariant", name: "Vehicle", group: "homes", glyph: `${CIRCLE} M7.500 14v-2l1.500-3h6l1.500 3v2z M9.500 15.500v.5 M14.500 15.500v.5` },
  { id: "Zzz01_CarForPurchaseVariant", name: "Car for sale", group: "homes", glyph: `${CIRCLE} M7.500 14v-2l1.500-3h6l1.500 3v2z M12 9.500v4` },
  { id: "GangWatchVariant", name: "Assault in progress", group: "activities", glyph: `${TRI} M12 10v5 M12 17v.5` },
  { id: "OutpostVariant", name: "Suspected organised crime", group: "activities", glyph: `${TRI} M9.500 17l2.500-6 2.500 6` },
  { id: "HuntForPsychoVariant", name: "Cyberpsycho sighting", group: "activities", glyph: `${TRI} M10 12.500l1.500 1.500 M14 12.500l-1.500 1.500 M10 17h4` },
  { id: "HiddenStashVariant", name: "Hidden gem", group: "activities", glyph: `${TRI} M12 10l2.500 3.500L12 17l-2.500-3.500z` },
  { id: "Zzz18_RacingVariant", name: "Race", group: "activities", glyph: `${TRI} M10 17v-7h4.500l-1 2 1 2H10` },
  { id: "TarotVariant", name: "Tarot card", group: "places", glyph: "M7 4h10v16H7z M12 8l1 2.500h2.500l-2 1.800.8 2.700L12 13.500 9.700 15l.8-2.700-2-1.800H11z" },
  { id: "Zzz22_CityTourLandmark", name: "Landmark", group: "places", glyph: `${PIN} M12 7.500l.9 1.800 2 .3-1.450 1.400.35 2L12 12l-1.800 1 .35-2L9.100 9.600l2-.3z` },
  { id: "CustomPositionVariant", name: "Custom marker", group: "places", glyph: `${PIN} M12 8.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 0 0 0-3z` },
];

const byId = new Map(MARKER_TYPES.map((t) => [t.id, t]));
const groupById = new Map(MARKER_GROUPS.map((g) => [g.id, g]));

/** The type with this id, or a stand-in in Places for a name this build does not list. */
export function markerType(id: string): MarkerType {
  return byId.get(id) ?? { id, name: id, group: "places", glyph: PIN };
}

export function markerGroup(id: string): MarkerGroup {
  return groupById.get(id) ?? MARKER_GROUPS[MARKER_GROUPS.length - 1];
}

export function groupOfType(typeId: string): MarkerGroup {
  return markerGroup(markerType(typeId).group);
}
