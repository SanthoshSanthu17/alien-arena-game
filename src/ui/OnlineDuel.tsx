import { useState, type ComponentType } from "react";
import { ArrowLeft, ArrowRight, Copy, Info, LockKeyhole, Zap } from "lucide-react";
import { formatStat, stats, statLabels, type Card, type Stat } from "../data/cards";
import { getCard } from "../game/rules";
import { ROOM_CODE_PATTERN } from "../online/protocol";
import { useOnline } from "../online/useOnline";
import { OmnitrixEmblem, RivalEmblem } from "./OmnitrixEmblem";

type CardView = ComponentType<{ card: Card | null; hidden?: boolean; compact?: boolean; selectedStat?: Stat | null }>;

export function OnlineDuel({ AlienCard, onBack, roundPause = 4 }: { AlienCard: CardView; onBack: () => void; roundPause?: number }) {
  const { state, create, join, pick, leave } = useOnline(roundPause * 1000);
  const [name, setName] = useState(() => localStorage.getItem("alien-arena-name") ?? "Player");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const exit = () => { leave(); onBack(); };
  const remember = () => localStorage.setItem("alien-arena-name", name);

  if (state.phase === "playing" || state.phase === "finished") {
    const view = state.view!;
    const reveal = state.reveal;
    const mine = reveal ? getCard(reveal.yourCardId) : view.yourCardId ? getCard(view.yourCardId) : null;
    const theirs = reveal ? getCard(reveal.theirCardId) : null;
    const banner = reveal
      ? reveal.outcome === "tie" ? `Tie: ${formatStat(reveal.stat, reveal.yourValue)} to ${formatStat(reveal.stat, reveal.theirValue)}. Both cards enter the pot.`
        : `${reveal.outcome === "you" ? "You win" : `${state.theirName} wins`} ${formatStat(reveal.stat, reveal.yourValue)} to ${formatStat(reveal.stat, reveal.theirValue)}.`
      : "";
    const done = state.phase === "finished";
    return <main className="shell game-shell">
      <header className="topbar"><button className="back-link" onClick={exit}><ArrowLeft size={17} /> LEAVE</button><div className="battle-title"><span>ONLINE · ROOM {state.code}</span><b>ROUND {String(Math.max(1, reveal ? view.round : view.round)).padStart(2, "0")}</b></div><span /></header>
      <div className="battle-score"><div className="fighter"><span>{state.yourName.toUpperCase()}</span><b>{view.yourCount}<small> CARDS</small></b></div><div className="pot-counter"><span>POT</span><b>{view.pot}</b><small>CARDS</small></div><div className="fighter opponent"><span className="opponent-label"><b>{state.theirName.toUpperCase()}</b></span><b>{view.theirCount}<small> CARDS</small></b></div></div>
      <section className={`battle-arena ${reveal ? "is-revealed" : ""}`}>
        <div className="arena-labels"><span>YOUR CARD</span><span>RIVAL CARD</span></div>
        <div className="versus-row"><div className="battle-slot"><AlienCard card={mine} compact selectedStat={reveal?.stat ?? null} /></div><div className="versus-mark"><span>VS</span><i /></div><div className="battle-slot"><AlienCard card={theirs} hidden={!reveal} compact selectedStat={reveal?.stat ?? null} /></div></div>
        <div className="turn-banner" aria-live="polite"><span className={view.yourTurn ? "turn-dot" : "turn-dot cpu"} />{done ? "MATCH COMPLETE" : reveal ? "REVEALING" : view.yourTurn ? "YOUR TURN — SELECT A STAT" : `WAITING FOR ${state.theirName.toUpperCase()}`}</div>
        {reveal && <div className="result-banner" role="status">{banner}</div>}
        {done && <div className="online-end">
          <div className="result-emblem"><OmnitrixEmblem tone={view.winner === "you" ? "green" : view.winner === "draw" ? "hazard" : "red"} /></div>
          <h2>{view.winner === "you" ? "Victory." : view.winner === "draw" ? "Stalemate." : "Defeated."}</h2>
          {state.notice && <p>{state.notice}</p>}
          <button className="button button-primary" onClick={exit}>RETURN TO HUB <ArrowRight size={15} /></button>
        </div>}
      </section>
      {!done && <div className="stat-picker"><div className="stat-picker-heading"><span>CHOOSE COMPARISON</span><small>Higher wins · lower rank wins</small></div>
        <div className="stat-grid">{stats.map((stat) => <button key={stat} className="stat-button" disabled={!view.yourTurn || !!reveal} onClick={() => pick(stat)}><span>{statLabels[stat]}</span><b>{mine ? formatStat(stat, stat === "rank" ? mine.rank : mine[stat]) : "—"}</b><ArrowRight size={13} /></button>)}</div>
      </div>}
    </main>;
  }

  const waiting = state.phase === "waiting";
  const busy = state.phase === "connecting";
  const copy = () => navigator.clipboard?.writeText(state.code).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  return <main className="shell subpage fit-page">
    <header className="page-header"><button className="back-link" onClick={exit}><ArrowLeft size={17} /> BACK TO HUB</button><p className="eyebrow">PRIVATE ROOM · TWO PLAYER</p><h1>Online duel</h1></header>
    <div className="online-layout"><div className="online-art"><div className="setup-core"><RivalEmblem /></div><span>OPEN CHANNEL</span></div>
      <section className="online-panel">
        {state.notice && <div className="connection-alert"><Info size={17} /><span><small>{state.notice}</small></span></div>}
        {waiting ? <div className="online-actions">
          <p className="eyebrow">ROOM CREATED</p><div className="room-code" aria-label="Room code">{state.code}</div>
          <p className="hint">Share this code with your friend. The match starts when they join.</p>
          <button className="button button-secondary" onClick={copy}><Copy size={15} /> {copied ? "COPIED" : "COPY CODE"}</button>
          <button className="button button-quiet" onClick={() => { leave(); }}>CANCEL ROOM</button>
        </div> : <>
          <label className="form-label">DISPLAY NAME<input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} /></label>
          <div className="online-actions"><button className="button button-primary" disabled={busy} onClick={() => { remember(); create(name); }}><Zap size={16} /> {busy ? "CONNECTING..." : "CREATE PRIVATE ROOM"}</button>
            <div className="separator"><span>OR JOIN WITH A ROOM CODE</span></div>
            <label className="form-label">ROOM CODE<input value={code} maxLength={6} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="E.G. A7K2QF" /></label>
            <button className="button button-secondary" disabled={busy || !ROOM_CODE_PATTERN.test(code)} onClick={() => { remember(); join(code, name); }}><ArrowRight size={15} /> JOIN ROOM</button></div>
        </>}
        <p className="online-footnote"><LockKeyhole size={13} /> Rooms are private and expire when a player leaves. The server runs every round, so moves can't be faked.</p>
      </section></div>
  </main>;
}