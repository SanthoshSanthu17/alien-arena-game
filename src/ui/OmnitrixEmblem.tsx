export type EmblemTone = "green" | "hazard" | "red";

export function OmnitrixEmblem({ tone = "green", className = "", onPowerUp }: {
  tone?: EmblemTone;
  className?: string;
  onPowerUp?: () => void;
}) {
  const image = <span className={`omni omni-${tone} ${className}`.trim()} aria-hidden="true"><img className="omni-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} /></span>;
  if (!onPowerUp) return image;
  return <button type="button" className="omni-button" aria-label="Activate Omnitrix" onClick={onPowerUp}>{image}</button>;
}