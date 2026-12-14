import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, ChevronDown, CircleHelp,
  Crown, Flame, Gamepad2, Grid2X2, Heart, Layers3, Play,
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
  aiWantsAbility, buyHint, canBuyHint, chooseAiTurn, createGame, getCard, GUARDED_DAMAGE, hasBoughtHint, hintOdds, HINT_COST, playRound,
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
function readProfile(): Profile {
  try { return { ...DEFAULT_PROFILE, ...JSON.parse(localStorage.getItem(profileKey) ?? "{}") }; }
  catch { return DEFAULT_PROFILE; }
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
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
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
  useEffect(() => { localStorage.setItem(profileKey, JSON.stringify(profile)); }, [profile]);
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
      const xp = outcome === "draw" ? 15 : outcome === "player" ? 50 : 25;
      setProfile((current) => {
        const next = {
          ...current, xp: current.xp + xp, level: Math.floor((current.xp + xp) / 250) + 1,
          wins: current.wins + (outcome === "player" ? 1 : 0),
          losses: current.losses + (outcome === "opponent" ? 1 : 0),
          draws: current.draws + (outcome === "draw" ? 1 : 0),
          streak: outcome === "player" ? current.streak + 1 : 0,
          history: [`${new Date().toLocaleDateString()} · ${outcome === "player" ? "Victory" : outcome === "draw" ? "Draw" : "Defeat"} · ${game.mode}`, ...current.history].slice(0, 12),
        };
        return next;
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
  const startGame = (continueSaved = false) => beginGame(continueSaved && savedGame ? savedGame : createGame(mode, difficulty, Date.now()));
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
    setProfile((current) => ({ ...current, xp: current.xp + 25, level: Math.floor((current.xp + 25) / 250) + 1, lastReward: today }));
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
    <section className="profile-strip">
      <div className="level-icon"><Crown size={18} /></div><div className="level-copy"><span>LEVEL {profile.level} OPERATIVE</span><div className="xp-track"><i style={{ width: `${profile.xp % 250 / 2.5}%` }} /></div><small>{profile.xp % 250} / 250 XP TO NEXT LEVEL</small></div>
      <div className="profile-stat"><span>COLLECTION</span><b>52 <small>/ 52</small></b></div><div className="profile-stat"><span>WINS</span><b>{profile.wins.toString().padStart(2, "0")}</b></div><div className="profile-stat streak"><span>WIN STREAK</span><b><Flame size={15} /> {profile.streak}</b></div>
    </section>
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
    // The rival card is never drawn until the round is revealed.
    const opponentCard = revealed && revealedCards ? revealedCards.opponent : null;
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
    const abilityState: PowerState = !playerCard || !canAct ? "waiting" : selectedAbility ? "armed" : affordable ? "ready" : "locked";
    const hintState: PowerState = hintBought ? "used" : !canAct ? "waiting" : canBuyHint(game, "player") ? "ready" : "locked";
    const guard = playerCard?.ability.effect === "guard";
    const abilityTitle = guard ? "Damage guard" : "+12 boost";
    const abilityNote = guard ? `Take only ${GUARDED_DAMAGE} damage instead of 10 if you lose` : "+12 to chosen stat (+12% Height & Weight)";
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
          ability={{ state: abilityState, name: abilityTitle, heading: playerCard.ability.name, badge: abilityState === "armed" ? "ARMED" : undefined, cost: playerCard.ability.cost, note: abilityNote, description: playerCard.ability.description, onUse: toggleAbility }}
          hint={{ state: hintState, name: "Hint", cost: HINT_COST, note: hintNote, description: `Shows your win chance on every stat of this card for this round. It never reveals the opponent's card. Once per round.`, onUse: buyPlayerHint }} />}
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

  const collection = () => <main className="shell subpage">{pageHeader("Character archive", "52 SIGNALS · FIELD DATABASE")}
    <div className="collection-controls"><label className="search-field"><span className="sr-only">Search characters</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search roster..." /></label>
      <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort cards"><option value="name">Name A–Z</option><option value="rank">Rank</option><option value="power">Power</option></select>
    </div><div className="collection-meta"><span>SHOWING {filteredCards.length} / 52</span><span>ALL CARDS DISCOVERED</span></div>
    <div className="collection-grid">{filteredCards.map((card) => <button key={card.id} className="collection-card" onClick={() => setDetailCard(card)}><AlienCard card={card} /><span className="collection-open">VIEW PROFILE <ArrowRight size={13} /></span></button>)}</div>
    {filteredCards.length === 0 && <div className="empty-state">No cards match those filters.</div>}
    {detailCard && <CardModal card={detailCard} onClose={() => setDetailCard(null)} />}
  </main>;

  const playSetup = () => <main className="shell subpage fit-page">{pageHeader("Choose your battle", "OFFLINE SIMULATION")}
    <div className="setup-layout"><section className="setup-panel"><p className="eyebrow">01 / MODE SELECT</p><h2>Pick your ruleset</h2>
      <div className="mode-choice"><button className={mode === "classic" ? "choice-active" : ""} onClick={() => setMode("classic")}><div className="choice-icon"><Swords /></div><b>Classic</b><span>Fast stat duels.</span><small>52 CARD DECK · 1 PLAYER VS CPU</small></button>
        <button className={mode === "arena" ? "choice-active" : ""} onClick={() => setMode("arena")}><div className="choice-icon"><Shield /></div><b>Arena</b><span>Health, energy and abilities.</span><small>DEALT 26 CARD DECK · TACTICAL</small></button></div>
      <p className="eyebrow difficulty-label">02 / OPPONENT INTELLIGENCE</p><div className="difficulty-choice">{(["easy", "medium", "hard"] as Difficulty[]).map((level, index) => <button key={level} className={difficulty === level ? "difficulty-active" : ""} onClick={() => setDifficulty(level)}><span>0{index + 1}</span><b>{level}</b><small>{level === "easy" ? "Random valid pick" : level === "medium" ? "Chooses strongest stat" : "Bounded tactical heuristic"}</small></button>)}</div>
      {mode === "arena" && <p className="setup-note">Arena deals you 26 cards by difficulty. Easy gives you 70% of the best cards, Medium 50%, and Hard only 30%. The computer gets the rest.</p>}
      <button className="button button-primary setup-start" onClick={() => startGame()}><Play size={16} fill="currentColor" /> START MATCH <ArrowRight size={17} /></button>
    </section><aside className="setup-side"><div className="setup-visual"><div className="setup-core"><img className="setup-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} /></div><span>READY TO DEPLOY</span></div><h3>Field briefing</h3><p>Choose a stat and compare the active cards. The winner claims both cards and anything in the pot.</p><ul><li>Higher stat value wins.</li><li>Lower rank value wins.</li><li>Ties grow the pot; first to collect all wins.</li><li>Match ends as a draw after 500 rounds.</li></ul></aside></div>
  </main>;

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
      <div className="setting-row"><div><b>Privacy</b><small>Profile, saves, and settings remain in this browser.</small></div><span className="status-pill">DEVICE ONLY</span></div>
    </div><p className="version-note">ALIEN ARENA · BUILD 0.1.0 · This independent fan concept is not affiliated with any rights holder.</p>
  </main>;

  const onlinePage = () => <OnlineDuel onBack={() => setScreenWithNav("home")} roundPause={settings.roundPause} sound={settings.sound} volume={settings.volume} />;

  const tutorial = () => {
    const steps = [
      { title: "Meet your roster", text: "Every card has a unique rank, six battle stats, and an Arena ability. Tap any card in the archive to inspect its full profile.", icon: <Grid2X2 /> },
      { title: "Choose your stat", text: "On your turn, choose one of seven values. Higher wins for the six stats; lower rank wins when you choose Rank.", icon: <Gamepad2 /> },
      { title: "Reveal the battle", text: "Both cards are revealed together. The winner claims both cards plus any cards waiting in the pot.", icon: <Sparkles /> },
      { title: "Ties and the pot", text: "Tied values add both cards to the pot. The next winner collects the entire stack. A 500-round limit prevents endless games.", icon: <Layers3 /> },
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
    const xpProgress = (profile.xp % 250) / 2.5;
    return <main className={`shell result-shell ${won ? "victory-shell" : ""}`}>
      {won && <div className="victory-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <span key={i} style={{ ["--i" as string]: i }} />)}</div>}
      <div className={`result-emblem ${won ? "victory-emblem" : ""}`}>
        <img className="result-logo" src={`${import.meta.env.BASE_URL}omnitrix-logo.png`} alt="" draggable={false} />
        {won && <span className="victory-trophy" aria-hidden="true"><Trophy size={22} /></span>}
      </div>
      <p className="eyebrow">{won ? `${game?.mode.toUpperCase()} CHAMPION · MATCH COMPLETE` : `MATCH COMPLETE · ${game?.mode.toUpperCase()}`}</p>
      <h1>{won ? "Victory Achieved" : draw ? "Stalemate." : "Defeated."}</h1>
      <p className="result-subtitle">{won ? "Total tactical dominance. The arena remembers your name." : draw ? "No victor this time. The signal fades." : "Every loss is data. Recalibrate and return."}</p>
      {won && <div className="victory-banner">
        <div className="victory-banner-top"><span className="victory-pill"><Sparkles size={13} /> +50 XP REWARD</span><span className="victory-pill streak"><Flame size={13} /> {profile.streak} WIN STREAK</span></div>
        <div className="victory-xp"><div className="victory-xp-meta"><span>LEVEL {profile.level} OPERATIVE</span><small>{profile.xp % 250} / 250 XP</small></div><div className="xp-track"><i style={{ width: `${xpProgress}%` }} /></div></div>
      </div>}
      <div className="result-stats"><div><span>ROUNDS</span><b>{game ? game.round - 1 : 0}</b></div><div><span>DURATION</span><b>{duration}</b></div><div><span>CARDS HELD</span><b>{game?.players[0].deck.length ?? 0}</b></div><div><span>XP EARNED</span><b>+{won ? 50 : draw ? 15 : 25}</b></div><div><span>WIN STREAK</span><b>{profile.streak}</b></div></div>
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
    {catalogErrors.length > 0 && <div className="catalog-warning" role="alert">Catalog validation failed: {catalogErrors[0]}</div>}
  </div>;
}

export default App;