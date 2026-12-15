import { cards, formatStat, statLabels, stats, type Card, type Stat } from "../data/cards";
import { getTier, getUnlockedCards, type PlayerLevel } from "./progression";

export type Mode = "classic" | "arena";
export type Difficulty = "easy" | "medium" | "hard" | "extreme" | "impossible";
export interface CardInstance { instanceId: string; cardId: string }
export interface PlayerState {
  id: "player" | "opponent";
  name: string;
  deck: CardInstance[];
  health: number;
  energy: number;
}
export interface GameState {
  id: string;
  startedAt: number;
  mode: Mode;
  difficulty: Difficulty;
  playerLevel?: PlayerLevel;
  round: number;
  currentPlayer: "player" | "opponent";
  players: [PlayerState, PlayerState];
  pot: CardInstance[];
  status: "playing" | "finished";
  winner: "player" | "opponent" | "draw" | null;
  log: string[];
  rngState: number;
  // Arena hints: the round number in which each side last bought a hint (older saves do not have this).
  hintRound?: { player?: number; opponent?: number };
  // Level 4+ Omnitrix Scan: once per match, reveals opponent's active card for one round.
  scanUsed?: boolean;
  scannedRound?: number;
}
export interface RoundResult {
  state: GameState;
  winner: "player" | "opponent" | "tie";
  playerValue: number;
  opponentValue: number;
  damage: number;
  message: string;
}

