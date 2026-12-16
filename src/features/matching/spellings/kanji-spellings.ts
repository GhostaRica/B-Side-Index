/**
 * Japanese kanji in romaji, through its reading: "夜に駆ける" -> "yoru ni kakeru". Only once the
 * optional kanji dictionary has loaded; until then kanji gets no spelling of its own.
 */
import type { KanjiReader, SpellingKind } from "../types/matching.types";
import type { KanaSpellings } from "./kana-spellings";

export class KanjiSpellings implements SpellingKind {
  /** Set once the kanji dictionary has loaded. */
  kanjiReader: KanjiReader | null = null;

  private kana: KanaSpellings;

  constructor(kana: KanaSpellings) {
    this.kana = kana;
  }

  /** Han characters, which could also be Chinese: then the Chinese spellings are added too. */
  detects(text: string) {
    return this.kanjiReader !== null && /\p{Script=Han}/u.test(text);
  }

  find(text: string) {
    if (!this.kanjiReader) {
      return [];
    }

    let reading: string;
    try {
      reading = this.kanjiReader(text);
    } catch {
      return [];
    }

    // The reader gives katakana; words it doesn't know stay in kanji
    if (!/[\u3040-\u30ff]/.test(reading)) {
      return [];
    }

    return [this.kana.toRomaji(reading)];
  }
}
