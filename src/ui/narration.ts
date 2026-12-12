import { formatStat, statLabels, type Stat } from "../data/cards";
import { pick } from "./commentary";

// Wording for the spoken play-by-play. Every group has several lines, and each line may get one extra remark, so two rounds
// rarely sound the same. All numbers come from the game state passed in, never from memory.
const chance = (probability: number) => Math.random() < probability;
const cards = (count: number) => `${count} ${count === 1 ? "card" : "cards"}`;

const verbs: Record<Stat, string> = {
  rank: "outranks", height: "towers over", weight: "outweighs", speed: "outruns",
  power: "overpowers", intelligence: "outsmarts", defense: "outlasts",
};

export interface IntroContext {
  round: number;
  yourTurn: boolean;
  cardName: string;
  yourCards: number;
  theirCards: number;
  pot: number;
  arena: boolean;
  health: number;
  energy: number;
  streak: number;
}

// Spoken when a round starts. `round` is the same number the round header shows.
export function introLine(c: IntroContext): string {
  const r = c.round;
  const base = c.yourTurn
    ? pick("turn", [
      `Round ${r}. Your turn. Pick a stat.`,
      `Round ${r}. You're up with ${c.cardName}. Choose a stat.`,
      `Round ${r}. ${c.cardName} is ready. Your move.`,
      `Round ${r}. Pick your best stat.`,
      `Round ${r}. Your call.`,
      `Round ${r}. Time to strike. Choose a stat.`,
      `Round ${r}. ${c.cardName} is on deck. Make it count.`,
      `Round ${r}. The floor is yours.`,
    ])
    : pick("wait", [
      `Round ${r}. The opponent is choosing.`,
      `Round ${r}. Opponent is thinking.`,
      `Round ${r}. The computer is picking a stat.`,
      `Round ${r}. Hold tight. The computer is deciding.`,
      `Round ${r}. The computer has the move.`,
    ]);
  const extras: string[] = [];
  if (c.pot >= 2) extras.push(`The pot is holding ${cards(c.pot)}.`);
  if (c.yourTurn && c.yourCards <= 5) extras.push(`Only ${cards(c.yourCards)} left. Make it count.`);
  if (c.yourTurn && c.theirCards <= 5) extras.push(`The computer is down to ${cards(c.theirCards)}. Finish it.`);
  if (c.yourCards >= c.theirCards + 8) extras.push("You're well ahead.");
  if (c.theirCards >= c.yourCards + 8) extras.push("You're behind. Time for a comeback.");
  if (c.streak >= 2) extras.push(`You're on a ${c.streak} round win streak.`);
  if (c.arena && c.health <= 30) extras.push(`Your health is ${c.health}. Careful.`);
  if (c.arena && c.energy >= 5) extras.push("Your energy is full.");
  return extras.length && chance(0.45) ? `${base} ${pick("intro-extra", extras)}` : base;
}

export interface RoundContext {
  stat: Stat;
  outcome: "player" | "opponent" | "tie";
  winnerName: string;
  loserName: string;
  winnerValue: number;
  loserValue: number;
  arena: boolean;
  damage: number;
  healed: number;
  potBefore: number;
  potAfter: number;
  yourCards: number;
  theirCards: number;
  playerStreak: number;
  cpuStreak: number;
  yourHealth: number;
}

