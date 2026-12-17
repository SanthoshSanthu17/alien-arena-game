import { useMemo } from "react";

// Living backdrop: a perspective grid floor rushing toward the player, drifting colour orbs and rising sparks.
// Everything is CSS-driven and reacts to the --tx / --ty parallax variables.
export function Ambient() {
  const sparks = useMemo(() => Array.from({ length: 16 }, (_, i) => ({
    left: `${(i * 37 + 11) % 97}%`,
    size: `${0.3 + ((i * 7) % 5) * 0.12}rem`,
    delay: `${-((i * 13) % 17)}s`,
    duration: `${9 + ((i * 5) % 9)}s`,
  })), []);
  return <div className="ambient" aria-hidden="true">
    <i className="amb-orb orb-a" /><i className="amb-orb orb-b" /><i className="amb-orb orb-c" />
    <div className="amb-floor"><i /></div>
    <div className="amb-sparks">{sparks.map((spark, index) => <span key={index} style={{ left: spark.left, width: spark.size, height: spark.size, animationDelay: spark.delay, animationDuration: spark.duration }} />)}</div>
    <div className="amb-vignette" />
  </div>;
}
