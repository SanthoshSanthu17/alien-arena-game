import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp,
  Crown, Flame, Gamepad2, Grid2X2, Heart, Layers3, Play,
  RotateCcw, Settings2, Shield, Sparkles, Swords, Volume2, VolumeX, Zap,
} from "lucide-react";
import { playUiTone } from "../audio/synth";
import { getArtworkUrl } from "../data/artwork";
import { OnlineDuel } from "./OnlineDuel";
import { cards, stats, statLabels, validateCatalog, type Card, type Stat } from "../data/cards";
import {
  chooseAiStat, createGame, elementAdvantage, getCard, playRound, type Difficulty, type GameState, type Mode,
} from "../game/rules";
import { clearGame, loadGame, saveGame } from "../game/storage";

type Screen = "splash" | "home" | "play" | "battle" | "collection" | "decks" | "online" | "settings" | "results" | "tutorial";
type Profile = { xp: number; level: number; wins: number; losses: number; draws: number; streak: number; lastReward: string; history: string[] };
type Settings = { reducedMotion: boolean; sound: boolean; volume: number };
const DEFAULT_PROFILE: Profile = { xp: 0, level: 1, wins: 0, losses: 0, draws: 0, streak: 0, lastReward: "", history: [] };
const profileKey = "alien-arena-profile";
const settingsKey = "alien-arena-settings";
const deckKey = "alien-arena-deck";
const initialDeck = cards.slice(0, 26).map((card) => card.id);