const byId = new Map(cards.map((card) => [card.id, card]));
export function getCard(cardId: string): Card {
  const card = byId.get(cardId);
  if (!card) throw new Error(`Unknown card: ${cardId}`);
  return card;
}
export function nextRandom(state: number): [number, number] {
  const next = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return [next / 4294967296, next];
}
export function shuffled<T>(values: T[], seed: number): [T[], number] {
  const result = [...values];
  let rngState = seed >>> 0;
  for (let i = result.length - 1; i > 0; i--) {
    const [random, next] = nextRandom(rngState);
    rngState = next;
    const j = Math.floor(random * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return [result, rngState];
}
function makeInstances(cardIds: string[], prefix: string): CardInstance[] {
  return cardIds.map((cardId, index) => ({ instanceId: `${prefix}-${index}-${cardId}`, cardId }));
}
// Mixes the seed so two games started close together never deal the same cards.
function scramble(seed: number): number {
  let x = (seed >>> 0) ^ Math.floor(seed / 2 ** 32);
  x = Math.imul(x ^ (x >>> 16), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);
  return (x ^ (x >>> 16)) >>> 0;
}

function levelFromDifficulty(difficulty: Difficulty): PlayerLevel {
  switch (difficulty) {
    case "easy": return 1;
    case "medium": return 2;
    case "hard": return 3;
    case "extreme": return 4;
    case "impossible": return 5;
  }
}

// The CPU's share of the best cards comes from the level table in progression.ts (single source of truth).
const cpuBestShare = (difficulty: Difficulty) => getTier(levelFromDifficulty(difficulty)).cpuBestShare;

function dealArena(
  pool: Card[],
  difficulty: Difficulty,
  seed: number,
  pickedCardIds: string[] = [],
): [string[], string[], number] {
  const perSide = Math.min(26, Math.floor(pool.length / 2));
  const pickedSet = new Set(pickedCardIds.filter((id) => pool.some((c) => c.id === id)).slice(0, 3));
  const remainingPool = pool
    .filter((card) => !pickedSet.has(card.id))
    .sort((a, b) => a.rank - b.rank);

  const halfIdx = Math.floor(remainingPool.length / 2);
  const [best, seedA] = shuffled(remainingPool.slice(0, halfIdx).map((c) => c.id), seed);
  const [rest, seedB] = shuffled(remainingPool.slice(halfIdx).map((c) => c.id), seedA);

  const cpuBestCount = Math.min(best.length, Math.round(best.length * cpuBestShare(difficulty)));
  const cpuRestNeeded = Math.max(0, perSide - cpuBestCount);
  const p2Raw = [...best.slice(0, cpuBestCount), ...rest.slice(0, cpuRestNeeded)];
  const p2Set = new Set(p2Raw);

  const leftover = remainingPool.filter((c) => !p2Set.has(c.id)).map((c) => c.id);
  const p1NeedFromLeftover = Math.max(0, perSide - pickedSet.size);
  const p1Raw = [...pickedSet, ...leftover.slice(0, p1NeedFromLeftover)];

  const [p1, seedC] = shuffled(p1Raw, seedB);
  const [p2, seedD] = shuffled(p2Raw, seedC);
  return [p1, p2, seedD];
}

export function createGame(
  mode: Mode,
  difficulty: Difficulty,
  seed = Date.now(),
  options: { playerLevel?: PlayerLevel; pickedCardIds?: string[] } = {},
): GameState {
  const playerLevel = options.playerLevel ?? levelFromDifficulty(difficulty);
  const tier = getTier(playerLevel);
  let p1: string[];
  let p2: string[];
  let rngState: number;
  const mixed = scramble(seed);

  if (mode === "arena") {
    const pool = getUnlockedCards(playerLevel);
    const picked = tier.masterControlUnlocked && options.pickedCardIds ? options.pickedCardIds.slice(0, 3) : [];
    [p1, p2, rngState] = dealArena(pool, difficulty, mixed, picked);
  } else {
    const [allIds, nextState] = shuffled(cards.map((card) => card.id), mixed);
    const half = Math.floor(allIds.length / 2);
    [p1, p2, rngState] = [allIds.slice(0, half), allIds.slice(half), nextState];
  }

  return {
    id: `match-${seed.toString(36)}`,
    startedAt: seed,
    mode,
    difficulty,
    playerLevel,
    round: 1,
    currentPlayer: "player",
    players: [
      { id: "player", name: "You", deck: makeInstances(p1, "p"), health: 100, energy: tier.startingEnergy },
      { id: "opponent", name: "CPU", deck: makeInstances(p2, "c"), health: 100, energy: tier.startingEnergy },
    ],
    pot: [],
    status: "playing",
    winner: null,
    log: ["Match ready. Choose a stat to begin."],
    rngState,
    scanUsed: false,
  };
}

// Arena health: the round's loser takes 10 damage (5 with Guard) and the round's winner recovers 10 (max 100).
const ROUND_DAMAGE = 10;
export const GUARDED_DAMAGE = 5;
const ROUND_RECOVERY = 10;
// Arena matches end after this many rounds: the side with more health wins, then the one holding more cards.
export const ARENA_MAX_ROUNDS = 50;
// Ability boost: +12 on the 1-100 stats, -12 on Rank (lower wins), and +12% on Height (ft) and Weight (kg).
function boosted(stat: Stat, value: number): number {
  if (stat === "rank") return value - 12;
  if (stat === "height" || stat === "weight") return Math.round(value * 1.12 * 10) / 10;
  return value + 12;
}
// Height and weight are real units, so the computer judges them by where they stand (0-100) among all cards.
function sizeScore(stat: "height" | "weight", value: number): number {
  return Math.round((cards.filter((card) => card[stat] < value).length / (cards.length - 1)) * 100);
}
// How strong a card is for a stat on a 0-100 scale (used only by the computer's own decisions).
function standing(card: Card, stat: Stat): number {
  if (stat === "rank") return Math.round(((52 - card.rank) / 51) * 100);
  if (stat === "height" || stat === "weight") return sizeScore(stat, card[stat]);
  return card[stat];
}

export function isAbilityEffectUnlocked(effect: "boost" | "guard", playerLevel = 5): boolean {
  const tier = getTier(playerLevel);
  return effect === "guard" ? tier.guardUnlocked : tier.boostUnlocked;
}

// Should the computer spend energy on its ability this round?
export function aiWantsAbility(state: GameState, stat: Stat): boolean {
  if (state.mode !== "arena" || state.difficulty === "easy") return false;
  const opponent = state.players[1];
  const entry = opponent.deck[0];
  if (!entry) return false;
  const card = getCard(entry.cardId);
  const level = state.playerLevel ?? levelFromDifficulty(state.difficulty);
  if (!isAbilityEffectUnlocked(card.ability.effect, level)) return false;
  if (opponent.energy + 1 < card.ability.cost) return false;
  const score = standing(card, stat);
  if (state.difficulty === "extreme" || state.difficulty === "impossible") {
    return card.ability.effect === "boost" ? score >= 35 && score <= 92 : score < 62;
  }
  return card.ability.effect === "boost" ? score >= 40 && score <= 88 : score < 55;
}

export function compareValues(playerValue: number, opponentValue: number, stat: Stat): "player" | "opponent" | "tie" {
  if (playerValue === opponentValue) return "tie";
  if (stat === "rank") return playerValue < opponentValue ? "player" : "opponent";
  return playerValue > opponentValue ? "player" : "opponent";
}

// Arena hint: costs 1 stored energy, once per side per round. It only reveals win percentages, never a card or the deck order.
export const HINT_COST = 1;
export type HintOdds = Record<Stat, number>;
export function hintOdds(state: GameState, who: "player" | "opponent"): HintOdds {
  const mine = state.players[who === "player" ? 0 : 1];
  const theirs = state.players[who === "player" ? 1 : 0];
  const odds = {} as HintOdds;
  const top = mine.deck[0];
  const rivals = theirs.deck.map((entry) => getCard(entry.cardId));
  const card = top ? getCard(top.cardId) : null;
  for (const stat of stats) {
    if (!card || !rivals.length) { odds[stat] = 0; continue; }
    const mineValue = stat === "rank" ? card.rank : card[stat];
    const wins = rivals.filter((rival) => compareValues(mineValue, stat === "rank" ? rival.rank : rival[stat], stat) === "player").length;
    odds[stat] = Math.round((wins / rivals.length) * 100);
  }
  return odds;
}
export function hasBoughtHint(state: GameState, who: "player" | "opponent"): boolean {
  return state.hintRound?.[who] === state.round;
}
export function canBuyHint(state: GameState, who: "player" | "opponent"): boolean {
  if (state.mode !== "arena" || state.status !== "playing") return false;
  const side = state.players[who === "player" ? 0 : 1];
  return side.energy >= HINT_COST && side.deck.length > 0 && !hasBoughtHint(state, who);
}
export function buyHint(state: GameState, who: "player" | "opponent"): GameState {
  if (!canBuyHint(state, who)) return state;
  const next: GameState = structuredClone(state);
  const side = next.players[who === "player" ? 0 : 1];
  side.energy -= HINT_COST;
  next.hintRound = { ...next.hintRound, [who]: next.round };
  next.log.unshift(`${side.name} used a hint (-${HINT_COST} energy)`);
  next.log = next.log.slice(0, 30);
  return next;
}

// Level 4+ Omnitrix Scan: once per match, openly reveals opponent's current top card for this round.
export function canUseScan(state: GameState): boolean {
  if (state.mode !== "arena" || state.status !== "playing") return false;
  const level = state.playerLevel ?? levelFromDifficulty(state.difficulty);
  if (!getTier(level).scanUnlocked) return false;
  return !state.scanUsed && state.players[1].deck.length > 0;
}
export function useOmnitrixScan(state: GameState): GameState {
  if (!canUseScan(state)) return state;
  const next: GameState = structuredClone(state);
  next.scanUsed = true;
  next.scannedRound = next.round;
  const rivalCard = getCard(next.players[1].deck[0].cardId);
  next.log.unshift(`Omnitrix Scan activated: Opponent's active card is ${rivalCard.name} (Rank #${rivalCard.rank}).`);
  next.log = next.log.slice(0, 30);
  return next;
}

export function playRound(
  original: GameState, stat: Stat, options: { playerAbility?: boolean; opponentAbility?: boolean } = {},
): RoundResult {
  if (original.status !== "playing") throw new Error("This match has already ended.");
  const state: GameState = structuredClone(original);
  const [player, opponent] = state.players;
  if (!player.deck.length || !opponent.deck.length) return finishEmptyDeck(state);
  const playerCard = getCard(player.deck[0].cardId);
  const opponentCard = getCard(opponent.deck[0].cardId);
  let pValue = stat === "rank" ? playerCard.rank : playerCard[stat];
  let oValue = stat === "rank" ? opponentCard.rank : opponentCard[stat];
  const pBase = pValue;
  const oBase = oValue;
  const pNotes: string[] = [];
  const oNotes: string[] = [];
  let playerGuard = false;
  let opponentGuard = false;
  const level = state.playerLevel ?? levelFromDifficulty(state.difficulty);

  if (state.mode === "arena") {
    player.energy = Math.min(5, player.energy + 1);
    opponent.energy = Math.min(5, opponent.energy + 1);
    if (
      options.playerAbility &&
      isAbilityEffectUnlocked(playerCard.ability.effect, level) &&
      player.energy >= playerCard.ability.cost
    ) {
      player.energy -= playerCard.ability.cost;
      pNotes.push(playerCard.ability.name);
      if (playerCard.ability.effect === "boost") pValue = boosted(stat, pValue);
      if (playerCard.ability.effect === "guard") playerGuard = true;
    }
    if (
      options.opponentAbility &&
      isAbilityEffectUnlocked(opponentCard.ability.effect, level) &&
      opponent.energy >= opponentCard.ability.cost
    ) {
      opponent.energy -= opponentCard.ability.cost;
      oNotes.push(opponentCard.ability.name);
      if (opponentCard.ability.effect === "boost") oValue = boosted(stat, oValue);
      if (opponentCard.ability.effect === "guard") opponentGuard = true;
    }
  }

  const winner = compareValues(pValue, oValue, stat);
  const damage = winner === "player" ? (opponentGuard ? GUARDED_DAMAGE : ROUND_DAMAGE) : winner === "opponent" ? (playerGuard ? GUARDED_DAMAGE : ROUND_DAMAGE) : 0;
  const pInstance = player.deck.shift()!;
  const oInstance = opponent.deck.shift()!;
  let message: string;
  if (winner === "tie") {
    state.pot.push(pInstance, oInstance);
    message = `Tie: ${formatStat(stat, pValue)} to ${formatStat(stat, oValue)}. Both cards enter the pot.`;
  } else {
    const winnerState = winner === "player" ? player : opponent;
    const loserState = winner === "player" ? opponent : player;
    const won = [pInstance, oInstance, ...state.pot];
    winnerState.deck.push(...won);
    state.pot = [];
    let healed = 0;
    if (state.mode === "arena") {
      loserState.health = Math.max(0, loserState.health - damage);
      healed = Math.min(100 - winnerState.health, ROUND_RECOVERY);
      winnerState.health += healed;
    }
    message = `${winnerState.name === "You" ? "You win" : `${winnerState.name} wins`} ${formatStat(stat, pValue)} to ${formatStat(stat, oValue)}${state.mode === "arena" ? ` and deals ${damage} damage${healed ? `, recovering ${healed} health` : ""}` : ""}.`;
  }
  state.round++;
  const chooser = original.currentPlayer === "player" ? player : opponent;
  const describe = (card: Card, base: number, final: number, notes: string[]) =>
    `${card.name} ${formatStat(stat, base)}${notes.length ? ` (${notes.join(", ")}${final === base ? "" : ` → ${formatStat(stat, final)}`})` : ""}`;
  const outcome = winner === "tie" ? "Tie, both cards go to the pot"
    : `${(winner === "player" ? player : opponent).name === "You" ? "You win" : `${(winner === "player" ? player : opponent).name} wins`}${state.mode === "arena" ? `, ${damage} damage dealt` : ""}`;
  state.log.unshift(`Round ${state.round - 1}: ${chooser.name} chose ${statLabels[stat]}${stat === "rank" ? " (lower wins)" : ""}. ${player.name}: ${describe(playerCard, pBase, pValue, pNotes)} vs ${opponent.name}: ${describe(opponentCard, oBase, oValue, oNotes)}. ${outcome}.`);
  state.log = state.log.slice(0, 30);
  state.currentPlayer = winner === "tie" ? original.currentPlayer : winner;
  const result: RoundResult = { state, winner, playerValue: pValue, opponentValue: oValue, damage, message };
  return applyEndConditions(result);
}
function applyEndConditions(result: RoundResult): RoundResult {
  const state = result.state;
  const [p, o] = state.players;
  if (p.health <= 0 || o.health <= 0) return setWinner(result, p.health <= 0 && o.health <= 0 ? "draw" : p.health <= 0 ? "opponent" : "player");
  if (!p.deck.length && !o.deck.length) return setWinner(result, "draw");
  if (!p.deck.length) return setWinner(result, "opponent");
  if (!o.deck.length) return setWinner(result, "player");
  if (state.mode === "arena" && state.round - 1 >= ARENA_MAX_ROUNDS) {
    state.log.unshift(`Round limit reached (${ARENA_MAX_ROUNDS}). More health wins, then more cards.`);
    if (p.health !== o.health) return setWinner(result, p.health > o.health ? "player" : "opponent");
    if (p.deck.length !== o.deck.length) return setWinner(result, p.deck.length > o.deck.length ? "player" : "opponent");
    return setWinner(result, "draw");
  }
  if (state.round > 500) return setWinner(result, "draw");
  return result;
}
function setWinner(result: RoundResult, winner: "player" | "opponent" | "draw"): RoundResult {
  result.state.status = "finished";
  result.state.winner = winner;
  result.state.log.unshift(winner === "draw" ? "The match ends in a draw." : `${winner === "player" ? "You" : "CPU"} win the match.`);
  return result;
}
function finishEmptyDeck(state: GameState): RoundResult {
  const [p, o] = state.players;
  const winner = p.deck.length === o.deck.length ? "draw" : p.deck.length ? "player" : "opponent";
  state.status = "finished";
  state.winner = winner;
  return { state, winner: "tie", playerValue: 0, opponentValue: 0, damage: 0, message: "Match ended because a deck was empty." };
}
export function chooseAiStat(cardId: string, difficulty: Difficulty, seed: number): [Stat, number] {
  const card = getCard(cardId);
  if (difficulty === "easy") {
    const [value, next] = nextRandom(seed);
    return [["rank", "height", "weight", "speed", "power", "intelligence", "defense"][Math.floor(value * 7)] as Stat, next];
  }
  const values = (["rank", "height", "weight", "speed", "power", "intelligence", "defense"] as Stat[])
    .map((stat) => ({ stat, value: stat === "rank" ? 53 - card.rank : stat === "height" || stat === "weight" ? sizeScore(stat, card[stat]) : card[stat] }));
  values.sort((a, b) => b.value - a.value);
  if (difficulty === "medium" || difficulty === "extreme" || difficulty === "impossible") return [values[0].stat, seed];
  const top = values.slice(0, 2);
  const [random, next] = nextRandom(seed);
  return [top[Math.floor(random * top.length)].stat, next];
}

export function aiWantsHint(state: GameState): boolean {
  if (state.mode !== "arena" || state.difficulty === "easy" || state.currentPlayer !== "opponent") return false;
  if (!canBuyHint(state, "opponent")) return false;
  if (state.difficulty === "hard" || state.difficulty === "extreme" || state.difficulty === "impossible") return true;
  const entry = state.players[1].deck[0];
  return !!entry && state.players[1].energy - HINT_COST + 1 >= getCard(entry.cardId).ability.cost;
}

export function chooseAiTurn(original: GameState): { state: GameState; stat: Stat; hinted: boolean } {
  const entry = original.players[1].deck[0];
  const [fallback, rngState] = chooseAiStat(entry.cardId, original.difficulty, original.rngState);
  if (!aiWantsHint(original)) return { state: { ...original, rngState }, stat: fallback, hinted: false };
  const state = { ...buyHint(original, "opponent"), rngState };
  const odds = hintOdds(state, "opponent");
  const best = Math.max(...stats.map((stat) => odds[stat]));
  const tied = stats.filter((stat) => odds[stat] === best);
  if (tied.includes(fallback)) return { state, stat: fallback, hinted: true };
  const card = getCard(entry.cardId);
  const value = (stat: Stat) => stat === "rank" ? 53 - card.rank : stat === "height" || stat === "weight" ? sizeScore(stat, card[stat]) : card[stat];
  const stat = tied.reduce((top, next) => value(next) > value(top) ? next : top);
  return { state, stat, hinted: true };
}