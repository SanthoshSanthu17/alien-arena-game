import { useCallback, useEffect, useRef, useState } from "react";
import type { Stat } from "../data/cards";
import type { ClientMessage, OnlineView, RoundReveal, ServerMessage } from "./protocol";

export interface OnlineState {
  phase: "lobby" | "connecting" | "waiting" | "playing" | "finished";
  code: string;
  yourName: string;
  theirName: string;
  view: OnlineView | null;
  reveal: RoundReveal | null;
  notice: string;
}

const INITIAL: OnlineState = { phase: "lobby", code: "", yourName: "", theirName: "", view: null, reveal: null, notice: "" };
const DEFAULT_REVEAL_MS = 2500;

export const serverUrl = () => {
  const configured = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (configured) return configured;
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
};

export function useOnline(revealMs: number = DEFAULT_REVEAL_MS) {
  const revealMsRef = useRef(revealMs);
  revealMsRef.current = revealMs;
  const [state, setState] = useState<OnlineState>(INITIAL);
  const socket = useRef<WebSocket | null>(null);
  const queue = useRef<ServerMessage[]>([]);
  const busy = useRef(false);
  const phase = useRef(state.phase);
  phase.current = state.phase;

  const apply = useCallback((message: ServerMessage): number => {
    switch (message.t) {
      case "created": setState((s) => ({ ...s, phase: "waiting", code: message.code, notice: "" })); return 0;
      case "started":
        setState((s) => ({ ...s, phase: "playing", code: message.code, yourName: message.yourName, theirName: message.theirName, view: message.view, reveal: null, notice: "" }));
        return 0;
      case "round":
        // The reveal shows the old cards; the new view is applied after a short pause.
        setState((s) => ({ ...s, reveal: message.reveal, view: s.view ? { ...s.view, yourTurn: false } : message.view }));
        window.setTimeout(() => setState((s) => ({ ...s, reveal: null, view: message.view, phase: message.view.status === "finished" ? "finished" : "playing" })), revealMsRef.current);
        return revealMsRef.current;
      case "opponent-left":
        setState((s) => ({ ...s, phase: "finished", reveal: null, view: s.view ? { ...s.view, status: "finished", winner: "you", yourTurn: false } : s.view, notice: "Your opponent left. You win by forfeit." }));
        return 0;
      case "error": setState((s) => ({ ...s, notice: message.message, phase: s.phase === "connecting" ? "lobby" : s.phase })); return 0;
    }
  }, []);

  const drain = useCallback(() => {
    if (busy.current) return;
    const next = queue.current.shift();
    if (!next) return;
    const delay = apply(next);
    busy.current = true;
    window.setTimeout(() => { busy.current = false; drain(); }, delay);
  }, [apply]);

  const close = useCallback(() => {
    socket.current?.close();
    socket.current = null;
    queue.current = [];
    busy.current = false;
  }, []);

  const open = useCallback((first: ClientMessage) => {
    close();
    setState({ ...INITIAL, phase: "connecting" });
    let ws: WebSocket;
    try { ws = new WebSocket(serverUrl()); } catch { setState({ ...INITIAL, notice: "Could not reach the online server." }); return; }
    socket.current = ws;
    let opened = false;
    ws.onopen = () => { opened = true; ws.send(JSON.stringify(first)); };
    ws.onmessage = (event) => {
      try { queue.current.push(JSON.parse(String(event.data)) as ServerMessage); drain(); } catch { /* ignore malformed */ }
    };
    ws.onclose = () => {
      if (socket.current !== ws) return;
      socket.current = null;
      const notice = opened ? "Connection lost. Check your network and try again." : "Can't reach the game server. If you run locally, start it with npm run dev (or npm start after a build).";
      setState((s) => (s.phase === "finished" || s.phase === "lobby" ? s : { ...INITIAL, notice }));
    };
  }, [close, drain]);

  useEffect(() => close, [close]);

  return {
    state,
    create: (name: string) => open({ t: "create", name }),
    join: (code: string, name: string) => open({ t: "join", code, name }),
    pick: (stat: Stat) => socket.current?.send(JSON.stringify({ t: "pick", stat } satisfies ClientMessage)),
    leave: () => { socket.current?.readyState === WebSocket.OPEN && socket.current.send(JSON.stringify({ t: "leave" })); close(); setState(INITIAL); },
  };
}