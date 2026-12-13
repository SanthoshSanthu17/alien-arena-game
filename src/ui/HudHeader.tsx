import { History as HistoryIcon, Settings2 } from "lucide-react";

// Top section of the home screen: a metallic sci-fi frame with the Alien Arena logo hanging over its lower edge, the
// connection status on the left and history / settings on the right. The frame is one SVG that scales with the screen;
// on wide screens it stops growing and a plain band continues to the edges (see .hud-wing in styles.css).
export function HudHeader({ status, historyCount, onHistory, onSettings, onLogo }: {
  status: string;
  historyCount: number;
  onHistory: () => void;
  onSettings: () => void;
  onLogo: () => void;
}) {
  return <header className="hud">
    <div className="hud-row">
      <div className="hud-wing" />
      <div className="hud-core">
        <svg className="hud-frame" viewBox="0 0 660 140" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="hud-band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f3438" /><stop offset=".65" stopColor="#112023" /><stop offset="1" stopColor="#0c181a" /></linearGradient>
            <linearGradient id="hud-lip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9cb2b3" /><stop offset=".3" stopColor="#4a6568" /><stop offset="1" stopColor="#16252a" /></linearGradient>
          </defs>
          <path d="M0 0H660V98H480L458 114H202L180 98H0Z" fill="url(#hud-band)" />
          <path d="M0 98H180L202 114H458L480 98H660V107H484L462 123H198L176 107H0Z" fill="url(#hud-lip)" />
          <path d="M0 98.5H180L202 114.5H458L480 98.5H660" fill="none" stroke="#d3e3e3" strokeOpacity=".5" />
          <g fill="none" strokeLinejoin="round">
            <path d="M190 0L228 46H266M470 0L432 46H394" stroke="#3e6163" strokeWidth="1.8" />
            <path d="M204 0L236 40H266M456 0L424 40H394" stroke="#223639" strokeWidth="1.3" />
          </g>
          <g fill="#43ff86">
            <circle cx="201" cy="14" r="2.4" /><circle cx="211" cy="26" r="2.4" /><circle cx="459" cy="14" r="2.4" /><circle cx="449" cy="26" r="2.4" />
          </g>
          <g fill="#3dff7c" fillOpacity=".28">
            <rect x="30" y="97" width="48" height="9" rx="3" /><rect x="216" y="114" width="46" height="10" rx="3" /><rect x="398" y="114" width="46" height="10" rx="3" /><rect x="632" y="97" width="28" height="9" rx="3" />
          </g>
          <g fill="#3dff7c">
            <rect x="36" y="100.5" width="36" height="3" rx="1.5" /><rect x="636" y="100.5" width="24" height="3" rx="1.5" />
            <path d="M224 117h5l-3 5h-5zM233 117h5l-3 5h-5zM242 117h5l-3 5h-5zM251 117h5l-3 5h-5z" />
            <path d="M408 117h5l-3 5h-5zM417 117h5l-3 5h-5zM426 117h5l-3 5h-5zM435 117h5l-3 5h-5z" />
          </g>
        </svg>
        <button type="button" className="hud-logo" onClick={onLogo} aria-label="Alien Arena. Activate the Omnitrix">
          <img src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} />
        </button>
      </div>
      <div className="hud-wing" />
    </div>
    <span className="hud-pill hud-status"><i />{status}</span>
    <div className="hud-actions">
      <span className="hud-btn-wrap">
        <button type="button" className="hud-btn" onClick={onHistory} aria-haspopup="dialog" aria-label={`Match history, ${historyCount} saved`}><HistoryIcon size={18} /></button>
        {historyCount > 0 && <span className="icon-badge" aria-hidden="true">{historyCount}</span>}
      </span>
      <span className="hud-btn-wrap"><button type="button" className="hud-btn" onClick={onSettings} aria-label="Settings"><Settings2 size={18} /></button></span>
    </div>
  </header>;
}
