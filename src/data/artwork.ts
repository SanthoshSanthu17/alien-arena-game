import { cards, type Card } from "./cards";

export interface ArtworkEntry {
  slug: string;
  file: string;
  source: "local-supplied";
  // Owner confirmed rights for all supplied images; set false per image to fall back to generated art.
  rightsConfirmed: boolean;
}

export const artworkSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export const artworkManifest: Record<string, ArtworkEntry> = Object.fromEntries(
  cards.map((card) => {
    const slug = artworkSlug(card.name);
    return [card.id, { slug, file: `characters/${slug}.webp`, source: "local-supplied" as const, rightsConfirmed: true }];
  }),
);

// Global switch for when every supplied image has been cleared for distribution.
export const allRightsConfirmed = () => import.meta.env.VITE_ARTWORK_RIGHTS_CONFIRMED === "true";

export function getArtworkUrl(card: Card, allConfirmed = allRightsConfirmed()): string | null {
  const entry = artworkManifest[card.id];
  if (!entry || !(allConfirmed || entry.rightsConfirmed)) return null;
  return `${import.meta.env.BASE_URL}${entry.file}`;
}

// Tiny pre-blurred copy of the art, used as the card backdrop (no live blur filter needed).
export function getBackdropUrl(card: Card): string | null {
  return artworkManifest[card.id] ? `${import.meta.env.BASE_URL}characters/blur/${artworkManifest[card.id].slug}.webp` : null;
}
