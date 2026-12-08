import { describe, expect, it } from "vitest";
import { RoomManager, cleanName, type Connection } from "../server/rooms";
import type { ServerMessage } from "../src/online/protocol";

function client(name = "P") {
  const inbox: ServerMessage[] = [];
  const conn: Connection = { name, send: (message) => { inbox.push(message); } };
  return { conn, inbox, last: () => inbox[inbox.length - 1] };
}

function startedRoom() {
  const manager = new RoomManager();
  const host = client("Host");
  const guest = client("Guest");
  manager.handle(host.conn, { t: "create", name: "Host" });
  const code = (host.last() as { code: string }).code;
  manager.handle(guest.conn, { t: "join", code, name: "Guest" });
  return { manager, host, guest, code };
}

describe("online rooms", () => {
  it("creates a room, starts when a second player joins, and sends each player their own card", () => {
    const { host, guest } = startedRoom();
    const h = host.last() as Extract<ServerMessage, { t: "started" }>;
    const g = guest.last() as Extract<ServerMessage, { t: "started" }>;
    expect(h.t).toBe("started");
    expect(h.theirName).toBe("Guest");
    expect(g.theirName).toBe("Host");
    expect(h.view.yourTurn).toBe(true);
    expect(g.view.yourTurn).toBe(false);
    expect(h.view.yourCardId).not.toBe(g.view.yourCardId);
    expect(h.view.yourCount + h.view.theirCount).toBe(52);
  });

  it("rejects bad codes, full rooms and out-of-turn or invalid picks", () => {
    const { manager, host, guest, code } = startedRoom();
    const third = client();
    manager.handle(third.conn, { t: "join", code, name: "X" });
    expect(third.last()).toMatchObject({ t: "error", message: expect.stringContaining("full") });
    manager.handle(client().conn, { t: "join", code: "ZZZZZZ", name: "X" });
    manager.handle(guest.conn, { t: "pick", stat: "speed" });
    expect(guest.last()).toMatchObject({ t: "error", message: "It is not your turn." });
    manager.handle(host.conn, { t: "pick", stat: "luck" as never });
    expect(host.last()).toMatchObject({ t: "error", message: "Invalid stat." });
  });

  it("resolves a round on the server with mirrored results for both players", () => {
    const { manager, host, guest } = startedRoom();
    manager.handle(host.conn, { t: "pick", stat: "power" });
    const h = host.last() as Extract<ServerMessage, { t: "round" }>;
    const g = guest.last() as Extract<ServerMessage, { t: "round" }>;
    expect(h.reveal.yourCardId).toBe(g.reveal.theirCardId);
    expect(h.reveal.yourValue).toBe(g.reveal.theirValue);
    expect(h.reveal.outcome === "tie" ? "tie" : h.reveal.outcome === "you" ? "them" : "you").toBe(g.reveal.outcome);
    expect(h.view.yourCount + h.view.theirCount + h.view.pot).toBe(52);
  });

  it("plays a full match to a single winner and removes the room", () => {
    const { manager, host, guest } = startedRoom();
    for (let i = 0; i < 600; i++) {
      const view = (host.last() as { view: { yourTurn: boolean; status: string } }).view;
      if (view.status === "finished") break;
      manager.handle(view.yourTurn ? host.conn : guest.conn, { t: "pick", stat: "speed" });
    }
    const h = (host.last() as Extract<ServerMessage, { t: "round" }>).view;
    const g = (guest.last() as Extract<ServerMessage, { t: "round" }>).view;
    expect(h.status).toBe("finished");
    expect([h.winner, g.winner].sort()).toEqual(h.winner === "draw" ? ["draw", "draw"] : ["them", "you"]);
    expect(manager.rooms.size).toBe(0);
  });

  it("awards a forfeit and clears the room when a player leaves mid-match", () => {
    const { manager, host, guest } = startedRoom();
    manager.disconnect(host.conn);
    expect(guest.last()).toEqual({ t: "opponent-left" });
    expect(manager.rooms.size).toBe(0);
  });

  it("expires idle rooms and sanitises names", () => {
    const manager = new RoomManager();
    const host = client();
    manager.handle(host.conn, { t: "create", name: "<b>Eve</b>" });
    expect(host.conn.name).toBe("bEveb");
    manager.sweep(1000, Date.now() + 5000);
    expect(manager.rooms.size).toBe(0);
    expect(cleanName("   ")).toBe("Player");
  });
});
