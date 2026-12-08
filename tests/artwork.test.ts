import { describe, expect, it } from "vitest";
import { cards } from "../src/data/cards";
import { artworkManifest, getArtworkUrl } from "../src/data/artwork";

describe("character artwork", () => {
  it("maps every card to a distinct bundled image file", () => {
    const files = cards.map((card) => artworkManifest[card.id].file);
    expect(new Set(files).size).toBe(cards.length);
    expect(files.every((file) => /^characters\/[a-z0-9_]+\.png$/.test(file))).toBe(true);
  });

  it("shows supplied art by default and falls back when an image is not cleared", () => {
    expect(cards.every((card) => getArtworkUrl(card, false) !== null)).toBe(true);
    expect(getArtworkUrl(cards[0])).toMatch(/characters\/humungousaur\.png$/);
    artworkManifest[cards[0].id].rightsConfirmed = false;
    expect(getArtworkUrl(cards[0], false)).toBeNull();
    artworkManifest[cards[0].id].rightsConfirmed = true;
  });
});
