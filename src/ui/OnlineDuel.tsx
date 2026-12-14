import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Copy, Info, LockKeyhole, Radio, ShieldCheck, Users, Zap } from "lucide-react";
import { formatStat } from "../data/cards";
import { getCard } from "../game/rules";
import { ROOM_CODE_PATTERN } from "../online/protocol";
import { useOnline } from "../online/useOnline";
import { BattleCard, DuelStage, type StatTone } from "./BattleCard";

export function OnlineDuel({ onBack, roundPause = 4, sound = true, volume = 35 }: {
  onBack: () => void;
  roundPause?: number;
  sound?: boolean;
  volume?: number;
}) {
  const { state, create, join, pick, leave } = useOnline(roundPause * 1000);
  const [name, setName] = useState(() => localStorage.getItem("alien-arena-name") ?? "Player");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const victoryAudio = useRef<HTMLAudioElement | null>(null);
  const exit = () => {
    if (victoryAudio.current) {
      victoryAudio.current.pause();
      victoryAudio.current.currentTime = 0;
    }
    leave();
    onBack();
  };
  const remember = () => localStorage.setItem("alien-arena-name", name);

  useEffect(() => {
    if (state.phase === "finished" && state.view?.winner === "you" && sound && volume > 0) {
      const audio = new Audio(`${import.meta.env.BASE_URL}media/victory-theme.mp3`);
      audio.volume = Math.min(1, Math.max(0, volume / 100));
      victoryAudio.current = audio;
      audio.play().catch(() => {});
      return () => {
        audio.pause();
        audio.currentTime = 0;
      };
    }
  }, [state.phase, state.view?.winner, sound, volume]);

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
    const mineTone: StatTone = !reveal ? "chosen" : reveal.outcome === "you" ? "win" : reveal.outcome === "them" ? "lose" : "tie";
    const theirTone: StatTone = reveal?.outcome === "them" ? "win" : reveal?.outcome === "you" ? "lose" : "tie";
    return <main className="shell game-shell">
      <header className="topbar"><button className="back-link" onClick={exit}><ArrowLeft size={17} /> LEAVE</button><div className="battle-title"><span>ONLINE · ROOM {state.code}</span><b>ROUND {String(Math.max(1, reveal ? view.round : view.round)).padStart(2, "0")}</b></div><span /></header>
      <div className="battle-score"><div className="fighter"><span>{state.yourName.toUpperCase()}</span><b>{view.yourCount}<small> CARDS</small></b></div><div className="pot-counter"><span>POT</span><b>{view.pot}</b><small>CARDS</small></div><div className="fighter opponent"><span className="opponent-label"><b>{state.theirName.toUpperCase()}</b></span><b>{view.theirCount}<small> CARDS</small></b></div></div>
      <section className="battle-arena">
        {done
          ? <div className="online-end">
            <div className={`result-emblem ${view.winner === "you" ? "victory-emblem" : ""}`}><img className="result-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} /></div>
            <h2>{view.winner === "you" ? "Victory Achieved" : view.winner === "draw" ? "Stalemate." : "Defeated."}</h2>
            {banner && <p>{banner}</p>}
            {state.notice && <p>{state.notice}</p>}
            <button className="button button-primary" onClick={exit}>RETURN TO HUB <ArrowRight size={15} /></button>
          </div>
          : <>
            {mine && <DuelStage revealed={!!reveal} caption={view.yourTurn && !reveal ? "Tap a stat to play it · Higher wins · lower rank wins" : "Higher wins · lower rank wins"}
              mine={<BattleCard card={mine} side="mine" onPick={pick} pickable={view.yourTurn && !reveal} focusStat={reveal?.stat ?? null} tone={mineTone} />}
              rival={theirs ? <BattleCard card={theirs} side="rival" focusStat={reveal?.stat ?? null} tone={theirTone} /> : null} />}
            {reveal
              ? <div className={`result-bar tone-${mineTone}`} role="status"><span className="result-text">{banner}</span></div>
              : <div className="turn-banner" aria-live="polite"><span className={view.yourTurn ? "turn-dot" : "turn-dot cpu"} />{view.yourTurn ? "YOUR TURN — SELECT A STAT" : `WAITING FOR ${state.theirName.toUpperCase()}`}</div>}
          </>}
      </section>
    </main>;
  }

  const waiting = state.phase === "waiting";
  const busy = state.phase === "connecting";
  const copy = () => navigator.clipboard?.writeText(state.code).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  return <main className="shell subpage fit-page">
    <header className="page-header"><button className="back-link" onClick={exit}><ArrowLeft size={17} /> BACK TO HUB</button><p className="eyebrow">PRIVATE ROOM · TWO PLAYER</p><h1>Online duel</h1></header>
    <div className="online-layout">
      <div className="online-art">
        <div className="online-status-copy">
          <span className="online-badge"><span className="online-dot" aria-hidden="true" /><Radio size={13} /> {waiting ? "ROOM ACTIVE" : "OPEN CHANNEL"}</span>
          <p className="online-channel-sub">{waiting ? "Waiting for challenger to connect" : "Encrypted 1v1 private match"}</p>
        </div>
      </div>
      <section className="online-panel">
        {state.notice && <div className="connection-alert"><Info size={17} /><span><small>{state.notice}</small></span></div>}
        {waiting ? <div className="online-actions">
          <p className="eyebrow">ROOM CREATED · SHARE CODE</p>
          <div className="room-code" aria-label="Room code">{state.code}</div>
          <p className="hint">Send this 6-character code to your friend. The duel starts automatically when they join.</p>
          <button className="button button-primary" onClick={copy}><Copy size={15} /> {copied ? "CODE COPIED" : "COPY ROOM CODE"}</button>
          <button className="button button-quiet" onClick={() => { leave(); }}>CANCEL ROOM</button>
        </div> : <>
          <label className="form-label">CALLSIGN / DISPLAY NAME<input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" /></label>
          <div className="online-card-block">
            <div className="online-block-head"><Users size={14} /><span>HOST A PRIVATE MATCH</span></div>
            <button className="button button-primary" disabled={busy} onClick={() => { remember(); create(name); }}><Zap size={16} /> {busy ? "CONNECTING..." : "CREATE PRIVATE ROOM"}</button>
          </div>
          <div className="separator"><span>OR JOIN A FRIEND</span></div>
          <div className="online-card-block">
            <label className="form-label">ENTER 6-CHARACTER ROOM CODE<input value={code} maxLength={6} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="E.G. A7K2QF" /></label>
            <button className="button button-secondary" disabled={busy || !ROOM_CODE_PATTERN.test(code)} onClick={() => { remember(); join(code, name); }}><ArrowRight size={15} /> JOIN ROOM</button>
          </div>
        </>}
        <p className="online-footnote"><ShieldCheck size={14} /><span><LockKeyhole size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />Rooms are private and expire when a player leaves. All rounds are server-verified.</span></p>
      </section>
    </div>
  </main>;
}