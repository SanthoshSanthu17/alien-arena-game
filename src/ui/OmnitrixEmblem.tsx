export function OmnitrixEmblem({ className = "", onPowerUp }: { className?: string; onPowerUp?: () => void }) {
  const image = <img className={`omni-logo ${className}`.trim()} src={`${import.meta.env.BASE_URL}omnitrix-emblem.png`} alt="" aria-hidden="true" draggable={false} />;
  if (!onPowerUp) return image;
  return <button type="button" className="omni-button" aria-label="Activate Omnitrix" onClick={onPowerUp}>{image}</button>;
}