/** Katakana loanwords in the English spelling they may stand for: "ストーリー" -> "story". */
import { collapseSpaces } from "../services/text";
import type { SpellingKind } from "../types/matching.types";
import type { KanaSpellings } from "./kana-spellings";

export class LoanwordSpellings implements SpellingKind {
  private kana: KanaSpellings;

  constructor(kana: KanaSpellings) {
    this.kana = kana;
  }

  detects(text: string) {
    return /[ァ-ヶ]/.test(text);
  }

  /**
   * English spellings a katakana loanword may stand for: "ストーリー" -> "stoory", which compares equal to "story".
   * Only guesses, so they're compared exactly and never fuzzily.
   */
  private guesses(word: string): string[] {
    // Only words that look like loanwords: a long vowel mark, small vowel kana (ドゥ, ファ, ティ)
    // or a small tsu (ロット, ベッド)
    if (!/[ーァィゥェォッ]/.test(word)) {
      return [];
    }

    const romaji = this.kana.toRomaji(word, { longVowels: true });
    if (!/^[a-z]+$/.test(romaji)) {
      return [];
    }

    const withEnglishVowels = romaji
      .replace(/aa$/, "er") // マー -> mer
      .replace(/aa/g, "ar") // マーケット -> market
      .replace(/uu/g, "oo") // ドゥー -> doo
      .replace(/ii$/, "y") // ストーリー -> story
      .replace(/ii/g, "ee");
    // Without the vowels Japanese adds between consonants, and closer to English spelling
    const withoutAddedVowels = withEnglishVowels
      .replace(/(?<=[bcdfgkmpstvz])u(?=[bcdfgkmpqrstvwxz]|$)/g, "") // スト -> st
      .replace(/(?<=[td])o(?=[bcdfgklmnpqrstvwxz]|$)/g, "") // ドラ -> dr
      .replace(/([bcdfgkmpstz])\1/g, "$1") // ロット -> rott -> rot
      .replace(/ei/g, "ai"); // レイン -> rain
    const guesses = new Set([withEnglishVowels, withoutAddedVowels]);
    return [...guesses].filter((guess) => guess !== romaji && guess.length >= 3);
  }

  /** The text with each katakana word replaced by an English guess: one variant per guess. */
  find(text: string): string[] {
    const variants = new Set<string>();
    for (const guessIndex of [0, 1]) {
      let changed = false;
      const variant = text.replace(/[ァ-ヶー]+/g, (word) => {
        const guesses = this.guesses(word);
        if (!guesses.length) {
          return word;
        }

        changed = true;
        return ` ${guesses[Math.min(guessIndex, guesses.length - 1)]} `;
      });

      if (changed) {
        variants.add(collapseSpaces(variant));
      }
    }

    return [...variants];
  }
}
