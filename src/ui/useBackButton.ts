import { useEffect, useRef } from "react";

// Makes the phone's back button navigate inside the game instead of leaving it.
// `onBack` returns true when the game handled the press (closed a dialog, went to another screen) and false when the
// player is already at the top level, in which case the app is allowed to close.
//
// How it works: the page keeps one extra "guard" entry on top of the browser history. Pressing back pops it, we handle the
// press, and put the guard back. Browsers ignore history entries added before the first tap, so the guard is added on the
// first interaction.
export function useBackButton(onBack: () => boolean) {
  const handler = useRef(onBack);
  handler.current = onBack;
  useEffect(() => {
    let leaving = false;
    let armed = false;
    const events = ["pointerdown", "touchend", "keydown"] as const;
    const arm = () => {
      if (armed) return;
      armed = true;
      events.forEach((name) => window.removeEventListener(name, arm));
      if (history.state?.alienArena === "guard") return; // still there after a refresh
      history.replaceState({ alienArena: "base" }, "");
      history.pushState({ alienArena: "guard" }, "");
    };
    events.forEach((name) => window.addEventListener(name, arm, { passive: true }));
    const onPop = (event: PopStateEvent) => {
      if (leaving || event.state?.alienArena !== "base") return;
      if (handler.current()) history.pushState({ alienArena: "guard" }, "");
      else { leaving = true; history.back(); }
    };
    window.addEventListener("popstate", onPop);
    return () => {
      events.forEach((name) => window.removeEventListener(name, arm));
      window.removeEventListener("popstate", onPop);
    };
  }, []);
}
