import { useEffect, useRef, useState, type ReactNode } from "react";
import { Zap } from "lucide-react";
import { formatStat, stats, statLabels, type Card, type Stat } from "../data/cards";
import { FighterArt } from "./CardArt";

export type StatTone = "win" | "lose" | "tie" | "incoming" | "chosen";
type HintOdds = Record<Stat, number>;

const statValue = (card: Card, stat: Stat) => (stat === "rank" ? card.rank : card[stat]);

interface BattleCardProps {
  card: Card;
  side: "mine" | "rival";
  // When onPick is set the stat tiles are buttons. They only respond while `pickable` is true.
  onPick?: (stat: Stat) => void;
  pickable?: boolean;
  // The tile to highlight, and how: the player's pick, the computer's incoming pick, or the round result.
  focusStat?: Stat | null;
  tone?: StatTone;
  // Arena hint: win chance per stat, and the stat with the best chance.
  odds?: HintOdds | null;
  bestStat?: Stat | null;
}

// Full-size battle card in the same style as the profile card: blurred backdrop, sharp sprite filling the art frame,
// rank and name, a two-column stat grid and the ability. On the player's card every stat tile is the button that plays it.
export function BattleCard({ card, side, onPick, pickable = false, focusStat = null, tone = "chosen", odds = null, bestStat = null }: BattleCardProps) {
  return <article className={`battle-card battle-card-${side}`}>
    <FighterArt card={card} />
    <header className="bc-head">
      <span className="bc-rank">Rank #{String(card.rank).padStart(2, "0")}</span>
      <h2 className="bc-name">{card.name}</h2>
    </header>
    <div className={`bc-stats ${onPick ? (pickable ? "is-pickable" : "is-locked") : ""} ${odds ? "has-odds" : ""}`.trim()} role="group" aria-label={`${card.name} stats`}>
      {stats.map((stat) => {
        const focused = focusStat === stat;
        const className = `bc-stat ${focused ? `is-focus tone-${tone}` : ""} ${odds && bestStat === stat ? "is-best" : ""}`.trim();
        const label = statLabels[stat];
        const value = formatStat(stat, statValue(card, stat));
        const content = <>
          <span className="bc-label">{label}</span>
          <b className="bc-value">{value}</b>
          {odds && <i className="bc-odds" aria-label={`${odds[stat]} percent win chance`}>{odds[stat]}%</i>}
        </>;
        return onPick
          ? <button key={stat} type="button" className={className} disabled={!pickable} onClick={() => onPick(stat)} aria-label={`Play ${label}, ${value}`}>{content}</button>
          : <div key={stat} className={className}>{content}</div>;
      })}
    </div>
    <div className="bc-ability"><span>ABILITY</span><b>{card.ability.name}</b></div>
  </article>;
}

// Your card and the rival card live in the same frame. The tabs are always there: before the reveal the rival card is face down,
// after it the stage switches to the rival card on its own. Switching (tabs or swipe) cross-fades the two cards.
export function DuelStage({ mine, rival, revealed, caption }: { mine: ReactNode; rival: ReactNode | null; revealed: boolean; caption: string }) {
  const [view, setView] = useState<"mine" | "rival">("mine");
  const hasRival = revealed && rival !== null;
  useEffect(() => { setView(hasRival ? "rival" : "mine"); }, [hasRival]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const end = event.changedTouches[0];
    // When the game is turned sideways by the landscape option, a visual swipe runs along the other screen axis.
    const turned = document.documentElement.classList.contains("force-landscape");
    const dx = turned ? end.clientY - start.y : end.clientX - start.x;
    const dy = turned ? -(end.clientX - start.x) : end.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) setView(dx < 0 ? "rival" : "mine");
  };
  return <div className="duel-stage" data-view={view} data-revealed={hasRival}>
    <div className="duel-tabs" role="tablist" aria-label="Choose which card to view">
      <button type="button" role="tab" aria-selected={view === "mine"} onClick={() => setView("mine")}>YOUR CARD</button>
      <button type="button" role="tab" aria-selected={view === "rival"} onClick={() => setView("rival")}>RIVAL CARD</button>
    </div>
    <p className="duel-caption">{caption}</p>
    <div className="duel-cards" onTouchStart={(event) => { const point = event.touches[0]; touch.current = { x: point.clientX, y: point.clientY }; }} onTouchEnd={onTouchEnd}>
      <div className="duel-slot slot-mine" aria-hidden={view !== "mine"}>{mine}</div>
      <div className="duel-slot slot-rival" aria-hidden={view !== "rival"}>{hasRival ? rival : <RivalBack />}</div>
    </div>
  </div>;
}

// Face-down rival card shown until the round is revealed.
function RivalBack() {
  return <article className="battle-card battle-card-back">
    <div className="back-plate"><img src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} /></div>
    <b className="back-title">RIVAL CARD</b>
    <small className="back-note">Revealed after your pick</small>
  </article>;
}

export function EnergyPips({ value, max = 5 }: { value: number; max?: number }) {
  return <span className="energy-pips" role="img" aria-label={`${value} of ${max} energy`}>
    <Zap size={12} aria-hidden="true" />
    {Array.from({ length: max }, (_, index) => <i key={index} className={index < value ? "on" : ""} />)}
  </span>;
}
