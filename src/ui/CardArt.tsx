import { useState, type CSSProperties } from "react";
import { artworkAspect, artworkTint } from "../data/artworkAspect";
import { artworkSlug, getArtworkUrl } from "../data/artwork";
import type { Card } from "../data/cards";

export function IconMark({ card, large = false }: { card: Card; large?: boolean }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = photoFailed ? null : getArtworkUrl(card);
  const [light, shade] = ["#b9ed75", "#518e58"];
  const variant = card.rank % 4;
  const eyePositions = card.rank % 3 === 0 ? [70, 90, 110] : [74, 106];
  const headPath = [
    "M58 54 Q55 19 90 18 Q125 19 122 54 L117 86 Q106 107 90 112 Q74 107 63 86 Z",
    "M60 51 Q60 17 90 13 Q120 17 120 51 L115 83 Q105 106 90 110 Q75 106 65 83 Z",
    "M62 43 L76 19 L104 19 L118 43 L115 84 L90 111 L65 84 Z",
    "M56 51 Q57 20 90 16 Q123 20 124 51 L115 81 Q107 104 90 109 Q73 104 65 81 Z",
  ][variant];
  if (photo) return <div className={`artwork has-photo ${large ? "artwork-large" : ""}`} style={{ "--art": `url(${photo})` } as React.CSSProperties}>
    <img className="card-photo" src={photo} alt={`${card.name} artwork`} loading="lazy" decoding="async" onError={() => setPhotoFailed(true)} />
  </div>;
  return <div className={`artwork ${large ? "artwork-large" : ""}`} aria-label={`Original generated alien portrait for ${card.name}`}>
    <svg className="portrait-svg" viewBox="0 0 180 140" aria-hidden="true">
      <defs>
        <linearGradient id={`skin-${card.id}`} x1="0" x2="1" y1="0" y2="1"><stop stopColor={light} /><stop offset="1" stopColor={shade} /></linearGradient>
        <radialGradient id={`glow-${card.id}`}><stop stopColor={light} stopOpacity=".5" /><stop offset="1" stopColor={light} stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="90" cy="61" r="67" fill={`url(#glow-${card.id})`} />
      <path d="M22 143 Q30 111 60 105 L70 98 L110 98 L120 105 Q150 111 158 143Z" fill="#14231f" stroke={shade} strokeWidth="2" />
      <path d="M77 91 L76 111 Q90 124 104 111 L103 91Z" fill={`url(#skin-${card.id})`} />
      {variant === 0 && <path d="M70 31 L61 10 L82 24 M110 31 L119 10 L98 24" fill={shade} stroke={light} strokeWidth="2" />}
      {variant === 1 && <path d="M78 20 L82 3 L89 18 M101 20 L108 3 L108 23" fill="none" stroke={light} strokeWidth="4" strokeLinecap="round" />}
      {variant === 2 && <path d="M63 40 L45 31 L61 57 M117 40 L135 31 L119 57" fill={shade} stroke={light} strokeWidth="2" />}
      {variant === 3 && <path d="M68 28 Q90 5 112 28 L108 39 Q90 26 72 39Z" fill={shade} stroke={light} strokeWidth="2" />}
      <path d={headPath} fill={`url(#skin-${card.id})`} stroke={light} strokeWidth="2" />
      <path d="M65 56 Q90 43 115 56" fill="none" stroke="#f4ffe4" strokeOpacity=".32" strokeWidth="2" />
      {eyePositions.map((x, index) => <g key={x}>
        <ellipse cx={x} cy={63 + (index % 2) * 2} rx={eyePositions.length === 3 ? 5 : 8} ry="4.3" fill="#10201d" />
        <circle cx={x} cy={63 + (index % 2) * 2} r="1.8" fill="#f3ffb2" />
      </g>)}
      <path d="M78 83 Q90 88 102 83 M84 96 Q90 99 96 96" fill="none" stroke="#17231f" strokeWidth="2" strokeLinecap="round" />
      <path d={`M${variant % 2 ? 72 : 108} 73 L${variant % 2 ? 80 : 100} 78`} stroke="#efffcf" strokeOpacity=".55" strokeWidth="2" />
      <path d="M44 129 Q90 116 136 129" fill="none" stroke={light} strokeOpacity=".6" strokeWidth="2" />
    </svg>
  </div>;
}
// Battle-card portrait. Every card shares the same arena backdrop; only a soft glow in the character's own colour changes.
// The sprite is sized to the frame's height, so every character (tall, wide or tiny) uses the full card height.
// Very wide sprites may lose a little off the sides (see --keep-width in styles.css) instead of leaving an empty band above them.
export function FighterArt({ card }: { card: Card }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const [measured, setMeasured] = useState<number | null>(null);
  const photo = photoFailed ? null : getArtworkUrl(card);
  if (!photo) return <div className="fighter-art"><IconMark card={card} large /></div>;
  const slug = artworkSlug(card.name);
  const aspect = artworkAspect[slug] ?? measured ?? 0.75;
  return <div className="fighter-art has-aura" style={{ "--tint": artworkTint[slug] ?? "120, 190, 140", "--sprite-aspect": aspect } as CSSProperties}>
    <img className="fighter-sprite" src={photo} alt={`${card.name} artwork`} decoding="async" draggable={false}
      onLoad={(event) => setMeasured(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
      onError={() => setPhotoFailed(true)} />
  </div>;
}
