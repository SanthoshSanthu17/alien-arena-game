import { useId, useState } from "react";

// Original Omnitrix-inspired emblem. This is the single place to swap the logo:
// every screen renders <OmnitrixEmblem />, and public/favicon.svg mirrors this artwork.
export type EmblemTone = "green" | "hazard" | "red";

// The AI / opponent mark: the supplied logo at public/omnitrix-logo.png (transparent PNG).
export function RivalEmblem({ className = "" }: { className?: string }) {
  return <img className={`omni-logo ${className}`.trim()} src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" aria-hidden="true" draggable={false} />;
}

const TICK_ANGLES = Array.from({ length: 24 }, (_, index) => index * 15);

export function OmnitrixEmblem({ spin = false, tone = "green", onPowerUp }: {
  spin?: boolean;
  tone?: EmblemTone;
  onPowerUp?: () => void;
}) {
  const id = useId().replace(/:/g, "");
  const [charge, setCharge] = useState(0);
  const svg = <svg className="omni-svg" viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: "var(--silver)" }} />
        <stop offset=".5" style={{ stopColor: "var(--steel)" }} />
        <stop offset="1" style={{ stopColor: "var(--silver)" }} />
      </linearGradient>
      <radialGradient id={`${id}-core`}>
        <stop offset="0" stopColor="#f2fff5" />
        <stop offset=".5" style={{ stopColor: "var(--omni-core)" }} />
        <stop offset="1" style={{ stopColor: "color-mix(in srgb, var(--omni-core) 30%, black)" }} />
      </radialGradient>
    </defs>
    <g className="omni-dial">
      <circle className="omni-ring" cx="60" cy="60" r="55" style={{ stroke: `url(#${id}-metal)` }} />
      {TICK_ANGLES.map((angle) => <line key={angle} className="omni-tick" x1="60" y1="12" x2="60" y2="17" transform={`rotate(${angle} 60 60)`} />)}
    </g>
    <circle className="omni-face" cx="60" cy="60" r="41" />
    <g className="omni-core">
      <path className="omni-glass" d="M40 33H80L66 60L80 87H40L54 60Z" style={{ fill: `url(#${id}-core)` }} />
      <circle cx="60" cy="60" r="4" fill="#f2fff5" />
    </g>
    {charge > 0 && <g key={charge} className="omni-pulse"><circle className="omni-burst" cx="60" cy="60" r="38" /><circle className="omni-shock" cx="60" cy="60" r="50" /></g>}
  </svg>;
  const className = `omni omni-${tone}${spin ? " omni-spin" : ""}`;
  if (!onPowerUp) return <span className={className} aria-hidden="true">{svg}</span>;
  return <button type="button" className={`${className} omni-button`} aria-label="Activate Omnitrix" onClick={() => { setCharge((value) => value + 1); onPowerUp(); }}>{svg}</button>;
}