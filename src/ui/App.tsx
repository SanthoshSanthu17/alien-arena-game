import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, ChevronDown, CircleHelp,
  Clapperboard, Crown, Flame, Gamepad2, Grid2X2, Heart, History as HistoryIcon, Layers3, Play,
  RotateCcw, Settings2, Shield, Sparkles, Swords, Volume2, VolumeX, Zap,
} from "lucide-react";
import { playUiTone } from "../audio/synth";
import { getArtworkUrl } from "../data/artwork";
import { IntroSplash } from "./IntroSplash";
import { OmnitrixEmblem, RivalEmblem } from "./OmnitrixEmblem";
import { pick, say, setEnabled, setVoiceVolume, stop, type Priority } from "./commentary";
import { OnlineDuel } from "./OnlineDuel";
import { cards, formatStat, stats, statLabels, validateCatalog, type Card, type Stat } from "../data/cards";
import {
  aiWantsAbility, buyHint, canBuyHint, chooseAiTurn, createGame, getCard, GUARDED_DAMAGE, hasBoughtHint, hintOdds, HINT_COST, playRound,
  type Difficulty, type GameState, type Mode, type RoundResult,
} from "../game/rules";
import { clearGame, loadGame, saveGame } from "../game/storage";

type Screen = "splash" | "home" | "play" | "battle" | "collection" | "online" | "settings" | "results" | "tutorial";
type Profile = { xp: number; level: number; wins: number; losses: number; draws: number; streak: number; lastReward: string; history: string[] };
type Settings = { reducedMotion: boolean; sound: boolean; commentary: boolean; volume: number; roundPause: number };
const DEFAULT_PROFILE: Profile = { xp: 0, level: 1, wins: 0, losses: 0, draws: 0, streak: 0, lastReward: "", history: [] };
const profileKey = "alien-arena-profile";
const settingsKey = "alien-arena-settings";
const tutorialCompleteKey = "alien-arena-tutorial-complete";

