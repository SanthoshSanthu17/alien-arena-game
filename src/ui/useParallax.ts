import { useEffect } from "react";

// Drives the 3D feel of the whole game. It publishes two numbers, --tx and --ty (each -1..1), on the document root.
// Sources, in order: a finger or pointer dragging over the screen, the phone's tilt sensor, then a gentle automatic sway
// so the scene is always alive. Every 3D surface in the stylesheet reads these two variables.
export function useParallax(enabled: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    if (!enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.style.setProperty("--tx", "0");
      root.style.setProperty("--ty", "0");
      return;
    }
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    let x = 0, y = 0, inputX = 0, inputY = 0, lastInput = -10000, raf = 0;
    const onPointer = (event: PointerEvent) => {
      inputX = clamp((event.clientX / window.innerWidth - 0.5) * 2);
      inputY = clamp((event.clientY / window.innerHeight - 0.5) * 2);
      lastInput = performance.now();
    };
    const onTilt = (event: DeviceOrientationEvent) => {
      if (event.gamma === null || event.beta === null) return;
      inputX = clamp(event.gamma / 22);
      inputY = clamp((event.beta - 50) / 22);
      lastInput = performance.now();
    };
    const loop = (now: number) => {
      const idle = now - lastInput > 2600;
      const targetX = idle ? Math.sin(now / 2700) * 0.5 : inputX;
      const targetY = idle ? Math.cos(now / 3400) * 0.32 : inputY;
      x += (targetX - x) * 0.07;
      y += (targetY - y) * 0.07;
      root.style.setProperty("--tx", x.toFixed(3));
      root.style.setProperty("--ty", y.toFixed(3));
      raf = window.requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      window.cancelAnimationFrame(raf);
      if (!document.hidden) raf = window.requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    raf = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onTilt);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);
}
