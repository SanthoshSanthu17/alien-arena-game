import { formatStat, statLabels, type Stat } from "../data/cards";
import { pick } from "./commentary";

// Wording for the spoken play-by-play, written like an arena announcer: short, punchy, specific to the fighters and the stat.
// Each moment has several openers, bodies and tags that are mixed together and never repeat back to back, so two rounds
// rarely sound alike. Every number comes from the game state passed in.
const chance = (probability: number) => Math.random() < probability;
const cards = (count: number) => `${count} ${count === 1 ? "card" : "cards"}`;

// Rank is the one stat where the lower number wins, so it is spoken as "rank 12", never as a bare number.
const say = (stat: Stat, value: number) => stat === "rank" ? `rank ${value}` : formatStat(stat, value);

// How the winner beat the loser, by stat. {w} is the winner, {l} the loser.
const flavour: Record<Stat, string[]> = {
  rank: ["{w} is simply the higher ranked fighter", "{w} pulls rank on {l}", "{w} has the pedigree, and it shows"],
  height: ["{w} looms over {l}", "{w} stands tall above {l}", "{l} is cut down to size by {w}"],
  weight: ["{w} throws serious weight around", "{l} cannot move that mass. {w} bulldozes through", "{w} outweighs {l} and uses every kilo"],
  speed: ["{w} blurs right past {l}", "{l} never sees {w} coming", "{w} is gone before {l} can blink"],
  power: ["{w} hits like a freight train", "{w} overpowers {l} outright", "{l} buckles under the force of {w}"],
  intelligence: ["{w} reads {l} like an open book", "{w} outthinks {l} completely", "Pure brains from {w}. {l} walks right into it"],
  defense: ["{l} cannot crack {w}", "{w} is an immovable wall", "{w} shrugs off everything {l} throws"],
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
  const n = c.cardName;
  const lead = chance(0.55) ? `Round ${r}. ` : "";
  const base = c.yourTurn
    ? pick("turn", [
      `${lead}${n} steps into the ring. Choose your stat.`,
      `${lead}${n} is ready. Pick your weapon.`,
      `${lead}You hold the initiative. Make it count.`,
      `${lead}Your move, champion.`,
      `${lead}${n} is locked and loaded. Which stat?`,
      `${lead}The arena is waiting. Call it.`,
      `${lead}Trust your gut. Pick a stat.`,
      `${lead}${n} is hungry for a win. Your call.`,
    ])
    : pick("wait", [
      `${lead}The rival has the move. Brace yourself.`,
      `${lead}Your rival is sizing up the matchup.`,
      `${lead}Hold your ground. The rival is choosing.`,
      `${lead}The rival is studying ${n}. Here it comes.`,
      `${lead}Rival's turn. Let's see what they pick.`,
    ]);
  const extras: string[] = [];
  if (c.pot >= 2) extras.push(`${cards(c.pot)} are sitting in the pot. Someone is walking away rich.`, `The pot is stacked at ${cards(c.pot)}.`);
  if (c.yourTurn && c.yourCards <= 5) extras.push(`You are down to ${cards(c.yourCards)}. Every round matters now.`);
  if (c.yourTurn && c.theirCards <= 5) extras.push(`The rival is on ${cards(c.theirCards)}. Smell blood.`, "One strong round could end this.");
  if (c.yourCards >= c.theirCards + 8) extras.push("You are miles ahead. Do not ease off.");
  if (c.theirCards >= c.yourCards + 8) extras.push("You are behind, but one big round changes everything.");
  if (c.streak >= 2) extras.push(`${c.streak} wins in a row. You are on fire.`, `Momentum is yours. ${c.streak} straight.`);
  if (c.arena && c.health <= 30) extras.push(`Health is down to ${c.health}. One mistake could cost you.`);
  if (c.arena && c.energy >= 5) extras.push("Energy is full. An ability is ready to fire.");
  return extras.length && chance(0.4) ? `${base} ${pick("intro-extra", extras)}` : base;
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
    const value = say(c.stat, c.winnerValue);
    return pick("tie", [
      `Dead heat! Both land on ${value}. The pot grows to ${cards(c.potAfter)}.`,
      `A perfect stalemate on ${label}. Nobody blinks.`,
      `${value} each. Incredible. The next winner takes ${cards(c.potAfter + 2)}.`,
      `It's a tie! The stack climbs to ${cards(c.potAfter)}.`,
      `Neither fighter gives an inch. ${cards(c.potAfter)} on the line.`,
    ]);
  }
  const wv = say(c.stat, c.winnerValue);
  const lv = say(c.stat, c.loserValue);
  const w = c.winnerName;
  const l = c.loserName;
  const playerWon = c.outcome === "player";
  const how = pick(`how-${c.stat}`, flavour[c.stat]).replace(/\{w\}/g, w).replace(/\{l\}/g, l);
  const score = c.stat === "rank" ? `${wv} beats ${lv}` : `${wv} to ${lv}`;
  const base = playerWon
    ? pick("win", [
      `${how}. ${score}. Beautiful call!`,
      `Yes! ${how}, ${score}.`,
      `That is how it's done. ${how}. ${score}.`,
      `Round to you. ${how}, ${score}.`,
      `${how}! ${score}. The crowd roars.`,
      `Sharp pick on ${label}. ${how}. ${score}.`,
    ])
    : pick("loss", [
      `${how}. ${score}. That one stings.`,
      `Ouch. ${how}, ${score}.`,
      `The rival wins that exchange. ${how}. ${score}.`,
      `Not your round. ${how}, ${score}.`,
      `${how}. ${score}. Shake it off.`,
      `A point for the rival. ${how}, ${score}.`,
    ]);
  const parts = [base];
  if (c.arena && c.damage > 0) {
    parts.push(playerWon
      ? pick("dmg-win", [`${c.damage} damage lands.`, `That is ${c.damage} off their health.`, `${c.damage} damage dealt.`])
      : pick("dmg-loss", [`You take ${c.damage} damage.`, `${c.damage} comes off your health.`, `That costs you ${c.damage} health.`]));
    if (c.healed) parts.push(playerWon ? `You recover ${c.healed} health too.` : `They recover ${c.healed} health.`);
  }
  const extras: string[] = [];
  const gap = Math.abs(c.winnerValue - c.loserValue);
  if (c.stat !== "height" && c.stat !== "weight") {
    if (gap <= 3) extras.push("That was razor thin.", "A margin you could barely measure.", "One more point and it flips.");
    if (gap >= 40) extras.push("A total mismatch.", "Not even close.", "Absolute domination.");
  }
  if (playerWon && c.playerStreak >= 2) extras.push(`${c.playerStreak} straight. You are rolling.`, `That is ${c.playerStreak} in a row. Unstoppable.`);
  if (!playerWon && c.cpuStreak >= 3) extras.push(`The rival has taken ${c.cpuStreak} straight. Time to fight back.`, `${c.cpuStreak} losses in a row. Break the streak.`);
  if (c.potBefore > 0) extras.push(playerWon ? `And you sweep up ${cards(c.potBefore)} from the pot.` : `They also claim ${cards(c.potBefore)} from the pot.`);
  if (playerWon && c.yourCards >= c.theirCards + 8) extras.push("You are pulling clear.");
  if (!playerWon && c.theirCards >= c.yourCards + 8) extras.push("The rival is pulling clear. Stay calm.");
  if (c.arena && !playerWon && c.damage > 0 && c.yourHealth <= 30) extras.push(`Only ${c.yourHealth} health left. Danger.`);
  if (extras.length && chance(0.5)) parts.push(pick("round-extra", extras));
  else if (chance(0.25)) parts.push(`${c.yourCards} to ${c.theirCards} on the card count.`);
  return parts.join(" ");
}

