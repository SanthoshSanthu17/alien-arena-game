import type { Stat } from "../data/cards";

export type ClientMessage =
  | { t: "create"; name: string }
  | { t: "join"; code: string; name: string }
  | { t: "pick"; stat: Stat }
  | { t: "leave" };

export interface OnlineView {
  round: number;
  yourTurn: boolean;
  yourCount: number;
  theirCount: number;
  pot: number;
  yourCardId: string | null;
  status: "playing" | "finished";
  winner: "you" | "them" | "draw" | null;
}

export interface RoundReveal {
  stat: Stat;
  yourCardId: string;
  theirCardId: string;
  yourValue: number;
  theirValue: number;
  outcome: "you" | "them" | "tie";
}

export type ServerMessage =
  | { t: "created"; code: string }
  | { t: "started"; code: string; yourName: string; theirName: string; view: OnlineView }
  | { t: "round"; reveal: RoundReveal; view: OnlineView }
  | { t: "opponent-left" }
  | { t: "error"; message: string };

export const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;
export const STAT_NAMES: Stat[] = ["rank", "height", "weight", "speed", "power", "intelligence", "defense"];
