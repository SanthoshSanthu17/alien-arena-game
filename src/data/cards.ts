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
// Strongest cards get the top rarity (the border colour on the card).
const rarityByStrength: Rarity[] = ["Legendary", "Epic", "Rare", "Common"];

type AbilityEffect = "boost" | "guard" | "drain";
// What each ability effect does in Arena mode (the numbers are applied in src/game/rules.ts).
const effectRules: Record<AbilityEffect, { description: string; cost: number }> = {
  boost: { description: "+12 to your chosen comparison.", cost: 2 },
  guard: { description: "Reduce incoming damage by 6.", cost: 2 },
  drain: { description: "Drain 1 energy from your rival.", cost: 3 },
};

/*
  Stats are 1-100 and are set by hand for each character, based on who they are:
    height / weight : real size and mass (Way Big is the biggest, Grey Matter and Azmuth are tiny)
    speed           : how fast they move and react
    power           : raw strength and offensive abilities
    intelligence    : brains and cunning
    defense         : toughness, armor and ways of avoiding damage
  Edit the numbers below to rebalance a character. Order inside stats: [height, weight, speed, power, intelligence, defense]
*/
interface Profile {
  stats: [number, number, number, number, number, number];
  description: string;
  ability: [name: string, effect: AbilityEffect];
}
const profiles: Record<string, Profile> = {
  "Humungousaur": { stats: [92, 90, 38, 90, 45, 88], description: "Dinosaur-like giant who grows taller and stronger as he bulks up.", ability: ["Giant Growth", "boost"] },
  "Jetray": { stats: [52, 40, 88, 52, 46, 38], description: "Winged flyer with lightning-fast flight and neuroshock blasts.", ability: ["Wing Evade", "guard"] },
  "Big Chill": { stats: [63, 34, 64, 68, 62, 52], description: "Moth-like alien who freezes foes with icy breath and phases through walls.", ability: ["Freezing Breath", "drain"] },
  "Swampfire": { stats: [72, 60, 60, 80, 60, 74], description: "Plant-fire hybrid who throws methane flames and regrows from damage.", ability: ["Methane Burst", "boost"] },
  "Echo Echo": { stats: [25, 34, 54, 56, 58, 36], description: "Small sonic alien who multiplies himself and screams shattering sound waves.", ability: ["Sonic Scream", "boost"] },
  "Chromastone": { stats: [56, 72, 40, 70, 60, 86], description: "Crystal alien who absorbs energy and fires it back as a bright beam.", ability: ["Crystal Absorb", "guard"] },
  "Goop": { stats: [50, 58, 36, 56, 50, 70], description: "Shapeless gel creature who oozes through gaps and stretches his body.", ability: ["Gel Cushion", "guard"] },
  "Brainstorm": { stats: [38, 44, 40, 62, 90, 58], description: "Super-brained crab alien who unleashes lightning from his claws.", ability: ["Lightning Claws", "boost"] },
  "Alien X": { stats: [62, 70, 85, 100, 100, 100], description: "Cosmic being with near-limitless power, held back by his own two minds.", ability: ["Reality Warp", "boost"] },
  "Spidermonkey": { stats: [46, 42, 76, 42, 34, 34], description: "Agile climber with spider-like arms and a grabbing tail.", ability: ["Nimble Dodge", "guard"] },
  "Rath": { stats: [64, 78, 62, 86, 18, 78], description: "Tiger-like brawler with huge strength, sharp claws and a very short temper.", ability: ["Rath Rampage", "boost"] },
  "Way Big": { stats: [100, 100, 35, 95, 55, 90], description: "Gigantic cosmic alien who fires devastating cosmic rays.", ability: ["Cosmic Ray", "boost"] },
  "Upchuck": { stats: [28, 56, 30, 36, 20, 44], description: "Small glutton who eats almost anything and spits it back as goo.", ability: ["Gobble Up", "drain"] },
  "Cannonbolt": { stats: [50, 82, 78, 72, 30, 96], description: "Armored roller who curls into a ball and crashes through anything.", ability: ["Armored Roll", "guard"] },
  "Diamondhead": { stats: [64, 80, 40, 72, 55, 92], description: "Living crystal who fires diamond shards and shapes blades and shields.", ability: ["Crystal Shield", "guard"] },
  "Heatblast": { stats: [58, 45, 58, 78, 52, 55], description: "Living fireball who throws flames and flies on a jet of heat.", ability: ["Fire Burst", "boost"] },
  "Four Arms": { stats: [76, 86, 45, 92, 40, 82], description: "Four-armed powerhouse with huge strength and earth-shaking claps.", ability: ["Mighty Smash", "boost"] },
  "XLR8": { stats: [50, 38, 98, 46, 52, 36], description: "The fastest alien around: a blur on rails with lightning reflexes.", ability: ["Super Speed", "boost"] },
  "Ghostfreak": { stats: [66, 22, 78, 85, 75, 78], description: "Ghostly shape-shifter who turns intangible and possesses minds.", ability: ["Possession", "drain"] },
  "Upgrade": { stats: [52, 48, 56, 64, 85, 62], description: "Living technology who merges with machines and makes them better.", ability: ["Tech Hijack", "drain"] },
  "Wildmutt": { stats: [42, 52, 74, 50, 12, 50], description: "Blind beast who tracks by smell and attacks with wild speed.", ability: ["Wild Pounce", "boost"] },
  "Stinkfly": { stats: [56, 42, 66, 40, 42, 36], description: "Winged bug who flies and fires sticky, stinking slime.", ability: ["Sticky Slime", "drain"] },
  "Ripjaws": { stats: [58, 56, 66, 64, 44, 64], description: "Fishlike hunter, fast and strong in water, with a crushing bite.", ability: ["Crushing Bite", "boost"] },
  "Grey Matter": { stats: [2, 1, 62, 14, 94, 10], description: "Tiny genius with a brilliant mind and great agility.", ability: ["Quick Wits", "guard"] },
  "Ben Tennyson": { stats: [45, 40, 58, 58, 66, 50], description: "Hero of the Omnitrix: clever, brave and endlessly adaptable.", ability: ["Omnitrix Surge", "boost"] },
  "Gwen Tennyson": { stats: [43, 34, 54, 64, 82, 44], description: "Sharp-minded magic user who casts spells and mana shields.", ability: ["Mana Shield", "guard"] },
  "Kevin Levin": { stats: [47, 46, 56, 62, 60, 66], description: "Absorbs any material and turns it into armor and weapons.", ability: ["Absorb Power", "drain"] },
  "Max Tennyson": { stats: [50, 52, 36, 44, 78, 48], description: "Veteran Plumber, tough and wise, with decades of experience.", ability: ["Plumber Grit", "guard"] },
  "Julie Yamamoto": { stats: [40, 30, 40, 30, 50, 24], description: "Ben's quick, athletic friend with real courage.", ability: ["Quick Dodge", "guard"] },
  "Azmuth": { stats: [3, 2, 12, 28, 100, 14], description: "Galvan creator of the Omnitrix and one of the smartest beings alive.", ability: ["Master Engineer", "drain"] },
  "Albedo": { stats: [46, 40, 56, 52, 90, 48], description: "Brilliant Galvan rival who stole a copy of the Omnitrix.", ability: ["Stolen Tech", "drain"] },
  "Vilgax": { stats: [80, 85, 65, 94, 92, 92], description: "Conqueror with huge strength, tough armor and endless ambition.", ability: ["Conqueror's Might", "boost"] },
  "Charmcaster": { stats: [42, 30, 50, 72, 78, 40], description: "Sorceress who hurls magical energy and casts powerful spells.", ability: ["Spell Drain", "drain"] },
  "Aggregor": { stats: [72, 78, 78, 92, 88, 88], description: "Absorbs the power of others, making him one of the deadliest foes.", ability: ["Power Siphon", "drain"] },
  "Paradox": { stats: [52, 42, 70, 82, 100, 82], description: "Time-travelling wizard who knows more than anyone else.", ability: ["Time Loop", "guard"] },
  "Lodestar": { stats: [58, 64, 52, 72, 58, 72], description: "Magnetic alien who controls metal and pulls enemies close.", ability: ["Magnetic Pull", "drain"] },
  "Nanomech": { stats: [4, 2, 70, 28, 62, 24], description: "Microscopic, quick alien who slips into tiny spaces and machines.", ability: ["Shrink Dodge", "guard"] },
  "Gravattack": { stats: [60, 84, 40, 82, 55, 86], description: "Rock alien who controls gravity and bends it to crush foes.", ability: ["Gravity Crush", "boost"] },
  "Feedback": { stats: [36, 30, 62, 66, 70, 48], description: "Absorbs electricity and redirects it through his antennae.", ability: ["Energy Siphon", "drain"] },
  "Clockwork": { stats: [56, 40, 85, 86, 98, 80], description: "Time-controlling alien who bends moments to his will.", ability: ["Time Stall", "drain"] },
  "Wildvine": { stats: [58, 40, 50, 60, 46, 56], description: "Plant alien who stretches his vines and grows seeds.", ability: ["Vine Lash", "boost"] },
  "Blitzwolfer": { stats: [60, 58, 80, 62, 40, 52], description: "Werewolf-like speedster with sonic howls and sharp claws.", ability: ["Sonic Howl", "boost"] },
  "Frankenstrike": { stats: [66, 70, 42, 80, 48, 78], description: "Stitched-together powerhouse who generates and hurls lightning.", ability: ["Lightning Strike", "boost"] },
  "Snare-Oh": { stats: [58, 30, 42, 46, 52, 42], description: "Mummy-like alien who binds enemies with bandage wraps.", ability: ["Bandage Bind", "drain"] },
  "Eye Guy": { stats: [62, 46, 40, 54, 52, 44], description: "Many-eyed alien who fires a different beam from each eye.", ability: ["Eye Beams", "boost"] },
  "Rook Blonko": { stats: [54, 52, 56, 56, 72, 62], description: "Disciplined Plumber partner and a master of weapons and tech.", ability: ["Proto-Tool Barrage", "boost"] },
  "Darkstar": { stats: [68, 40, 76, 80, 72, 68], description: "Mysterious star-forged being who bends light and darkness.", ability: ["Shadow Veil", "guard"] },
  "Dr. Animo": { stats: [48, 42, 34, 36, 76, 30], description: "Mad scientist who mutates animals into monsters.", ability: ["Mutant Swarm", "drain"] },
  "Hex": { stats: [52, 36, 55, 84, 90, 60], description: "Powerful sorcerer who commands dark magic and charmed artifacts.", ability: ["Dark Magic", "drain"] },
  "AmpFibian": { stats: [52, 36, 66, 66, 56, 46], description: "Electric alien who slips through wires and shocks his enemies.", ability: ["Static Drain", "drain"] },
  "Khyber": { stats: [66, 62, 76, 76, 74, 66], description: "Cold-blooded alien hunter with deadly weapons and a dangerous beast.", ability: ["Hunter's Strike", "boost"] },
  "Malware": { stats: [76, 78, 66, 84, 80, 80], description: "Corrupted techno-organic villain who infects machines.", ability: ["Data Corruption", "drain"] },
};

