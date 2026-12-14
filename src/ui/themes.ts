export interface LogoTheme {
  id: string;
  name: string;
  glowSoft: string;
  logoFilter: string;
}

export const THEME_CYCLE_MS = 3000;

export const UI_THEMES: LogoTheme[] = [
  {
    id: "volt-lime",
    name: "Volt Lime",
    glowSoft: "rgba(168, 255, 77, 0.28)",
    logoFilter: "hue-rotate(-14deg) saturate(1.1) brightness(1.08)",
  },
  {
    id: "solar-orange",
    name: "Solar Orange",
    glowSoft: "rgba(255, 158, 68, 0.28)",
    logoFilter: "hue-rotate(-112deg) saturate(1.25) brightness(1.1)",
  },
  {
    id: "neon-amethyst",
    name: "Neon Amethyst",
    glowSoft: "rgba(194, 133, 255, 0.28)",
    logoFilter: "hue-rotate(132deg) saturate(1.2) brightness(1.1)",
  },
  {
    id: "cyber-magenta",
    name: "Cyber Magenta",
    glowSoft: "rgba(255, 110, 180, 0.28)",
    logoFilter: "hue-rotate(188deg) saturate(1.2) brightness(1.1)",
  },
  {
    id: "emerald-mint",
    name: "Emerald Mint",
    glowSoft: "rgba(77, 255, 184, 0.28)",
    logoFilter: "hue-rotate(24deg) saturate(1.1) brightness(1.08)",
  },
  {
    id: "cobalt-blue",
    name: "Cobalt Blue",
    glowSoft: "rgba(102, 179, 255, 0.28)",
    logoFilter: "hue-rotate(84deg) saturate(1.25) brightness(1.1)",
  },
  {
    id: "imperial-gold",
    name: "Imperial Gold",
    glowSoft: "rgba(255, 210, 87, 0.28)",
    logoFilter: "hue-rotate(-92deg) saturate(1.18) brightness(1.1)",
  },
  {
    id: "arctic-silver",
    name: "Arctic Silver",
    glowSoft: "rgba(230, 240, 250, 0.24)",
    logoFilter: "saturate(0.15) brightness(1.24)",
  },
  {
    id: "aurora-cyan",
    name: "Aurora Cyan",
    glowSoft: "rgba(92, 235, 255, 0.28)",
    logoFilter: "hue-rotate(52deg) saturate(1.18) brightness(1.1)",
  },
];

export function applyThemeToRoot(theme: LogoTheme): void {
  const root = document.documentElement.style;
  root.setProperty("--logo-glow-soft", theme.glowSoft);
  root.setProperty("--logo-filter", theme.logoFilter);
}
