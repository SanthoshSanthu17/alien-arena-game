import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp,
  Crown, Eye, Flame, Gamepad2, Grid2X2, Heart, Layers3, Lock, Play,
  RotateCcw, Settings2, Shield, Sparkles, Swords, Trophy, Volume2, VolumeX, X,
} from "lucide-react";
import { playUiTone } from "../audio/synth";
import { getArtworkUrl } from "../data/artwork";
import { BattleCard, DuelStage, EnergyPips, type StatTone } from "./BattleCard";
import { IconMark } from "./CardArt";
import { HudHeader } from "./HudHeader";
import { say, setEnabled, setVoiceVolume, stop, type Priority } from "./commentary";
import { abilityArmedLine, hintLine, introLine, lowEnergyLine, matchEndLine, promptLine, roundLine } from "./narration";
import { OnlineDuel } from "./OnlineDuel";
import { PowerBar, type PowerState } from "./PowerBar";
import { THEME_CYCLE_MS, UI_THEMES, applyThemeToRoot } from "./themes";
import { useInstall, useOfflineReady } from "./useApp";
import { runBackClose } from "./backStack";
import { useBackButton } from "./useBackButton";
import { cards, formatStat, stats, statLabels, validateCatalog, type Card, type Stat } from "../data/cards";
import {
  LEVEL_TIERS, getCardUnlockLevel, getDifficultyForLevel, getLevelFromXp, getNewlyUnlockedCards, getTier, getUnlockedCards, getXpProgress, isCardUnlocked,
  type LevelTier,
} from "../game/progression";
import {
  aiWantsAbility, ARENA_MAX_ROUNDS, buyHint, canBuyHint, canUseScan, chooseAiTurn, createGame, getCard, GUARDED_DAMAGE, hasBoughtHint, hintOdds, HINT_COST, isAbilityEffectUnlocked, playRound, useOmnitrixScan,
  type Difficulty, type GameState, type Mode, type RoundResult,
} from "../game/rules";
import { clearGame, loadGame, saveGame } from "../game/storage";