export const matchEndLine = (outcome: "player" | "opponent" | "draw"): string => outcome === "player"
  ? pick("end-win", [
    "It is over! Victory is yours. What a performance!",
    "And that is the match! You are the champion of this arena!",
    "Total domination. Every card is yours. Take a bow.",
    "Flawless finish. The arena remembers your name.",
  ])
  : outcome === "draw"
    ? pick("end-draw", ["Nobody blinks. This one ends in a draw.", "An honorable stalemate. The match is a draw."])
    : pick("end-loss", [
      "That is the match. The rival takes it this time. Regroup and come back stronger.",
      "Defeat. But every champion has taken a fall. Run it back.",
      "The rival wins. Learn from it and return.",
    ]);

export const promptLine = (stat: Stat, canArm: boolean, abilityText: string): string => {
  const chose = pick("chose", ["The rival locks in", "The rival goes with", "The rival calls", "The rival picks"]);
  const tail = canArm
    ? pick("prompt-tail", [`Arm your ability to ${abilityText}, or hit reveal.`, `You can ${abilityText} before the clash. Or reveal now.`, `Fire your ability to ${abilityText}, or go straight to reveal.`])
    : pick("prompt-tail-plain", ["Hit reveal.", "Ready when you are. Reveal the clash.", "Reveal the cards."]);
  return `${chose} ${statLabels[stat]}. ${tail}`;
};

export const lowEnergyLine = (abilityName: string): string =>
  pick("energy", [`${abilityName} needs more energy.`, `Not enough energy for ${abilityName} yet.`, `Your energy is too low for ${abilityName}.`]);

export const abilityArmedLine = (abilityName: string): string =>
  pick("armed", [`${abilityName} armed.`, `${abilityName} is charged and ready.`, `${abilityName} locked in. Let's see it land.`, `Ability online. ${abilityName}.`]);

export const hintLine = (bestStat: Stat | null, bestOdds: number): string => bestStat
  ? pick("hint", [
    `Intel in. ${statLabels[bestStat]} gives you the best shot, ${bestOdds} percent.`,
    `Go with ${statLabels[bestStat]}. That is a ${bestOdds} percent chance.`,
    `The odds favor ${statLabels[bestStat]} at ${bestOdds} percent.`,
  ])
  : "Hint unlocked. Check your odds.";
