import type { GameState } from "./rules";

const DB_NAME = "alien-arena";
const STORE = "local";
const SAVE_KEY = "active-match";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local game storage."));
  });
}
export async function saveGame(state: GameState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(state, SAVE_KEY);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error("Could not save match."));
    });
    db.close();
    localStorage.removeItem(SAVE_KEY);
  } catch (error) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    if (error instanceof DOMException && error.name !== "SecurityError") return;
    if (error instanceof Error && error.name === "SecurityError") throw error;
  }
}
export async function clearGame(): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const request = db!.transaction(STORE, "readwrite").objectStore(STORE).delete(SAVE_KEY);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error("Could not clear the completed match save."));
    });
  } finally {
    db?.close();
    localStorage.removeItem(SAVE_KEY);
  }
}
export async function loadGame(): Promise<GameState | null> {
  const fallback = loadFallback();
  if (fallback) return fallback;
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return loadFallback();
  }
  let value: unknown;
  try {
    value = await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(SAVE_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Could not load match."));
    });
  } finally {
    db.close();
  }
  if (value) return validateSave(value);
  return loadFallback();
}
function loadFallback(): GameState | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Saved match data is unreadable. The original data was retained for recovery.");
  }
  return validateSave(value);
}
function validateSave(value: unknown): GameState {
  if (
    !value || typeof value !== "object" ||
    !("startedAt" in value) || typeof value.startedAt !== "number" ||
    !("players" in value) || !Array.isArray(value.players) || value.players.length !== 2 ||
    !("round" in value) || typeof value.round !== "number" || !Number.isInteger(value.round) ||
    !("pot" in value) || !Array.isArray(value.pot) ||
    !("rngState" in value) || typeof value.rngState !== "number" ||
    !("status" in value) || !["playing", "finished"].includes(String(value.status)) ||
    // hintRound is optional (older saves do not have it); when present it must hold whole round numbers only.
    ("hintRound" in value && value.hintRound !== undefined && !validHintRound(value.hintRound)) ||
    !value.players.every((player) =>
      player && typeof player === "object" &&
      "deck" in player && Array.isArray(player.deck) &&
      player.deck.every((instance: unknown) =>
        instance && typeof instance === "object" &&
        "instanceId" in instance && typeof instance.instanceId === "string" &&
        "cardId" in instance && typeof instance.cardId === "string",
      ),
    )
  ) {
    throw new Error("Saved match is incompatible. The original data was retained for recovery.");
  }
  return value as GameState;
}
function validHintRound(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return (["player", "opponent"] as const).every((side) => {
    const round = (value as Record<string, unknown>)[side];
    return round === undefined || (typeof round === "number" && Number.isInteger(round));
  });
}