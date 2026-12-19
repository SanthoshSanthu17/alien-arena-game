import { Crown, Gift } from "lucide-react";

// Profile banner: rank badge, level, XP progress, plus the daily reward button.
export function HudHeader({ rankName, level, xpLabel, xpPercent, color, giftReady, onRank, onGift }: {
  rankName: string;
  level: number;
  xpLabel: string;
  xpPercent: number;
  color: string;
  giftReady: boolean;
  onRank: () => void;
  onGift: () => void;
}) {
  return <header className="hud">
    <button type="button" className="rank-chip" onClick={onRank} aria-label={`Level ${level} ${rankName}. View rank roadmap`} style={{ ["--badge-color" as string]: color }}>
      <span className="rank-hex"><Crown size={19} /></span>
      <span className="rank-copy">
        <span className="rank-top"><b>LV {level} · {rankName.toUpperCase()}</b><em>{xpLabel}</em></span>
        <span className="rank-bar"><i style={{ width: `${xpPercent}%` }} /></span>
      </span>
    </button>
    <span className="hud-btn-wrap">
      <button type="button" className="hud-btn" onClick={onGift} aria-label="Daily reward"><Gift size={20} /></button>
      {giftReady && <span className="icon-badge dot" aria-hidden="true" />}
    </span>
  </header>;
}
