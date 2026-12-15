import { describe, expect, test } from "vitest";
import { artistMatch, classify, durationMatch, titleScore } from "@/features/matching/services/compare";
import type { Track } from "@/features/provider";

function track(title: string, artists: string[], extra: Partial<Track> = {}): Track {
  return { id: "1", title, artists, ...extra };
}

describe("titleScore", () => {
  test("1 for the same title, ignoring case and punctuation", () => {
    expect(titleScore(["Don't Stop"], "dont stop!")).toBe(1);
  });

  test("1 for romaji spelling differences", () => {
    expect(titleScore(["Tōkyō"], "Toukyou")).toBe(1);
  });

  test("1 when the library title has a bracketed translation", () => {
    expect(titleScore(["Tokyo"], "東京 (Tokyo)")).toBe(1);
  });

  test("0.85 for another version of the same song", () => {
    expect(titleScore(["Song"], "Song (Live)")).toBe(0.85);
  });

  test("lower when only some words are shared", () => {
    expect(titleScore(["Long Song Name"], "Long Song")).toBeCloseTo(0.8 * 0.8);
  });

  test("the best of the page's spellings counts", () => {
    expect(titleScore(["Something Else", "Song"], "Song")).toBe(1);
  });
});

describe("artistMatch", () => {
  test("null when the page gives no artist", () => {
    expect(artistMatch([], track("Song", ["Singer"]))).toBeNull();
  });

  test("1 for the same name, ignoring case and 'The'", () => {
    expect(artistMatch(["the beatles"], track("Song", ["The Beatles"]))).toBe(1);
  });

  test("1 when one name holds the other (VEVO, Official)", () => {
    expect(artistMatch(["SingerVEVO"], track("Song", ["Singer"]))).toBe(1);
  });

  test("1 for one of several artists", () => {
    expect(artistMatch(["Guest"], track("Song", ["Singer & Guest"]))).toBe(1);
  });

  test("the folders in the file path count as artists", () => {
    expect(artistMatch(["Singer"], track("Song", [], { path: "Singer/Album/Song.flac" }))).toBe(1);
  });

  test("a 'feat.' credit in the library title counts", () => {
    expect(artistMatch(["Guest"], track("Song (feat. Guest)", ["Singer"]))).toBe(1);
  });

  test("0 for another artist", () => {
    expect(artistMatch(["Someone"], track("Song", ["Singer"]))).toBe(0);
  });

  test("'Unknown Artist' never matches", () => {
    expect(artistMatch(["Unknown Artist"], track("Song", ["Unknown Artist"]))).toBeNull();
  });
});

describe("durationMatch", () => {
  test("true within 3 seconds", () => {
    expect(durationMatch(200, track("Song", [], { duration: 203 }))).toBe(true);
    expect(durationMatch(200, track("Song", [], { duration: 204 }))).toBe(false);
  });

  test("null when either length is unknown", () => {
    expect(durationMatch(0, track("Song", [], { duration: 200 }))).toBeNull();
    expect(durationMatch(200, track("Song", []))).toBeNull();
  });
});

describe("classify", () => {
  test.each([
    // title, artist, duration, result
    [1, 1, null, "found"],
    [1, 0, true, "found"],
    [0.85, 1, null, "maybe"],
    [1, null, null, "maybe"],
    [1, 0, false, "similar"],
    [0.85, 0, null, "similar"],
    [0.6, 1, true, "weak"],
    [0.4, 1, true, null],
  ] as const)("title %s, artist %s, duration %s: %s", (title, artist, duration, expected) => {
    expect(classify(title, artist, duration)).toBe(expected);
  });
});
