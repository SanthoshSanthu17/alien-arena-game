export type EmblemTone = "green" | "hazard" | "red";

export function OmnitrixEmblem({ tone = "green", className = "", onPowerUp }: {
  tone?: EmblemTone;
  className?: string;
  onPowerUp?: () => void;
}) {
  const image = <img className={`omni-logo omni-${tone} ${className}`.trim()} src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" aria-hidden="true" draggable={false} />;
  if (!onPowerUp) return image;
  return <button type="button" className="omni-button" aria-label="Activate Omnitrix" onClick={onPowerUp}>{image}</button>;
}