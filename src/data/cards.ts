export type Stat = "rank" | "height" | "weight" | "speed" | "power" | "intelligence" | "defense";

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

type AbilityEffect = "boost" | "guard" | "drain";
// What each ability effect does in Arena mode (the numbers are applied in src/game/rules.ts).
const effectRules: Record<AbilityEffect, { description: string; cost: number }> = {
  boost: { description: "+12 to your chosen stat (+12% on Height and Weight).", cost: 2 },
  guard: { description: "Reduce incoming damage by 6.", cost: 2 },
  drain: { description: "Drain 1 energy from your rival.", cost: 3 },
};

/*
  Speed, power, intelligence and defense are 1-100 and are set by hand for each character, based on who they are.
  Height and weight use real units:
    height          : in feet (e.g. 5.8 or 6.2). Way Big is the tallest, Nanomech the smallest
    weight          : in kilograms (e.g. 60 or 450). Way Big is the heaviest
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
  "Humungousaur": { stats: [10.5, 900, 38, 90, 45, 88], description: "Dinosaur-like giant who grows taller and stronger as he bulks up.", ability: ["Giant Growth", "boost"] },
  "Jetray": { stats: [6.0, 52, 88, 52, 46, 38], description: "Winged flyer with lightning-fast flight and neuroshock blasts.", ability: ["Wing Evade", "guard"] },
  "Big Chill": { stats: [6.5, 70, 64, 68, 62, 52], description: "Moth-like alien who freezes foes with icy breath and phases through walls.", ability: ["Freezing Breath", "drain"] },
  "Swampfire": { stats: [6.8, 130, 60, 80, 60, 74], description: "Plant-fire hybrid who throws methane flames and regrows from damage.", ability: ["Methane Burst", "boost"] },
  "Echo Echo": { stats: [4.3, 40, 54, 56, 58, 36], description: "Small sonic alien who multiplies himself and screams shattering sound waves.", ability: ["Sonic Scream", "boost"] },
  "Chromastone": { stats: [6.5, 300, 40, 70, 60, 86], description: "Crystal alien who absorbs energy and fires it back as a bright beam.", ability: ["Crystal Absorb", "guard"] },
  "Goop": { stats: [5.5, 90, 36, 56, 50, 70], description: "Shapeless gel creature who oozes through gaps and stretches his body.", ability: ["Gel Cushion", "guard"] },
  "Brainstorm": { stats: [4.5, 55, 40, 62, 90, 58], description: "Super-brained crab alien who unleashes lightning from his claws.", ability: ["Lightning Claws", "boost"] },
  "Alien X": { stats: [8.5, 700, 85, 100, 100, 100], description: "Cosmic being with near-limitless power, held back by his own two minds.", ability: ["Reality Warp", "boost"] },
  "Spidermonkey": { stats: [5.0, 45, 76, 42, 34, 34], description: "Agile climber with spider-like arms and a grabbing tail.", ability: ["Nimble Dodge", "guard"] },
  "Rath": { stats: [7.0, 250, 62, 86, 18, 78], description: "Tiger-like brawler with huge strength, sharp claws and a very short temper.", ability: ["Rath Rampage", "boost"] },
  "Way Big": { stats: [60.0, 40000, 35, 95, 55, 90], description: "Gigantic cosmic alien who fires devastating cosmic rays.", ability: ["Cosmic Ray", "boost"] },
  "Upchuck": { stats: [4.0, 80, 30, 36, 20, 44], description: "Small glutton who eats almost anything and spits it back as goo.", ability: ["Gobble Up", "drain"] },
  "Cannonbolt": { stats: [6.5, 320, 78, 72, 30, 96], description: "Armored roller who curls into a ball and crashes through anything.", ability: ["Armored Roll", "guard"] },
  "Diamondhead": { stats: [6.8, 400, 40, 72, 55, 92], description: "Living crystal who fires diamond shards and shapes blades and shields.", ability: ["Crystal Shield", "guard"] },
  "Heatblast": { stats: [6.0, 85, 58, 78, 52, 55], description: "Living fireball who throws flames and flies on a jet of heat.", ability: ["Fire Burst", "boost"] },
  "Four Arms": { stats: [8.5, 450, 45, 92, 40, 82], description: "Four-armed powerhouse with huge strength and earth-shaking claps.", ability: ["Mighty Smash", "boost"] },
  "XLR8": { stats: [6.5, 70, 98, 46, 52, 36], description: "The fastest alien around: a blur on rails with lightning reflexes.", ability: ["Super Speed", "boost"] },
  "Ghostfreak": { stats: [6.5, 60, 78, 85, 75, 78], description: "Ghostly shape-shifter who turns intangible and possesses minds.", ability: ["Possession", "drain"] },
  "Upgrade": { stats: [5.5, 70, 56, 64, 85, 62], description: "Living technology who merges with machines and makes them better.", ability: ["Tech Hijack", "drain"] },
  "Wildmutt": { stats: [6.0, 130, 74, 50, 12, 50], description: "Blind beast who tracks by smell and attacks with wild speed.", ability: ["Wild Pounce", "boost"] },
  "Stinkfly": { stats: [6.0, 50, 66, 40, 42, 36], description: "Winged bug who flies and fires sticky, stinking slime.", ability: ["Sticky Slime", "drain"] },
  "Ripjaws": { stats: [6.5, 180, 66, 64, 44, 64], description: "Fishlike hunter, fast and strong in water, with a crushing bite.", ability: ["Crushing Bite", "boost"] },
  "Grey Matter": { stats: [0.4, 0.5, 62, 14, 94, 10], description: "Tiny genius with a brilliant mind and great agility.", ability: ["Quick Wits", "guard"] },
  "Ben Tennyson": { stats: [5.6, 60, 58, 58, 66, 50], description: "Hero of the Omnitrix: clever, brave and endlessly adaptable.", ability: ["Omnitrix Surge", "boost"] },
  "Gwen Tennyson": { stats: [5.4, 52, 54, 64, 82, 44], description: "Sharp-minded magic user who casts spells and mana shields.", ability: ["Mana Shield", "guard"] },
  "Kevin Levin": { stats: [5.9, 72, 56, 62, 60, 66], description: "Absorbs any material and turns it into armor and weapons.", ability: ["Absorb Power", "drain"] },
  "Max Tennyson": { stats: [5.9, 82, 36, 44, 78, 48], description: "Veteran Plumber, tough and wise, with decades of experience.", ability: ["Plumber Grit", "guard"] },
  "Julie Yamamoto": { stats: [5.3, 50, 40, 30, 50, 24], description: "Ben's quick, athletic friend with real courage.", ability: ["Quick Dodge", "guard"] },
  "Azmuth": { stats: [0.5, 0.6, 12, 28, 100, 14], description: "Galvan creator of the Omnitrix and one of the smartest beings alive.", ability: ["Master Engineer", "drain"] },
  "Albedo": { stats: [5.7, 62, 56, 52, 90, 48], description: "Brilliant Galvan rival who stole a copy of the Omnitrix.", ability: ["Stolen Tech", "drain"] },
  "Vilgax": { stats: [7.5, 450, 65, 94, 92, 92], description: "Conqueror with huge strength, tough armor and endless ambition.", ability: ["Conqueror's Might", "boost"] },
  "Charmcaster": { stats: [5.6, 54, 50, 72, 78, 40], description: "Sorceress who hurls magical energy and casts powerful spells.", ability: ["Spell Drain", "drain"] },
  "Aggregor": { stats: [8.0, 500, 78, 92, 88, 88], description: "Absorbs the power of others, making him one of the deadliest foes.", ability: ["Power Siphon", "drain"] },
  "Paradox": { stats: [6.0, 78, 70, 82, 100, 82], description: "Time-travelling wizard who knows more than anyone else.", ability: ["Time Loop", "guard"] },
  "Lodestar": { stats: [6.5, 200, 52, 72, 58, 72], description: "Magnetic alien who controls metal and pulls enemies close.", ability: ["Magnetic Pull", "drain"] },
  "Nanomech": { stats: [0.1, 0.1, 70, 28, 62, 24], description: "Microscopic, quick alien who slips into tiny spaces and machines.", ability: ["Shrink Dodge", "guard"] },
  "Gravattack": { stats: [7.0, 600, 40, 82, 55, 86], description: "Rock alien who controls gravity and bends it to crush foes.", ability: ["Gravity Crush", "boost"] },
  "Feedback": { stats: [5.5, 60, 62, 66, 70, 48], description: "Absorbs electricity and redirects it through his antennae.", ability: ["Energy Siphon", "drain"] },
  "Clockwork": { stats: [6.5, 90, 85, 86, 98, 80], description: "Time-controlling alien who bends moments to his will.", ability: ["Time Stall", "drain"] },
  "Wildvine": { stats: [6.5, 70, 50, 60, 46, 56], description: "Plant alien who stretches his vines and grows seeds.", ability: ["Vine Lash", "boost"] },
  "Blitzwolfer": { stats: [6.5, 110, 80, 62, 40, 52], description: "Werewolf-like speedster with sonic howls and sharp claws.", ability: ["Sonic Howl", "boost"] },
  "Frankenstrike": { stats: [8.0, 300, 42, 80, 48, 78], description: "Stitched-together powerhouse who generates and hurls lightning.", ability: ["Lightning Strike", "boost"] },
  "Snare-Oh": { stats: [7.0, 85, 42, 46, 52, 42], description: "Mummy-like alien who binds enemies with bandage wraps.", ability: ["Bandage Bind", "drain"] },
  "Eye Guy": { stats: [6.0, 100, 40, 54, 52, 44], description: "Many-eyed alien who fires a different beam from each eye.", ability: ["Eye Beams", "boost"] },
  "Rook Blonko": { stats: [6.2, 105, 56, 56, 72, 62], description: "Disciplined Plumber partner and a master of weapons and tech.", ability: ["Proto-Tool Barrage", "boost"] },
  "Darkstar": { stats: [7.0, 100, 76, 80, 72, 68], description: "Mysterious star-forged being who bends light and darkness.", ability: ["Shadow Veil", "guard"] },
  "Dr. Animo": { stats: [5.7, 75, 34, 36, 76, 30], description: "Mad scientist who mutates animals into monsters.", ability: ["Mutant Swarm", "drain"] },
  "Hex": { stats: [6.0, 68, 55, 84, 90, 60], description: "Powerful sorcerer who commands dark magic and charmed artifacts.", ability: ["Dark Magic", "drain"] },
  "AmpFibian": { stats: [6.2, 65, 66, 66, 56, 46], description: "Electric alien who slips through wires and shocks his enemies.", ability: ["Static Drain", "drain"] },
  "Khyber": { stats: [7.0, 130, 76, 76, 74, 66], description: "Cold-blooded alien hunter with deadly weapons and a dangerous beast.", ability: ["Hunter's Strike", "boost"] },
  "Malware": { stats: [7.0, 220, 66, 84, 80, 80], description: "Corrupted techno-organic villain who infects machines.", ability: ["Data Corruption", "drain"] },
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
    ability: { name: abilityName, effect, ...effectRules[effect] },
    art: { source: "generated", license: "original-fallback", updatedAt: "2026-12-10" },
  };
});

export const stats: Stat[] = ["rank", "height", "weight", "speed", "power", "intelligence", "defense"];
export const statLabels: Record<Stat, string> = {
  rank: "Rank", height: "Height", weight: "Weight", speed: "Speed",
  power: "Power", intelligence: "Intelligence", defense: "Defense",
};

// Shows a stat value with its unit: height in feet, weight in kg, everything else as a plain number.
export function formatStat(stat: Stat, value: number): string {
  if (stat === "height") return `${value.toFixed(1)} ft`;
  if (stat === "weight") return `${Number(value.toFixed(1)).toLocaleString("en-US")} kg`;
  return String(value);
}

export function validateCatalog(catalog: Card[] = cards): string[] {
  const errors: string[] = [];
  if (catalog.length !== 52) errors.push(`Expected 52 cards, got ${catalog.length}.`);
  if (new Set(catalog.map((card) => card.id)).size !== catalog.length) errors.push("Card IDs must be unique.");
  if (new Set(catalog.map((card) => card.name)).size !== catalog.length) errors.push("Card names must be unique.");
  if (new Set(catalog.map((card) => card.rank)).size !== catalog.length) errors.push("Card ranks must be unique.");
  for (const card of catalog) {
    if (!card.id || !card.name || !card.description || !card.ability.name) errors.push(`Missing required data for ${card.name || card.id}.`);
    if (card.rank < 1 || card.rank > 52) errors.push(`Invalid rank on ${card.name}.`);
    for (const stat of ["speed", "power", "intelligence", "defense"] as const) {
      if (card[stat] < 1 || card[stat] > 100) errors.push(`Invalid ${stat} on ${card.name}.`);
    }
    if (!(card.height > 0)) errors.push(`Invalid height (feet) on ${card.name}.`);
    if (!(card.weight > 0)) errors.push(`Invalid weight (kg) on ${card.name}.`);
    if (card.ability.cost < 0 || card.ability.cost > 5) errors.push(`Invalid ability cost on ${card.name}.`);
  }
  return errors;
}