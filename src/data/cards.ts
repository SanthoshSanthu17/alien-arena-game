export type Stat = "rank" | "height" | "weight" | "speed" | "power" | "intelligence" | "defense";
export type Element = "Plasma" | "Tide" | "Frost" | "Terra" | "Volt" | "Cosmic";
export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";

export interface Card {
  id: string;
  name: string;
  description: string;
  rank: number;
  height: number;
  weight: number;
  speed: number;
  power: number;
  intelligence: number;
  defense: number;
  rarity: Rarity;
  element: Element;
  ability: { name: string; description: string; cost: number; effect: "boost" | "guard" | "drain" };
  art: { source: "generated"; license: "original-fallback"; updatedAt: string };
}

const names = [
  "Humungousaur", "Jetray", "Big Chill", "Swampfire", "Echo Echo", "Chromastone",
  "Goop", "Brainstorm", "Alien X", "Spidermonkey", "Rath", "Way Big", "Upchuck",
  "Cannonbolt", "Diamondhead", "Heatblast", "Four Arms", "XLR8", "Ghostfreak",
  "Upgrade", "Wildmutt", "Stinkfly", "Ripjaws", "Grey Matter", "Ben Tennyson",
  "Gwen Tennyson", "Kevin Levin", "Max Tennyson", "Julie Yamamoto", "Azmuth",
  "Albedo", "Vilgax", "Charmcaster", "Aggregor", "Paradox", "Lodestar", "Nanomech",
  "Gravattack", "Feedback", "Clockwork", "Wildvine", "Blitzwolfer", "Frankenstrike",
  "Snare-Oh", "Eye Guy", "Rook Blonko", "Darkstar", "Dr. Animo", "Hex", "AmpFibian",
  "Khyber", "Malware",
];
const elements: Element[] = ["Plasma", "Tide", "Frost", "Terra", "Volt", "Cosmic"];
const rarityByRank: Rarity[] = ["Common", "Rare", "Epic", "Legendary"];
const descriptions = [
  "A formidable force from beyond the stars.",
  "A quick-thinking hero with an unusual edge.",
  "An unpredictable contender built for the arena.",
  "A master of elemental energy and timing.",
];
const abilities = [
  { name: "Overcharge", description: "+12 to your chosen comparison.", cost: 2, effect: "boost" as const },
  { name: "Phase Guard", description: "Reduce incoming damage by 6.", cost: 2, effect: "guard" as const },
  { name: "Energy Siphon", description: "Drain 1 energy from your rival.", cost: 3, effect: "drain" as const },
];

export const cards: Card[] = names.map((name, index) => {
  const rank = index + 1;
  const seed = rank * 37;
  return {
    id: `roster-${String(rank).padStart(2, "0")}`,
    name,
    description: descriptions[index % descriptions.length],
    rank,
    height: 35 + (seed * 7) % 66,
    weight: 30 + (seed * 11) % 71,
    speed: 30 + (seed * 13) % 71,
    power: 30 + (seed * 17) % 71,
    intelligence: 30 + (seed * 19) % 71,
    defense: 30 + (seed * 23) % 71,
    rarity: rarityByRank[Math.min(3, Math.floor((rank - 1) / 13))],
    element: elements[(rank - 1) % elements.length],
    ability: abilities[(rank - 1) % abilities.length],
    art: { source: "generated", license: "original-fallback", updatedAt: "2026-12-08" },
  };
});

export const stats: Stat[] = ["rank", "height", "weight", "speed", "power", "intelligence", "defense"];
export const statLabels: Record<Stat, string> = {
  rank: "Rank", height: "Height", weight: "Weight", speed: "Speed",
  power: "Power", intelligence: "Intelligence", defense: "Defense",
};

export function validateCatalog(catalog: Card[] = cards): string[] {
  const errors: string[] = [];
  if (catalog.length !== 52) errors.push(`Expected 52 cards, got ${catalog.length}.`);
  if (new Set(catalog.map((card) => card.id)).size !== catalog.length) errors.push("Card IDs must be unique.");
  if (new Set(catalog.map((card) => card.name)).size !== catalog.length) errors.push("Card names must be unique.");
  if (new Set(catalog.map((card) => card.rank)).size !== catalog.length) errors.push("Card ranks must be unique.");
  for (const card of catalog) {
    if (!card.id || !card.name || !card.description || !card.ability.name) errors.push(`Missing required data for ${card.name || card.id}.`);
    if (card.rank < 1 || card.rank > 52) errors.push(`Invalid rank on ${card.name}.`);
    for (const stat of ["height", "weight", "speed", "power", "intelligence", "defense"] as const) {
      if (card[stat] < 1 || card[stat] > 100) errors.push(`Invalid ${stat} on ${card.name}.`);
    }
    if (!(["Plasma", "Tide", "Frost", "Terra", "Volt", "Cosmic"] as string[]).includes(card.element)) errors.push(`Invalid element on ${card.name}.`);
    if (card.ability.cost < 0 || card.ability.cost > 5) errors.push(`Invalid ability cost on ${card.name}.`);
  }
  return errors;
}
