import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, CircleHelp, Crown, Download, Eye, Flame, Gamepad2, Gauge, Grid2X2, Heart, Layers3, Lock, Mic, Play,
  History as HistoryIcon, RectangleHorizontal, RotateCcw, Save, Settings2, Shield, ShieldCheck, Sparkles, Swords, Timer, Trophy, Volume2, Wifi, X,
} from "lucide-react";
import { playUiTone } from "../audio/synth";
import { BattleCard, DuelStage, EnergyPips, type StatTone } from "./BattleCard";
import { IconMark } from "./CardArt";
import { getArtworkUrl } from "../data/artwork";
import { HudHeader } from "./HudHeader";
import { say, setEnabled, setVoiceVolume, stop, type Priority } from "./commentary";
import { abilityArmedLine, hintLine, introLine, lowEnergyLine, matchEndLine, promptLine, roundLine } from "./narration";
import { OnlineDuel } from "./OnlineDuel";
import { PowerBar, type PowerState } from "./PowerBar";
import { useInstall, useOfflineReady } from "./useApp";
import { runBackClose } from "./backStack";
import { useBackButton } from "./useBackButton";
import { cards, formatStat, stats, statLabels, validateCatalog, type Card, type Stat } from "../data/cards";
import {
  LEVEL_TIERS, getCardUnlockLevel, getDifficultyForLevel, getLevelFromXp, getNewlyUnlockedCards, getTier, getUnlockedCards, getXpProgress, isCardUnlocked,
  type LevelTier,
} from "../game/progression";
import {
  aiWantsAbility, buyHint, canBuyHint, canUseScan, chooseAiTurn, createGame, getCard, GUARDED_DAMAGE, hasBoughtHint, hintOdds, HINT_COST, isAbilityEffectUnlocked, playRound, useOmnitrixScan,
  type Difficulty, type GameState, type Mode, type RoundResult,
} from "../game/rules";
import { clearGame, loadGame, saveGame } from "../game/storage";

type Screen = "home" | "play" | "battle" | "collection" | "online" | "settings" | "results" | "tutorial";
type Profile = { xp: number; level: number; wins: number; losses: number; draws: number; streak: number; lastReward: string; history: string[] };
type Settings = { landscape: boolean; sound: boolean; commentary: boolean; volume: number; roundPause: number };
const DEFAULT_PROFILE: Profile = { xp: 0, level: 1, wins: 0, losses: 0, draws: 0, streak: 0, lastReward: "", history: [] };
const profileKey = "alien-arena-profile";
const settingsKey = "alien-arena-settings";
const tutorialCompleteKey = "alien-arena-tutorial-complete";

// The current screen is remembered for this browser session, so a refresh returns to it instead of replaying the intro.
// A new launch of the app (new session) still starts with the intro.
const screenKey = "alien-arena-screen";
const restorableScreens: Screen[] = ["home", "play", "battle", "collection", "online", "settings", "tutorial"];
function readScreen(): Screen {
  try {
    const saved = sessionStorage.getItem(screenKey) as Screen | null;
    return saved && restorableScreens.includes(saved) ? saved : "home";
  } catch { return "home"; }
}
// XP for a finished match. Only Arena (ranked) matches earn XP; Classic is for practice and never levels you up.
function matchXp(outcome: "player" | "opponent" | "draw", mode: string): number {
  if (mode !== "arena") return 0;
  return outcome === "player" ? 50 : outcome === "draw" ? 20 : 10;
}
// Backup code: a short text the player can copy to another device or keep as a safety copy.
const backupPrefix = "AA1:";
function makeBackupCode(profile: Profile): string {
  const json = JSON.stringify({ xp: profile.xp, wins: profile.wins, losses: profile.losses, draws: profile.draws, streak: profile.streak, lastReward: profile.lastReward, history: profile.history });
  return backupPrefix + btoa(unescape(encodeURIComponent(json)));
}
function parseBackupCode(code: string): Profile | null {
  try {
    const text = code.trim();
    if (!text.startsWith(backupPrefix)) return null;
    const raw = JSON.parse(decodeURIComponent(escape(atob(text.slice(backupPrefix.length)))));
    const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.min(Math.floor(value), 1_000_000) : null);
    const xp = count(raw.xp), wins = count(raw.wins), losses = count(raw.losses), draws = count(raw.draws), streak = count(raw.streak);
    if (xp === null || wins === null || losses === null || draws === null || streak === null) return null;
    const history = Array.isArray(raw.history) ? raw.history.filter((entry: unknown): entry is string => typeof entry === "string").slice(0, 12).map((entry: string) => entry.slice(0, 80)) : [];
    return { xp, level: getLevelFromXp(xp), wins, losses, draws, streak, lastReward: typeof raw.lastReward === "string" ? raw.lastReward.slice(0, 10) : "", history };
  } catch { return null; }
}
function readProfile(): Profile {
  try {
    const parsed = { ...DEFAULT_PROFILE, ...JSON.parse(localStorage.getItem(profileKey) ?? "{}") };
    return { ...parsed, level: getLevelFromXp(parsed.xp) };
  } catch { return DEFAULT_PROFILE; }
}
function readSettings(): Settings {
  try { return { landscape: false, sound: true, commentary: true, volume: 35, roundPause: 4, ...JSON.parse(localStorage.getItem(settingsKey) ?? "{}") }; }
  catch { return { landscape: false, sound: true, commentary: true, volume: 35, roundPause: 4 }; }
}
// Collection tile. Battles use BattleCard instead.
function CardModal({ card, onClose }: { card: Card; onClose: () => void }) {
  return <div className="modal-shade" role="presentation" onClick={onClose}><section className="modal card-detail" role="dialog" aria-modal="true" aria-label={`${card.name} details`} onClick={(event) => event.stopPropagation()}>
    <button className="icon-button modal-close" onClick={onClose} aria-label="Close card details"><X size={16} /></button>
    <div className="detail-art"><IconMark card={card} large /></div>
    <div className="detail-copy"><p className="eyebrow">RANK #{String(card.rank).padStart(2, "0")}</p><h2>{card.name}</h2>
      <div className="detail-stats">{stats.map((stat) => <div key={stat}><span>{statLabels[stat]}</span><b>{formatStat(stat, stat === "rank" ? card.rank : card[stat])}</b></div>)}</div>
      <div className="ability-box"><span>ABILITY</span><b>{card.ability.name}</b><i>⚡ {card.ability.cost}</i></div>
    </div>
  </section></div>;
}

