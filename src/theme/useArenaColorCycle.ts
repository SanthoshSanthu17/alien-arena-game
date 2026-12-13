import { useEffect, useState } from "react";

export interface ArenaPalette {
  id: string;
  name: string;
  accent: string;
  glow: string;
  surfaceTint: string;
  borderTint: string;
  ctaText: string;
}

export const ARENA_PALETTES: readonly ArenaPalette[] = [
  {
    id: "omnitrix-emerald",
    name: "Omnitrix Emerald",
    accent: "#22c55e",
    glow: "#4ade80",
    surfaceTint: "rgba(34, 197, 94, 0.14)",
    borderTint: "rgba(34, 197, 94, 0.48)",
    ctaText: "#04130a",
  },
  {
    id: "plasma-cyan",
    name: "Plasma Cyan",
    accent: "#06b6d4",
    glow: "#38bdf8",
    surfaceTint: "rgba(6, 182, 212, 0.14)",
    borderTint: "rgba(6, 182, 212, 0.48)",
    ctaText: "#03131a",
  },
  {
    id: "solar-amber",
    name: "Solar Amber",
    accent: "#f59e0b",
    glow: "#fbbf24",
    surfaceTint: "rgba(245, 158, 11, 0.14)",
    borderTint: "rgba(245, 158, 11, 0.48)",
    ctaText: "#170e02",
  },
  {
    id: "hyper-violet",
    name: "Hyper Violet",
    accent: "#a855f7",
    glow: "#c084fc",
    surfaceTint: "rgba(168, 85, 247, 0.14)",
    borderTint: "rgba(168, 85, 247, 0.48)",
    ctaText: "#ffffff",
  },
  {
    id: "crimson-core",
    name: "Crimson Core",
    accent: "#ef4444",
    glow: "#f87171",
    surfaceTint: "rgba(239, 68, 68, 0.14)",
    borderTint: "rgba(239, 68, 68, 0.48)",
    ctaText: "#ffffff",
  },
  {
    id: "electric-magenta",
    name: "Electric Magenta",
    accent: "#ec4899",
    glow: "#f472b6",
    surfaceTint: "rgba(236, 72, 153, 0.14)",
    borderTint: "rgba(236, 72, 153, 0.48)",
    ctaText: "#ffffff",
  },
  {
    id: "cobalt-pulse",
    name: "Cobalt Pulse",
    accent: "#3b82f6",
    glow: "#60a5fa",
    surfaceTint: "rgba(59, 130, 246, 0.14)",
    borderTint: "rgba(59, 130, 246, 0.48)",
    ctaText: "#ffffff",
  },
  {
    id: "toxic-lime",
    name: "Toxic Lime",
    accent: "#84cc16",
    glow: "#a3e635",
    surfaceTint: "rgba(132, 204, 22, 0.14)",
    borderTint: "rgba(132, 204, 22, 0.48)",
    ctaText: "#0b1402",
  },
  {
    id: "flare-orange",
    name: "Flare Orange",
    accent: "#f97316",
    glow: "#fb923c",
    surfaceTint: "rgba(249, 115, 22, 0.14)",
    borderTint: "rgba(249, 115, 22, 0.48)",
    ctaText: "#180a02",
  },
  {
    id: "arctic-mint",
    name: "Arctic Mint",
    accent: "#14b8a6",
    glow: "#2dd4bf",
    surfaceTint: "rgba(20, 184, 166, 0.14)",
    borderTint: "rgba(20, 184, 166, 0.48)",
    ctaText: "#031513",
  },
] as const;

export interface UseArenaColorCycleOptions {
  intervalMs?: number;
  enabled?: boolean;
}

export function useArenaColorCycle(options: UseArenaColorCycleOptions = {}) {
  const { intervalMs = 3000, enabled = true } = options;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!enabled) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ARENA_PALETTES.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [intervalMs, enabled]);

  useEffect(() => {
    const active = ARENA_PALETTES[index];
    const root = document.documentElement;
    root.style.setProperty("--aa-accent", active.accent);
    root.style.setProperty("--aa-glow", active.glow);
    root.style.setProperty("--aa-surface-tint", active.surfaceTint);
    root.style.setProperty("--aa-border-tint", active.borderTint);
    root.style.setProperty("--aa-cta-text", active.ctaText);
    root.dataset.arenaTheme = active.id;
  }, [index]);

  return {
    activePalette: ARENA_PALETTES[index],
    paletteIndex: index,
    totalPalettes: ARENA_PALETTES.length,
    setPaletteIndex: setIndex,
  };
}
