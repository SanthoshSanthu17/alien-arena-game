import { History as HistoryIcon, Settings2 } from "lucide-react";

export function HudHeader({ status, historyCount, onHistory, onSettings, onLogo }: {
  status: string;
  historyCount: number;
  onHistory: () => void;
  onSettings: () => void;
  onLogo: () => void;
}) {
  return <header className="hud">
    <div className="hud-top">
      <span className="hud-pill hud-status"><i />{status}</span>
      <div className="hud-actions">
        <span className="hud-btn-wrap">
          <button type="button" className="hud-btn" onClick={onHistory} aria-haspopup="dialog" aria-label={`Match history, ${historyCount} saved`}><HistoryIcon size={18} /></button>
          {historyCount > 0 && <span className="icon-badge" aria-hidden="true">{historyCount}</span>}
        </span>
        <span className="hud-btn-wrap"><button type="button" className="hud-btn" onClick={onSettings} aria-label="Settings"><Settings2 size={18} /></button></span>
      </div>
    </div>
    <div className="hud-logo-wrap">
      <button type="button" className="hud-logo" onClick={onLogo} aria-label="Alien Arena. Activate the Omnitrix">
        <img src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} />
      </button>
    </div>
  </header>;
}