function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return <button className={`switch ${on ? "switch-on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={onClick}><span /></button>;
}

// Compact one-line version of the round result for the result bar ("You win 7.0 ft to 6.5 ft · −10 HP").
function shortResult(message: string): string {
  const tie = /^Tie: (.+?) to (.+?)\./.exec(message);
  if (tie) return `Tie · ${tie[1]} to ${tie[2]}`;
  const win = /^(.+?) (?:win|wins) (.+?) to (.+?)(?: and deals (\d+) damage.*)?\.$/.exec(message);
  if (win) return `${win[1]} ${win[1] === "You" ? "win" : "wins"} ${win[2]} to ${win[3]}${win[4] ? ` · −${win[4]} HP` : ""}`;
  return message;
}

function App() {
  const [screen, setScreen] = useState<Screen>(readScreen);
  const restoreBattle = useRef(screen === "battle");
  const [profile, setProfile] = useState<Profile>(readProfile);
  const [settings, setSettings] = useState<Settings>(readSettings);
  const [game, setGame] = useState<GameState | null>(null);
  const install = useInstall();
  const offlineReady = useOfflineReady();
  const [savedGame, setSavedGame] = useState<GameState | null>(null);
  const [mode, setMode] = useState<Mode>("classic");
  const [difficulty, setDifficulty] = useState<Difficulty>(() => getDifficultyForLevel(readProfile().level));
  const [filter, setFilter] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [detailCard, setDetailCard] = useState<Card | null>(null);
  const [selectedAbility, setSelectedAbility] = useState(false);
  const [pendingStat, setPendingStat] = useState<Stat | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [revealedStat, setRevealedStat] = useState<Stat | null>(null);
  const [revealedCards, setRevealedCards] = useState<{ player: Card; opponent: Card } | null>(null);
  const [revealedWinner, setRevealedWinner] = useState<RoundResult["winner"] | null>(null);
  const [message, setMessage] = useState("");
  const [tutorialStep, setTutorialStep] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [rankUpTier, setRankUpTier] = useState<LevelTier | null>(null);
  // Level the player had when we last looked, so a rank-up is detected in an effect instead of inside a state updater.
  const lastLevel = useRef(profile.level);
  const [backupText, setBackupText] = useState("");
  const [backupNote, setBackupNote] = useState("");
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftPicks, setDraftPicks] = useState<string[]>([]);
  const [battlePanel, setBattlePanel] = useState<"log" | "leave" | null>(null);
  const [previewTier, setPreviewTier] = useState<number | null>(null);
  const processedResult = useRef<string | null>(null);
  // The timer that ends the post-round reveal. Only one runs at a time.
  const hideTimer = useRef<number | null>(null);
  const victoryAudio = useRef<HTMLAudioElement | null>(null);
  // Commentary only speaks on the battle screen and never while the leave dialog is open (timers can still fire behind it).
  const canSpeak = useRef(false);
  canSpeak.current = screen === "battle" && battlePanel !== "leave";
  // `waitIf` lets a low-priority line wait for the current one to finish, and is dropped if it is no longer true by then.
  const speak = useCallback((event: string, text: string, priority: Priority, waitIf?: () => boolean) => { if (canSpeak.current) say(event, text, priority, waitIf); }, []);
  // What the screen shows right now, so a delayed spoken line can check it is still about the current round.
  const live = useRef({ round: 0, revealed: false });
  live.current = { round: game?.round ?? 0, revealed };
  // Consecutive round wins for each side this match, for commentary.
  const streaks = useRef({ player: 0, opponent: 0 });

  useEffect(() => {
    try { sessionStorage.setItem(screenKey, screen === "results" ? "home" : screen); } catch { /* storage unavailable */ }
  }, [screen]);
  // Landscape view. First choice: ask the phone to go fullscreen and lock to landscape (works in Chrome on Android and in the
  // installed app). Where the browser refuses (iPhone, desktop), the game rotates itself while the phone is held upright.
  const [rotateFallback, setRotateFallback] = useState(settings.landscape);
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => root.classList.toggle("force-landscape", settings.landscape && rotateFallback && window.innerHeight > window.innerWidth);
    apply();
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", apply);
    return () => { window.removeEventListener("resize", apply); window.removeEventListener("orientationchange", apply); root.classList.remove("force-landscape"); };
  }, [settings.landscape, rotateFallback]);
  const changeLandscape = async (on: boolean) => {
    type Lockable = ScreenOrientation & { lock?: (orientation: string) => Promise<void>; unlock?: () => void };
    setSettings((current) => ({ ...current, landscape: on }));
    const orientation = window.screen?.orientation as Lockable | undefined;
    if (on) {
      setRotateFallback(true); // turn sideways straight away; undone below if the phone really locks to landscape
      try {
        if (!document.fullscreenElement) {
          await Promise.race([document.documentElement.requestFullscreen(), new Promise<void>((resolve) => window.setTimeout(resolve, 900))]);
        }
      } catch { /* fullscreen not allowed here */ }
      try {
        if (!orientation?.lock) throw new Error("no lock");
        await orientation.lock("landscape");
        setRotateFallback(false);
      } catch { setRotateFallback(true); }
    } else {
      try { orientation?.unlock?.(); } catch { /* nothing to unlock */ }
      try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* already out */ }
      setRotateFallback(false);
    }
  };
  // Black-screen safeguards. 1) After the phone returns from the background, force the browser to repaint the page.
  useEffect(() => {
    const repaint = () => {
      if (document.visibilityState !== "visible") return;
      const el = document.getElementById("root");
      if (!el) return;
      el.style.opacity = "0.999";
      window.requestAnimationFrame(() => { el.style.opacity = ""; });
    };
    document.addEventListener("visibilitychange", repaint);
    window.addEventListener("pageshow", repaint);
    return () => { document.removeEventListener("visibilitychange", repaint); window.removeEventListener("pageshow", repaint); };
  }, []);
  // 2) The battle screen needs a match. If it has none for a few seconds (a failed restore), go back to the hub instead of waiting forever.
  useEffect(() => {
    if (screen !== "battle" || game) return;
    const timer = window.setTimeout(() => { setSavedGame(null); setScreen("home"); }, 3500);
    return () => window.clearTimeout(timer);
  }, [screen, game]);
  useEffect(() => {
    loadGame().then((save) => {
      const playable = save?.status === "playing" ? save : null;
      setSavedGame(playable);
      // Refreshed in the middle of a match: pick it up where it was saved.
      if (restoreBattle.current) {
        restoreBattle.current = false;
        if (playable) beginGame(playable); else setScreen("home");
      }
    }).catch((error: unknown) => {
      setMessage(error instanceof Error ? error.message : "Could not read the saved match.");
      if (restoreBattle.current) { restoreBattle.current = false; setScreen("home"); }
    });
  }, []);
  useEffect(() => {
    if (!historyOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setHistoryOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [historyOpen]);
  useEffect(() => {
    if (!battlePanel) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setBattlePanel(null); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [battlePanel]);
  useEffect(() => {
    localStorage.setItem(profileKey, JSON.stringify(profile));
    setDifficulty(getDifficultyForLevel(profile.level));
  }, [profile]);
  useEffect(() => {
    if (profile.level > lastLevel.current) setRankUpTier(getTier(profile.level));
    lastLevel.current = profile.level;
  }, [profile.level]);
  useEffect(() => { localStorage.setItem(settingsKey, JSON.stringify(settings)); }, [settings]);
  useEffect(() => { setEnabled(settings.sound && settings.commentary); setVoiceVolume(settings.volume); }, [settings.sound, settings.commentary, settings.volume]);
  // The match-end line keeps playing on the results screen; every other screen change silences commentary.
  useEffect(() => {
    if (screen !== "battle" && screen !== "results") stop();
    if (screen !== "results" && victoryAudio.current) {
      victoryAudio.current.pause();
      victoryAudio.current.currentTime = 0;
    }
  }, [screen]);
  useEffect(() => { if (battlePanel === "leave") stop(); }, [battlePanel]);
  // Round intro: spoken once the previous result has been shown (revealed goes false), so it never fights the result line.
  // The round number is game.round, the same value the round header shows once the reveal is over.
  useEffect(() => {
    if (screen !== "battle" || !game || game.status !== "playing" || revealed) return;
    const key = `round-${game.id}-${game.round}-${game.currentPlayer}`;
    const yourTurn = game.currentPlayer === "player";
    if (!yourTurn && pendingStat !== null) return;
    const entry = game.players[0].deck[0];
    const round = game.round;
    const line = introLine({
      round, yourTurn, cardName: entry ? getCard(entry.cardId).name : "your card",
      yourCards: game.players[0].deck.length, theirCards: game.players[1].deck.length, pot: game.pot.length,
      arena: game.mode === "arena", health: game.players[0].health, energy: game.players[0].energy, streak: streaks.current.player,
    });
    speak(key, line, yourTurn ? 2 : 1, () => live.current.round === round && !live.current.revealed);
  }, [screen, game?.id, game?.round, game?.currentPlayer, game?.status, revealed]);
  // Arena, computer's turn: it has shown its stat and waits for REVEAL.
  useEffect(() => {
    if (screen !== "battle" || !game || !pendingStat) return;
    const entry = game.players[0].deck[0];
    const card = entry ? getCard(entry.cardId) : null;
    const canArm = card !== null && game.players[0].energy + 1 >= card.ability.cost;
    const ability = card?.ability.effect === "guard" ? `take only ${GUARDED_DAMAGE} damage if you lose` : "boost your stat";
    speak(`prompt-${game.id}-${game.round}`, promptLine(pendingStat, canArm, ability), 2);
  }, [screen, pendingStat, game?.round]);
  useEffect(() => {
    if (game?.status === "finished" && processedResult.current !== game.id) {
      processedResult.current = game.id;
      const outcome = game.winner ?? "draw";
      if (outcome === "player") {
        if (settings.sound && settings.volume > 0) {
          if (victoryAudio.current) {
            victoryAudio.current.pause();
            victoryAudio.current.currentTime = 0;
          }
          const audio = new Audio(`${import.meta.env.BASE_URL}media/victory-theme.mp3`);
          audio.volume = Math.min(1, Math.max(0, settings.volume / 100));
          victoryAudio.current = audio;
          audio.play().catch(() => {});
        }
      } else {
        playUiTone(outcome === "draw" ? "tie" : "defeat", settings.volume, settings.sound);
      }
      speak(`end-${game.id}`, matchEndLine(outcome), 5);
      const xp = matchXp(outcome, game.mode);
      setProfile((current) => {
        const nextXp = current.xp + xp;
        const nextLevel = getLevelFromXp(nextXp);
        return {
          ...current,
          xp: nextXp,
          level: nextLevel,
          wins: current.wins + (outcome === "player" ? 1 : 0),
          losses: current.losses + (outcome === "opponent" ? 1 : 0),
          draws: current.draws + (outcome === "draw" ? 1 : 0),
          streak: outcome === "player" ? current.streak + 1 : 0,
          history: [`${new Date().toLocaleDateString()} · ${outcome === "player" ? "Victory" : outcome === "draw" ? "Draw" : "Defeat"} · ${game.mode}`, ...current.history].slice(0, 12),
        };
      });
      setSavedGame(null);
      clearGame().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not clear the completed match save."));
      setScreen("results");
    }
  }, [game, settings.sound, settings.volume, speak]);
  const filteredCards = useMemo(() => cards
    .filter((card) => card.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => sortBy === "rank" ? a.rank - b.rank : sortBy === "power" ? b.power - a.power : a.name.localeCompare(b.name)), [filter, sortBy]);

  const storeGame = useCallback(async (next: GameState) => {
    setGame(next);
    if (next.status === "playing") {
      await saveGame(next);
      setSavedGame(next);
    }
  }, []);

  // Same numbers as the result banner: both values come from the round result, damage and healing from the state change.
  const narrateRound = useCallback((before: GameState, result: RoundResult, stat: Stat) => {
    const won = result.winner === "player";
    const lost = result.winner === "opponent";
    streaks.current = { player: won ? streaks.current.player + 1 : 0, opponent: lost ? streaks.current.opponent + 1 : 0 };
    if (result.state.status === "finished") return;
    const arena = before.mode === "arena";
    const winnerIndex = won ? 0 : 1;
    const healed = arena && result.winner !== "tie" ? result.state.players[winnerIndex].health - before.players[winnerIndex].health : 0;
    const mine = before.players[0].deck[0] ? getCard(before.players[0].deck[0].cardId) : null;
    const theirs = before.players[1].deck[0] ? getCard(before.players[1].deck[0].cardId) : null;
    const line = roundLine({
      stat, outcome: result.winner,
      winnerName: (won ? mine : theirs)?.name ?? "The winner", loserName: (won ? theirs : mine)?.name ?? "the loser",
      winnerValue: won || result.winner === "tie" ? result.playerValue : result.opponentValue,
      loserValue: won ? result.opponentValue : result.playerValue,
      arena, damage: result.damage, healed,
      potBefore: before.pot.length, potAfter: result.state.pot.length,
      yourCards: result.state.players[0].deck.length, theirCards: result.state.players[1].deck.length,
      playerStreak: streaks.current.player, cpuStreak: streaks.current.opponent,
      yourHealth: result.state.players[0].health,
    });
    speak(`result-${before.id}-${before.round}`, line, 4);
  }, [speak]);

  const performAi = useCallback((state: GameState) => {
    const pauseMs = settings.roundPause * 1000;
    let current = state;
    const tick = () => {
      if (current.status !== "playing" || current.currentPlayer !== "opponent") return;
      const opponentCard = current.players[1].deck[0];
      const playerCard = current.players[0].deck[0];
      if (!opponentCard || !playerCard) return;
      // Arena Medium/Hard may buy a hint first; otherwise this is the same stat choice as before.
      const turn = chooseAiTurn(current);
      const stat = turn.stat;
      current = turn.state;
      if (current.mode === "arena") {
        // Arena: the computer shows its stat and waits, so you can arm your ability and then press REVEAL.
        setGame(current);
        setPendingStat(stat);
        return;
      }
      setRevealedCards({ player: getCard(playerCard.cardId), opponent: getCard(opponentCard.cardId) });
      const result = playRound(current, stat);
      narrateRound(current, result, stat);
      current = result.state;
      setGame(current);
      setRevealed(true);
      setRevealedStat(stat);
      setRevealedWinner(result.winner);
      setMessage(result.message);
      playUiTone(result.winner === "tie" ? "tie" : "reveal", settings.volume, settings.sound);
      if (current.status === "playing") {
        saveGame(current).then(() => setSavedGame(current)).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Unable to save match."));
      }
      window.setTimeout(() => {
        setRevealed(false);
        if (current.status === "playing" && current.currentPlayer === "opponent") window.setTimeout(tick, 420);
      }, pauseMs);
    };
    window.setTimeout(tick, pauseMs + 420);
  }, [settings.sound, settings.volume, settings.roundPause, narrateRound]);

  const scheduleHide = (ms: number) => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => { hideTimer.current = null; setRevealed(false); }, ms);
  };
  const startGame = (continueSaved = false, pickedCardIds?: string[]) => {
    if (continueSaved && savedGame) {
      beginGame(savedGame);
      return;
    }
    const activeTier = getTier(profile.level);
    if (mode === "arena" && activeTier.masterControlUnlocked && !pickedCardIds) {
      setDraftPicks([]);
      setDraftOpen(true);
      return;
    }
    setDraftOpen(false);
    const chosenDifficulty = mode === "arena" ? activeTier.difficulty : difficulty;
    beginGame(createGame(mode, chosenDifficulty, Date.now(), { playerLevel: activeTier.level, pickedCardIds: mode === "arena" ? pickedCardIds : undefined }));
  };
  const beginGame = (next: GameState) => {
    stop();
    setGame(next);
    setSelectedAbility(false);
    setRevealed(false);
    setRevealedStat(null);
    setRevealedCards(null);
    setRevealedWinner(null);
    streaks.current = { player: 0, opponent: 0 };
    setPendingStat(null);
    setBattlePanel(null);
    setMessage("Pick a stat");
    setScreen("battle");
    storeGame(next).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Unable to save match."));
    if (next.status === "playing" && next.currentPlayer === "opponent") performAi(next);
  };
  const chooseStat = async (stat: Stat) => {
    if (!game || game.status !== "playing" || game.currentPlayer !== "player") return;
    const top = game.players[0].deck[0];
    const rivalTop = game.players[1].deck[0];
    if (!top || !rivalTop) return;
    setRevealedCards({ player: getCard(top.cardId), opponent: getCard(rivalTop.cardId) });
    const card = getCard(top.cardId);
    if (selectedAbility && game.mode === "arena" && game.players[0].energy + 1 < card.ability.cost) {
      setMessage("Not enough energy");
      speak(`short-${game.round}`, lowEnergyLine(card.ability.name), 3);
      return;
    }
    try {
      const result = playRound(game, stat, { playerAbility: selectedAbility, opponentAbility: aiWantsAbility(game, stat) });
      narrateRound(game, result, stat);
      setGame(result.state);
      setRevealed(true);
      setRevealedStat(stat);
      setRevealedWinner(result.winner);
      setMessage(result.message);
      setSelectedAbility(false);
      playUiTone(result.winner === "tie" ? "tie" : "reveal", settings.volume, settings.sound);
      if (result.state.status === "playing") {
        await saveGame(result.state);
        setSavedGame(result.state);
        if (result.state.currentPlayer === "opponent") performAi(result.state);
      }
      scheduleHide(settings.roundPause * 1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That move could not be played.");
    }
  };
  // Arena hint: pays 1 stored energy once per round, on your turn or while the computer's stat is waiting for REVEAL.
  const buyPlayerHint = async () => {
    if (!game || revealed || game.status !== "playing") return;
    if (game.currentPlayer !== "player" && pendingStat === null) return;
    const next = buyHint(game, "player");
    if (next === game) return;
    setGame(next);
    const bought = hintOdds(next, "player");
    const bestOdds = Math.max(...stats.map((stat) => bought[stat]));
    speak(`hint-${game.round}`, hintLine(stats.find((stat) => bought[stat] === bestOdds) ?? null, bestOdds), 3);
    try {
      await saveGame(next);
      setSavedGame(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save match.");
    }
  };
  const activateScan = async () => {
    if (!game || revealed || game.status !== "playing") return;
    const next = useOmnitrixScan(game);
    if (next === game) return;
    setGame(next);
    const rival = getCard(next.players[1].deck[0].cardId);
    setMessage(`Scan: ${rival.name} · Rank #${rival.rank}`);
    playUiTone("powerup", settings.volume, settings.sound);
    try {
      await saveGame(next);
      setSavedGame(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save match.");
    }
  };
  const toggleAbility = () => {
    const armed = !selectedAbility;
    setSelectedAbility(armed);
    const entry = game?.players[0].deck[0];
    if (armed && entry) speak(`ability-armed-${game?.round}`, abilityArmedLine(getCard(entry.cardId).ability.name), 3);
  };
  // Arena, computer's turn: the computer has shown its stat. You may arm your ability, then press REVEAL.
  const revealAiRound = async () => {
    if (!game || !pendingStat || game.status !== "playing" || game.currentPlayer !== "opponent") return;
    const top = game.players[0].deck[0];
    const rivalTop = game.players[1].deck[0];
    if (!top || !rivalTop) return;
    const card = getCard(top.cardId);
    if (selectedAbility && game.players[0].energy + 1 < card.ability.cost) {
      setMessage("Not enough energy");
      speak(`short-${game.round}`, lowEnergyLine(card.ability.name), 3);
      return;
    }
    setRevealedCards({ player: card, opponent: getCard(rivalTop.cardId) });
    try {
      const stat = pendingStat;
      const result = playRound(game, stat, { playerAbility: selectedAbility, opponentAbility: aiWantsAbility(game, stat) });
      narrateRound(game, result, stat);
      setGame(result.state);
      setPendingStat(null);
      setRevealed(true);
      setRevealedStat(stat);
      setRevealedWinner(result.winner);
      setMessage(result.message);
      setSelectedAbility(false);
      playUiTone(result.winner === "tie" ? "tie" : "reveal", settings.volume, settings.sound);
      if (result.state.status === "playing") {
        await saveGame(result.state);
        setSavedGame(result.state);
        if (result.state.currentPlayer === "opponent") performAi(result.state);
      }
      scheduleHide(settings.roundPause * 1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That move could not be played.");
    }
  };
  const startTutorial = () => { setTutorialStep(0); setScreen("tutorial"); };
  const finishTutorial = () => {
    localStorage.setItem(tutorialCompleteKey, "true");
    setScreenWithNav("home");
  };
  const claimDaily = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (profile.lastReward === today) { setMessage("Daily reward already claimed"); return; }
    setProfile((current) => {
      const nextXp = current.xp + 25;
      const nextLevel = getLevelFromXp(nextXp);
      return { ...current, xp: nextXp, level: nextLevel, lastReward: today };
    });
    setMessage("Daily reward: +25 XP");
    playUiTone("reward", settings.volume, settings.sound);
  };
  const setScreenWithNav = (next: Screen) => { setMessage(""); setScreen(next); };
  // Leaving keeps the autosave so the hub can continue the match; forfeiting discards it.
  const leaveMatch = () => { setBattlePanel(null); setScreenWithNav("home"); };
  const forfeitMatch = () => {
    setBattlePanel(null);
    setSavedGame(null);
    setGame(null);
    setScreenWithNav("home");
    clearGame().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not clear the forfeited match save."));
  };
  // Phone back button: close what is open, then step out one level, and only leave the app from the hub.
  useBackButton(() => {
    if (runBackClose()) return true;
    if (rankUpTier) { setRankUpTier(null); return true; }
    if (roadmapOpen) { setRoadmapOpen(false); return true; }
    if (draftOpen) { setDraftOpen(false); return true; }
    if (historyOpen) { setHistoryOpen(false); return true; }
    if (battlePanel) { setBattlePanel(null); return true; }
    switch (screen) {
      case "battle": if (game) setBattlePanel("leave"); else setScreenWithNav("home"); return true;
      case "tutorial": finishTutorial(); return true;
      case "home": return false;
      default: setScreenWithNav("home"); return true;
    }
  });
  const home = () => {
    const tier = getTier(profile.level);
    const progress = getXpProgress(profile.xp);
    const unlockedCount = getUnlockedCards(profile.level).length;
    const claimedToday = profile.lastReward === new Date().toISOString().slice(0, 10);
    const gamesPlayed = profile.wins + profile.losses + profile.draws;
    const art = (name: string) => { const card = cards.find((item) => item.name === name); return card ? getArtworkUrl(card) : null; };
    const posters = [
      { key: "ai", title: "Play vs AI", sub: "Classic duel", icon: <Swords size={16} />, art: art("Heatblast"), go: () => { setMode("classic"); setScreenWithNav("play"); } },
      { key: "arena", title: "Play Arena", sub: "Ranked run", icon: <Layers3 size={16} />, art: art("Diamondhead"), go: () => { setMode("arena"); setScreenWithNav("play"); } },
      { key: "online", title: "Online duel", sub: "Private room", icon: <AudioLines size={16} />, art: art("XLR8"), go: () => setScreenWithNav("online") },
      { key: "archive", title: "Collection", sub: `${unlockedCount} / 52`, icon: <Grid2X2 size={16} />, art: art("Four Arms"), go: () => setScreenWithNav("collection") },
    ];
    return <main className="shell home-shell">
      <HudHeader rankName={tier.name} level={tier.level} xpLabel={progress.isMax ? "MAX RANK" : `${progress.current} / ${progress.target} XP`} xpPercent={progress.percent} color={tier.color} giftReady={!claimedToday}
        onRank={() => setRoadmapOpen(true)} onGift={claimDaily} />
      <section className="hero">
        <p className="tagline"><i /><span>CHOOSE YOUR NEXT EVOLUTION</span><i /></p>
        <div className="stat-row" aria-label="Your record">
          <span className="stat-pill"><Trophy size={14} /><b>{profile.wins}</b><small>WINS</small></span>
          <span className="stat-pill streak"><Flame size={14} /><b>{profile.streak}</b><small>STREAK</small></span>
          <span className="stat-pill"><Grid2X2 size={14} /><b>{unlockedCount}</b><small>CARDS</small></span>
        </div>
      </section>
      {message && <div className="toast" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss">×</button></div>}
      <div className="poster-rail">
        {posters.map((poster) => <button key={poster.key} className={`poster poster-${poster.key}`} onClick={poster.go}>
          <span className="poster-copy"><span className="poster-icon">{poster.icon}</span><b>{poster.title}</b><small>{poster.sub}</small></span>
          <span className="poster-art">{poster.art && <img src={poster.art} alt="" draggable={false} />}</span>
        </button>)}
      </div>
      <nav className="quick-row" aria-label="Shortcuts">
        <button type="button" className="quick" onClick={startTutorial} aria-label="How to play"><CircleHelp /><span>How to play</span></button>
        <button type="button" className="quick" onClick={() => setHistoryOpen(true)} aria-haspopup="dialog" aria-label={`Match history, ${profile.history.length} saved`}><HistoryIcon /><span>History</span>{profile.history.length > 0 && <i className="icon-badge" aria-hidden="true">{profile.history.length > 99 ? "99+" : profile.history.length}</i>}</button>
        <button type="button" className="quick" onClick={() => setRoadmapOpen(true)} aria-label="Rank roadmap"><Crown /><span>Ranks</span></button>
        <button type="button" className="quick" onClick={() => setScreenWithNav("settings")} aria-label="Settings"><Settings2 /><span>Settings</span></button>
      </nav>
      {savedGame && <section className="continue-bar" aria-label="Continue match">
        <div className="continue-text"><small>SAVE FOUND</small><b>{`${savedGame.mode === "classic" ? "Classic" : "Arena"} · Round ${savedGame.round} · ${savedGame.players[0].deck.length} cards`}</b></div>
        <button className="continue-button" onClick={() => startGame(true)} aria-label="Resume match"><span className="continue-label">RESUME</span><ArrowRight size={16} /></button>
      </section>}
      {historyOpen && <div className="modal-shade" role="presentation" onClick={() => setHistoryOpen(false)}><section className="modal sheet history-modal" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><span className="sheet-icon"><Trophy size={16} /></span><h3 id="history-title">Match history</h3><span className="sheet-meta">{gamesPlayed} played</span><button className="icon-button modal-close" onClick={() => setHistoryOpen(false)} aria-label="Close match history" autoFocus><X size={16} /></button></div>
        <div className="history-summary">
          <div><span>WINS</span><b className="won">{profile.wins}</b></div>
          <div><span>LOSSES</span><b className="lost">{profile.losses}</b></div>
          <div><span>WIN RATE</span><b>{gamesPlayed > 0 ? `${Math.round((profile.wins / gamesPlayed) * 100)}%` : "0%"}</b></div>
        </div>
        <div className="history-list">
          {profile.history.length ? profile.history.map((entry, index) => {
            const parts = entry.split("·").map((part) => part.trim());
            const date = parts[0] ?? "";
            const outcome = parts[1] ?? entry;
            const matchMode = (parts[2] ?? "").toUpperCase();
            const isWin = outcome.includes("Victory");
            const isLoss = outcome.includes("Defeat");
            return <div className={`history-row ${isWin ? "is-win" : isLoss ? "is-loss" : "is-draw"}`} key={`${entry}-${index}`}>
              <span className={`history-mark ${isWin ? "won" : isLoss ? "lost" : "draw"}`}>{isWin ? "W" : isLoss ? "L" : "D"}</span>
              <b>{outcome.toUpperCase()}</b>
              <small>{date}</small>
              {matchMode && <span className="history-mode">{matchMode}</span>}
            </div>;
          }) : <div className="empty-note">No matches yet</div>}
        </div>
      </section></div>}
    </main>;
  };

  const battle = () => {
    if (!game) return <main className="shell"><p className="loading-note">RESUMING YOUR MATCH…</p></main>;
    const [player, opponent] = game.players;
    const playerCard = revealed && revealedCards ? revealedCards.player : player.deck[0] ? getCard(player.deck[0].cardId) : null;
    // The rival card is hidden until revealed, unless Omnitrix Scan (Level 4+) is active for this round.
    const scanActive = !revealed && game.scannedRound === game.round && !!player.deck[0] && !!opponent.deck[0];
    const opponentCard = revealed && revealedCards ? revealedCards.opponent : scanActive && opponent.deck[0] ? getCard(opponent.deck[0].cardId) : null;
    const isPlayerTurn = game.currentPlayer === "player";
    const roundsPlayed = Math.max(0, game.round - 1);
    const arena = game.mode === "arena";
    const affordable = playerCard !== null && player.energy + 1 >= playerCard.ability.cost;
    const waitingForReveal = arena && game.status === "playing" && !isPlayerTurn && !revealed && pendingStat !== null;
    const canAct = !revealed && (isPlayerTurn || waitingForReveal);
    const canPick = isPlayerTurn && !revealed && game.status === "playing";
    // Hint numbers belong to the round they were bought in: game.round moves on as soon as a round is played, so they vanish then.
    const hintBought = arena && hasBoughtHint(game, "player");
    const odds = hintBought && !revealed ? hintOdds(game, "player") : null;
    const bestOdds = odds ? Math.max(...stats.map((stat) => odds[stat])) : 0;
    const bestStat = odds ? stats.find((stat) => odds[stat] === bestOdds) ?? null : null;
    const hintNote = odds && waitingForReveal && pendingStat ? `Odds: ${statLabels[pendingStat]} ${odds[pendingStat]}%` : bestStat ? `Best: ${statLabels[bestStat]} ${bestOdds}%` : "Win odds";
    const activeLevel = game.playerLevel ?? profile.level;
    const guard = playerCard?.ability.effect === "guard";
    const abilityUnlocked = playerCard ? isAbilityEffectUnlocked(playerCard.ability.effect, activeLevel) : false;
    const abilityState: PowerState = !playerCard ? "waiting" : !abilityUnlocked ? "locked" : !canAct ? "waiting" : selectedAbility ? "armed" : affordable ? "ready" : "locked";
    const hintState: PowerState = hintBought ? "used" : !canAct ? "waiting" : canBuyHint(game, "player") ? "ready" : "locked";
    const abilityTitle = guard ? "Damage guard" : "+12 boost";
    const abilityNote = !abilityUnlocked ? (guard ? "Unlocks Lv 2" : "Unlocks Lv 3") : guard ? `Take ${GUARDED_DAMAGE} dmg, not 10` : "+12 to chosen stat";
    const tierInfo = getTier(activeLevel);
    const scanReady = canUseScan(game) && !revealed;
    const rule = arena ? "Abilities on · lower rank wins" : "Higher wins · lower rank wins";
    const tone: StatTone = revealed ? (revealedWinner === "player" ? "win" : revealedWinner === "opponent" ? "lose" : "tie") : "incoming";
    const rivalTone: StatTone = revealedWinner === "opponent" ? "win" : revealedWinner === "player" ? "lose" : "tie";
    return <main className="shell game-shell">
      <header className="topbar"><button className="back-link" onClick={() => setBattlePanel("leave")} aria-haspopup="dialog"><ArrowLeft size={17} /> HUB</button><div className="battle-title"><span>{game.mode === "classic" ? "CLASSIC MODE" : "ARENA MODE"}</span><b>ROUND {String(revealed ? Math.max(1, game.round - 1) : game.round).padStart(2, "0")}</b></div>
        <div className="topbar-right"><button className="icon-button" onClick={() => setBattlePanel("log")} aria-haspopup="dialog" aria-label={`Combat log, ${roundsPlayed} ${roundsPlayed === 1 ? "round" : "rounds"} played`}><BookOpen size={18} />{roundsPlayed > 0 && <span className="icon-badge" aria-hidden="true">{roundsPlayed > 99 ? "99+" : roundsPlayed}</span>}</button><button className="icon-button" onClick={() => setScreenWithNav("settings")} aria-label="Open settings"><Settings2 size={18} /></button></div></header>
      <div className="battle-score"><div className="fighter"><span>YOU</span><b key={player.deck.length}>{player.deck.length}<small> CARDS</small></b>{arena && <div className="resource-row"><Heart size={13} /> {player.health}<EnergyPips value={player.energy} /></div>}</div><div className="pot-counter"><span>POT</span><b key={game.pot.length}>{game.pot.length}</b></div><div className="fighter opponent"><span className="opponent-label"><b>OPPONENT</b><i>{difficulty.toUpperCase()}</i></span><b key={opponent.deck.length}>{opponent.deck.length}<small> CARDS</small></b>{arena && <div className="resource-row"><Heart size={13} /> {opponent.health}<EnergyPips value={opponent.energy} /></div>}</div></div>
      <section className="battle-arena">
        {playerCard && <DuelStage revealed={revealed} caption={canPick ? "Tap a stat · lower rank wins" : rule}
          mine={<BattleCard key={`${game.round}-${playerCard.id}`} card={playerCard} side="mine" onPick={chooseStat} pickable={canPick} focusStat={revealed ? revealedStat : waitingForReveal ? pendingStat : null} tone={tone} odds={odds} bestStat={isPlayerTurn ? bestStat : null} />}
          rival={opponentCard ? <BattleCard card={opponentCard} side="rival" focusStat={revealedStat} tone={rivalTone} /> : null} />}
        {revealed
          ? <div className={`result-bar tone-${revealedWinner === "player" ? "win" : revealedWinner === "opponent" ? "lose" : "tie"}`} role="status"><span className="result-text">{shortResult(message)}</span></div>
          : <div className="turn-banner" aria-live="polite"><span className={isPlayerTurn ? "turn-dot" : "turn-dot cpu"} />{game.status === "finished" ? "MATCH COMPLETE" : isPlayerTurn ? "YOUR TURN" : waitingForReveal && pendingStat ? `CPU CHOSE ${statLabels[pendingStat].toUpperCase()} · ARM OR REVEAL` : "CPU IS THINKING"}</div>}
        {arena && playerCard && !revealed && <PowerBar
          ability={{ state: abilityState, name: abilityTitle, heading: playerCard.ability.name, badge: abilityState === "armed" ? "ARMED" : undefined, cost: playerCard.ability.cost, note: abilityNote, description: abilityUnlocked ? playerCard.ability.description : `${abilityNote}.`, onUse: toggleAbility }}
          hint={{ state: hintState, name: "Hint", cost: HINT_COST, note: hintNote, description: `Shows your win chance on every stat of this card for this round. It never reveals the opponent's card. Once per round.`, onUse: buyPlayerHint }} />}
        {arena && tierInfo.scanUnlocked && !revealed && game.status === "playing" && (
          <button
            type="button"
            className={`scan-button ${scanActive ? "is-active" : ""} ${!scanReady && !scanActive ? "is-used" : ""}`}
            disabled={!scanReady}
            onClick={activateScan}
          >
            <Eye size={15} />
            <span>{scanActive ? "SCAN ACTIVE · CPU CARD SHOWN" : game.scanUsed ? "SCAN USED" : "SCAN CPU CARD · 1 PER MATCH"}</span>
          </button>
        )}
        {waitingForReveal && <button className="button button-primary reveal-button" onClick={revealAiRound}>REVEAL <ArrowRight size={15} /></button>}
      </section>
      {battlePanel === "log" && <div className="modal-shade" role="presentation" onClick={() => setBattlePanel(null)}><section className="modal sheet log-modal" role="dialog" aria-modal="true" aria-labelledby="combat-log-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><span className="sheet-icon"><BookOpen size={16} /></span><h3 id="combat-log-title">Combat log</h3><span className="sheet-meta">{game.log.length}</span><button className="icon-button modal-close" onClick={() => setBattlePanel(null)} aria-label="Close combat log" autoFocus><X size={16} /></button></div>
        <div className="log-list">
          {game.log.map((line, index) => {
            const roundMatch = /^Round\s+(\d+):\s*(.+?) chose ([A-Za-z ]+?)(?: \(lower wins\))?\./i.exec(line);
            const tone = /you win/i.test(line) ? "is-win" : /(cpu wins|opponent wins|you lose)/i.test(line) ? "is-loss" : /tie/i.test(line) ? "is-draw" : "";
            const verdict = tone === "is-win" ? "WIN" : tone === "is-loss" ? "LOSS" : tone === "is-draw" ? "TIE" : "";
            return <div className={`log-entry ${tone}`} key={`${index}-${line}`}>
              <span className="log-badge">{roundMatch ? `R${roundMatch[1].padStart(2, "0")}` : "INIT"}</span>
              <p>{roundMatch ? `${roundMatch[2]} chose ${roundMatch[3]}` : line}</p>
              {verdict && <em>{verdict}</em>}
            </div>;
          })}
        </div>
      </section></div>}
      {battlePanel === "leave" && <div className="modal-shade" role="presentation" onClick={() => setBattlePanel(null)}><section className="modal leave-modal" role="alertdialog" aria-modal="true" aria-labelledby="leave-title" onClick={(event) => event.stopPropagation()}>
        <h3 id="leave-title">Leave match?</h3>
        <button className="button button-primary" onClick={() => setBattlePanel(null)} autoFocus>KEEP PLAYING</button>
        <button className="button button-secondary" onClick={leaveMatch}>SAVE & EXIT</button>
        <button className="button button-danger" onClick={forfeitMatch}>FORFEIT</button>
      </section></div>}
    </main>;
  };

  const pageHeader = (title: string, right?: ReactNode) => <header className="bar"><button className="icon-button" onClick={() => setScreenWithNav("home")} aria-label="Back to hub"><ArrowLeft size={18} /></button><h1>{title}</h1><div className="bar-right">{right ?? null}</div></header>;

  const collection = () => {
    const unlockedCount = getUnlockedCards(profile.level).length;
    return <main className="shell collection-page">{pageHeader("Character archive", <span className="count-chip">{unlockedCount}/52</span>)}
      <div className="collection-controls"><label className="search-field"><span className="sr-only">Search characters</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search roster" /></label>
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort cards"><option value="name">A–Z</option><option value="rank">Rank</option><option value="power">Power</option></select>
      </div>
      <div className="collection-grid">{filteredCards.map((card, index) => {
        const unlocked = isCardUnlocked(card, profile.level);
        const reqLevel = getCardUnlockLevel(card.rank);
        const reqTier = getTier(reqLevel);
        return <button key={card.id} style={{ ["--i" as string]: Math.min(index, 11) }} className={`c-card ${unlocked ? "" : "is-locked"}`} onClick={() => unlocked ? setDetailCard(card) : setMessage(`Reach Level ${reqLevel} (${reqTier.name}) to unlock ${card.name}.`)}>
          <IconMark card={card} />
          <b className="c-name">{card.name}</b>
          {unlocked ? <span className="c-rank">#{String(card.rank).padStart(2, "0")}</span> : <span className="c-rank c-lock"><Lock size={10} /> LV {reqLevel}</span>}
        </button>;
      })}{filteredCards.length === 0 && <div className="empty-state">No matches</div>}</div>
      {message && <div className="toast" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss">×</button></div>}
      {detailCard && <CardModal card={detailCard} onClose={() => setDetailCard(null)} />}
    </main>;
  };

  const playSetup = () => {
    const activeTier = getTier(profile.level);
    const perSide = Math.min(26, Math.floor(activeTier.unlockedCards / 2));
    const classicDiff: Difficulty = difficulty === "extreme" || difficulty === "impossible" ? "hard" : difficulty;
    const shownTier = LEVEL_TIERS.find((tier) => tier.level === (previewTier ?? activeTier.level)) ?? activeTier;
    const classicLevels: Difficulty[] = ["easy", "medium", "hard"];
    const classicNote = (level: Difficulty) => level === "easy" ? "Random valid pick" : level === "medium" ? "Picks its strongest stat" : "Tactical heuristic";
    const nextCards = activeTier.level < 5 ? getNewlyUnlockedCards(activeTier.level + 1) : [];
    const classicIndex = classicLevels.indexOf(classicDiff);
    return <main className="shell setup-page">{pageHeader("Choose your battle")}
      <div className="setup-col">
        <section className="mode-seg" aria-label="Game mode">
          <button className={mode === "classic" ? "is-active" : ""} onClick={() => { setMode("classic"); if (difficulty === "extreme" || difficulty === "impossible") setDifficulty("hard"); }}><span className="seg-icon"><Swords /></span><b>Classic</b><small>52 cards · vs CPU</small></button>
          <button className={mode === "arena" ? "is-active" : ""} onClick={() => { setMode("arena"); setDifficulty(activeTier.difficulty); setPreviewTier(null); }}><span className="seg-icon"><Shield /></span><b>Arena</b><small>{perSide} cards · abilities</small></button>
        </section>
        {mode === "classic" ? <>
          <section className="rank-path rank-path-3" style={{ ["--p" as string]: classicIndex / 2 }} aria-label="Opponent intelligence"><span className="rp-track" aria-hidden="true"><i /></span>{classicLevels.map((level, index) => <button key={level} className={`rp-node ${classicDiff === level ? "is-current" : index < classicIndex ? "is-done" : ""}`} onClick={() => setDifficulty(level)} aria-label={level}><span>{index + 1}</span></button>)}</section>
          <p className="tier-line"><b>{classicDiff}</b><span>{classicNote(classicDiff)}</span></p>
        </> : <>
          <section className="rank-path" style={{ ["--p" as string]: (activeTier.level - 1) / (LEVEL_TIERS.length - 1) }} aria-label="Arena rank"><span className="rp-track" aria-hidden="true"><i /></span>{LEVEL_TIERS.map((tier) => {
            const isCurrent = tier.level === activeTier.level;
            const isCompleted = tier.level < activeTier.level;
            const isLocked = tier.level > activeTier.level;
            return <button key={tier.difficulty} type="button" className={`rp-node ${isCurrent ? "is-current" : ""} ${isCompleted ? "is-done" : ""} ${isLocked ? "is-locked" : ""} ${shownTier.level === tier.level ? "is-shown" : ""}`} style={{ ["--badge-color" as string]: tier.color }} aria-label={`${tier.difficultyLabel}${isLocked ? ", locked" : ""}`}
              onClick={() => { if (isCurrent) { setDifficulty(tier.difficulty); setPreviewTier(null); } else setPreviewTier(tier.level); }}>
              <span>{isLocked ? <Lock size={15} /> : isCompleted ? <Check size={18} /> : tier.level}</span>
            </button>;
          })}</section>
          <p className="tier-line"><b>{shownTier.difficultyLabel}</b><span>{Math.round(shownTier.cpuBestShare * 100)}% CPU best · {shownTier.powerTitle}</span></p>
        </>}
      </div>
      <div className="setup-col">
        <section className="loadout" style={{ ["--badge-color" as string]: activeTier.color }}>
          {mode === "arena" ? <>
            <div className="loadout-head"><span className="hud-badge"><Shield size={16} /></span><b>{activeTier.name}</b><em>LVL {activeTier.level}</em><strong>{activeTier.unlockedCards}<small> / 52</small></strong></div>
            <div className="hud-meter-track"><i style={{ width: `${Math.round((activeTier.unlockedCards / 52) * 100)}%` }} /></div>
            <ul className="hud-chips" aria-label="Loadout">
              <li className="is-on">CPU {Math.round(activeTier.cpuBestShare * 100)}%</li>
              <li className="is-on">Hints</li>
              <li className={activeTier.guardUnlocked ? "is-on" : ""}>{!activeTier.guardUnlocked && <Lock size={10} />}Guard</li>
              <li className={activeTier.boostUnlocked ? "is-on" : ""}>{!activeTier.boostUnlocked && <Lock size={10} />}Boost</li>
              <li className={activeTier.scanUnlocked ? "is-on" : ""}>{!activeTier.scanUnlocked && <Lock size={10} />}Scan</li>
            </ul>
          </> : <>
            <div className="loadout-head"><span className="hud-badge"><Swords size={16} /></span><b>Classic war</b><strong>52<small> cards</small></strong></div>
            <ul className="hud-chips"><li className="is-on">You vs CPU</li><li className="is-on">Higher wins</li><li className="is-on">Ties fill the pot</li></ul>
          </>}
        </section>
        {mode === "arena" && nextCards.length > 0 && <p className="next-line"><Sparkles size={14} /><b>LV {activeTier.level + 1}</b><span>{nextCards.map((card) => card.name).join(" · ")}</span></p>}
        <div className="medal-stage" aria-hidden="true"><div className="medal" style={{ ["--badge-color" as string]: activeTier.color }}><span className="medal-ring" />{mode === "arena" ? <Crown size={44} /> : <Swords size={44} />}<b>{mode === "arena" ? `LV ${activeTier.level}` : "CLASSIC"}</b><small>{mode === "arena" ? activeTier.name.toUpperCase() : "52 CARDS"}</small></div></div>
        <button className="button button-primary setup-start" onClick={() => startGame()}><Play size={16} fill="currentColor" /> {mode === "arena" && activeTier.masterControlUnlocked ? "MASTER DRAFT · PICK 3" : "START MATCH"} <ArrowRight size={17} /></button>
      </div>
    </main>;
  };

  const copyBackup = () => {
    const code = makeBackupCode(profile);
    setBackupText(code);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(() => setBackupNote("Backup code copied"), () => setBackupNote("Copy it from the box"));
    else setBackupNote("Copy it from the box");
  };
  const restoreBackup = () => {
    const restored = parseBackupCode(backupText);
    if (!restored) { setBackupNote("Invalid backup code"); return; }
    if (!window.confirm(`Replace the progress on this device with the backup (${restored.xp} XP, Level ${restored.level})?`)) return;
    lastLevel.current = restored.level;
    setProfile(restored);
    setBackupNote(`Restored: Level ${restored.level} · ${restored.xp} XP`);
  };
  const settingsPage = () => {
    const toggle = (key: "sound" | "commentary") => setSettings((current) => ({ ...current, [key]: !current[key] }));
    return <main className="shell settings-page">{pageHeader("Settings")}
      <div className="settings-body">
        <section className="s-group" style={{ ["--rows" as string]: 3 }}>
          <h2>AUDIO</h2>
          <div className="s-card">
            <div className="s-row"><span className="s-ico"><Volume2 size={17} /></span><b>Sound effects</b><Switch on={settings.sound} onClick={() => toggle("sound")} label="Sound effects" /></div>
            <div className="s-row"><span className="s-ico"><Mic size={17} /></span><b>Commentary</b><Switch on={settings.commentary} onClick={() => toggle("commentary")} label="Commentary" /></div>
            <div className="s-row s-slider"><span className="s-ico"><Gauge size={17} /></span><b>Volume</b><input type="range" min="0" max="100" value={settings.volume} onChange={(event) => setSettings((current) => ({ ...current, volume: Number(event.target.value) }))} aria-label="Effects volume" /><em>{settings.volume}%</em><button className="mini-btn" disabled={!settings.sound || settings.volume === 0} onClick={() => playUiTone("reveal", settings.volume, settings.sound)}>TEST</button></div>
          </div>
        </section>
        <section className="s-group" style={{ ["--rows" as string]: 3 }}>
          <h2>GAMEPLAY</h2>
          <div className="s-card">
            <div className="s-row s-slider"><span className="s-ico"><Timer size={17} /></span><b>Round pause</b><input type="range" min="1" max="10" step="1" value={settings.roundPause} onChange={(event) => setSettings((current) => ({ ...current, roundPause: Number(event.target.value) }))} aria-label="Round pause in seconds" /><em>{settings.roundPause}s</em></div>
            <div className="s-row"><span className="s-ico"><RectangleHorizontal size={17} /></span><b>Landscape view</b><Switch on={settings.landscape} onClick={() => { void changeLandscape(!settings.landscape); }} label="Landscape view" /></div>
            <div className="s-row"><span className="s-ico"><BookOpen size={17} /></span><b>Tutorial</b><button className="mini-btn" onClick={startTutorial}>OPEN</button></div>
          </div>
        </section>
        <section className="s-group" style={{ ["--rows" as string]: 3 }}>
          <h2>DEVICE</h2>
          <div className="s-card">
            <div className="s-row"><span className="s-ico"><Download size={17} /></span><b>Install app</b>{install.installed ? <span className="status-pill">INSTALLED</span> : install.canInstall ? <button className="mini-btn" onClick={() => { void install.install(); }}>INSTALL</button> : <span className="status-pill">BROWSER MENU</span>}</div>
            <div className="s-row"><span className="s-ico"><Wifi size={17} /></span><b>Connection</b><span className="status-pill">{offlineReady ? "OFFLINE READY" : "LOCAL"}</span></div>
            <div className="s-row"><span className="s-ico"><ShieldCheck size={17} /></span><b>Privacy</b><span className="status-pill">DEVICE ONLY</span></div>
          </div>
        </section>
        <section className="s-group" style={{ ["--rows" as string]: 2.3 }}>
          <h2>BACKUP</h2>
          <div className="s-card s-backup">
            <div className="s-row"><span className="s-ico"><Save size={17} /></span><b>Backup progress</b><button type="button" className="mini-btn" onClick={copyBackup}>COPY</button><button type="button" className="mini-btn" onClick={restoreBackup} disabled={!backupText.trim()}>RESTORE</button></div>
            <textarea value={backupText} onChange={(event) => { setBackupText(event.target.value); setBackupNote(""); }} placeholder="Backup code appears here. Paste to restore." spellCheck={false} aria-label="Backup code" />
            <small role="status">{backupNote || "Level, XP and stats live on this device"}</small>
          </div>
        </section>
      </div>
      <p className="version-note">ALIEN ARENA · V0.1.0 · INDEPENDENT FAN CONCEPT</p>
    </main>;
  };

  const onlinePage = () => <OnlineDuel onBack={() => setScreenWithNav("home")} roundPause={settings.roundPause} sound={settings.sound} volume={settings.volume} />;

  const tutorial = () => {
    const steps = [
      { title: "Meet your roster", text: "52 cards. Each has 7 stats.", icon: <Grid2X2 /> },
      { title: "Pick a stat", text: "Higher wins. Rank: lower wins.", icon: <Gamepad2 /> },
      { title: "Reveal", text: "Winner takes both cards.", icon: <Sparkles /> },
      { title: "Ties fill the pot", text: "Next winner takes the stack.", icon: <Layers3 /> },
      { title: "Two ways to fight", text: "Classic war or Arena battles.", icon: <Shield /> },
    ];
    const step = steps[tutorialStep];
    return <main className="shell tutorial-shell"><button className="back-link" onClick={finishTutorial}><ArrowLeft size={17} /> EXIT</button>
      <div className="tutorial-card" key={tutorialStep}><span className="tutorial-index">{tutorialStep + 1} / {steps.length}</span><div className="tutorial-icon">{step.icon}</div><h1>{step.title}</h1><p>{step.text}</p><div className="tutorial-dots">{steps.map((_, index) => <i key={index} className={index === tutorialStep ? "dot-active" : ""} />)}</div></div>
      <div className="tutorial-actions"><button className="button button-quiet" onClick={() => tutorialStep === 0 ? finishTutorial() : setTutorialStep((value) => value - 1)}><ArrowLeft size={15} /> BACK</button><button className="button button-secondary" onClick={finishTutorial}>SKIP</button><button className="button button-primary" onClick={() => tutorialStep === steps.length - 1 ? finishTutorial() : setTutorialStep((value) => value + 1)}>{tutorialStep === steps.length - 1 ? "FINISH" : "NEXT"} <ArrowRight size={15} /></button></div>
    </main>;
  };

  const results = () => {
    const won = game?.winner === "player";
    const draw = game?.winner === "draw";
    const outcomeKey = won ? "player" : draw ? "draw" : "opponent";
    const elapsed = game ? Math.max(0, Math.floor((Date.now() - game.startedAt) / 1000)) : 0;
    const duration = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    const tier = getTier(profile.level);
    const progress = getXpProgress(profile.xp);
    const xp = game ? matchXp(outcomeKey, game.mode) : 0;
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    return <main className={`shell result-shell ${won ? "is-win" : draw ? "is-draw" : "is-loss"}`} style={{ ["--badge-color" as string]: tier.color }}>
      <section className="result-hero">
        <div className="result-medal">
          <span className="medal-rings" aria-hidden="true" />
          <img className="result-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} />
          <span className="result-badge" aria-hidden="true">{won ? <Trophy size={20} /> : draw ? <Swords size={20} /> : <Shield size={20} />}</span>
        </div>
        <p className="result-kicker"><i /><span>{game?.mode.toUpperCase()} · {won ? "CHAMPION" : draw ? "STANDOFF" : "REMATCH AWAITS"}</span><i /></p>
        <h1>{won ? "Victory" : draw ? "Stalemate" : "Defeat"}</h1>
        <p className="result-subtitle">{won ? "Total tactical dominance." : draw ? "No victor this time." : "Recalibrate and return."}</p>
      </section>
      <section className="reward-panel">
        <div className="xp-ring" role="img" aria-label={`${xp} XP earned`}>
          <svg viewBox="0 0 110 110" aria-hidden="true"><circle className="ring-bg" cx="55" cy="55" r={radius} /><circle className="ring-fg" cx="55" cy="55" r={radius} strokeDasharray={`${(circumference * progress.percent) / 100} ${circumference}`} transform="rotate(-90 55 55)" /></svg>
          <div><b>+{xp}</b><small>XP</small></div>
        </div>
        <div className="reward-copy">
          <b>LV {tier.level} · {tier.name.toUpperCase()}</b>
          <span>{progress.isMax ? "MAX RANK" : `${progress.current} / ${progress.target} XP`}</span>
          <span className="reward-chip"><Flame size={13} /> {profile.streak} WIN STREAK</span>
        </div>
      </section>
      <section className="result-stats"><div><span>ROUNDS</span><b>{game ? game.round - 1 : 0}</b></div><div><span>TIME</span><b>{duration}</b></div><div><span>CARDS</span><b>{game?.players[0].deck.length ?? 0}</b></div></section>
      <div className="result-actions"><button className="button button-primary" onClick={() => startGame()}><RotateCcw size={16} /> REMATCH</button><button className="button button-secondary" onClick={() => setScreenWithNav("home")}>HUB <ArrowRight size={15} /></button></div>
    </main>;
  };

  const catalogErrors = validateCatalog();
  return <div className="app-root">
    <div className="backdrop" aria-hidden="true" />
    {screen === "home" && home()}
    {screen === "play" && playSetup()}
    {screen === "battle" && battle()}
    {screen === "collection" && collection()}
    {screen === "settings" && settingsPage()}
    {screen === "online" && onlinePage()}
    {screen === "tutorial" && tutorial()}
    {screen === "results" && results()}
    {roadmapOpen && <div className="modal-shade" role="presentation" onClick={() => setRoadmapOpen(false)}>
      <section className="modal sheet roadmap-modal" role="dialog" aria-modal="true" aria-labelledby="roadmap-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><span className="sheet-icon"><Crown size={16} /></span><h3 id="roadmap-title">Rank journey</h3><span className="sheet-meta">{profile.xp} XP</span><button className="icon-button modal-close" onClick={() => setRoadmapOpen(false)} aria-label="Close roadmap" autoFocus><X size={16} /></button></div>
        {(() => {
          // Five equal rows, level 5 at the top. The rail on the left snakes between the level badges and fills with gold as you climb.
          const rows = [...LEVEL_TIERS].reverse();
          const railPoints = rows.map((_, i) => [i % 2 === 0 ? 36 : 64, 50 + i * 100]).reverse();
          const rail = railPoints.map(([x, y], i) => {
            if (i === 0) return `M${x} ${y}`;
            const [px, py] = railPoints[i - 1];
            const mid = (py + y) / 2;
            return `C${px} ${mid} ${x} ${mid} ${x} ${y}`;
          }).join(" ");
          const xp = getXpProgress(profile.xp);
          const travelled = Math.min(1, (profile.level - 1 + (xp.isMax ? 0 : xp.percent / 100)) / (LEVEL_TIERS.length - 1));
          return <div className="journey">
            <svg className="journey-rail" viewBox="0 0 100 500" preserveAspectRatio="none" aria-hidden="true">
              <path d={rail} className="rail-base" />
              {travelled > 0 && <path d={rail} className="rail-done" pathLength={100} strokeDasharray={`${travelled * 100} 200`} />}
            </svg>
            {rows.map((tier, index) => {
              const reached = profile.level >= tier.level;
              const current = profile.level === tier.level;
              const replay = reached && tier.level > 1;
              return <div key={tier.level} className={`journey-row ${current ? "is-current" : reached ? "is-reached" : "is-locked"} ${replay ? "is-replay" : ""}`.trim()} style={{ ["--badge-color" as string]: tier.color, ["--badge-glow" as string]: tier.glow, ["--dx" as string]: index % 2 === 0 ? "-1.1rem" : "1.1rem" }}
                {...(replay ? { role: "button", tabIndex: 0, title: "Replay rank-up", onClick: () => setRankUpTier(tier), onKeyDown: (event: React.KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setRankUpTier(tier); } } } : {})}>
                <span className="j-node">{reached ? <Crown size={22} /> : <Lock size={19} />}<em>{tier.level}</em></span>
                <span className="j-copy">
                  <b>{tier.name}</b>
                  <small>{tier.minXp} XP · {tier.unlockedCards} cards</small>
                  {current && !xp.isMax && <span className="j-bar"><span className="j-track"><i style={{ width: `${xp.percent}%` }} /></span><em>{xp.current} / {xp.target}</em></span>}
                </span>
                <span className="j-status">{current ? "ACTIVE" : reached ? <Check size={18} /> : <Lock size={15} />}</span>
              </div>;
            })}
          </div>;
        })()}
      </section>
    </div>}

    {rankUpTier && <div className="modal-shade" role="presentation" onClick={() => setRankUpTier(null)}>
      <section className="modal rankup-modal" role="dialog" aria-modal="true" aria-labelledby="rankup-title" style={{ ["--badge-color" as string]: rankUpTier.color, ["--badge-glow" as string]: rankUpTier.glow }} onClick={(event) => event.stopPropagation()}>
        <div className="rankup-badge"><Crown size={30} /></div>
        <p className="eyebrow">RANK UP</p>
        <h2 id="rankup-title">Level {rankUpTier.level} · {rankUpTier.name}</h2>
        <p className="rankup-power">{rankUpTier.difficultyLabel} mode unlocked</p>
        {getNewlyUnlockedCards(rankUpTier.level).length > 0 && <div className="rankup-cards">
          {getNewlyUnlockedCards(rankUpTier.level).map((card) => (
            <div key={card.id} className="rankup-card">
              <IconMark card={card} />
              <b>{card.name}</b>
            </div>
          ))}
        </div>}
        <button type="button" className="button button-primary" onClick={() => setRankUpTier(null)} autoFocus>CONTINUE</button>
      </section>
    </div>}

    {draftOpen && <div className="modal-shade" role="presentation" onClick={() => setDraftOpen(false)}>
      <section className="modal sheet draft-modal" role="dialog" aria-modal="true" aria-labelledby="draft-title" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-head"><span className="sheet-icon"><Sparkles size={16} /></span><h3 id="draft-title">Pick 3 cards</h3><span className="sheet-meta">{draftPicks.length} / 3</span><button className="icon-button modal-close" onClick={() => setDraftOpen(false)} aria-label="Close draft"><X size={16} /></button></div>
        <div className="draft-grid">
          {[...cards].sort((a, b) => a.rank - b.rank).map((card) => {
            const picked = draftPicks.includes(card.id);
            return <button
              key={card.id}
              type="button"
              className={`draft-card ${picked ? "is-picked" : ""}`}
              onClick={() => setDraftPicks((prev) => prev.includes(card.id) ? prev.filter((id) => id !== card.id) : prev.length < 3 ? [...prev, card.id] : prev)}
            >
              <IconMark card={card} />
              <b>{card.name}</b>
              {picked && <span className="draft-check"><Check size={12} /></span>}
            </button>;
          })}
        </div>
        <div className="draft-actions">
          <button type="button" className="button button-secondary" onClick={() => setDraftPicks([...cards].sort((a, b) => a.rank - b.rank).slice(0, 3).map((c) => c.id))}>TOP 3</button>
          <button type="button" className="button button-primary" disabled={draftPicks.length !== 3} onClick={() => startGame(false, draftPicks)}>DEPLOY</button>
        </div>
      </section>
    </div>}

    {catalogErrors.length > 0 && <div className="catalog-warning" role="alert">Catalog validation failed: {catalogErrors[0]}</div>}
  </div>;
}

export default App;