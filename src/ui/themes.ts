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
  logoFilter: string;
}

export const THEME_CYCLE_MS = 3000;

export const UI_THEMES: UiTheme[] = [
  {
    id: "volt-lime",
    name: "Volt Lime",
    accent: "#a8ff4d",
    bright: "#d4ff9e",
    deep: "#2e6b12",
    bgTint: "#10240b",
    glow: "rgba(168, 255, 77, 0.45)",
    glowSoft: "rgba(168, 255, 77, 0.22)",
    border: "rgba(168, 255, 77, 0.68)",
    borderSoft: "rgba(168, 255, 77, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(128, 214, 48, 0.56), rgba(56, 108, 20, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(32, 52, 24, 0.9), rgba(16, 26, 14, 0.94))",
    logoFilter: "hue-rotate(-14deg) saturate(1.1) brightness(1.08)",
  },
  {
    id: "solar-orange",
    name: "Solar Orange",
    accent: "#ff9e44",
    bright: "#ffc68a",
    deep: "#73370c",
    bgTint: "#241308",
    glow: "rgba(255, 158, 68, 0.46)",
    glowSoft: "rgba(255, 158, 68, 0.22)",
    border: "rgba(255, 158, 68, 0.68)",
    borderSoft: "rgba(255, 158, 68, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(224, 122, 42, 0.56), rgba(108, 52, 14, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(52, 34, 22, 0.9), rgba(24, 16, 11, 0.94))",
    logoFilter: "hue-rotate(-112deg) saturate(1.25) brightness(1.1)",
  },
  {
    id: "neon-amethyst",
    name: "Neon Amethyst",
    accent: "#c285ff",
    bright: "#dfc2ff",
    deep: "#4c2282",
    bgTint: "#1a0e2e",
    glow: "rgba(194, 133, 255, 0.46)",
    glowSoft: "rgba(194, 133, 255, 0.22)",
    border: "rgba(194, 133, 255, 0.68)",
    borderSoft: "rgba(194, 133, 255, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(154, 92, 224, 0.56), rgba(74, 34, 122, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(40, 28, 58, 0.9), rgba(20, 15, 29, 0.94))",
    logoFilter: "hue-rotate(132deg) saturate(1.2) brightness(1.1)",
  },
  {
    id: "cyber-magenta",
    name: "Cyber Magenta",
    accent: "#ff6eb4",
    bright: "#ffa8d4",
    deep: "#731b47",
    bgTint: "#260d1b",
    glow: "rgba(255, 110, 180, 0.46)",
    glowSoft: "rgba(255, 110, 180, 0.22)",
    border: "rgba(255, 110, 180, 0.68)",
    borderSoft: "rgba(255, 110, 180, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(224, 78, 148, 0.56), rgba(108, 28, 68, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(52, 26, 40, 0.9), rgba(25, 14, 20, 0.94))",
    logoFilter: "hue-rotate(188deg) saturate(1.2) brightness(1.1)",
  },
  {
    id: "emerald-mint",
    name: "Emerald Mint",
    accent: "#4dffb8",
    bright: "#9effd8",
    deep: "#126344",
    bgTint: "#0a2219",
    glow: "rgba(77, 255, 184, 0.45)",
    glowSoft: "rgba(77, 255, 184, 0.22)",
    border: "rgba(77, 255, 184, 0.68)",
    borderSoft: "rgba(77, 255, 184, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(48, 196, 138, 0.54), rgba(18, 92, 64, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(22, 46, 38, 0.9), rgba(13, 24, 20, 0.94))",
    logoFilter: "hue-rotate(24deg) saturate(1.1) brightness(1.08)",
  },
  {
    id: "cobalt-blue",
    name: "Cobalt Blue",
    accent: "#66b3ff",
    bright: "#a8d4ff",
    deep: "#1a4a8a",
    bgTint: "#0b192e",
    glow: "rgba(102, 179, 255, 0.46)",
    glowSoft: "rgba(102, 179, 255, 0.22)",
    border: "rgba(102, 179, 255, 0.68)",
    borderSoft: "rgba(102, 179, 255, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(64, 142, 224, 0.56), rgba(24, 68, 122, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(24, 40, 62, 0.9), rgba(13, 20, 32, 0.94))",
    logoFilter: "hue-rotate(84deg) saturate(1.25) brightness(1.1)",
  },
  {
    id: "imperial-gold",
    name: "Imperial Gold",
    accent: "#ffd257",
    bright: "#ffe89e",
    deep: "#735512",
    bgTint: "#221a09",
    glow: "rgba(255, 210, 87, 0.45)",
    glowSoft: "rgba(255, 210, 87, 0.22)",
    border: "rgba(255, 210, 87, 0.68)",
    borderSoft: "rgba(255, 210, 87, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(214, 162, 48, 0.56), rgba(102, 74, 18, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(48, 40, 24, 0.9), rgba(22, 19, 12, 0.94))",
    logoFilter: "hue-rotate(-92deg) saturate(1.18) brightness(1.1)",
  },
  {
    id: "arctic-silver",
    name: "Arctic Silver",
    accent: "#e6f0fa",
    bright: "#ffffff",
    deep: "#47596b",
    bgTint: "#121a24",
    glow: "rgba(230, 240, 250, 0.44)",
    glowSoft: "rgba(230, 240, 250, 0.2)",
    border: "rgba(230, 240, 250, 0.68)",
    borderSoft: "rgba(230, 240, 250, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(186, 204, 222, 0.5), rgba(84, 102, 120, 0.76))",
    cardBg: "linear-gradient(135deg, rgba(34, 43, 52, 0.9), rgba(18, 23, 28, 0.94))",
    logoFilter: "saturate(0.15) brightness(1.24)",
  },
  {
    id: "aurora-cyan",
    name: "Aurora Cyan",
    accent: "#5cebff",
    bright: "#a8f5ff",
    deep: "#126070",
    bgTint: "#091e24",
    glow: "rgba(92, 235, 255, 0.46)",
    glowSoft: "rgba(92, 235, 255, 0.22)",
    border: "rgba(92, 235, 255, 0.68)",
    borderSoft: "rgba(92, 235, 255, 0.3)",
    ctaBg: "linear-gradient(180deg, rgba(48, 186, 210, 0.56), rgba(18, 86, 102, 0.78))",
    cardBg: "linear-gradient(135deg, rgba(22, 46, 52, 0.9), rgba(12, 24, 28, 0.94))",
    logoFilter: "hue-rotate(52deg) saturate(1.18) brightness(1.1)",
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
  root.setProperty("--theme-logo-filter", theme.logoFilter);
  root.setProperty("--green", theme.accent);
  root.setProperty("--lime", theme.bright);
  root.setProperty("--glow-green", `0 0 22px ${theme.glow}`);
  root.setProperty("--glow-lime", `0 0 22px ${theme.glowSoft}`);
}