// Overall strength order, strongest first. A character's position here is their Rank (1 = best, lower rank wins).
const rankOrder = [
  "Alien X", "Way Big", "Vilgax", "Aggregor", "Paradox", "Clockwork", "Ghostfreak", "Humungousaur",
  "Swampfire", "Four Arms", "Diamondhead", "Gravattack", "Hex", "Malware", "Darkstar", "Rath",
  "Frankenstrike", "Cannonbolt", "Khyber", "Heatblast", "Chromastone", "Upgrade", "Charmcaster", "Lodestar",
  "Big Chill", "Feedback", "AmpFibian", "Albedo", "Ben Tennyson", "Kevin Levin", "Gwen Tennyson", "Ripjaws",
  "Brainstorm", "XLR8", "Wildvine", "Goop", "Jetray", "Blitzwolfer", "Max Tennyson", "Rook Blonko",
  "Echo Echo", "Eye Guy", "Stinkfly", "Wildmutt", "Spidermonkey", "Snare-Oh", "Upchuck", "Julie Yamamoto",
  "Dr. Animo", "Azmuth", "Nanomech", "Grey Matter",
];

export const cards: Card[] = names.map((name, index) => {
  const profile = profiles[name];
  const rank = rankOrder.indexOf(name) + 1;
  if (!profile || rank < 1) throw new Error(`Missing stats or rank for ${name}.`);
  const [height, weight, speed, power, intelligence, defense] = profile.stats;
  const [abilityName, effect] = profile.ability;
  return {
    id: `roster-${String(index + 1).padStart(2, "0")}`, // ids follow the order of `names` so saved decks keep working
    name,
    description: profile.description,
    rank,
    height, weight, speed, power, intelligence, defense,
    rarity: rarityByStrength[Math.min(3, Math.floor((rank - 1) / 13))],
    element: elements[index % elements.length],
    ability: { name: abilityName, effect, ...effectRules[effect] },
    art: { source: "generated", license: "original-fallback", updatedAt: "2026-12-10" },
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