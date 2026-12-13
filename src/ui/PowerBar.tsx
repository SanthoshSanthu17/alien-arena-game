import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { CircleHelp, Lock, Zap } from "lucide-react";
import { registerBackClose } from "./backStack";

export type PowerState = "ready" | "armed" | "used" | "locked" | "waiting";

interface Power {
  state: PowerState;
  name: string;
  // Shown as the title of the full description (defaults to name), and in place of the cost while armed.
  heading?: string;
  badge?: string;
  cost: number;
  // One short line under the name; the full description opens on tap and hold.
  note: string;
  description: string;
  onUse: () => void;
}

// Pressing and holding for about half a second opens the full description instead of using the power.
function useLongPress(onLongPress: () => void, delay = 480) {
  const timer = useRef<number | undefined>(undefined);
  const fired = useRef(false);
  const clear = () => window.clearTimeout(timer.current);
  return {
    onPointerDown: () => { fired.current = false; clear(); timer.current = window.setTimeout(() => { fired.current = true; onLongPress(); }, delay); },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onClickCapture: (event: MouseEvent) => { if (fired.current) { fired.current = false; event.preventDefault(); event.stopPropagation(); } },
  };
}

function PowerButton({ kind, power, icon, onInfo }: { kind: "ability" | "hint"; power: Power; icon: ReactNode; onInfo: () => void }) {
  const press = useLongPress(onInfo);
  // Locked and waiting buttons stay focusable (aria-disabled) so holding one still explains it.
  const inactive = power.state === "locked" || power.state === "waiting" || power.state === "used";
  return <button type="button" className={`power power-${kind} is-${power.state}`} aria-disabled={inactive} aria-pressed={kind === "ability" ? power.state === "armed" : undefined}
    title={power.description} onClick={() => { if (!inactive) power.onUse(); }} {...press}>
    <span className="power-icon">{power.state === "locked" ? <Lock size={16} /> : icon}</span>
    <span className="power-copy"><b>{power.name}</b><small>{power.note}</small></span>
    <span className="power-cost">{power.badge ?? <><Zap size={11} aria-hidden="true" />{power.cost}</>}</span>
  </button>;
}

// Arena ability and hint, side by side under the card.
export function PowerBar({ ability, hint }: { ability: Power; hint: Power }) {
  const [sheet, setSheet] = useState<"ability" | "hint" | null>(null);
  useEffect(() => {
    if (!sheet) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setSheet(null); };
    window.addEventListener("keydown", closeOnEscape);
    const unregister = registerBackClose(() => setSheet(null));
    return () => { window.removeEventListener("keydown", closeOnEscape); unregister(); };
  }, [sheet]);
  const open = sheet === "ability" ? ability : sheet === "hint" ? hint : null;
  return <>
    <div className="power-bar">
      <PowerButton kind="ability" power={ability} icon={<Zap size={17} />} onInfo={() => setSheet("ability")} />
      <PowerButton kind="hint" power={hint} icon={<CircleHelp size={17} />} onInfo={() => setSheet("hint")} />
    </div>
    {open && <div className="modal-shade" role="presentation" onClick={() => setSheet(null)}>
      <section className="modal leave-modal power-sheet" role="dialog" aria-modal="true" aria-labelledby="power-sheet-title" onClick={(event) => event.stopPropagation()}>
        <p className="eyebrow">{sheet === "ability" ? "ARENA ABILITY" : "HINT"} · {open.cost} ENERGY</p>
        <h3 id="power-sheet-title">{open.heading ?? open.name}</h3>
        <p>{open.description}</p>
        <button type="button" className="button button-primary" onClick={() => setSheet(null)} autoFocus>GOT IT</button>
      </section>
    </div>}
  </>;
}