function entryScreen(): Screen {
  return localStorage.getItem(tutorialCompleteKey) ? "home" : "tutorial";
}
function readProfile(): Profile {
  try { return { ...DEFAULT_PROFILE, ...JSON.parse(localStorage.getItem(profileKey) ?? "{}") }; }
  catch { return DEFAULT_PROFILE; }
}
function readSettings(): Settings {
  try { return { reducedMotion: false, sound: true, commentary: true, volume: 35, roundPause: 4, ...JSON.parse(localStorage.getItem(settingsKey) ?? "{}") }; }
  catch { return { reducedMotion: false, sound: true, commentary: true, volume: 35, roundPause: 4 }; }
}
function IconMark({ card, large = false }: { card: Card; large?: boolean }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = photoFailed ? null : getArtworkUrl(card);
  const [light, shade] = ["#b9ed75", "#518e58"];
  const variant = card.rank % 4;
  const eyePositions = card.rank % 3 === 0 ? [70, 90, 110] : [74, 106];
  const headPath = [
    "M58 54 Q55 19 90 18 Q125 19 122 54 L117 86 Q106 107 90 112 Q74 107 63 86 Z",
    "M60 51 Q60 17 90 13 Q120 17 120 51 L115 83 Q105 106 90 110 Q75 106 65 83 Z",
    "M62 43 L76 19 L104 19 L118 43 L115 84 L90 111 L65 84 Z",
    "M56 51 Q57 20 90 16 Q123 20 124 51 L115 81 Q107 104 90 109 Q73 104 65 81 Z",
  ][variant];
  if (photo) return <div className={`artwork has-photo ${large ? "artwork-large" : ""}`} style={{ "--art": `url(${photo})` } as React.CSSProperties}>
    <img className="card-photo" src={photo} alt={`${card.name} artwork`} loading="lazy" decoding="async" onError={() => setPhotoFailed(true)} />
  </div>;
  return <div className={`artwork ${large ? "artwork-large" : ""}`} aria-label={`Original generated alien portrait for ${card.name}`}>
    <svg className="portrait-svg" viewBox="0 0 180 140" aria-hidden="true">
      <defs>
        <linearGradient id={`skin-${card.id}`} x1="0" x2="1" y1="0" y2="1"><stop stopColor={light} /><stop offset="1" stopColor={shade} /></linearGradient>
        <radialGradient id={`glow-${card.id}`}><stop stopColor={light} stopOpacity=".5" /><stop offset="1" stopColor={light} stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="90" cy="61" r="67" fill={`url(#glow-${card.id})`} />
      <path d="M22 143 Q30 111 60 105 L70 98 L110 98 L120 105 Q150 111 158 143Z" fill="#14231f" stroke={shade} strokeWidth="2" />
      <path d="M77 91 L76 111 Q90 124 104 111 L103 91Z" fill={`url(#skin-${card.id})`} />
      {variant === 0 && <path d="M70 31 L61 10 L82 24 M110 31 L119 10 L98 24" fill={shade} stroke={light} strokeWidth="2" />}
      {variant === 1 && <path d="M78 20 L82 3 L89 18 M101 20 L108 3 L108 23" fill="none" stroke={light} strokeWidth="4" strokeLinecap="round" />}
      {variant === 2 && <path d="M63 40 L45 31 L61 57 M117 40 L135 31 L119 57" fill={shade} stroke={light} strokeWidth="2" />}
      {variant === 3 && <path d="M68 28 Q90 5 112 28 L108 39 Q90 26 72 39Z" fill={shade} stroke={light} strokeWidth="2" />}
      <path d={headPath} fill={`url(#skin-${card.id})`} stroke={light} strokeWidth="2" />
      <path d="M65 56 Q90 43 115 56" fill="none" stroke="#f4ffe4" strokeOpacity=".32" strokeWidth="2" />
      {eyePositions.map((x, index) => <g key={x}>
        <ellipse cx={x} cy={63 + (index % 2) * 2} rx={eyePositions.length === 3 ? 5 : 8} ry="4.3" fill="#10201d" />
        <circle cx={x} cy={63 + (index % 2) * 2} r="1.8" fill="#f3ffb2" />
      </g>)}
      <path d="M78 83 Q90 88 102 83 M84 96 Q90 99 96 96" fill="none" stroke="#17231f" strokeWidth="2" strokeLinecap="round" />
      <path d={`M${variant % 2 ? 72 : 108} 73 L${variant % 2 ? 80 : 100} 78`} stroke="#efffcf" strokeOpacity=".55" strokeWidth="2" />
      <path d="M44 129 Q90 116 136 129" fill="none" stroke={light} strokeOpacity=".6" strokeWidth="2" />
    </svg>
  </div>;
}
function AlienCard({ card, hidden = false, compact = false, selectedStat }: { card: Card | null; hidden?: boolean; compact?: boolean; selectedStat?: Stat | null }) {
  if (!card || hidden) return <div className={`alien-card card-back ${compact ? "card-compact" : ""}`} aria-label="Hidden opponent card">
    <RivalEmblem className="back-emblem" />
  </div>;
  return <article className={`alien-card ${compact ? "card-compact" : ""}`}>
    <div className="card-heading"><span className="card-rank">#{String(card.rank).padStart(2, "0")}</span></div>
    <IconMark card={card} />
    <div className="card-name">{card.name}</div>
    <div className="card-stats">
      {stats.map((stat) => <div key={stat} className={`mini-stat ${selectedStat === stat ? "stat-selected" : ""}`}>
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
  const [screen, setScreen] = useState<Screen>("splash");
  const [profile, setProfile] = useState<Profile>(readProfile);
  const [settings, setSettings] = useState<Settings>(readSettings);
  const [game, setGame] = useState<GameState | null>(null);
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
  const [message, setMessage] = useState("");
  const [tutorialStep, setTutorialStep] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [battlePanel, setBattlePanel] = useState<"log" | "leave" | null>(null);
  const processedResult = useRef<string | null>(null);
  // Commentary only speaks on the battle screen and never while the leave dialog is open (timers can still fire behind it).
  const canSpeak = useRef(false);
  canSpeak.current = screen === "battle" && battlePanel !== "leave";
  const speak = useCallback((event: string, text: string, priority: Priority) => { if (canSpeak.current) say(event, text, priority); }, []);

  useEffect(() => {
    loadGame().then((save) => {
      setSavedGame(save?.status === "playing" ? save : null);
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
  useEffect(() => { if (screen !== "battle" && screen !== "results") stop(); }, [screen]);
  useEffect(() => { if (battlePanel === "leave") stop(); }, [battlePanel]);
  // Round intro: spoken once the previous result has been shown (revealed goes false), so it never fights the result line.
  useEffect(() => {
    if (screen !== "battle" || !game || game.status !== "playing" || revealed) return;
    const key = `round-${game.id}-${game.round}-${game.currentPlayer}`;
    if (game.currentPlayer === "player") speak(key, pick("turn", [`Round ${game.round}. Your turn. Pick a stat.`, `Round ${game.round}. You're up. Choose a stat.`, `Round ${game.round}. Your move. Pick a stat.`]), 2);
    else if (pendingStat === null) speak(key, pick("wait", [`Round ${game.round}. Opponent is thinking.`, `Round ${game.round}. The opponent is choosing.`]), 1);
  }, [screen, game?.id, game?.round, game?.currentPlayer, game?.status, revealed]);
  // Arena, computer's turn: it has shown its stat and waits for REVEAL.
  useEffect(() => {
    if (screen !== "battle" || !game || !pendingStat) return;
    const entry = game.players[0].deck[0];
    const card = entry ? getCard(entry.cardId) : null;
    const canArm = card !== null && game.players[0].energy + 1 >= card.ability.cost;
    const ability = card?.ability.effect === "guard" ? `take only ${GUARDED_DAMAGE} damage if you lose` : "boost your stat";
    speak(`prompt-${game.id}-${game.round}`, `${pick("chose", ["The opponent chose", "The opponent picked"])} ${statLabels[pendingStat]}. ${canArm ? `Activate your ability to ${ability}, or hit reveal.` : "Hit reveal."}`, 2);
  }, [screen, pendingStat, game?.round]);
  useEffect(() => {
    if (game?.status === "finished" && processedResult.current !== game.id) {
      processedResult.current = game.id;
      const outcome = game.winner ?? "draw";
      playUiTone(outcome === "player" ? "victory" : outcome === "draw" ? "tie" : "defeat", settings.volume, settings.sound);
      speak(`end-${game.id}`, outcome === "player" ? "Victory! You win the match." : outcome === "draw" ? "The match ends in a draw." : "Defeat. The computer wins the match.", 5);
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
    if (result.state.status === "finished") return;
    const key = `result-${before.id}-${before.round}`;
    if (result.winner === "tie") { speak(key, pick("tie", ["Tie! The pot grows.", "A tie! The pot grows."]), 4); return; }
    const arena = before.mode === "arena";
    const playerWon = result.winner === "player";
    const winnerIndex = playerWon ? 0 : 1;
    const healed = arena ? result.state.players[winnerIndex].health - before.players[winnerIndex].health : 0;
    const winnerValue = formatStat(stat, playerWon ? result.playerValue : result.opponentValue);
    const loserValue = formatStat(stat, playerWon ? result.opponentValue : result.playerValue);
    if (playerWon) {
      speak(key, `${pick("win", ["You win this round!", "You take this round!", "Round won!"])} ${winnerValue} beats ${loserValue}.${arena ? ` ${result.damage} damage dealt${healed ? `, and you recover ${healed} health` : ""}.` : ""}`, 4);
      return;
    }
    const lowHealth = arena && result.damage > 0 && result.state.players[0].health <= 30;
    speak(key, `${pick("loss", ["The computer takes this round.", "The computer wins this round."])} ${winnerValue} beats ${loserValue}${arena ? `, ${result.damage} damage dealt` : ""}.${healed ? ` It recovers ${healed} health.` : ""}${lowHealth ? " Careful, you're running low on health." : ""}`, 4);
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

  const startGame = (continueSaved = false) => {
    stop();
    const next = continueSaved && savedGame ? savedGame : createGame(mode, difficulty, Date.now());
    setGame(next);
    setSelectedAbility(false);
    setRevealed(false);
    setRevealedStat(null);
    setRevealedCards(null);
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
      speak(`short-${game.round}`, `Not enough energy for ${card.ability.name}.`, 3);
      return;
    }
    try {
      const result = playRound(game, stat, { playerAbility: selectedAbility, opponentAbility: aiWantsAbility(game, stat) });
      narrateRound(game, result, stat);
      setGame(result.state);
      setRevealed(true);
      setRevealedStat(stat);
      setMessage(result.message);
      setSelectedAbility(false);
      playUiTone(result.winner === "tie" ? "tie" : "reveal", settings.volume, settings.sound);
      if (result.state.status === "playing") {
        await saveGame(result.state);
        setSavedGame(result.state);
        if (result.state.currentPlayer === "opponent") performAi(result.state);
      }
      window.setTimeout(() => setRevealed(false), settings.roundPause * 1000);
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
    speak(`hint-${game.round}`, "Hint unlocked. Check your odds.", 3);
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
    if (armed) speak("ability-armed", "Ability armed.", 3);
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
      speak(`short-${game.round}`, `Not enough energy for ${card.ability.name}.`, 3);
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
      setMessage(result.message);
      setSelectedAbility(false);
      playUiTone(result.winner === "tie" ? "tie" : "reveal", settings.volume, settings.sound);
      if (result.state.status === "playing") {
        await saveGame(result.state);
        setSavedGame(result.state);
        if (result.state.currentPlayer === "opponent") performAi(result.state);
      }
      window.setTimeout(() => setRevealed(false), settings.roundPause * 1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That move could not be played.");
    }
  };
  const startTutorial = () => { setTutorialStep(0); setScreen("tutorial"); };
  const finishTutorial = () => {
    localStorage.setItem(tutorialCompleteKey, "true");
    setScreenWithNav("home");
  };
  const finishIntro = useCallback(() => setScreen(entryScreen()), []);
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
  const home = () => <main className="shell home-shell">
    <header className="topbar"><button className="brand" onClick={() => setScreenWithNav("home")} aria-label="Alien Arena home"><span className="brand-mark"><OmnitrixEmblem /></span><span>ALIEN<span className="brand-light"> ARENA</span></span></button>
      <div className="topbar-right"><span className="online-indicator"><i /> OFFLINE READY</span><button className="icon-button" onClick={() => setHistoryOpen(true)} aria-haspopup="dialog" aria-label={`Match history, ${profile.history.length} saved`}><HistoryIcon size={19} />{profile.history.length > 0 && <span className="icon-badge" aria-hidden="true">{profile.history.length}</span>}</button><button className="icon-button" onClick={() => setScreenWithNav("settings")} aria-label="Settings"><Settings2 size={19} /></button></div>
    </header>
    <section className="hero">
      <div className="hero-copy"><p className="eyebrow">INTERSTELLAR COMBAT SYSTEMS</p><h1>Choose your next evolution</h1>
        <p className="hero-description">Build your roster. Read the field. Turn the tide of battle.</p>
        <div className="hero-actions"><button className="button button-primary" onClick={() => setScreenWithNav("play")}><Play size={16} fill="currentColor" /> ENTER THE ARENA <ArrowRight size={17} /></button>
          <button className="button button-quiet" onClick={startTutorial}><CircleHelp size={17} /> HOW TO PLAY</button>
          <button className="button button-quiet" onClick={() => setScreen("splash")}><Clapperboard size={17} /> WATCH INTRO</button></div>
      </div>
      <div className="hero-art"><div className="hero-emblem"><OmnitrixEmblem spin onPowerUp={() => playUiTone("powerup", settings.volume, settings.sound)} /></div></div>
      <div className="hero-index">SECTOR <b>10</b> <span>·</span> SYSTEM ONLINE</div>
    </section>
    {message && <div className="toast" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss">×</button></div>}
    <section className="profile-strip">
      <div className="level-icon"><Crown size={18} /></div><div className="level-copy"><span>LEVEL {profile.level} OPERATIVE</span><div className="xp-track"><i style={{ width: `${profile.xp % 250 / 2.5}%` }} /></div><small>{profile.xp % 250} / 250 XP TO NEXT LEVEL</small></div>
      <div className="profile-stat"><span>COLLECTION</span><b>52 <small>/ 52</small></b></div><div className="profile-stat"><span>WINS</span><b>{profile.wins.toString().padStart(2, "0")}</b></div><div className="profile-stat streak"><span>WIN STREAK</span><b><Flame size={15} /> {profile.streak}</b></div>
    </section>
    <section className="hub-section"><div className="section-heading"><div><p className="eyebrow">YOUR NEXT MOVE</p><h2>Battle console</h2></div><span className="section-count">01 — 06</span></div>
      <div className="hub-grid">
        <button className="hub-tile hub-primary" onClick={() => setScreenWithNav("play")}><div className="tile-symbol"><Swords /></div><span className="tile-tag">QUICK MATCH</span><b>Play vs AI</b><small>Tactical bot duel</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("online")}><div className="tile-symbol cyan"><AudioLines /></div><span className="tile-tag">MULTIPLAYER</span><b>Online duel</b><small>Private room match</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("collection")}><div className="tile-symbol violet"><Grid2X2 /></div><span className="tile-tag">DATABASE</span><b>Collection</b><small>All 52 character cards</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => { setMode("arena"); setScreenWithNav("play"); }}><div className="tile-symbol gold"><Layers3 /></div><span className="tile-tag">ARENA MODE</span><b>Play Arena</b><small>26-card difficulty run</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile reward-tile" onClick={claimDaily}><div className="tile-symbol"><Sparkles /></div><span className="tile-tag">DAILY DROP</span><b>Claim 25 XP</b><small>{profile.lastReward === new Date().toISOString().slice(0, 10) ? "Claimed today" : "Daily bonus boost"}</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("settings")}><div className="tile-symbol"><Settings2 /></div><span className="tile-tag">PREFERENCES</span><b>Settings</b><small>Audio, motion &amp; display</small><ArrowRight className="tile-arrow" size={18} /></button>
      </div>
    </section>
    <section className="continue-bar" aria-label="Continue mission"><div className="mini-emblem"><OmnitrixEmblem /></div><div className="continue-text"><small>{savedGame ? "SAVE FOUND" : "NO ACTIVE MATCH"}</small><b>{savedGame ? `${savedGame.mode === "classic" ? "Classic" : "Arena"} · Round ${savedGame.round} · ${savedGame.players[0].deck.length} cards` : "Your next story starts here"}</b></div><button className="continue-button" disabled={!savedGame} onClick={() => startGame(true)} aria-label={savedGame ? "Resume match" : "No match to resume"}><span className="continue-label">RESUME</span><ArrowRight size={14} /></button></section>
    <footer className="footer"><span>ALIEN ARENA <i>·</i> ORIGINAL FAN-MADE CONCEPT</span><span>BUILD 0.1.0 <i>·</i> LOCAL PROFILE</span></footer>
    {historyOpen && <div className="modal-shade" role="presentation" onClick={() => setHistoryOpen(false)}><section className="modal history-modal" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(event) => event.stopPropagation()}>
      <div className="panel-heading"><h3 id="history-title">Match history</h3><span>{profile.history.length} SAVED</span></div>
      <button className="icon-button modal-close" onClick={() => setHistoryOpen(false)} aria-label="Close match history" autoFocus>×</button>
      {profile.history.length ? profile.history.map((entry, index) => <div className="history-row" key={`${entry}-${index}`}><span className={`history-mark ${entry.includes("Victory") ? "won" : ""}`}>{entry.includes("Victory") ? "W" : entry.includes("Defeat") ? "L" : "D"}</span><span>{entry}</span><ArrowRight size={15} /></div>) : <div className="empty-note">No matches yet. Your first battle is waiting.</div>}
    </section></div>}
  </main>;

  const battle = () => {
    if (!game) return null;
    const [player, opponent] = game.players;
    const playerCard = revealed && revealedCards ? revealedCards.player : player.deck[0] ? getCard(player.deck[0].cardId) : null;
    const opponentCard = revealed && revealedCards ? revealedCards.opponent : opponent.deck[0] ? getCard(opponent.deck[0].cardId) : null;
    const isPlayerTurn = game.currentPlayer === "player";
    const roundsPlayed = Math.max(0, game.round - 1);
    const affordable = playerCard && player.energy + 1 >= playerCard.ability.cost;
    const waitingForReveal = game.mode === "arena" && game.status === "playing" && !isPlayerTurn && !revealed && pendingStat !== null;
    // Hint numbers belong to the round they were bought in: game.round moves on as soon as a round is played, so they vanish then.
    const hintBought = game.mode === "arena" && hasBoughtHint(game, "player");
    const odds = hintBought && !revealed ? hintOdds(game, "player") : null;
    const bestOdds = odds ? Math.max(...stats.map((stat) => odds[stat])) : 0;
    const bestStat = odds ? stats.find((stat) => odds[stat] === bestOdds) ?? null : null;
    const hintNote = !odds ? "See your win chances before you choose" : waitingForReveal && pendingStat ? `Your chance on ${statLabels[pendingStat].toUpperCase()}: ${odds[pendingStat]}%` : bestStat ? `Best chance: ${statLabels[bestStat].toUpperCase()} ${bestOdds}%` : "";
    return <main className="shell game-shell">
      <header className="topbar"><button className="back-link" onClick={() => setBattlePanel("leave")} aria-haspopup="dialog"><ArrowLeft size={17} /> HUB</button><div className="battle-title"><span>{game.mode === "classic" ? "CLASSIC MODE" : "ARENA MODE"}</span><b>ROUND {String(revealed ? Math.max(1, game.round - 1) : game.round).padStart(2, "0")}</b></div>
        <div className="topbar-right"><button className="icon-button" onClick={() => setBattlePanel("log")} aria-haspopup="dialog" aria-label={`Combat log, ${roundsPlayed} ${roundsPlayed === 1 ? "round" : "rounds"} played`}><BookOpen size={18} />{roundsPlayed > 0 && <span className="icon-badge" aria-hidden="true">{roundsPlayed > 99 ? "99+" : roundsPlayed}</span>}</button><button className="icon-button" onClick={() => setScreenWithNav("settings")} aria-label="Open settings"><Settings2 size={18} /></button></div></header>
      <div className="battle-score"><div className="fighter"><span>YOU</span><b>{player.deck.length}<small> CARDS</small></b>{game.mode === "arena" && <div className="resource-row"><Heart size={13} /> {player.health} <Zap size={13} /> {player.energy}/5</div>}</div><div className="pot-counter"><span>POT</span><b>{game.pot.length}</b><small>CARDS</small></div><div className="fighter opponent"><span className="opponent-label"><b>OPPONENT</b><i>{difficulty.toUpperCase()}</i></span><b>{opponent.deck.length}<small> CARDS</small></b>{game.mode === "arena" && <div className="resource-row"><Heart size={13} /> {opponent.health} <Zap size={13} /> {opponent.energy}/5</div>}</div></div>
      <section className={`battle-arena ${revealed ? "is-revealed" : ""}`}>
        <div className="arena-labels"><span>YOUR CARD</span><span>RIVAL CARD</span></div>
        <div className="versus-row"><div className="battle-slot"><AlienCard card={playerCard} compact selectedStat={revealed ? revealedStat : waitingForReveal ? pendingStat : null} /></div><div className="versus-mark"><span>VS</span><i /></div><div className="battle-slot"><AlienCard card={opponentCard} hidden={!revealed} compact selectedStat={revealed ? revealedStat : null} /></div></div>
        {revealed
          ? <div className="result-banner" role="status">{message}</div>
          : <div className="turn-banner" aria-live="polite"><span className={isPlayerTurn ? "turn-dot" : "turn-dot cpu"} />{game.status === "finished" ? "MATCH COMPLETE" : isPlayerTurn ? "YOUR TURN — SELECT A STAT" : waitingForReveal && pendingStat ? `OPPONENT CHOSE ${statLabels[pendingStat].toUpperCase()} — ARM ABILITY & REVEAL` : "OPPONENT IS DECIDING"}</div>}
        {game.mode === "arena" && playerCard && <button className={`ability-toggle ${selectedAbility ? "ability-active" : ""}`} disabled={revealed || !(isPlayerTurn || waitingForReveal) || !affordable} onClick={toggleAbility}>
          <Zap size={16} /><span><b>{playerCard.ability.name}</b><small>{playerCard.ability.description} · {playerCard.ability.cost} ENERGY</small></span><span className="ability-state">{selectedAbility ? "ARMED" : affordable ? "ACTIVATE" : "LOW ENERGY"}</span>
        </button>}
        {game.mode === "arena" && playerCard && <button className={`ability-toggle ${hintBought ? "ability-active" : ""}`} disabled={revealed || !(isPlayerTurn || waitingForReveal) || !canBuyHint(game, "player")} onClick={buyPlayerHint}>
          <CircleHelp size={16} /><span><b>HINT · {HINT_COST} ENERGY</b><small>{hintNote}</small></span><span className="ability-state">{hintBought ? "USED" : player.energy >= HINT_COST ? "BUY" : "LOW ENERGY"}</span>
        </button>}
        {waitingForReveal && <button className="button button-primary reveal-button" onClick={revealAiRound}>REVEAL <ArrowRight size={15} /></button>}
      </section>
      <div className="stat-picker"><div className="stat-picker-heading"><span>CHOOSE COMPARISON</span><small>{game.mode === "classic" ? "Higher wins · lower rank wins" : "Ability bonuses apply"}</small></div>
        <div className="stat-grid">{stats.map((stat) => <button key={stat} className={`stat-button ${odds && isPlayerTurn && stat === bestStat ? "stat-best" : ""}`} disabled={!isPlayerTurn || revealed || game.status !== "playing"} onClick={() => chooseStat(stat)}><span>{statLabels[stat]}</span><b>{playerCard ? formatStat(stat, stat === "rank" ? playerCard.rank : playerCard[stat]) : "—"}</b><ArrowRight size={13} />{odds && isPlayerTurn && <small>{odds[stat]}%</small>}</button>)}</div>
      </div>
      {battlePanel === "log" && <div className="modal-shade" role="presentation" onClick={() => setBattlePanel(null)}><section className="modal history-modal log-modal" role="dialog" aria-modal="true" aria-labelledby="combat-log-title" onClick={(event) => event.stopPropagation()}>
        <div className="panel-heading"><h3 id="combat-log-title">Combat log</h3><span>{game.log.length} {game.log.length === 1 ? "ENTRY" : "ENTRIES"}</span></div>
        <button className="icon-button modal-close" onClick={() => setBattlePanel(null)} aria-label="Close combat log" autoFocus>×</button>
        {game.log.map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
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
    <div className="collection-grid">{filteredCards.map((card) => <button key={card.id} className="collection-card" onClick={() => setDetailCard(card)}><AlienCard card={card} compact /><span className="collection-open">VIEW PROFILE <ArrowRight size={13} /></span></button>)}</div>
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
    </section><aside className="setup-side"><div className="setup-visual"><div className="setup-core"><OmnitrixEmblem /></div><span>READY TO DEPLOY</span></div><h3>Field briefing</h3><p>Choose a stat and compare the active cards. The winner claims both cards and anything in the pot.</p><ul><li>Higher stat value wins.</li><li>Lower rank value wins.</li><li>Ties grow the pot; first to collect all wins.</li><li>Match ends as a draw after 500 rounds.</li></ul></aside></div>
  </main>;

  const settingsPage = () => <main className="shell subpage fit-page">{pageHeader("Settings", "ACCESSIBILITY · LOCAL PREFERENCES")}
    <div className="settings-panel">
      <div className="setting-row"><div><b>Sound effects</b><small>Original synthesized interface tones</small></div><button className={`switch ${settings.sound ? "switch-on" : ""}`} role="switch" aria-checked={settings.sound} onClick={() => setSettings((current) => ({ ...current, sound: !current.sound }))}><span /></button></div>
      <div className="setting-row setting-row-volume"><div><b>Effects volume</b><small>Use Test Sound to confirm your device audio is working</small></div><div className="sound-controls"><label className="volume-control"><VolumeX size={15} /><input type="range" min="0" max="100" value={settings.volume} onChange={(event) => setSettings((current) => ({ ...current, volume: Number(event.target.value) }))} aria-label="Effects volume" /><Volume2 size={16} /><span>{settings.volume}%</span></label><button className="button button-secondary sound-test" disabled={!settings.sound || settings.volume === 0} onClick={() => playUiTone("reveal", settings.volume, settings.sound)}>TEST SOUND</button></div></div>
      <div className="setting-row"><div><b>Commentary</b><small>Spoken play-by-play · needs Sound effects</small></div><button className={`switch ${settings.commentary ? "switch-on" : ""}`} role="switch" aria-checked={settings.commentary} onClick={() => setSettings((current) => ({ ...current, commentary: !current.commentary }))}><span /></button></div>
      <div className="setting-row"><div><b>Round pause</b><small>How many seconds both cards stay on screen after each round</small></div><label className="volume-control"><input type="range" min="1" max="10" step="1" value={settings.roundPause} onChange={(event) => setSettings((current) => ({ ...current, roundPause: Number(event.target.value) }))} aria-label="Round pause in seconds" /><span>{settings.roundPause}s</span></label></div>
      <div className="setting-row"><div><b>Reduced motion</b><small>Reduce animation and background movement</small></div><button className={`switch ${settings.reducedMotion ? "switch-on" : ""}`} role="switch" aria-checked={settings.reducedMotion} onClick={() => setSettings((current) => ({ ...current, reducedMotion: !current.reducedMotion }))}><span /></button></div>
      <div className="setting-row"><div><b>Replay tutorial</b><small>Review the rules and battle flow</small></div><button className="button button-secondary" onClick={startTutorial}>OPEN TUTORIAL</button></div>
      <div className="setting-row"><div><b>Connection</b><small>Offline game ready · Online server is not configured in this build</small></div><span className="status-pill">LOCAL</span></div>
      <div className="setting-row"><div><b>Privacy</b><small>Profile, saves, and settings remain in this browser.</small></div><span className="status-pill">DEVICE ONLY</span></div>
    </div><p className="version-note">ALIEN ARENA · BUILD 0.1.0 · This independent fan concept is not affiliated with any rights holder.</p>
  </main>;

  const onlinePage = () => <OnlineDuel AlienCard={AlienCard} onBack={() => setScreenWithNav("home")} roundPause={settings.roundPause} />;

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
    return <main className="shell result-shell"><div className="result-emblem"><OmnitrixEmblem tone={won ? "green" : draw ? "hazard" : "red"} /></div><p className="eyebrow">MATCH COMPLETE · {game?.mode.toUpperCase()}</p><h1>{won ? "Victory." : draw ? "Stalemate." : "Defeated."}</h1><p className="result-subtitle">{won ? "The arena remembers your name." : draw ? "No victor this time. The signal fades." : "Every loss is data. Recalibrate and return."}</p>
      <div className="result-stats"><div><span>ROUNDS</span><b>{game ? game.round - 1 : 0}</b></div><div><span>DURATION</span><b>{duration}</b></div><div><span>CARDS HELD</span><b>{game?.players[0].deck.length ?? 0}</b></div><div><span>XP EARNED</span><b>+{won ? 50 : draw ? 15 : 25}</b></div><div><span>WIN STREAK</span><b>{profile.streak}</b></div></div>
      <div className="result-actions"><button className="button button-primary" onClick={() => startGame()}><RotateCcw size={16} /> REMATCH</button><button className="button button-secondary" onClick={() => setScreenWithNav("home")}>RETURN TO HUB <ArrowRight size={15} /></button></div>
      <details className="result-details"><summary>Match details <ChevronDown size={14} /></summary>{game?.log.slice(0, 12).map((line, index) => <p key={index}>{line}</p>)}</details></main>;
  };

  if (settings.reducedMotion) document.documentElement.classList.add("reduced-motion"); else document.documentElement.classList.remove("reduced-motion");
  const catalogErrors = validateCatalog();
  return <div className="app-root">
    {screen === "splash" && <IntroSplash onFinish={finishIntro} />}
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