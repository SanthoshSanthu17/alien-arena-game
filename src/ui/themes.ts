export interface UiTheme {
  id: string;
  name: string;
  accent: string;
  bright: string;
  deep: string;
  bgTint: string;
  glow: string;
  glowSoft: string;
  border: string;
  borderSoft: string;
  ctaBg: string;
  cardBg: string;
  gridLine: string;
  logoFilter: string;
}

export const THEME_CYCLE_MS = 3000;

export const UI_THEMES: UiTheme[] = [
  {
    id: "volt-lime",
    name: "Volt Lime",
    accent: "#8cff26",
    bright: "#b8ff65",
    deep: "#1d470a",
    bgTint: "#0a1607",
    glow: "rgba(140, 255, 38, 0.45)",
    glowSoft: "rgba(140, 255, 38, 0.18)",
    border: "rgba(140, 255, 38, 0.62)",
    borderSoft: "rgba(140, 255, 38, 0.24)",
    ctaBg: "linear-gradient(180deg, rgba(72, 138, 20, 0.56), rgba(28, 56, 10, 0.82))",
    cardBg: "linear-gradient(135deg, rgba(24, 38, 20, 0.94), rgba(12, 18, 12, 0.96))",
    gridLine: "rgba(140, 255, 38, 0.075)",
    logoFilter: "hue-rotate(-14deg) saturate(1.15) brightness(1.04)",
  },
  {
    id: "crimson-red",
    name: "Crimson Red",
    accent: "#ff3344",
    bright: "#ff6e7a",
    deep: "#520a13",
    bgTint: "#1a0609",
    glow: "rgba(255, 51, 68, 0.48)",
    glowSoft: "rgba(255, 51, 68, 0.18)",
    border: "rgba(255, 51, 68, 0.65)",
    borderSoft: "rgba(255, 51, 68, 0.25)",
    ctaBg: "linear-gradient(180deg, rgba(168, 24, 38, 0.58), rgba(72, 10, 18, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(40, 18, 21, 0.94), rgba(18, 10, 12, 0.96))",
    gridLine: "rgba(255, 51, 68, 0.08)",
    logoFilter: "hue-rotate(-138deg) saturate(1.35) brightness(1.02)",
  },
  {
    id: "solar-orange",
    name: "Solar Orange",
    accent: "#ff7a1a",
    bright: "#ffa85c",
    deep: "#542306",
    bgTint: "#190b04",
    glow: "rgba(255, 122, 26, 0.48)",
    glowSoft: "rgba(255, 122, 26, 0.18)",
    border: "rgba(255, 122, 26, 0.65)",
    borderSoft: "rgba(255, 122, 26, 0.25)",
    ctaBg: "linear-gradient(180deg, rgba(176, 76, 14, 0.58), rgba(74, 30, 6, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(40, 24, 15, 0.94), rgba(18, 12, 9, 0.96))",
    gridLine: "rgba(255, 122, 26, 0.08)",
    logoFilter: "hue-rotate(-112deg) saturate(1.35) brightness(1.05)",
  },
  {
    id: "neon-amethyst",
    name: "Neon Amethyst",
    accent: "#a855ff",
    bright: "#cc94ff",
    deep: "#341261",
    bgTint: "#110720",
    glow: "rgba(168, 85, 255, 0.48)",
    glowSoft: "rgba(168, 85, 255, 0.18)",
    border: "rgba(168, 85, 255, 0.65)",
    borderSoft: "rgba(168, 85, 255, 0.25)",
    ctaBg: "linear-gradient(180deg, rgba(114, 44, 188, 0.58), rgba(46, 16, 84, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(30, 20, 44, 0.94), rgba(15, 11, 22, 0.96))",
    gridLine: "rgba(168, 85, 255, 0.08)",
    logoFilter: "hue-rotate(132deg) saturate(1.3) brightness(1.06)",
  },
  {
    id: "cyber-magenta",
    name: "Cyber Magenta",
    accent: "#ff2e88",
    bright: "#ff78b2",
    deep: "#570c2e",
    bgTint: "#1c0612",
    glow: "rgba(255, 46, 136, 0.48)",
    glowSoft: "rgba(255, 46, 136, 0.18)",
    border: "rgba(255, 46, 136, 0.65)",
    borderSoft: "rgba(255, 46, 136, 0.25)",
    ctaBg: "linear-gradient(180deg, rgba(176, 24, 92, 0.58), rgba(74, 10, 38, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(42, 18, 30, 0.94), rgba(19, 10, 15, 0.96))",
    gridLine: "rgba(255, 46, 136, 0.08)",
    logoFilter: "hue-rotate(188deg) saturate(1.35) brightness(1.05)",
  },
  {
    id: "emerald-mint",
    name: "Emerald Mint",
    accent: "#14e696",
    bright: "#68f7c0",
    deep: "#084730",
    bgTint: "#051711",
    glow: "rgba(20, 230, 150, 0.45)",
    glowSoft: "rgba(20, 230, 150, 0.18)",
    border: "rgba(20, 230, 150, 0.62)",
    borderSoft: "rgba(20, 230, 150, 0.24)",
    ctaBg: "linear-gradient(180deg, rgba(16, 132, 88, 0.56), rgba(8, 56, 38, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(16, 34, 28, 0.94), rgba(10, 18, 15, 0.96))",
    gridLine: "rgba(20, 230, 150, 0.075)",
    logoFilter: "hue-rotate(24deg) saturate(1.15) brightness(1.04)",
  },
  {
    id: "cobalt-blue",
    name: "Cobalt Blue",
    accent: "#2d8cff",
    bright: "#75b6ff",
    deep: "#0d2f66",
    bgTint: "#050f21",
    glow: "rgba(45, 140, 255, 0.48)",
    glowSoft: "rgba(45, 140, 255, 0.18)",
    border: "rgba(45, 140, 255, 0.65)",
    borderSoft: "rgba(45, 140, 255, 0.25)",
    ctaBg: "linear-gradient(180deg, rgba(24, 94, 188, 0.58), rgba(10, 38, 82, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(16, 28, 46, 0.94), rgba(9, 14, 23, 0.96))",
    gridLine: "rgba(45, 140, 255, 0.08)",
    logoFilter: "hue-rotate(84deg) saturate(1.35) brightness(1.06)",
  },
  {
    id: "imperial-gold",
    name: "Imperial Gold",
    accent: "#f5b82e",
    bright: "#ffd773",
    deep: "#523b08",
    bgTint: "#161105",
    glow: "rgba(245, 184, 46, 0.45)",
    glowSoft: "rgba(245, 184, 46, 0.18)",
    border: "rgba(245, 184, 46, 0.62)",
    borderSoft: "rgba(245, 184, 46, 0.24)",
    ctaBg: "linear-gradient(180deg, rgba(156, 112, 22, 0.56), rgba(66, 46, 8, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(36, 30, 17, 0.94), rgba(16, 14, 9, 0.96))",
    gridLine: "rgba(245, 184, 46, 0.075)",
    logoFilter: "hue-rotate(-92deg) saturate(1.25) brightness(1.06)",
  },
  {
    id: "arctic-silver",
    name: "Arctic Silver",
    accent: "#dce8f5",
    bright: "#ffffff",
    deep: "#334354",
    bgTint: "#0a1017",
    glow: "rgba(220, 232, 245, 0.42)",
    glowSoft: "rgba(220, 232, 245, 0.16)",
    border: "rgba(220, 232, 245, 0.62)",
    borderSoft: "rgba(220, 232, 245, 0.24)",
    ctaBg: "linear-gradient(180deg, rgba(168, 186, 206, 0.46), rgba(66, 82, 98, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(26, 33, 41, 0.94), rgba(13, 17, 22, 0.96))",
    gridLine: "rgba(220, 232, 245, 0.07)",
    logoFilter: "saturate(0.18) brightness(1.22)",
  },
  {
    id: "aurora-cyan",
    name: "Aurora Cyan",
    accent: "#14e0ff",
    bright: "#78efff",
    deep: "#084752",
    bgTint: "#041418",
    glow: "rgba(20, 224, 255, 0.46)",
    glowSoft: "rgba(20, 224, 255, 0.18)",
    border: "rgba(20, 224, 255, 0.65)",
    borderSoft: "rgba(20, 224, 255, 0.25)",
    ctaBg: "linear-gradient(180deg, rgba(16, 134, 158, 0.56), rgba(8, 56, 68, 0.84))",
    cardBg: "linear-gradient(135deg, rgba(15, 34, 39, 0.94), rgba(9, 17, 20, 0.96))",
    gridLine: "rgba(20, 224, 255, 0.08)",
    logoFilter: "hue-rotate(52deg) saturate(1.25) brightness(1.06)",
  },
];

export function applyThemeToRoot(theme: UiTheme): void {
  const root = document.documentElement.style;
  root.setProperty("--theme-accent", theme.accent);
  root.setProperty("--theme-bright", theme.bright);
  root.setProperty("--theme-deep", theme.deep);
  root.setProperty("--theme-bg-tint", theme.bgTint);
  root.setProperty("--theme-glow", theme.glow);
  root.setProperty("--theme-glow-soft", theme.glowSoft);
  root.setProperty("--theme-border", theme.border);
  root.setProperty("--theme-border-soft", theme.borderSoft);
  root.setProperty("--theme-cta-bg", theme.ctaBg);
  root.setProperty("--theme-card-bg", theme.cardBg);
  root.setProperty("--theme-grid", theme.gridLine);
  root.setProperty("--theme-logo-filter", theme.logoFilter);
  root.setProperty("--green", theme.accent);
  root.setProperty("--lime", theme.bright);
  root.setProperty("--glow-green", `0 0 22px ${theme.glow}`);
  root.setProperty("--glow-lime", `0 0 22px ${theme.glowSoft}`);
}
