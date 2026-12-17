import { CircleHelp, Gift, History as HistoryIcon, Settings2 } from "lucide-react";

export function HudHeader({ status, historyCount, giftReady, onHistory, onSettings, onHelp, onGift }: {
  status: string;
  historyCount: number;
  giftReady: boolean;
  onHistory: () => void;
  onSettings: () => void;
  onHelp: () => void;
  onGift: () => void;
}) {
  return <header className="hud">
    <span className="hud-pill hud-status"><i />{status}</span>
    <div className="hud-actions">
      <span className="hud-btn-wrap"><button type="button" className="hud-btn" onClick={onGift} aria-label="Daily reward"><Gift size={18} /></button>{giftReady && <span className="icon-badge dot" aria-hidden="true" />}</span>
      <span className="hud-btn-wrap"><button type="button" className="hud-btn" onClick={onHelp} aria-label="How to play"><CircleHelp size={18} /></button></span>
      <span className="hud-btn-wrap">
        <button type="button" className="hud-btn" onClick={onHistory} aria-haspopup="dialog" aria-label={`Match history, ${historyCount} saved`}><HistoryIcon size={18} /></button>
        {historyCount > 0 && <span className="icon-badge" aria-hidden="true">{historyCount > 99 ? "99+" : historyCount}</span>}
      </span>
      <span className="hud-btn-wrap"><button type="button" className="hud-btn" onClick={onSettings} aria-label="Settings"><Settings2 size={18} /></button></span>
    </div>
  </header>;
}

// The Omnitrix logo floats above a soft halo and tilts with the device (or finger) in 3D.
export function LogoStage({ onLogo }: { onLogo: () => void }) {
  return <div className="logo-stage">
    <span className="logo-halo" aria-hidden="true" />
    <button type="button" className="hud-logo" onClick={onLogo} aria-label="Alien Arena. Activate the Omnitrix">
      <img src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} />
    </button>
    <span className="logo-shadow" aria-hidden="true" />
  </div>;
}
