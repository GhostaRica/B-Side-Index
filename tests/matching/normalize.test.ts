import { describe, expect, test } from "vitest";
import {
  bracketContents,
  looseKey,
  normalize,
  removeBrackets,
  splitArtists,
  stripNoise,
  stripVersion,
  wordOverlap,
} from "@/features/matching/services/text";

describe("normalize", () => {
  test("lowercases and removes Latin accents and punctuation", () => {
    expect(normalize("Beyoncé - Halo!")).toBe("beyonce halo");
  });

  test("keeps Japanese dakuten", () => {
    expect(normalize("ガギグ")).toBe("ガギグ");
  });

  test("writes & as 'and' and drops apostrophes", () => {
    expect(normalize("Rock & Roll Don't Stop")).toBe("rock and roll dont stop");
  });
});

describe("looseKey", () => {
  test("ignores romaji spelling differences", () => {
    expect(looseKey("Tōkyō")).toBe(looseKey("Toukyou"));
    expect(looseKey("Toukyou")).toBe(looseKey("Tokyo"));
  });
});

describe("brackets", () => {
  test("removeBrackets removes nested groups too", () => {
    expect(removeBrackets("A [B (C)] D")).toBe("A D");
  });

  test("bracketContents lists inner groups first", () => {
    expect(bracketContents("A [B (C)]")).toEqual(["C", "B (C)"]);
  });

  test("Japanese brackets count", () => {
    expect(bracketContents("歌【MV】「東京」")).toEqual(["MV", "東京"]);
  });
});

describe("stripNoise", () => {
  test("removes YouTube extras in brackets", () => {
    expect(stripNoise("Song (Official Video)")).toBe("Song");
    expect(stripNoise("Song [Lyrics]")).toBe("Song");
    expect(stripNoise("Song (feat. Guest)")).toBe("Song");
  });

  test("keeps version info in brackets", () => {
    expect(stripNoise("Song (Remix)")).toBe("Song (Remix)");
  });

  test("removes a credit at the end and hashtags", () => {
    expect(stripNoise("Song feat. Guest")).toBe("Song");
    expect(stripNoise("Song #shorts #music")).toBe("Song");
  });

  // https://github.com/GhostaRica/B-Side-Index/issues/1
  test("a credit in the middle ends at the next separator or bracket", () => {
    expect(stripNoise("Artist feat. Guest - Song")).toBe("Artist - Song");
    expect(stripNoise("Artist ft. Guest / Song")).toBe("Artist / Song");
    expect(stripNoise("Song feat. Guest [Remix]")).toBe("Song [Remix]");
    expect(stripNoise("A feat. B - Song feat. C")).toBe("A - Song");
  });

  test("a credit also ends at a separator right after Japanese punctuation", () => {
    expect(stripNoise("Aiobahn +81 feat. ななひら & P丸様。- 天天天国地獄国")).toBe("Aiobahn +81 - 天天天国地獄国");
  });
});

describe("stripVersion", () => {
  test("removes brackets and a '- Remastered' suffix", () => {
    expect(stripVersion("Song (Remix)")).toBe("Song");
    expect(stripVersion("Song - Remastered 2011")).toBe("Song");
  });

  test("keeps a ' - ' that isn't version info", () => {
    expect(stripVersion("Part 1 - Intro")).toBe("Part 1 - Intro");
  });
});

describe("splitArtists", () => {
  test("splits on &, feat., commas and Japanese separators", () => {
    expect(splitArtists("A & B feat. C")).toEqual(["A", "B", "C"]);
    expect(splitArtists("A, B")).toEqual(["A", "B"]);
    expect(splitArtists("東京・大阪")).toEqual(["東京", "大阪"]);
  });
});

describe("wordOverlap", () => {
  test("is 1 for the same words and 0 for none in common", () => {
    expect(wordOverlap("a b", "b a")).toBe(1);
    expect(wordOverlap("a b", "c d")).toBe(0);
  });

  test("counts shared words (Dice coefficient)", () => {
    expect(wordOverlap("a b c", "a b d")).toBeCloseTo(2 / 3);
  });
});
