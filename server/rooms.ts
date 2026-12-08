import { randomInt } from "node:crypto";
import { createGame, playRound, type GameState } from "../src/game/rules";
import { ROOM_CODE_PATTERN, STAT_NAMES, type ClientMessage, type OnlineView, type ServerMessage } from "../src/online/protocol";

export interface Connection {
  send(message: ServerMessage): void;
  room?: Room;
  seat?: "player" | "opponent";
  name: string;
}

interface Room {
  code: string;
  host: Connection;
  guest?: Connection;
  state?: GameState;
  lastActive: number;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_ROOMS = 1000;

export const cleanName = (value: unknown) =>
  (typeof value === "string" ? value.replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 20) : "") || "Player";

export class RoomManager {
  readonly rooms = new Map<string, Room>();

  handle(conn: Connection, message: ClientMessage) {
    switch (message?.t) {
      case "create": return this.create(conn, message.name);
      case "join": return this.join(conn, message.code, message.name);
      case "pick": return this.pick(conn, message.stat);
      case "leave": return this.disconnect(conn);
      default: return conn.send({ t: "error", message: "Unknown request." });
    }
  }

  private create(conn: Connection, name: string) {
    if (conn.room) return conn.send({ t: "error", message: "You are already in a room." });
    if (this.rooms.size >= MAX_ROOMS) return conn.send({ t: "error", message: "The server is busy. Try again soon." });
    let code = "";
    do { code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(""); } while (this.rooms.has(code));
    conn.name = cleanName(name);
    conn.seat = "player";
    const room: Room = { code, host: conn, lastActive: Date.now() };
    conn.room = room;
    this.rooms.set(code, room);
    conn.send({ t: "created", code });
  }

  private join(conn: Connection, rawCode: string, name: string) {
    if (conn.room) return conn.send({ t: "error", message: "You are already in a room." });
    const code = typeof rawCode === "string" ? rawCode.toUpperCase() : "";
    const room = ROOM_CODE_PATTERN.test(code) ? this.rooms.get(code) : undefined;
    if (!room) return conn.send({ t: "error", message: "Room not found. Check the code and try again." });
    if (room.guest) return conn.send({ t: "error", message: "That room is already full." });
    conn.name = cleanName(name);
    if (conn.name === room.host.name) conn.name = `${conn.name.slice(0, 17)} (2)`;
    conn.seat = "opponent";
    conn.room = room;
    room.guest = conn;
    room.lastActive = Date.now();
    room.state = createGame("classic", "medium", randomInt(1, 2 ** 31));
    for (const [me, other] of [[room.host, conn], [conn, room.host]] as const) {
      me.send({ t: "started", code, yourName: me.name, theirName: other.name, view: this.view(room.state, me.seat!) });
    }
  }

  private pick(conn: Connection, stat: unknown) {
    const room = conn.room;
    if (!room?.state || !conn.seat) return conn.send({ t: "error", message: "No match is in progress." });
    if (typeof stat !== "string" || !STAT_NAMES.includes(stat as never)) return conn.send({ t: "error", message: "Invalid stat." });
    if (room.state.status !== "playing") return conn.send({ t: "error", message: "The match is over." });
    if (room.state.currentPlayer !== conn.seat) return conn.send({ t: "error", message: "It is not your turn." });
    const [host, guest] = room.state.players;
    const result = playRound(room.state, stat as never);
    const cardIds = { player: host.deck[0].cardId, opponent: guest.deck[0].cardId };
    room.state = result.state;
    room.lastActive = Date.now();
    for (const me of [room.host, room.guest!]) {
      const seat = me.seat!;
      const mine = seat === "player";
      const outcome = result.winner === "tie" ? "tie" : (result.winner === seat ? "you" : "them");
      me.send({
        t: "round",
        reveal: {
          stat: stat as never,
          yourCardId: mine ? cardIds.player : cardIds.opponent,
          theirCardId: mine ? cardIds.opponent : cardIds.player,
          yourValue: mine ? result.playerValue : result.opponentValue,
          theirValue: mine ? result.opponentValue : result.playerValue,
          outcome,
        },
        view: this.view(room.state, seat),
      });
    }
    if (room.state.status === "finished") this.rooms.delete(room.code);
  }

  disconnect(conn: Connection) {
    const room = conn.room;
    if (!room) return;
    conn.room = undefined;
    this.rooms.delete(room.code);
    const other = room.host === conn ? room.guest : room.host;
    if (other) {
      other.room = undefined;
      if (room.state?.status === "playing") other.send({ t: "opponent-left" });
    }
  }

  sweep(maxIdleMs = 30 * 60 * 1000, now = Date.now()) {
    for (const room of this.rooms.values()) {
      if (now - room.lastActive > maxIdleMs) {
        room.host.send({ t: "error", message: "The room expired." });
        room.guest?.send({ t: "error", message: "The room expired." });
        this.disconnect(room.host);
      }
    }
  }

  private view(state: GameState, seat: "player" | "opponent"): OnlineView {
    const [mine, theirs] = seat === "player" ? state.players : [state.players[1], state.players[0]];
    const winner = state.winner === null ? null : state.winner === "draw" ? "draw" : state.winner === seat ? "you" : "them";
    return {
      round: state.round, yourTurn: state.status === "playing" && state.currentPlayer === seat,
      yourCount: mine.deck.length, theirCount: theirs.deck.length, pot: state.pot.length,
      yourCardId: mine.deck[0]?.cardId ?? null, status: state.status, winner,
    };
  }
}
