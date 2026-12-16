import { describe, expect, test } from "vitest";
import { SpellingService } from "@/features/matching/services/spelling-service";

const spellings = new SpellingService();

describe("find", () => {
  test("Latin text has no other spellings", () => {
    expect(spellings.find("Song")).toEqual([]);
  });

  test("kana is romanised", () => {
    expect(spellings.find("トウキョウ")).toEqual(["toukyou"]);
  });

  test("katakana loanwords also get English guesses", () => {
    // "stoory" compares equal to "story": doubled letters are ignored
    expect(spellings.find("ストーリー")).toEqual(["sutori", "sutoory", "stoory"]);
  });

  test("a small tsu also marks a loanword; エイ can stand for an English 'ai'", () => {
    expect(spellings.find("ブレインロット")).toEqual(["bureinrotto", "brainrot"]);
  });

  test("other loanwords still get their guesses", () => {
    expect(spellings.find("ドリーム")).toEqual(["dorimu", "doreemu", "dreem"]);
    expect(spellings.find("マーケット")).toEqual(["maketto", "marketto", "market"]);
  });

  test("kanji gets nothing of its own without the dictionary", () => {
    expect(spellings.find("夜に駆ける")).toEqual(["夜 ni 駆 keru"]);
  });

  test("kanji is read once the dictionary is loaded; the kana-only spelling stays", () => {
    const withReader = new SpellingService();
    withReader.kanji.useReader((text) => text.replace("夜に駆ける", "ヨル ニ カケル"));
    expect(withReader.find("夜に駆ける")).toEqual(["夜 ni 駆 keru", "yoru ni kakeru"]);
  });

  test("hangul is romanised", () => {
    expect(spellings.find("봄날")).toEqual(["bomnal"]);
  });

  test("traditional Chinese also in simplified form", () => {
    expect(spellings.find("午夜鐘敲十三下")).toEqual(["午夜钟敲十三下"]);
  });

  test("simplified Chinese also in traditional form", () => {
    expect(spellings.find("我们的爱")).toEqual(["我們的愛"]);
  });

  test("characters outside the Basic Multilingual Plane convert too", () => {
    // 𫟼 (U+2B7FC) is the simplified form of 鐽
    expect(spellings.find("鐽")).toEqual(["𫟼"]);
  });

  test("Han-only text gets the spellings of both Japanese and Chinese", () => {
    const withReader = new SpellingService();
    withReader.kanji.useReader((text) => text.replace("東京", "トウキョウ"));
    expect(withReader.find("東京")).toEqual(["toukyou", "东京"]);
  });
});

describe("titleSpellings", () => {
  test("a bracketed title is another spelling", () => {
    expect(spellings.titleSpellings("東京 (Tokyo)")).toEqual(expect.arrayContaining(["東京 (Tokyo)", "Tokyo", "東京"]));
  });

  test("version info in brackets isn't another title", () => {
    expect(spellings.titleSpellings("Song (Remix)")).not.toContain("Remix");
  });

  test("kana is romanised, loanwords also in their English-like spelling", () => {
    expect(spellings.titleSpellings("ストーリー")).toEqual(expect.arrayContaining(["sutori", "stoory"]));
  });

  test("YouTube extras are removed first", () => {
    expect(spellings.titleSpellings("Song (Official Video)")).toEqual(["Song"]);
  });
});
