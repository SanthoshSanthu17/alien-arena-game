import { cards, type Card } from "../data/cards";
import type { Difficulty } from "./rules";

export type PlayerLevel = 1 | 2 | 3 | 4 | 5;

export interface LevelTier {
  level: PlayerLevel;
  name: string;
  badgeLabel: string;
  color: string;
  glow: string;
  minXp: number;
  nextXp: number | null;
  unlockedCards: number;
  difficulty: Difficulty;
  difficultyLabel: string;
  cpuBestShare: number;
  startingEnergy: number;
  guardUnlocked: boolean;
  boostUnlocked: boolean;
  scanUnlocked: boolean;
  masterControlUnlocked: boolean;
  powerTitle: string;
  summary: string;
}

export const LEVEL_TIERS: LevelTier[] = [
  {
    level: 1,
    name: "Agent",
    badgeLabel: "YELLOW BADGE",
    color: "#EAB308",
    glow: "rgba(234, 179, 8, 0.36)",
    minXp: 0,
    nextXp: 250,
    unlockedCards: 40,
    difficulty: "easy",
    difficultyLabel: "Easy",
    cpuBestShare: 0.2,
    startingEnergy: 3,
    guardUnlocked: false,
    boostUnlocked: false,
    scanUnlocked: false,
    masterControlUnlocked: false,
    powerTitle: "Pure Stat Duels",
    summary: "40 cards unlocked · Easy AI (20% best cards) · Abilities locked, energy buys Hints",
  },
  {
    level: 2,
    name: "Veteran",
    badgeLabel: "GREEN BADGE",
    color: "#22C55E",
    glow: "rgba(34, 197, 94, 0.36)",
    minXp: 250,
    nextXp: 600,
    unlockedCards: 43,
    difficulty: "medium",
    difficultyLabel: "Medium",
    cpuBestShare: 0.4,
    startingEnergy: 3,
    guardUnlocked: true,
    boostUnlocked: false,
    scanUnlocked: false,
    masterControlUnlocked: false,
    powerTitle: "Damage Guard (-5)",
    summary: "43 cards unlocked · Medium AI (40% best cards) · Guard power active",
  },
  {
    level: 3,
    name: "Hero",
    badgeLabel: "BRONZE BADGE",
    color: "#CD7F32",
    glow: "rgba(205, 127, 50, 0.38)",
    minXp: 600,
    nextXp: 1050,
    unlockedCards: 46,
    difficulty: "hard",
    difficultyLabel: "Hard",
    cpuBestShare: 0.6,
    startingEnergy: 3,
    guardUnlocked: true,
    boostUnlocked: true,
    scanUnlocked: false,
    masterControlUnlocked: false,
    powerTitle: "+12 / +12% Stat Boost",
    summary: "46 cards unlocked · Hard AI (60% best cards) · Boost & Guard active",
  },
  {
    level: 4,
    name: "Champion",
    badgeLabel: "SILVER BADGE",
    color: "#CBD5E1",
    glow: "rgba(203, 213, 225, 0.36)",
    minXp: 1050,
    nextXp: 1600,
    unlockedCards: 49,
    difficulty: "extreme",
    difficultyLabel: "Extreme",
    cpuBestShare: 0.8,
    startingEnergy: 4,
    guardUnlocked: true,
    boostUnlocked: true,
    scanUnlocked: true,
    masterControlUnlocked: false,
    powerTitle: "4 Energy & Omnitrix Scan",
    summary: "49 cards unlocked · Extreme AI (80% best cards) · Peek 1 CPU card/match",
  },
  {
    level: 5,
    name: "Galactic Master",
    badgeLabel: "GOLD BADGE",
    color: "#F59E0B",
    glow: "rgba(245, 158, 11, 0.42)",
    minXp: 1600,
    nextXp: null,
    unlockedCards: 52,
    difficulty: "impossible",
    difficultyLabel: "Impossible",
    cpuBestShare: 0.9,
    startingEnergy: 5,
    guardUnlocked: true,
    boostUnlocked: true,
    scanUnlocked: true,
    masterControlUnlocked: true,
    powerTitle: "Master Control (Pick 3)",
    summary: "All 52 cards unlocked · Impossible AI (90% best) · Draft 3 cards · Start with full 5 energy",
  },
];

export function clampLevel(level: number): PlayerLevel {
  if (level <= 1) return 1;
  if (level >= 5) return 5;
  return Math.floor(level) as PlayerLevel;
}

export function getLevelFromXp(xp: number): PlayerLevel {
  for (let i = LEVEL_TIERS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_TIERS[i].minXp) return LEVEL_TIERS[i].level;
  }
  return 1;
}

export function getTier(level: number): LevelTier {
  return LEVEL_TIERS[clampLevel(level) - 1];
}

export function getXpProgress(xp: number): {
  current: number;
  target: number;
  percent: number;
  isMax: boolean;
} {
  const level = getLevelFromXp(xp);
  const tier = getTier(level);
  if (tier.nextXp === null) {
    return { current: xp, target: tier.minXp, percent: 100, isMax: true };
  }
  const span = tier.nextXp - tier.minXp;
  const gained = Math.max(0, xp - tier.minXp);
  return {
    current: gained,
    target: span,
    percent: Math.min(100, Math.round((gained / span) * 100)),
    isMax: false,
  };
}

// Ranks 13-52 (40 cards) unlock at Level 1; each level unlocks 3 stronger cards.
export function getCardUnlockLevel(rank: number): PlayerLevel {
  if (rank >= 13) return 1;
  if (rank >= 10) return 2;
  if (rank >= 7) return 3;
  if (rank >= 4) return 4;
  return 5;
}

export function isCardUnlocked(card: Card, level: number): boolean {
  return getCardUnlockLevel(card.rank) <= clampLevel(level);
}

export function getUnlockedCards(level: number): Card[] {
  return cards.filter((card) => isCardUnlocked(card, level));
}

export function getNewlyUnlockedCards(level: number): Card[] {
  const target = clampLevel(level);
  if (target === 1) return [];
  return cards
    .filter((card) => getCardUnlockLevel(card.rank) === target)
    .sort((a, b) => a.rank - b.rank);
}

export function getDifficultyForLevel(level: number): Difficulty {
  return getTier(level).difficulty;
}
