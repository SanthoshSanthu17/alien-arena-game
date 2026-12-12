// Live voice commentary (Web Speech API) with priority and interruption.
// Priorities: 1 ambient, 2 prompts, 3 player actions, 4 results, 5 match end.
// A new line with equal or higher priority cuts the current line off mid-sentence; a lower one is dropped, unless the caller
// asks it to wait: then it is spoken once the current line ends, but only if its `valid` check still passes (so a late
// "Round 4" never plays after the game has moved on).
export type Priority = 1 | 2 | 3 | 4 | 5;

const RATE = 1.05;
const PITCH = 1;
// Android Chrome drops an utterance started in the same tick as cancel(), so start it a moment later.
const START_DELAY_MS = 30;

const synth: SpeechSynthesis | null = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
let enabled = true;
let volume = 1;
let voice: SpeechSynthesisVoice | null = null;
// Every utterance gets an incrementing id; callbacks from a cancelled one see a different current id and are ignored.
let currentId = 0;
let currentPriority = 0;
let currentEvent: string | null = null;
let startTimer = 0;
let watchdog = 0;
const lastPick = new Map<string, number>();
interface Waiting { event: string; text: string; priority: Priority; valid: () => boolean }
let waiting: Waiting | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (voice || !synth) return voice;
  const voices = synth.getVoices();
  voice = voices.find((item) => item.lang === "en-US") ?? voices.find((item) => item.lang === "en-GB") ?? voices.find((item) => item.lang.startsWith("en")) ?? null;
  return voice;
}
if (synth) synth.addEventListener?.("voiceschanged", () => { voice = null; pickVoice(); });

function finish(id: number) {
  if (id !== currentId) return;
  window.clearTimeout(watchdog);
  currentPriority = 0;
  currentEvent = null;
  const next = waiting;
  waiting = null;
  if (next && next.valid()) say(next.event, next.text, next.priority);
}

// Picks one of several wordings, never the same one twice in a row for a group.
export function pick(group: string, options: string[]): string {
  const last = lastPick.get(group) ?? -1;
  let index = Math.floor(Math.random() * options.length);
  if (options.length > 1 && index === last) index = (index + 1) % options.length;
  lastPick.set(group, index);
  return options[index];
}

export function say(event: string, text: string, priority: Priority, waitIf?: () => boolean): void {
  if (!synth || !enabled || volume <= 0) return;
  try {
    speakNow(event, text, priority, waitIf);
  } catch {
    // Speech must never break the game.
    currentPriority = 0;
    currentEvent = null;
  }
}

function speakNow(event: string, text: string, priority: Priority, waitIf?: () => boolean): void {
  if (!synth) return;
  if (currentPriority > 0 && event === currentEvent) return;
  if (currentPriority > priority) {
    if (waitIf) waiting = { event, text, priority, valid: waitIf };
    return;
  }
  waiting = null;
  window.clearTimeout(startTimer);
  window.clearTimeout(watchdog);
  const id = ++currentId;
  currentPriority = priority;
  currentEvent = event;
  synth.cancel();
  startTimer = window.setTimeout(() => {
    if (id !== currentId) return;
    const utterance = new SpeechSynthesisUtterance(text);
    const chosen = pickVoice();
    if (chosen) utterance.voice = chosen;
    utterance.lang = chosen?.lang ?? "en-US";
    utterance.rate = RATE;
    utterance.pitch = PITCH;
    utterance.volume = volume;
    utterance.onend = () => finish(id);
    utterance.onerror = () => finish(id);
    synth.speak(utterance);
    // Some Android builds never fire onend; this keeps a lost callback from blocking later lines.
    watchdog = window.setTimeout(() => finish(id), 2500 + text.length * 120);
  }, START_DELAY_MS);
}

export function stop(): void {
  waiting = null;
  window.clearTimeout(startTimer);
  window.clearTimeout(watchdog);
  currentId++;
  currentPriority = 0;
  currentEvent = null;
  try { synth?.cancel(); } catch { /* ignore */ }
}

export function setEnabled(value: boolean): void {
  enabled = value;
  if (!value) stop();
}

// n is the 0-100 effects volume. Speech stays clearly audible at low settings; 0 mutes it.
export function setVoiceVolume(n: number): void {
  volume = n <= 0 ? 0 : 0.3 + 0.7 * Math.min(1, n / 100);
  if (volume === 0) stop();
}