function readProfile(): Profile {
  try { return { ...DEFAULT_PROFILE, ...JSON.parse(localStorage.getItem(profileKey) ?? "{}") }; }
  catch { return DEFAULT_PROFILE; }
}
function readSettings(): Settings {
  try { return { reducedMotion: false, sound: true, volume: 35, ...JSON.parse(localStorage.getItem(settingsKey) ?? "{}") }; }
  catch { return { reducedMotion: false, sound: true, volume: 35 }; }
}
function readDeck(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(deckKey) ?? "null");
    if (Array.isArray(stored) && stored.length === 26 && stored.every((id) => typeof id === "string" && cards.some((card) => card.id === id)) && new Set(stored).size === 26) {
      return stored;
    }
  } catch {
    return initialDeck;
  }
  return initialDeck;
}
function IconMark({ card, large = false }: { card: Card; large?: boolean }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = photoFailed ? null : getArtworkUrl(card);
  const palettes: Record<string, [string, string]> = {
    Plasma: ["#ffb56b", "#f06e48"], Tide: ["#78e6f4", "#3788b7"],
    Frost: ["#c2e4ff", "#669ed4"], Terra: ["#b9ed75", "#518e58"],
    Volt: ["#ffe782", "#d59734"], Cosmic: ["#d9b0ff", "#8258c7"],
  };
  const [light, shade] = palettes[card.element];
  const variant = card.rank % 4;
  const eyePositions = card.rank % 3 === 0 ? [70, 90, 110] : [74, 106];
  const headPath = [
    "M58 54 Q55 19 90 18 Q125 19 122 54 L117 86 Q106 107 90 112 Q74 107 63 86 Z",
    "M60 51 Q60 17 90 13 Q120 17 120 51 L115 83 Q105 106 90 110 Q75 106 65 83 Z",
    "M62 43 L76 19 L104 19 L118 43 L115 84 L90 111 L65 84 Z",
    "M56 51 Q57 20 90 16 Q123 20 124 51 L115 81 Q107 104 90 109 Q73 104 65 81 Z",
  ][variant];
  if (photo) return <div className={`artwork art-${card.element.toLowerCase()} has-photo ${large ? "artwork-large" : ""}`} style={{ "--art": `url(${photo})` } as React.CSSProperties}>
    <img className="card-photo" src={photo} alt={`${card.name} artwork`} loading="lazy" decoding="async" onError={() => setPhotoFailed(true)} />
    <span className="art-element">{card.element}</span>
  </div>;
  return <div className={`artwork art-${card.element.toLowerCase()} ${large ? "artwork-large" : ""}`} aria-label={`Original generated alien portrait for ${card.name}`}>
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
    <span className="art-element">{card.element}</span>
  </div>;
}
function AlienCard({ card, hidden = false, compact = false, selectedStat }: { card: Card | null; hidden?: boolean; compact?: boolean; selectedStat?: Stat | null }) {
  if (!card || hidden) return <div className={`alien-card card-back ${compact ? "card-compact" : ""}`} aria-label="Hidden opponent card">
    <div className="back-emblem"><span className="back-ring" /><span className="back-core"><img className="omni-logo" src="/omnitrics-logo.png" alt="Omnitrics" /></span></div>
    <span className="back-label">UNKNOWN SIGNAL</span>
  </div>;
  return <article className={`alien-card rarity-${card.rarity.toLowerCase()} ${compact ? "card-compact" : ""}`}>
    <div className="card-heading"><span className="card-rank">#{String(card.rank).padStart(2, "0")}</span><span className="rarity-label">{card.rarity}</span></div>
    <IconMark card={card} />
    <div className="card-name">{card.name}</div>
    <div className="card-element">{card.element} <span aria-hidden="true">◇</span></div>
    <div className="card-stats">
      {stats.map((stat) => <div key={stat} className={`mini-stat ${selectedStat === stat ? "stat-selected" : ""}`}>
        <span>{statLabels[stat]}</span><b>{stat === "rank" ? card.rank : card[stat]}</b>
      </div>)}
    </div>
    <div className="card-ability"><span>ABILITY</span><b>{card.ability.name}</b></div>
  </article>;
}
function CardModal({ card, onClose }: { card: Card; onClose: () => void }) {
  return <div className="modal-shade" role="presentation" onClick={onClose}><section className="modal card-detail" role="dialog" aria-modal="true" aria-label={`${card.name} details`} onClick={(event) => event.stopPropagation()}>
    <button className="icon-button modal-close" onClick={onClose} aria-label="Close card details">×</button>
    <div className="detail-art"><IconMark card={card} large /></div>
    <div className="detail-copy"><p className="eyebrow">{card.rarity} · {card.element}</p><h2>{card.name}</h2><p>{card.description}</p>
      <div className="detail-stats">{stats.map((stat) => <div key={stat}><span>{statLabels[stat]}</span><b>{stat === "rank" ? card.rank : card[stat]}</b></div>)}</div>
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
  const [deckIds, setDeckIds] = useState<string[]>(readDeck);
  const [filter, setFilter] = useState("");
  const [rarityFilter, setRarityFilter] = useState("All rarities");
  const [elementFilter, setElementFilter] = useState("All elements");
  const [sortBy, setSortBy] = useState("name");
  const [detailCard, setDetailCard] = useState<Card | null>(null);
  const [selectedAbility, setSelectedAbility] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [revealedStat, setRevealedStat] = useState<Stat | null>(null);
  const [revealedCards, setRevealedCards] = useState<{ player: Card; opponent: Card } | null>(null);
  const [message, setMessage] = useState("");
  const [tutorialStep, setTutorialStep] = useState(0);
  const processedResult = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setScreen(localStorage.getItem("alien-arena-tutorial-complete") ? "home" : "tutorial");
    }, 1100);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    loadGame().then((save) => {
      setSavedGame(save?.status === "playing" ? save : null);
    }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not read the saved match."));
  }, []);
  useEffect(() => { localStorage.setItem(profileKey, JSON.stringify(profile)); }, [profile]);
  useEffect(() => { localStorage.setItem(settingsKey, JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem(deckKey, JSON.stringify(deckIds)); }, [deckIds]);
  useEffect(() => {
    if (game?.status === "finished" && processedResult.current !== game.id) {
      processedResult.current = game.id;
      const outcome = game.winner ?? "draw";
      playUiTone(outcome === "player" ? "victory" : outcome === "draw" ? "tie" : "defeat", settings.volume, settings.sound);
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
  }, [game, settings.sound, settings.volume]);
  const filteredCards = useMemo(() => cards
    .filter((card) => card.name.toLowerCase().includes(filter.toLowerCase()))
    .filter((card) => rarityFilter === "All rarities" || card.rarity === rarityFilter)
    .filter((card) => elementFilter === "All elements" || card.element === elementFilter)
    .sort((a, b) => sortBy === "rank" ? a.rank - b.rank : sortBy === "power" ? b.power - a.power : a.name.localeCompare(b.name)), [filter, rarityFilter, elementFilter, sortBy]);

  const storeGame = useCallback(async (next: GameState) => {
    setGame(next);
    if (next.status === "playing") {
      await saveGame(next);
      setSavedGame(next);
    }
  }, []);

  const performAi = useCallback((state: GameState) => {
    let current = state;
    const tick = () => {
      if (current.status !== "playing" || current.currentPlayer !== "opponent") return;
      const opponentCard = current.players[1].deck[0];
      const playerCard = current.players[0].deck[0];
      if (!opponentCard || !playerCard) return;
      setRevealedCards({ player: getCard(playerCard.cardId), opponent: getCard(opponentCard.cardId) });
      const [stat, rngState] = chooseAiStat(opponentCard.cardId, current.difficulty, current.rngState);
      current = { ...current, rngState };
      const card = getCard(opponentCard.cardId);
      const useAbility = current.mode === "arena" && current.players[1].energy + 1 >= card.ability.cost && current.difficulty !== "easy";
      const result = playRound(current, stat, { opponentAbility: useAbility });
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
      }, 1100);
    };
    window.setTimeout(tick, 520);
  }, [settings.sound, settings.volume]);

  const startGame = (continueSaved = false) => {
    const next = continueSaved && savedGame ? savedGame : createGame(mode, difficulty, Date.now(), mode === "arena" ? deckIds : undefined);
    setGame(next);
    setSelectedAbility(false);
    setRevealed(false);
    setRevealedStat(null);
    setRevealedCards(null);
    setMessage("Choose a stat. Higher wins, except rank: lower wins.");
    setScreen("battle");
    storeGame(next).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Unable to save match."));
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
      return;
    }
    try {
      const result = playRound(game, stat, { playerAbility: selectedAbility });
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
      window.setTimeout(() => setRevealed(false), 1200);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That move could not be played.");
    }
  };
  const startTutorial = () => { setTutorialStep(0); setScreen("tutorial"); };
  const finishTutorial = () => {
    localStorage.setItem("alien-arena-tutorial-complete", "true");
    setScreenWithNav("home");
  };
  const skipSplash = () => setScreen(localStorage.getItem("alien-arena-tutorial-complete") ? "home" : "tutorial");
  const claimDaily = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (profile.lastReward === today) { setMessage("Daily reward already claimed. Come back after your next day begins."); return; }
    setProfile((current) => ({ ...current, xp: current.xp + 25, level: Math.floor((current.xp + 25) / 250) + 1, lastReward: today }));
    setMessage("Daily reward claimed: +25 XP. Your progress is saved on this device.");
    playUiTone("reward", settings.volume, settings.sound);
  };
  const setScreenWithNav = (next: Screen) => { setMessage(""); setScreen(next); };
  const home = () => <main className="shell">
    <header className="topbar"><button className="brand" onClick={() => setScreenWithNav("home")} aria-label="Alien Arena home"><span className="brand-mark"><img className="omni-logo" src="/omnitrics-logo.png" alt="Omnitrics" /></span><span>ALIEN<span className="brand-light"> ARENA</span></span></button>
      <div className="topbar-right"><span className="online-indicator"><i /> OFFLINE READY</span><button className="icon-button" onClick={() => setScreenWithNav("settings")} aria-label="Settings"><Settings2 size={19} /></button></div>
    </header>
    <section className="hero">
      <div className="hero-copy"><p className="eyebrow">INTERSTELLAR COMBAT SYSTEMS</p><h1><span>Choose your next evolution</span></h1>
        <p className="hero-description">Build your roster. Read the field. Turn the tide of battle.</p>
        <div className="hero-actions"><button className="button button-primary" onClick={() => setScreenWithNav("play")}><Play size={16} fill="currentColor" /> ENTER THE ARENA <ArrowRight size={17} /></button>
          <button className="button button-quiet" onClick={startTutorial}><CircleHelp size={17} /> HOW TO PLAY</button></div>
      </div>
      <div className="hero-art" aria-hidden="true"><div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" /><div className="hero-sigil"><span><img className="omni-logo" src="/omnitrics-logo.png" alt="Omnitrics" /></span><i /></div><div className="hero-scan" /></div>
      <div className="hero-index">SECTOR <b>10</b> <span>·</span> SYSTEM ONLINE</div>
    </section>
    {message && <div className="toast" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss">×</button></div>}
    <section className="profile-strip">
      <div className="level-icon"><Crown size={18} /></div><div className="level-copy"><span>LEVEL {profile.level} OPERATIVE</span><div className="xp-track"><i style={{ width: `${profile.xp % 250 / 2.5}%` }} /></div><small>{profile.xp % 250} / 250 XP TO NEXT LEVEL</small></div>
      <div className="profile-stat"><span>COLLECTION</span><b>52 <small>/ 52</small></b></div><div className="profile-stat"><span>WINS</span><b>{profile.wins.toString().padStart(2, "0")}</b></div><div className="profile-stat streak"><span>WIN STREAK</span><b><Flame size={15} /> {profile.streak}</b></div>
    </section>
    <section className="hub-section"><div className="section-heading"><div><p className="eyebrow">YOUR NEXT MOVE</p><h2>Battle console</h2></div><span className="section-count">01 — 06</span></div>
      <div className="hub-grid">
        <button className="hub-tile hub-primary" onClick={() => setScreenWithNav("play")}><div className="tile-symbol"><Swords /></div><span className="tile-tag">QUICK MATCH</span><b>Play vs computer</b><small>Face a tactical AI opponent</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("online")}><div className="tile-symbol cyan"><AudioLines /></div><span className="tile-tag">MULTIPLAYER</span><b>Online duel</b><small>Create or join a private room</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("collection")}><div className="tile-symbol violet"><Grid2X2 /></div><span className="tile-tag">DATABASE</span><b>Collection</b><small>Browse all 52 character cards</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("decks")}><div className="tile-symbol gold"><Layers3 /></div><span className="tile-tag">ARENA MODE</span><b>Deck builder</b><small>{deckIds.length} / 26 cards selected</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile reward-tile" onClick={claimDaily}><div className="tile-symbol"><Sparkles /></div><span className="tile-tag">DAILY DROP</span><b>Claim 25 XP</b><small>{profile.lastReward === new Date().toISOString().slice(0, 10) ? "Claimed today" : "A small boost, once per day"}</small><ArrowRight className="tile-arrow" size={18} /></button>
        <button className="hub-tile" onClick={() => setScreenWithNav("settings")}><div className="tile-symbol"><Settings2 /></div><span className="tile-tag">PREFERENCES</span><b>Settings</b><small>Sound, motion, and accessibility</small><ArrowRight className="tile-arrow" size={18} /></button>
      </div>
    </section>
    <section className="bottom-grid"><div className="panel recent-panel"><div className="panel-heading"><h3>Recent matches</h3><span>{profile.history.length} SAVED</span></div>{profile.history.length ? profile.history.slice(0, 3).map((entry, index) => <div className="history-row" key={`${entry}-${index}`}><span className={`history-mark ${entry.includes("Victory") ? "won" : ""}`}>{entry.includes("Victory") ? "W" : entry.includes("Defeat") ? "L" : "D"}</span><span>{entry}</span><ArrowRight size={15} /></div>) : <div className="empty-note">No matches yet. Your first battle is waiting.</div>}</div>
      <div className="panel continue-panel"><div className="panel-heading"><h3>Continue mission</h3><span>{savedGame ? "SAVE FOUND" : "NO ACTIVE MATCH"}</span></div><div className="continue-body"><div className="mini-emblem"><img className="omni-logo" src="/omnitrics-logo.png" alt="Omnitrics" /></div><div><b>{savedGame ? `${savedGame.mode === "classic" ? "Classic" : "Arena"} · Round ${savedGame.round}` : "Your next story starts here"}</b><small>{savedGame ? `${savedGame.players[0].deck.length} cards remaining` : "Play a match to earn XP and record progress."}</small></div></div>
        <button className="continue-button" disabled={!savedGame} onClick={() => startGame(true)}>{savedGame ? "RESUME MATCH" : "NO MATCH TO RESUME"} <ArrowRight size={15} /></button></div></section>
    <footer className="footer"><span>ALIEN ARENA <i>·</i> ORIGINAL FAN-MADE CONCEPT</span><span>BUILD 0.1.0 <i>·</i> LOCAL PROFILE</span></footer>
  </main>;

  const battle = () => {
    if (!game) return null;
    const [player, opponent] = game.players;
    const playerCard = revealed && revealedCards ? revealedCards.player : player.deck[0] ? getCard(player.deck[0].cardId) : null;
    const opponentCard = revealed && revealedCards ? revealedCards.opponent : opponent.deck[0] ? getCard(opponent.deck[0].cardId) : null;
    const isPlayerTurn = game.currentPlayer === "player";
    const affordable = playerCard && player.energy + 1 >= playerCard.ability.cost;
    const edge = game.mode === "arena" && revealed && playerCard && opponentCard ? elementAdvantage(playerCard.element, opponentCard.element) : "none";
    return <main className="shell game-shell">
      <header className="topbar"><button className="back-link" onClick={() => { setScreenWithNav("home"); }}><ArrowLeft size={17} /> HUB</button><div className="battle-title"><span>{game.mode === "classic" ? "CLASSIC MODE" : "ARENA MODE"}</span><b>ROUND {String(revealed ? Math.max(1, game.round - 1) : game.round).padStart(2, "0")}</b></div><button className="icon-button" onClick={() => setScreenWithNav("settings")} aria-label="Open settings"><Settings2 size={18} /></button></header>
      <div className="battle-score"><div className="fighter"><span>YOU</span><b>{player.deck.length}<small> CARDS</small></b>{game.mode === "arena" && <div className="resource-row"><Heart size={13} /> {player.health} <Zap size={13} /> {player.energy}/5</div>}</div><div className="pot-counter"><span>POT</span><b>{game.pot.length}</b><small>CARDS</small></div><div className="fighter opponent"><span className="opponent-label"><b>OPPONENT</b><i>{difficulty.toUpperCase()}</i></span><b>{opponent.deck.length}<small> CARDS</small></b>{game.mode === "arena" && <div className="resource-row"><Heart size={13} /> {opponent.health} <Zap size={13} /> {opponent.energy}/5</div>}</div></div>
      <section className={`battle-arena ${revealed ? "is-revealed" : ""}`}>
        <div className="arena-labels"><span>YOUR CARD</span><span>RIVAL CARD</span></div>
        <div className="versus-row"><div className="battle-slot"><AlienCard card={playerCard} compact selectedStat={revealed ? revealedStat : null} /></div><div className="versus-mark"><span>VS</span><i /></div><div className="battle-slot"><AlienCard card={opponentCard} hidden={!revealed} compact selectedStat={revealed ? revealedStat : null} /></div></div>
        {game.mode === "arena" && edge !== "none" && playerCard && opponentCard && <div className={`element-edge ${edge === "player" ? "edge-player" : "edge-opponent"}`} role="status"><span>ELEMENT EDGE</span><b>{edge === "player" ? `YOU · ${playerCard.element} over ${opponentCard.element} · +5` : `RIVAL · ${opponentCard.element} over ${playerCard.element} · +5`}</b></div>}
        <div className="turn-banner" aria-live="polite"><span className={isPlayerTurn ? "turn-dot" : "turn-dot cpu"} />{game.status === "finished" ? "MATCH COMPLETE" : isPlayerTurn ? "YOUR TURN — SELECT A STAT" : "OPPONENT IS DECIDING"}</div>
        {game.mode === "arena" && playerCard && <button className={`ability-toggle ${selectedAbility ? "ability-active" : ""}`} disabled={!isPlayerTurn || !affordable} onClick={() => setSelectedAbility((value) => !value)}>
          <Zap size={16} /><span><b>{playerCard.ability.name}</b><small>{playerCard.ability.description} · {playerCard.ability.cost} ENERGY</small></span><span className="ability-state">{selectedAbility ? "ARMED" : affordable ? "ACTIVATE" : "LOW ENERGY"}</span>
        </button>}
        {revealed && <div className="result-banner" role="status">{message}</div>}
        <div className="stat-picker"><div className="stat-picker-heading"><span>CHOOSE COMPARISON</span><small>{game.mode === "classic" ? "Higher wins · lower rank wins" : "Element + ability bonuses apply"}</small></div>
          <div className="stat-grid">{stats.map((stat) => <button key={stat} className="stat-button" disabled={!isPlayerTurn || revealed || game.status !== "playing"} onClick={() => chooseStat(stat)}><span>{statLabels[stat]}</span><b>{playerCard ? (stat === "rank" ? playerCard.rank : playerCard[stat]) : "—"}</b><ArrowRight size={13} /></button>)}</div>
        </div>
      </section>
      <details className="combat-log"><summary><BookOpen size={15} /> COMBAT LOG <ChevronDown size={14} /></summary><div>{game.log.slice(0, 10).map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}</div></details>
      <button className="quit-match" onClick={() => { setSavedGame(null); setGame(null); setScreenWithNav("home"); clearGame().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not clear the forfeited match save.")); }}>FORFEIT & RETURN TO HUB</button>
    </main>;
  };

  const pageHeader = (title: string, subtitle: string) => <header className="page-header"><button className="back-link" onClick={() => setScreenWithNav("home")}><ArrowLeft size={17} /> BACK TO HUB</button><p className="eyebrow">{subtitle}</p><h1>{title}</h1></header>;

  const collection = () => <main className="shell subpage">{pageHeader("Character archive", "52 SIGNALS · FIELD DATABASE")}
    <div className="collection-controls"><label className="search-field"><span className="sr-only">Search characters</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search roster..." /></label>
      <select value={rarityFilter} onChange={(event) => setRarityFilter(event.target.value)} aria-label="Filter by rarity">{["All rarities", "Common", "Rare", "Epic", "Legendary"].map((item) => <option key={item}>{item}</option>)}</select>
      <select value={elementFilter} onChange={(event) => setElementFilter(event.target.value)} aria-label="Filter by element">{["All elements", "Plasma", "Tide", "Frost", "Terra", "Volt", "Cosmic"].map((item) => <option key={item}>{item}</option>)}</select>
      <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort cards"><option value="name">Name A–Z</option><option value="rank">Rank</option><option value="power">Power</option></select>
    </div><div className="collection-meta"><span>SHOWING {filteredCards.length} / 52</span><span>ALL CARDS DISCOVERED</span></div>
    <div className="collection-grid">{filteredCards.map((card) => <button key={card.id} className="collection-card" onClick={() => setDetailCard(card)}><AlienCard card={card} compact /><span className="collection-open">VIEW PROFILE <ArrowRight size={13} /></span></button>)}</div>
    {filteredCards.length === 0 && <div className="empty-state">No cards match those filters.</div>}
    {detailCard && <CardModal card={detailCard} onClose={() => setDetailCard(null)} />}
  </main>;

  const playSetup = () => <main className="shell subpage">{pageHeader("Choose your battle", "OFFLINE SIMULATION")}
    <div className="setup-layout"><section className="setup-panel"><p className="eyebrow">01 / MODE SELECT</p><h2>Pick your ruleset</h2>
      <div className="mode-choice"><button className={mode === "classic" ? "choice-active" : ""} onClick={() => setMode("classic")}><div className="choice-icon"><Swords /></div><b>Classic</b><span>Fast stat battles. Build a full deck by winning cards.</span><small>52 CARD DECK · 1 PLAYER VS CPU</small></button>
        <button className={mode === "arena" ? "choice-active" : ""} onClick={() => setMode("arena")}><div className="choice-icon"><Shield /></div><b>Arena</b><span>Health, energy, elemental edges, and card abilities.</span><small>CUSTOM 26 CARD DECK · TACTICAL</small></button></div>
      <p className="eyebrow difficulty-label">02 / OPPONENT INTELLIGENCE</p><div className="difficulty-choice">{(["easy", "medium", "hard"] as Difficulty[]).map((level, index) => <button key={level} className={difficulty === level ? "difficulty-active" : ""} onClick={() => setDifficulty(level)}><span>0{index + 1}</span><b>{level}</b><small>{level === "easy" ? "Random valid pick" : level === "medium" ? "Chooses strongest stat" : "Bounded tactical heuristic"}</small></button>)}</div>
      {mode === "arena" && <p className="setup-note">Arena uses the {deckIds.length}-card deck you configure in Deck Builder. The computer uses the other half of the catalog.</p>}
      <button className="button button-primary setup-start" onClick={() => startGame()}><Play size={16} fill="currentColor" /> START MATCH <ArrowRight size={17} /></button>
    </section><aside className="setup-side"><div className="setup-visual"><div className="setup-orbit" /><div className="setup-core"><img className="omni-logo" src="/omnitrics-logo.png" alt="Omnitrics" /></div><span>READY TO DEPLOY</span></div><h3>Field briefing</h3><p>Choose a stat and compare the active cards. The winner claims both cards and anything in the pot.</p><ul><li>Higher stat value wins.</li><li>Lower rank value wins.</li><li>Ties grow the pot; first to collect all wins.</li><li>Match ends as a draw after 500 rounds.</li></ul></aside></div>
  </main>;

  const deckBuilder = () => <main className="shell subpage">{pageHeader("Deck builder", "ARENA LOADOUT · 26 CARDS REQUIRED")}
    <div className="deck-status"><div><span>SELECTED CARDS</span><b>{deckIds.length}<small> / 26</small></b></div><div className="deck-progress"><i style={{ width: `${deckIds.length / 26 * 100}%` }} /></div><p>Custom decks are used in Arena mode. Select unique character cards.</p></div>
    <div className="deck-grid">{cards.map((card) => { const selected = deckIds.includes(card.id); return <button key={card.id} className={`deck-item ${selected ? "deck-selected" : ""}`} onClick={() => setDeckIds((current) => selected ? current.filter((id) => id !== card.id) : current.length < 26 ? [...current, card.id] : current)} aria-pressed={selected}><IconMark card={card} /><span><b>{card.name}</b><small>#{card.rank} · {card.element}</small></span><i>{selected ? <Check size={16} /> : "+"}</i></button>; })}</div>
    <div className="deck-footer"><button className="button button-quiet" onClick={() => setDeckIds(initialDeck)}><RotateCcw size={15} /> RESET STARTER DECK</button><button className="button button-primary" disabled={deckIds.length !== 26} onClick={() => setScreenWithNav("play")}>{deckIds.length === 26 ? "READY FOR ARENA" : `SELECT ${26 - deckIds.length} MORE`} <ArrowRight size={15} /></button></div>
  </main>;

  const settingsPage = () => <main className="shell subpage">{pageHeader("Settings", "ACCESSIBILITY · LOCAL PREFERENCES")}
    <div className="settings-panel">
      <div className="setting-row"><div><b>Sound effects</b><small>Original synthesized interface tones</small></div><button className={`switch ${settings.sound ? "switch-on" : ""}`} role="switch" aria-checked={settings.sound} onClick={() => setSettings((current) => ({ ...current, sound: !current.sound }))}><span /></button></div>
      <div className="setting-row"><div><b>Effects volume</b><small>Use Test Sound to confirm your device audio is working</small></div><div className="sound-controls"><label className="volume-control"><VolumeX size={15} /><input type="range" min="0" max="100" value={settings.volume} onChange={(event) => setSettings((current) => ({ ...current, volume: Number(event.target.value) }))} aria-label="Effects volume" /><Volume2 size={16} /><span>{settings.volume}%</span></label><button className="button button-secondary sound-test" disabled={!settings.sound || settings.volume === 0} onClick={() => playUiTone("reveal", settings.volume, settings.sound)}>TEST SOUND</button></div></div>
      <div className="setting-row"><div><b>Reduced motion</b><small>Reduce animation and background movement</small></div><button className={`switch ${settings.reducedMotion ? "switch-on" : ""}`} role="switch" aria-checked={settings.reducedMotion} onClick={() => setSettings((current) => ({ ...current, reducedMotion: !current.reducedMotion }))}><span /></button></div>
      <div className="setting-row"><div><b>Replay tutorial</b><small>Review the rules and battle flow</small></div><button className="button button-secondary" onClick={startTutorial}>OPEN TUTORIAL</button></div>
      <div className="setting-row"><div><b>Connection</b><small>Offline game ready · Online server is not configured in this build</small></div><span className="status-pill">LOCAL</span></div>
      <div className="setting-row"><div><b>Privacy</b><small>Profile, saves, and settings remain in this browser.</small></div><span className="status-pill">DEVICE ONLY</span></div>
    </div><p className="version-note">ALIEN ARENA · BUILD 0.1.0 · This independent fan concept is not affiliated with any rights holder.</p>
  </main>;

  const onlinePage = () => <OnlineDuel AlienCard={AlienCard} onBack={() => setScreenWithNav("home")} />;

  const tutorial = () => {
    const steps = [
      { title: "Meet your roster", text: "Every card has a unique rank, six battle stats, an element, and an Arena ability. Tap any card in the archive to inspect its full profile.", icon: <Grid2X2 /> },
      { title: "Choose your stat", text: "On your turn, choose one of seven values. Higher wins for the six stats; lower rank wins when you choose Rank.", icon: <Gamepad2 /> },
      { title: "Reveal the battle", text: "Both cards are revealed together. The winner claims both cards plus any cards waiting in the pot.", icon: <Sparkles /> },
      { title: "Ties and the pot", text: "Tied values add both cards to the pot. The next winner collects the entire stack. A 500-round limit prevents endless games.", icon: <Layers3 /> },
      { title: "Two ways to fight", text: "Classic is a simple 52-card war. Arena uses a 26-card custom deck, 100 health, energy, elemental advantages, and abilities.", icon: <Shield /> },
    ];
    const step = steps[tutorialStep];
    return <main className="shell tutorial-shell"><button className="back-link" onClick={finishTutorial}><ArrowLeft size={17} /> EXIT TUTORIAL</button><div className="tutorial-card"><span className="tutorial-index">FIELD GUIDE · 0{tutorialStep + 1} / 0{steps.length}</span><div className="tutorial-icon">{step.icon}</div><h1>{step.title}</h1><p>{step.text}</p><div className="tutorial-dots">{steps.map((_, index) => <i key={index} className={index === tutorialStep ? "dot-active" : ""} />)}</div><div className="tutorial-actions"><button className="button button-quiet" onClick={() => tutorialStep === 0 ? finishTutorial() : setTutorialStep((value) => value - 1)}><ArrowLeft size={15} /> BACK</button><button className="button button-secondary" onClick={finishTutorial}>SKIP</button><button className="button button-primary" onClick={() => tutorialStep === steps.length - 1 ? finishTutorial() : setTutorialStep((value) => value + 1)}>{tutorialStep === steps.length - 1 ? "FINISH" : "NEXT"} <ArrowRight size={15} /></button></div></div></main>;
  };

  const results = () => {
    const won = game?.winner === "player";
    const draw = game?.winner === "draw";
    const elapsed = game ? Math.max(0, Math.floor((Date.now() - game.startedAt) / 1000)) : 0;
    const duration = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
    return <main className="shell result-shell"><div className={`result-emblem ${won ? "victory" : draw ? "draw" : ""}`}>{won ? <Crown size={34} /> : draw ? <Swords size={32} /> : <Shield size={34} />}</div><p className="eyebrow">MATCH COMPLETE · {game?.mode.toUpperCase()}</p><h1>{won ? "Victory." : draw ? "Stalemate." : "Defeated."}</h1><p className="result-subtitle">{won ? "The arena remembers your name." : draw ? "No victor this time. The signal fades." : "Every loss is data. Recalibrate and return."}</p>
      <div className="result-stats"><div><span>ROUNDS</span><b>{game ? game.round - 1 : 0}</b></div><div><span>DURATION</span><b>{duration}</b></div><div><span>CARDS HELD</span><b>{game?.players[0].deck.length ?? 0}</b></div><div><span>XP EARNED</span><b>+{won ? 50 : draw ? 15 : 25}</b></div><div><span>WIN STREAK</span><b>{profile.streak}</b></div></div>
      <div className="result-actions"><button className="button button-primary" onClick={() => startGame()}><RotateCcw size={16} /> REMATCH</button><button className="button button-secondary" onClick={() => setScreenWithNav("home")}>RETURN TO HUB <ArrowRight size={15} /></button></div>
      <details className="result-details"><summary>Match details <ChevronDown size={14} /></summary>{game?.log.slice(0, 12).map((line, index) => <p key={index}>{line}</p>)}</details></main>;
  };

  if (settings.reducedMotion) document.documentElement.classList.add("reduced-motion"); else document.documentElement.classList.remove("reduced-motion");
  const catalogErrors = validateCatalog();
  return <div className="app-root">
    {screen === "splash" && <main className="splash-screen"><div className="splash-emblem"><img className="omni-logo" src="/omnitrics-logo.png" alt="Omnitrics" /></div><p className="eyebrow">ALIEN ARENA</p><h1>INITIALIZING <span>COMBAT SYSTEMS</span></h1><div className="splash-progress"><i /></div><small>CALIBRATING THE ROSTER · LOADING LOCAL DATABASE</small><button onClick={skipSplash}>SKIP INTRO <ArrowRight size={14} /></button></main>}
    {screen === "home" && home()}
    {screen === "play" && playSetup()}
    {screen === "battle" && battle()}
    {screen === "collection" && collection()}
    {screen === "decks" && deckBuilder()}
    {screen === "settings" && settingsPage()}
    {screen === "online" && onlinePage()}
    {screen === "tutorial" && tutorial()}
    {screen === "results" && results()}
    {catalogErrors.length > 0 && <div className="catalog-warning" role="alert">Catalog validation failed: {catalogErrors[0]}</div>}
  </div>;
}

export default App;