// Spoken after a round is revealed (the match-ending round gets its own line instead).
export function roundLine(c: RoundContext): string {
  const label = statLabels[c.stat];
  if (c.outcome === "tie") {
    const value = formatStat(c.stat, c.winnerValue);
    return pick("tie", [
      "Tie! The pot grows.",
      `A tie on ${label}. Both cards go to the pot.`,
      `Dead even at ${value}. The pot now holds ${cards(c.potAfter)}.`,
      `Neither side blinks. ${cards(c.potAfter)} in the pot.`,
      `Locked at ${value}. Whoever wins next takes ${cards(c.potAfter + 2)}.`,
    ]);
  }
  const wv = formatStat(c.stat, c.winnerValue);
  const lv = formatStat(c.stat, c.loserValue);
  const w = c.winnerName;
  const l = c.loserName;
  const verb = verbs[c.stat];
  const playerWon = c.outcome === "player";
  const base = playerWon
    ? pick("win", [
      `You win this round! ${wv} beats ${lv}.`,
      `Round won! ${w} ${verb} ${l}, ${wv} to ${lv}.`,
      `${w} takes it. ${label}, ${wv} to ${lv}.`,
      `Smart pick. ${wv} against ${lv}.`,
      `That one's yours. ${label} goes ${wv} to ${lv}.`,
      `You take this round with ${w}. ${wv} to ${lv}.`,
      `${w} ${verb} ${l}. ${wv} to ${lv}.`,
    ])
    : pick("loss", [
      `The computer takes this round. ${wv} beats ${lv}.`,
      `${w} ${verb} ${l}. ${wv} to ${lv}.`,
      `Ouch. ${label}, ${wv} to ${lv}, computer's favor.`,
      `The computer wins this one, ${wv} to ${lv}.`,
      `Not this time. ${w} wins on ${label}.`,
      `${l} falls short. ${wv} to ${lv}.`,
      `The computer edges you out, ${wv} to ${lv}.`,
    ]);
  const parts = [base];
  if (c.arena) {
    parts.push(`${c.damage} damage dealt${c.healed ? `, and ${playerWon ? "you recover" : "it recovers"} ${c.healed} health` : ""}.`);
  }
  const extras: string[] = [];
  const gap = Math.abs(c.winnerValue - c.loserValue);
  if (c.stat !== "height" && c.stat !== "weight") {
    if (gap <= 3) extras.push("That was close.", "Razor thin margin.");
    if (gap >= 40) extras.push("Not even close.", "A crushing result.");
  }
  if (playerWon && c.playerStreak >= 2) extras.push(`That's ${c.playerStreak} in a row.`, `${c.playerStreak} straight wins. You're rolling.`);
  if (!playerWon && c.cpuStreak >= 3) extras.push(`The computer has won ${c.cpuStreak} straight. Turn it around.`);
  if (c.potBefore > 0) extras.push(`${cards(c.potBefore)} from the pot come along too.`);
  if (playerWon && c.yourCards >= c.theirCards + 8) extras.push("You're pulling away.");
  if (!playerWon && c.theirCards >= c.yourCards + 8) extras.push("The computer is pulling away.");
  extras.push(`It's ${c.yourCards} to ${c.theirCards} in cards.`);
  if (c.arena && !playerWon && c.damage > 0 && c.yourHealth <= 30) extras.push("Careful, you're running low on health.");
  if (chance(0.55)) parts.push(pick("round-extra", extras));
  return parts.join(" ");
}

export const matchEndLine = (outcome: "player" | "opponent" | "draw"): string => outcome === "player"
  ? pick("end-win", ["Victory! You win the match.", "That's the match. You win!", "Total domination. Victory is yours.", "You did it. Match won."])
  : outcome === "draw"
    ? pick("end-draw", ["The match ends in a draw.", "Nobody wins this one. It's a draw."])
    : pick("end-loss", ["Defeat. The computer wins the match.", "The computer takes the match. Regroup and come back.", "That's the match. The computer wins this time."]);

export const promptLine = (stat: Stat, canArm: boolean, abilityText: string): string => {
  const chose = pick("chose", ["The opponent chose", "The opponent picked", "The computer went with", "The computer called"]);
  const tail = canArm
    ? pick("prompt-tail", [`Activate your ability to ${abilityText}, or hit reveal.`, `You can ${abilityText} with your ability. Or just hit reveal.`, `Arm your ability to ${abilityText}, or reveal now.`])
    : pick("prompt-tail-plain", ["Hit reveal.", "Ready when you are. Hit reveal.", "Press reveal to see the clash."]);
  return `${chose} ${statLabels[stat]}. ${tail}`;
};

export const lowEnergyLine = (abilityName: string): string =>
  pick("energy", [`Not enough energy for ${abilityName}.`, `${abilityName} needs more energy.`, `Your energy is too low for ${abilityName}.`]);

export const abilityArmedLine = (abilityName: string): string =>
  pick("armed", [`${abilityName} armed.`, `${abilityName} is locked in.`, `Ability armed. ${abilityName} is ready.`, `${abilityName} charged.`]);

export const hintLine = (bestStat: Stat | null, bestOdds: number): string => bestStat
  ? pick("hint", [
    `Hint unlocked. Your best chance is ${statLabels[bestStat]}, ${bestOdds} percent.`,
    `Hint bought. ${statLabels[bestStat]} gives you ${bestOdds} percent.`,
    `Odds are in. Go with ${statLabels[bestStat]} for ${bestOdds} percent.`,
  ])
  : "Hint unlocked. Check your odds.";