type Screen = "home" | "play" | "battle" | "collection" | "online" | "settings" | "results" | "tutorial";
type Profile = { xp: number; level: number; wins: number; losses: number; draws: number; streak: number; lastReward: string; history: string[] };
type Settings = { reducedMotion: boolean; sound: boolean; commentary: boolean; volume: number; roundPause: number };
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
  try { return { reducedMotion: false, sound: true, commentary: true, volume: 35, roundPause: 4, ...JSON.parse(localStorage.getItem(settingsKey) ?? "{}") }; }
  catch { return { reducedMotion: false, sound: true, commentary: true, volume: 35, roundPause: 4 }; }
}
// Collection tile. Battles use BattleCard instead.
function AlienCard({ card }: { card: Card }) {
  return <article className="alien-card card-compact">
    <div className="card-heading"><span className="card-rank">#{String(card.rank).padStart(2, "0")}</span></div>
    <IconMark card={card} />
    <div className="card-name">{card.name}</div>
    <div className="card-stats">
      {stats.map((stat) => <div key={stat} className="mini-stat">
        <span>{statLabels[stat]}</span><b>{formatStat(stat, stat === "rank" ? card.rank : card[stat])}</b>
      </div>)}
    </div>
    <div className="card-ability"><span>ABILITY</span><b>{card.ability.name}</b></div>
  </article>;
}
function CardModal({ card, onClose }: { card: Card; onClose: () => void }) {
  return <div className="modal-shade" role="presentation" onClick={onClose}><section className="modal card-detail" role="dialog" aria-modal="true" aria-label={`${card.name} details`} onClick={(event) => event.stopPropagation()}>
    <button className="icon-button modal-close" onClick={onClose} aria-label="Close card details">×</button>
    <div className="detail-art"><IconMark card={card} large /></div>
    <div className="detail-copy"><p className="eyebrow">Rank #{String(card.rank).padStart(2, "0")}</p><h2>{card.name}</h2><p>{card.description}</p>
      <div className="detail-stats">{stats.map((stat) => <div key={stat}><span>{statLabels[stat]}</span><b>{formatStat(stat, stat === "rank" ? card.rank : card[stat])}</b></div>)}</div>
      <div className="ability-box"><span>ARENA ABILITY · {card.ability.cost} ENERGY</span><b>{card.ability.name}</b><p>{card.ability.description}</p></div>
      <small>{getArtworkUrl(card) ? "Supplied artwork · rights confirmed by owner" : "Original generated placeholder art · not official artwork"}</small>
    </div>
  </section></div>;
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
    let index = 0;
    applyThemeToRoot(UI_THEMES[0]);
    const timer = window.setInterval(() => {
      index = (index + 1) % UI_THEMES.length;
      applyThemeToRoot(UI_THEMES[index]);
    }, THEME_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(screenKey, screen === "results" ? "home" : screen); } catch { /* storage unavailable */ }
  }, [screen]);
  useEffect(() => {
    loadGame().then((save) => {
      const playable = save?.status === "playing" ? save : null;
      setSavedGame(playable);
      // Refreshed in the middle of a match: pick it up where it was saved.
      if (restoreBattle.current) {
        restoreBattle.current = false;
        if (playable) beginGame(playable); else setScreen("home");
      }
    }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not read the saved match."));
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
    setMessage("Choose a stat. Higher wins, except rank: lower wins.");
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
      setMessage(`Not enough energy for ${card.ability.name}.`);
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
    setMessage(`Omnitrix Scan: Opponent's card is ${rival.name} (Rank #${rival.rank}).`);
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
      setMessage(`Not enough energy for ${card.ability.name}.`);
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
    if (profile.lastReward === today) { setMessage("Daily reward already claimed. Come back after your next day begins."); return; }
    setProfile((current) => {
      const nextXp = current.xp + 25;
      const nextLevel = getLevelFromXp(nextXp);
      return { ...current, xp: nextXp, level: nextLevel, lastReward: today };
    });
    setMessage("Daily reward claimed: +25 XP. Your progress is saved on this device.");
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
  const home = () => <main className="shell home-shell">
    <HudHeader status={offlineReady ? "OFFLINE READY" : "ONLINE"} historyCount={profile.history.length} onHistory={() => setHistoryOpen(true)} onSettings={() => setScreenWithNav("settings")} onLogo={() => playUiTone("powerup", settings.volume, settings.sound)} />
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow-wrap"><p className="eyebrow">INTERSTELLAR COMBAT SYSTEMS</p></div><h1>Choose your next evolution</h1>
        <div className="hero-actions"><span className="cta-wrap"><button className="cta" onClick={() => setScreenWithNav("play")}>ENTER THE ARENA <ArrowRight size={18} /></button></span>
          <div className="hero-actions-row"><button className="cta-small" onClick={startTutorial}><CircleHelp size={15} /> HOW TO PLAY</button>
</div></div>
      </div>
    </section>
    {message && <div className="toast" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss">×</button></div>}
    {(() => {
      const tier = getTier(profile.level);
      const progress = getXpProgress(profile.xp);
      const unlockedCount = getUnlockedCards(profile.level).length;
      return <section className="profile-strip" style={{ ["--badge-color" as string]: tier.color, ["--badge-glow" as string]: tier.glow }}>
        <button type="button" className="level-trigger" onClick={() => setRoadmapOpen(true)} title="View 5-level rank roadmap">
          <div className="level-icon rank-badge"><Crown size={18} /></div>
          <div className="level-copy">
            <span>LEVEL {tier.level} · {tier.name.toUpperCase()}</span>
            <div className="xp-track"><i style={{ width: `${progress.percent}%` }} /></div>
            <small>{progress.isMax ? `MAX RANK · ${profile.xp} XP` : `${progress.current} / ${progress.target} XP TO LEVEL ${tier.level + 1}`}</small>
          </div>
        </button>
        <div className="profile-stat"><span>COLLECTION</span><b>{unlockedCount} <small>/ 52</small></b></div><div className="profile-stat"><span>WINS</span><b>{profile.wins.toString().padStart(2, "0")}</b></div><div className="profile-stat streak"><span>WIN STREAK</span><b><Flame size={15} /> {profile.streak}</b></div>
      </section>;
    })()}
    <section className="hub-section"><div className="section-heading"><div><p className="eyebrow">YOUR NEXT MOVE</p><h2>Battle console</h2></div><span className="section-count">01 — 06</span></div>
      <div className="hub-grid">
        <button className="hub-tile hub-primary" onClick={() => setScreenWithNav("play")}><div className="tile-symbol"><Swords /></div><span className="tile-tag">QUICK MATCH</span><b>Play vs AI</b><small>Tactical bot duel</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("online")}><div className="tile-symbol"><AudioLines /></div><span className="tile-tag">MULTIPLAYER</span><b>Online duel</b><small>Private room match</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("collection")}><div className="tile-symbol"><Grid2X2 /></div><span className="tile-tag">DATABASE</span><b>Collection</b><small>All 52 character cards</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => { setMode("arena"); setScreenWithNav("play"); }}><div className="tile-symbol"><Layers3 /></div><span className="tile-tag">ARENA MODE</span><b>Play Arena</b><small>26-card difficulty run</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile reward-tile" onClick={claimDaily}><div className="tile-symbol"><Sparkles /></div><span className="tile-tag">DAILY DROP</span><b>Claim 25 XP</b><small>{profile.lastReward === new Date().toISOString().slice(0, 10) ? "Claimed today" : "Daily bonus boost"}</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("settings")}><div className="tile-symbol"><Settings2 /></div><span className="tile-tag">PREFERENCES</span><b>Settings</b><small>Audio, motion &amp; display</small><ArrowRight className="tile-arrow" size={18} /></button>
      </div>
    </section>
    <section className="continue-bar" aria-label="Continue mission"><div className="mini-emblem" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M16 3C10 3 6.5 7.4 6.5 13.4c0 5.4 3.5 11.4 9.5 15.6 6-4.2 9.5-10.2 9.5-15.6C25.5 7.4 22 3 16 3Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6"/><path d="M10.2 13.5c1.9.3 3.7 1.4 4.3 3.1-2 .4-3.8-.5-4.3-3.1Zm11.6 0c-1.9.3-3.7 1.4-4.3 3.1 2 .4 3.8-.5 4.3-3.1Z" fill="currentColor"/><path d="M16 20.5v4.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></div><div className="continue-text"><small>{savedGame ? "SAVE FOUND" : "NO ACTIVE MATCH"}</small><b>{savedGame ? `${savedGame.mode === "classic" ? "Classic" : "Arena"} · Round ${savedGame.round} · ${savedGame.players[0].deck.length} cards` : "Your next story starts here"}</b></div><button className="continue-button" disabled={!savedGame} onClick={() => startGame(true)} aria-label={savedGame ? "Resume match" : "No match to resume"}><span className="continue-label">RESUME</span><ArrowRight size={14} /></button></section>
    <footer className="footer"><span>ALIEN ARENA <i>·</i> ORIGINAL FAN-MADE CONCEPT <i>·</i> BUILD 0.1.0 <i>·</i> LOCAL PROFILE</span></footer>
    {historyOpen && <div className="modal-shade" role="presentation" onClick={() => setHistoryOpen(false)}><section className="modal history-modal" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(event) => event.stopPropagation()}>
      <div className="panel-heading">
        <div className="history-title-group"><span className="history-title-icon"><Trophy size={15} /></span><div><h3 id="history-title">Match History</h3><small>{profile.history.length} {profile.history.length === 1 ? "MATCH" : "MATCHES"} LOGGED</small></div></div>
        <button className="icon-button modal-close" onClick={() => setHistoryOpen(false)} aria-label="Close match history" autoFocus><X size={16} /></button>
      </div>
      <div className="history-summary">
        <div><span>WINS</span><b className="won">{profile.wins}</b></div>
        <div><span>LOSSES</span><b className="lost">{profile.losses}</b></div>
        <div><span>WIN RATE</span><b>{profile.wins + profile.losses + profile.draws > 0 ? `${Math.round((profile.wins / (profile.wins + profile.losses + profile.draws)) * 100)}%` : "0%"}</b></div>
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
            <div className="history-info"><b>{outcome.toUpperCase()}</b><small>{date}</small></div>
            {matchMode && <span className="history-mode">{matchMode}</span>}
          </div>;
        }) : <div className="empty-note">No matches yet. Your first battle is waiting.</div>}
      </div>
    </section></div>}
  </main>;

  const battle = () => {
    if (!game) return <main className="shell"><p className="eyebrow loading-note">LOADING MATCH…</p></main>;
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
    const hintNote = odds && waitingForReveal && pendingStat ? `Your odds: ${statLabels[pendingStat]} ${odds[pendingStat]}%` : bestStat ? `Best: ${statLabels[bestStat]} ${bestOdds}%` : "See your win chance on every stat";
    const activeLevel = game.playerLevel ?? profile.level;
    const guard = playerCard?.ability.effect === "guard";
    const abilityUnlocked = playerCard ? isAbilityEffectUnlocked(playerCard.ability.effect, activeLevel) : false;
    const abilityState: PowerState = !playerCard ? "waiting" : !abilityUnlocked ? "locked" : !canAct ? "waiting" : selectedAbility ? "armed" : affordable ? "ready" : "locked";
    const hintState: PowerState = hintBought ? "used" : !canAct ? "waiting" : canBuyHint(game, "player") ? "ready" : "locked";
    const abilityTitle = guard ? "Damage guard" : "+12 boost";
    const abilityNote = !abilityUnlocked
      ? (guard ? "Unlocks at Level 2 (Veteran)" : "Unlocks at Level 3 (Hero)")
      : guard ? `Take only ${GUARDED_DAMAGE} damage instead of 10 if you lose` : "+12 to chosen stat (+12% Height & Weight)";
    const tierInfo = getTier(activeLevel);
    const scanReady = canUseScan(game) && !revealed;
    const rule = arena ? "Ability bonuses apply · lower rank wins" : "Higher wins · lower rank wins";
    const tone: StatTone = revealed ? (revealedWinner === "player" ? "win" : revealedWinner === "opponent" ? "lose" : "tie") : "incoming";
    const rivalTone: StatTone = revealedWinner === "opponent" ? "win" : revealedWinner === "player" ? "lose" : "tie";
    return <main className="shell game-shell">
      <header className="topbar"><button className="back-link" onClick={() => setBattlePanel("leave")} aria-haspopup="dialog"><ArrowLeft size={17} /> HUB</button><div className="battle-title"><span>{game.mode === "classic" ? "CLASSIC MODE" : "ARENA MODE"}</span><b>ROUND {String(revealed ? Math.max(1, game.round - 1) : game.round).padStart(2, "0")}</b></div>
        <div className="topbar-right"><button className="icon-button" onClick={() => setBattlePanel("log")} aria-haspopup="dialog" aria-label={`Combat log, ${roundsPlayed} ${roundsPlayed === 1 ? "round" : "rounds"} played`}><BookOpen size={18} />{roundsPlayed > 0 && <span className="icon-badge" aria-hidden="true">{roundsPlayed > 99 ? "99+" : roundsPlayed}</span>}</button><button className="icon-button" onClick={() => setScreenWithNav("settings")} aria-label="Open settings"><Settings2 size={18} /></button></div></header>
      <div className="battle-score"><div className="fighter"><span>YOU</span><b>{player.deck.length}<small> CARDS</small></b>{arena && <div className="resource-row"><Heart size={13} /> {player.health}<EnergyPips value={player.energy} /></div>}</div><div className="pot-counter"><span>POT</span><b>{game.pot.length}</b><small>CARDS</small></div><div className="fighter opponent"><span className="opponent-label"><b>OPPONENT</b><i>{difficulty.toUpperCase()}</i></span><b>{opponent.deck.length}<small> CARDS</small></b>{arena && <div className="resource-row"><Heart size={13} /> {opponent.health}<EnergyPips value={opponent.energy} /></div>}</div></div>
      <section className="battle-arena">
        {playerCard && <DuelStage revealed={revealed} caption={canPick ? `Tap a stat to play it · ${rule}` : rule}
          mine={<BattleCard card={playerCard} side="mine" onPick={chooseStat} pickable={canPick} focusStat={revealed ? revealedStat : waitingForReveal ? pendingStat : null} tone={tone} odds={odds} bestStat={isPlayerTurn ? bestStat : null} />}
          rival={opponentCard ? <BattleCard card={opponentCard} side="rival" focusStat={revealedStat} tone={rivalTone} /> : null} />}
        {revealed
          ? <div className={`result-bar tone-${revealedWinner === "player" ? "win" : revealedWinner === "opponent" ? "lose" : "tie"}`} role="status"><span className="result-text">{message}</span></div>
          : <div className="turn-banner" aria-live="polite"><span className={isPlayerTurn ? "turn-dot" : "turn-dot cpu"} />{game.status === "finished" ? "MATCH COMPLETE" : isPlayerTurn ? "YOUR TURN — SELECT A STAT" : waitingForReveal && pendingStat ? `OPPONENT CHOSE ${statLabels[pendingStat].toUpperCase()} — ARM ABILITY & REVEAL` : "OPPONENT IS DECIDING"}</div>}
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
            <span>{scanActive ? "OMNITRIX SCAN ACTIVE — CPU CARD REVEALED" : game.scanUsed ? "OMNITRIX SCAN USED (1/MATCH)" : "OMNITRIX SCAN · REVEAL CPU CARD (1/MATCH)"}</span>
          </button>
        )}
        {waitingForReveal && <button className="button button-primary reveal-button" onClick={revealAiRound}>REVEAL <ArrowRight size={15} /></button>}
      </section>
      {battlePanel === "log" && <div className="modal-shade" role="presentation" onClick={() => setBattlePanel(null)}><section className="modal history-modal log-modal" role="dialog" aria-modal="true" aria-labelledby="combat-log-title" onClick={(event) => event.stopPropagation()}>
        <div className="panel-heading">
          <div className="history-title-group"><span className="history-title-icon"><BookOpen size={15} /></span><div><h3 id="combat-log-title">Combat Log</h3><small>{game.log.length} {game.log.length === 1 ? "ENTRY" : "ENTRIES"}</small></div></div>
          <button className="icon-button modal-close" onClick={() => setBattlePanel(null)} aria-label="Close combat log" autoFocus><X size={16} /></button>
        </div>
        <div className="log-list">
          {game.log.map((line, index) => {
            const roundMatch = /^Round\s+(\d+):\s*(.*)$/i.exec(line);
            const tag = roundMatch ? `R${roundMatch[1].padStart(2, "0")}` : "INIT";
            const body = roundMatch ? roundMatch[2] : line;
            const tone = /you win/i.test(line) ? "is-win" : /(cpu wins|opponent wins|you lose)/i.test(line) ? "is-loss" : /tie/i.test(line) ? "is-draw" : "";
            return <div className={`log-entry ${tone}`} key={`${index}-${line}`}>
              <span className="log-badge">{tag}</span>
              <p>{body}</p>
            </div>;
          })}
        </div>
      </section></div>}
      {battlePanel === "leave" && <div className="modal-shade" role="presentation" onClick={() => setBattlePanel(null)}><section className="modal leave-modal" role="alertdialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-copy" onClick={(event) => event.stopPropagation()}>
        <h3 id="leave-title">Leave this match?</h3>
        <p id="leave-copy">Your progress is saved automatically, so you can continue from the hub. Forfeiting discards this match.</p>
        <button className="button button-primary" onClick={() => setBattlePanel(null)} autoFocus>KEEP PLAYING</button>
        <button className="button button-quiet" onClick={leaveMatch}>SAVE & EXIT TO HUB</button>
        <button className="button button-danger" onClick={forfeitMatch}>FORFEIT & RETURN TO HUB</button>
      </section></div>}
    </main>;
  };

  const pageHeader = (title: string, subtitle: string) => <header className="page-header"><button className="back-link" onClick={() => setScreenWithNav("home")}><ArrowLeft size={17} /> BACK TO HUB</button><p className="eyebrow">{subtitle}</p><h1>{title}</h1></header>;

  const collection = () => {
    const unlockedCount = getUnlockedCards(profile.level).length;
    return <main className="shell subpage">{pageHeader("Character archive", "52 SIGNALS · FIELD DATABASE")}
      <div className="collection-controls"><label className="search-field"><span className="sr-only">Search characters</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search roster..." /></label>
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort cards"><option value="name">Name A–Z</option><option value="rank">Rank</option><option value="power">Power</option></select>
      </div><div className="collection-meta"><span>SHOWING {filteredCards.length} / 52</span><span>{unlockedCount} / 52 UNLOCKED</span></div>
      <div className="collection-grid">{filteredCards.map((card) => {
        const unlocked = isCardUnlocked(card, profile.level);
        const reqLevel = getCardUnlockLevel(card.rank);
        const reqTier = getTier(reqLevel);
        return <button key={card.id} className={`collection-card ${unlocked ? "" : "is-locked"}`} onClick={() => unlocked ? setDetailCard(card) : setMessage(`Reach Level ${reqLevel} (${reqTier.name}) to unlock ${card.name}.`)}>
          <AlienCard card={card} />
          {unlocked
            ? <span className="collection-open">VIEW PROFILE <ArrowRight size={13} /></span>
            : <span className="collection-open is-lock-tag"><Lock size={12} /> UNLOCKS AT LVL {reqLevel}</span>}
        </button>;
      })}</div>
      {filteredCards.length === 0 && <div className="empty-state">No cards match those filters.</div>}
      {detailCard && <CardModal card={detailCard} onClose={() => setDetailCard(null)} />}
    </main>;
  };

  const playSetup = () => {
    const activeTier = getTier(profile.level);
    const perSide = Math.min(26, Math.floor(activeTier.unlockedCards / 2));
    const classicDiff: Difficulty = difficulty === "extreme" || difficulty === "impossible" ? "hard" : difficulty;
    return <main className="shell subpage fit-page">{pageHeader("Choose your battle", "OFFLINE SIMULATION")}
      <div className="setup-layout"><section className="setup-panel"><p className="eyebrow">01 / MODE SELECT</p><h2>Pick your ruleset</h2>
        <div className="mode-choice"><button className={mode === "classic" ? "choice-active" : ""} onClick={() => { setMode("classic"); if (difficulty === "extreme" || difficulty === "impossible") setDifficulty("hard"); }}><div className="choice-icon"><Swords /></div><b>Classic</b><span>Fast stat duels.</span><small>52 CARD DECK · 1 PLAYER VS CPU</small></button>
          <button className={mode === "arena" ? "choice-active" : ""} onClick={() => { setMode("arena"); setDifficulty(activeTier.difficulty); }}><div className="choice-icon"><Shield /></div><b>Arena</b><span>Health, energy and abilities.</span><small>DEALT {perSide} CARD DECK · TACTICAL</small></button></div>
        {mode === "classic" ? (
          <>
            <p className="eyebrow difficulty-label">02 / OPPONENT INTELLIGENCE</p>
            <div className="difficulty-choice">{(["easy", "medium", "hard"] as Difficulty[]).map((level, index) => <button key={level} className={classicDiff === level ? "difficulty-active" : ""} onClick={() => setDifficulty(level)}><span>0{index + 1}</span><b>{level}</b><small>{level === "easy" ? "Random valid pick" : level === "medium" ? "Chooses strongest stat" : "Bounded tactical heuristic"}</small></button>)}</div>
          </>
        ) : (
          <>
            <p className="eyebrow difficulty-label">02 / ARENA RANKED · LEVEL {activeTier.level} ({activeTier.name.toUpperCase()})</p>
            <div className="difficulty-choice difficulty-five">
              {LEVEL_TIERS.map((tier) => {
                const isCurrent = tier.level === activeTier.level;
                const isCompleted = tier.level < activeTier.level;
                const isLocked = tier.level > activeTier.level;
                return <button
                  key={tier.difficulty}
                  type="button"
                  disabled={!isCurrent}
                  className={`${isCurrent ? "difficulty-active" : ""} ${isCompleted ? "is-completed" : ""} ${isLocked ? "is-locked" : ""}`}
                  style={{ ["--badge-color" as string]: tier.color }}
                  onClick={() => setDifficulty(tier.difficulty)}
                >
                  <span className="diff-tag">{isCurrent ? `LVL ${tier.level} ACTIVE` : isCompleted ? "CLEARED" : `LOCKED · LVL ${tier.level}`}</span>
                  <b>{tier.difficultyLabel}</b>
                  <small>{Math.round(tier.cpuBestShare * 100)}% CPU best · {tier.powerTitle}</small>
                </button>;
              })}
            </div>
            <p className="setup-note"><strong>{activeTier.name}:</strong> {activeTier.summary}.</p>
            {activeTier.level < 5 && <p className="setup-note"><strong>Next unlock · Level {activeTier.level + 1}:</strong> {getNewlyUnlockedCards(activeTier.level + 1).map((card) => card.name).join(", ")}.</p>}
            <p className="setup-note">Arena matches end after {ARENA_MAX_ROUNDS} rounds: more health wins, then more cards.</p>
          </>
        )}
        <button className="button button-primary setup-start" onClick={() => startGame()}><Play size={16} fill="currentColor" /> {mode === "arena" && activeTier.masterControlUnlocked ? "MASTER CONTROL DRAFT (PICK 3)" : "START MATCH"} <ArrowRight size={17} /></button>
      </section><aside className="setup-side"><div className="setup-visual"><div className="setup-core"><img className="setup-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} /></div><span>{mode === "arena" ? `${activeTier.name.toUpperCase()} · ${activeTier.badgeLabel}` : "READY TO DEPLOY"}</span></div><h3>Field briefing</h3><p>Choose a stat and compare the active cards. The winner claims both cards and anything in the pot.</p>{mode === "arena" ? <ul><li>Higher stat value wins; lower rank wins.</li><li>Level {activeTier.level} starts with {activeTier.startingEnergy} energy in Arena.</li><li>{activeTier.guardUnlocked ? "Damage Guard (-5) active." : "Guard unlocks at Level 2."} {activeTier.boostUnlocked ? "+12 Boost active." : "Boost unlocks at Level 3."}</li><li>{activeTier.scanUnlocked ? "Omnitrix Scan (1/match) active." : "Omnitrix Scan unlocks at Level 4."}</li></ul> : <ul><li>Higher stat value wins.</li><li>Lower rank value wins.</li><li>Ties grow the pot; first to collect all wins.</li><li>Match ends as a draw after 500 rounds.</li></ul>}</aside></div>
    </main>;
  };

  const copyBackup = () => {
    const code = makeBackupCode(profile);
    setBackupText(code);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(() => setBackupNote("Backup code copied. Keep it somewhere safe."), () => setBackupNote("Copy it from the box below."));
    else setBackupNote("Copy it from the box below.");
  };
  const restoreBackup = () => {
    const restored = parseBackupCode(backupText);
    if (!restored) { setBackupNote("That backup code is not valid."); return; }
    if (!window.confirm(`Replace the progress on this device with the backup (${restored.xp} XP, Level ${restored.level})?`)) return;
    lastLevel.current = restored.level;
    setProfile(restored);
    setBackupNote(`Progress restored: Level ${restored.level}, ${restored.xp} XP.`);
  };
  const settingsPage = () => <main className="shell subpage fit-page">{pageHeader("Settings", "ACCESSIBILITY · LOCAL PREFERENCES")}
    <div className="settings-panel">
      <div className="setting-row"><div><b>Sound effects</b><small>Original synthesized interface tones</small></div><button className={`switch ${settings.sound ? "switch-on" : ""}`} role="switch" aria-checked={settings.sound} onClick={() => setSettings((current) => ({ ...current, sound: !current.sound }))}><span /></button></div>
      <div className="setting-row setting-row-volume"><div><b>Effects volume</b><small>Use Test Sound to confirm your device audio is working</small></div><div className="sound-controls"><label className="volume-control"><VolumeX size={15} /><input type="range" min="0" max="100" value={settings.volume} onChange={(event) => setSettings((current) => ({ ...current, volume: Number(event.target.value) }))} aria-label="Effects volume" /><Volume2 size={16} /><span>{settings.volume}%</span></label><button className="button button-secondary sound-test" disabled={!settings.sound || settings.volume === 0} onClick={() => playUiTone("reveal", settings.volume, settings.sound)}>TEST SOUND</button></div></div>
      <div className="setting-row"><div><b>Commentary</b><small>Spoken play-by-play · needs Sound effects</small></div><button className={`switch ${settings.commentary ? "switch-on" : ""}`} role="switch" aria-checked={settings.commentary} onClick={() => setSettings((current) => ({ ...current, commentary: !current.commentary }))}><span /></button></div>
      <div className="setting-row"><div><b>Round pause</b><small>How many seconds both cards stay on screen after each round</small></div><label className="volume-control"><input type="range" min="1" max="10" step="1" value={settings.roundPause} onChange={(event) => setSettings((current) => ({ ...current, roundPause: Number(event.target.value) }))} aria-label="Round pause in seconds" /><span>{settings.roundPause}s</span></label></div>
      <div className="setting-row"><div><b>Reduced motion</b><small>Reduce animation and background movement</small></div><button className={`switch ${settings.reducedMotion ? "switch-on" : ""}`} role="switch" aria-checked={settings.reducedMotion} onClick={() => setSettings((current) => ({ ...current, reducedMotion: !current.reducedMotion }))}><span /></button></div>
      <div className="setting-row"><div><b>Replay tutorial</b><small>Review the rules and battle flow</small></div><button className="button button-secondary" onClick={startTutorial}>OPEN TUTORIAL</button></div>
      <div className="setting-row"><div><b>Install app</b><small>{install.installed ? "Alien Arena is installed on this device" : install.canInstall ? "One-tap launch from your home screen, full screen, works offline" : "In your browser menu choose Install app or Add to Home screen"}</small></div>{install.installed ? <span className="status-pill">INSTALLED</span> : install.canInstall ? <button className="button button-secondary" onClick={() => { void install.install(); }}>INSTALL APP</button> : <span className="status-pill">BROWSER MENU</span>}</div>
      <div className="setting-row"><div><b>Connection</b><small>Offline game ready · Online server is not configured in this build</small></div><span className="status-pill">LOCAL</span></div>
      <div className="setting-row setting-row-backup"><div><b>Backup progress</b><small>Level, XP and stats live only on this device. Copy a code to keep or move them.</small></div><div className="backup-box"><textarea value={backupText} onChange={(event) => { setBackupText(event.target.value); setBackupNote(""); }} placeholder="Backup code appears here. Paste a code to restore." rows={2} spellCheck={false} aria-label="Backup code" /><div className="backup-actions"><button type="button" className="button button-secondary" onClick={copyBackup}>COPY CODE</button><button type="button" className="button button-secondary" onClick={restoreBackup} disabled={!backupText.trim()}>RESTORE</button></div>{backupNote && <small role="status">{backupNote}</small>}</div></div>
      <div className="setting-row"><div><b>Privacy</b><small>Profile, saves, and settings remain in this browser.</small></div><span className="status-pill">DEVICE ONLY</span></div>
    </div><p className="version-note">ALIEN ARENA · BUILD 0.1.0 · This independent fan concept is not affiliated with any rights holder.</p>
  </main>;

  const onlinePage = () => <OnlineDuel onBack={() => setScreenWithNav("home")} roundPause={settings.roundPause} sound={settings.sound} volume={settings.volume} />;

  const tutorial = () => {
    const steps = [
      { title: "Meet your roster", text: "Every card has a unique rank, six battle stats, and an Arena ability. Tap any card in the archive to inspect its full profile.", icon: <Grid2X2 /> },
      { title: "Choose your stat", text: "On your turn, choose one of seven values. Higher wins for the six stats; lower rank wins when you choose Rank.", icon: <Gamepad2 /> },
      { title: "Reveal the battle", text: "Both cards are revealed together. The winner claims both cards plus any cards waiting in the pot.", icon: <Sparkles /> },
      { title: "Ties and the pot", text: "Tied values add both cards to the pot. The next winner collects the entire stack. Classic stops at 500 rounds; Arena ends at round 50 and more health wins.", icon: <Layers3 /> },
      { title: "Two ways to fight", text: "Classic is a simple 52-card war. Arena deals you 26 cards by difficulty, with 100 health, energy, and abilities.", icon: <Shield /> },
    ];
    const step = steps[tutorialStep];
    return <main className="shell tutorial-shell"><button className="back-link" onClick={finishTutorial}><ArrowLeft size={17} /> EXIT TUTORIAL</button><div className="tutorial-card"><span className="tutorial-index">FIELD GUIDE · 0{tutorialStep + 1} / 0{steps.length}</span><div className="tutorial-icon">{step.icon}</div><h1>{step.title}</h1><p>{step.text}</p><div className="tutorial-dots">{steps.map((_, index) => <i key={index} className={index === tutorialStep ? "dot-active" : ""} />)}</div><div className="tutorial-actions"><button className="button button-quiet" onClick={() => tutorialStep === 0 ? finishTutorial() : setTutorialStep((value) => value - 1)}><ArrowLeft size={15} /> BACK</button><button className="button button-secondary" onClick={finishTutorial}>SKIP</button><button className="button button-primary" onClick={() => tutorialStep === steps.length - 1 ? finishTutorial() : setTutorialStep((value) => value + 1)}>{tutorialStep === steps.length - 1 ? "FINISH" : "NEXT"} <ArrowRight size={15} /></button></div></div></main>;
  };

  const results = () => {
    const won = game?.winner === "player";
    const draw = game?.winner === "draw";
    const elapsed = game ? Math.max(0, Math.floor((Date.now() - game.startedAt) / 1000)) : 0;
    const duration = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    const tier = getTier(profile.level);
    const progress = getXpProgress(profile.xp);
    return <main className={`shell result-shell ${won ? "victory-shell" : ""}`} style={{ ["--badge-color" as string]: tier.color, ["--badge-glow" as string]: tier.glow }}>
      {won && <div className="victory-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ ["--i" as string]: i }} />)}</div>}
      <div className={`result-emblem ${won ? "victory-emblem" : ""}`}>
        <img className="result-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} />
        {won && <span className="victory-trophy" aria-hidden="true"><Trophy size={22} /></span>}
      </div>
      <p className="eyebrow">{won ? `${game?.mode.toUpperCase()} CHAMPION · MATCH COMPLETE` : `MATCH COMPLETE · ${game?.mode.toUpperCase()}`}</p>
      <h1>{won ? "Victory Achieved" : draw ? "Stalemate." : "Defeated."}</h1>
      <p className="result-subtitle">{won ? "Total tactical dominance. The arena remembers your name." : draw ? "No victor this time. The signal fades." : "Every loss is data. Recalibrate and return."}</p>
      {game?.mode === "arena" && !progress.isMax && <p className="result-subtitle">{progress.target - progress.current} XP to Level {tier.level + 1} · about {Math.ceil((progress.target - progress.current) / 50)} more {Math.ceil((progress.target - progress.current) / 50) === 1 ? "win" : "wins"}.</p>}
      {won && <div className="victory-banner">
        <div className="victory-banner-top"><span className="victory-pill"><Sparkles size={13} /> {game && game.mode === "arena" ? "+50 XP REWARD" : "PRACTICE · NO XP"}</span><span className="victory-pill streak"><Flame size={13} /> {profile.streak} WIN STREAK</span></div>
        <div className="victory-xp"><div className="victory-xp-meta"><span>LEVEL {tier.level} · {tier.name.toUpperCase()}</span><small>{progress.isMax ? `MAX RANK · ${profile.xp} XP` : `${progress.current} / ${progress.target} XP`}</small></div><div className="xp-track"><i style={{ width: `${progress.percent}%` }} /></div></div>
      </div>}
      <div className="result-stats"><div><span>ROUNDS</span><b>{game ? game.round - 1 : 0}</b></div><div><span>DURATION</span><b>{duration}</b></div><div><span>CARDS HELD</span><b>{game?.players[0].deck.length ?? 0}</b></div><div><span>XP EARNED</span><b>+{game ? matchXp(won ? "player" : draw ? "draw" : "opponent", game.mode) : 0}</b></div><div><span>WIN STREAK</span><b>{profile.streak}</b></div></div>
      <div className="result-actions"><button className="button button-primary" onClick={() => startGame()}><RotateCcw size={16} /> REMATCH</button><button className="button button-secondary" onClick={() => setScreenWithNav("home")}>RETURN TO HUB <ArrowRight size={15} /></button></div>
      <details className="result-details"><summary>Match details <ChevronDown size={14} /></summary>{game?.log.slice(0, 12).map((line, index) => <p key={index}>{line}</p>)}</details>
    </main>;
  };

  if (settings.reducedMotion) document.documentElement.classList.add("reduced-motion"); else document.documentElement.classList.remove("reduced-motion");
  const catalogErrors = validateCatalog();
  return <div className="app-root">
    {screen === "home" && home()}
    {screen === "play" && playSetup()}
    {screen === "battle" && battle()}
    {screen === "collection" && collection()}
    {screen === "settings" && settingsPage()}
    {screen === "online" && onlinePage()}
    {screen === "tutorial" && tutorial()}
    {screen === "results" && results()}
    {roadmapOpen && <div className="modal-shade" role="presentation" onClick={() => setRoadmapOpen(false)}>
      <section className="modal history-modal roadmap-modal" role="dialog" aria-modal="true" aria-labelledby="roadmap-title" onClick={(event) => event.stopPropagation()}>
        <div className="panel-heading">
          <div className="history-title-group"><span className="history-title-icon"><Crown size={15} /></span><div><h3 id="roadmap-title">Operative Rank Roadmap</h3><small>CURRENT XP: {profile.xp} · LEVEL {profile.level}</small></div></div>
          <button className="icon-button modal-close" onClick={() => setRoadmapOpen(false)} aria-label="Close roadmap" autoFocus><X size={16} /></button>
        </div>
        <div className="roadmap-list">
          {LEVEL_TIERS.map((tier) => {
            const reached = profile.level >= tier.level;
            const current = profile.level === tier.level;
            const replay = reached && tier.level > 1;
            return <div key={tier.level} className={`roadmap-tier ${current ? "is-current" : reached ? "is-reached" : "is-locked"} ${replay ? "is-replay" : ""}`.trim()} {...(replay ? { role: "button", tabIndex: 0, title: "Replay rank-up", onClick: () => setRankUpTier(tier), onKeyDown: (event: React.KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setRankUpTier(tier); } } } : {})} style={{ ["--badge-color" as string]: tier.color, ["--badge-glow" as string]: tier.glow }}>
              <div className="roadmap-badge"><Crown size={15} /><span>L{tier.level}</span></div>
              <div className="roadmap-copy">
                <div className="roadmap-head"><b>{tier.name}</b><small>{tier.minXp}+ XP · {tier.badgeLabel}</small></div>
                <p>{tier.summary}</p>
              </div>
              <span className="roadmap-status">{current ? "ACTIVE" : reached ? "UNLOCKED" : "LOCKED"}</span>
            </div>;
          })}
        </div>
      </section>
    </div>}

    {rankUpTier && <div className="modal-shade" role="presentation" onClick={() => setRankUpTier(null)}>
      <section className="modal history-modal rankup-modal" role="dialog" aria-modal="true" aria-labelledby="rankup-title" style={{ ["--badge-color" as string]: rankUpTier.color, ["--badge-glow" as string]: rankUpTier.glow }} onClick={(event) => event.stopPropagation()}>
        <div className="rankup-badge"><Crown size={28} /></div>
        <p className="eyebrow">RANK UP · {rankUpTier.badgeLabel}</p>
        <h2 id="rankup-title">Level {rankUpTier.level}: {rankUpTier.name}</h2>
        <p className="rankup-power">{rankUpTier.powerTitle} &amp; {rankUpTier.difficultyLabel} Mode Unlocked!</p>
        {getNewlyUnlockedCards(rankUpTier.level).length > 0 && <div className="rankup-cards">
          {getNewlyUnlockedCards(rankUpTier.level).map((card) => (
            <div key={card.id} className="rankup-card">
              <IconMark card={card} />
              <b>{card.name}</b>
              <small>#{String(card.rank).padStart(2, "0")}</small>
            </div>
          ))}
        </div>}
        <button type="button" className="button button-primary" onClick={() => setRankUpTier(null)} autoFocus>CONTINUE</button>
      </section>
    </div>}

    {draftOpen && <div className="modal-shade" role="presentation" onClick={() => setDraftOpen(false)}>
      <section className="modal history-modal draft-modal" role="dialog" aria-modal="true" aria-labelledby="draft-title" onClick={(event) => event.stopPropagation()}>
        <div className="panel-heading">
          <div className="history-title-group"><span className="history-title-icon"><Sparkles size={15} /></span><div><h3 id="draft-title">Master Control Draft</h3><small>PICK {draftPicks.length} / 3 CARDS FOR YOUR DECK</small></div></div>
          <button className="icon-button modal-close" onClick={() => setDraftOpen(false)} aria-label="Close draft"><X size={16} /></button>
        </div>
        <p className="draft-note">Choose any 3 characters from all 52 to guarantee in your starting hand. The CPU gets 90% of the best remaining 49 cards.</p>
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
              <small>#{String(card.rank).padStart(2, "0")}</small>
              {picked && <span className="draft-check"><Check size={12} /></span>}
            </button>;
          })}
        </div>
        <div className="draft-actions">
          <button type="button" className="button button-secondary" onClick={() => setDraftPicks([...cards].sort((a, b) => a.rank - b.rank).slice(0, 3).map((c) => c.id))}>TOP 3</button>
          <button type="button" className="button button-primary" disabled={draftPicks.length !== 3} onClick={() => startGame(false, draftPicks)}>DEPLOY WITH {draftPicks.length}/3</button>
        </div>
      </section>
    </div>}

    {catalogErrors.length > 0 && <div className="catalog-warning" role="alert">Catalog validation failed: {catalogErrors[0]}</div>}
  </div>;
}

export default App;