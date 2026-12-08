import { describe, expect, it } from "vitest";
import { cards, validateCatalog } from "../src/data/cards";
import { compareValues, createGame, playRound, shuffled } from "../src/game/rules";

describe("card catalog", () => {
  it("contains 52 complete, unique cards ranked 1 through 52", () => {
    expect(validateCatalog()).toEqual([]);
    expect(cards.map((card) => card.rank).sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i + 1));
  });
});

describe("deterministic battle rules", () => {
  it("shuffles repeatably for a given seed", () => {
    expect(shuffled(cards.map((card) => card.id), 2718)).toEqual(shuffled(cards.map((card) => card.id), 2718));
  });

  it("uses lower rank but higher values for every other stat", () => {
    expect(compareValues(3, 10, "rank")).toBe("player");
    for (const stat of ["height", "weight", "speed", "power", "intelligence", "defense"] as const) {
      expect(compareValues(91, 40, stat)).toBe("player");
      expect(compareValues(40, 91, stat)).toBe("opponent");
    }
    expect(compareValues(40, 40, "power")).toBe("tie");
  });

  it("deals 26 unique card instances to each Classic player", () => {
    const game = createGame("classic", "medium", 42);
    expect(game.players.map((player) => player.deck.length)).toEqual([26, 26]);
    expect(new Set(game.players.flatMap((player) => player.deck.map((card) => card.instanceId))).size).toBe(52);
  });

  it("deals full independently identified decks in Arena mode", () => {
    const loadout = cards.slice(0, 26).map((card) => card.id);
    const game = createGame("arena", "hard", 42, loadout);
    expect(game.players.map((player) => player.deck.length)).toEqual([26, 26]);
    expect(new Set(game.players.flatMap((player) => player.deck.map((card) => card.instanceId))).size).toBe(52);
  });

  it("puts tied cards in the pot without losing card instances", () => {
    const game = createGame("classic", "medium", 12);
    const first = cards[0];
    game.players[0].deck[0].cardId = first.id;
    game.players[1].deck[0].cardId = first.id;
    const result = playRound(game, "power");
    expect(result.winner).toBe("tie");
    expect(result.state.pot).toHaveLength(2);
    expect(result.state.players[0].deck.length + result.state.players[1].deck.length + result.state.pot.length).toBe(52);
    result.state.players[0].deck[0].cardId = cards[0].id;
    result.state.players[1].deck[0].cardId = cards[1].id;
    const potWinner = playRound(result.state, "rank");
    expect(potWinner.winner).toBe("player");
    expect(potWinner.state.pot).toHaveLength(0);
    expect(potWinner.state.players[0].deck.length + potWinner.state.players[1].deck.length).toBe(52);
  });

  it("applies Arena element and ability bonuses in a deterministic order", () => {
    const game = createGame("arena", "medium", 12, cards.slice(0, 26).map((card) => card.id));
    game.players[0].deck[0].cardId = cards[0].id;
    game.players[1].deck[0].cardId = cards[2].id;
    const result = playRound(game, "power", { playerAbility: true });
    expect(result.playerValue).toBe(cards[0].power + 17);
    expect(result.state.players[0].energy).toBe(2);
  });

  it("reduces damage only when the guarded player loses", () => {
    const game = createGame("arena", "medium", 12, cards.slice(0, 26).map((card) => card.id));
    game.players[0].deck[0].cardId = cards[1].id;
    game.players[1].deck[0].cardId = cards[0].id;
    const result = playRound(game, "weight", { playerAbility: true });
    expect(result.winner).toBe("opponent");
    expect(result.damage).toBe(4);
    expect(result.state.players[0].health).toBe(96);
  });

  it("declares a draw when both decks empty simultaneously", () => {
    const game = createGame("classic", "easy", 1);
    game.players[0].deck = [];
    game.players[1].deck = [];
    const result = playRound(game, "rank");
    expect(result.state.status).toBe("finished");
    expect(result.state.winner).toBe("draw");
  });

  it("declares a draw after round 500", () => {
    const game = createGame("classic", "easy", 1);
    game.round = 500;
    const result = playRound(game, "rank");
    expect(result.state.status).toBe("finished");
    expect(result.state.winner).toBe("draw");
  });
});
