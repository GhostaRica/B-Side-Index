/** Korean: hangul to Revised Romanization (approximate). */
import { collapseSpaces } from "../services/text";
import type { LanguageSpellings } from "../types/matching.types";

// prettier-ignore
const HANGUL_INITIALS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
// prettier-ignore
const HANGUL_MEDIALS = [
  "a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i",
];

// prettier-ignore
const HANGUL_FINALS = [
  "", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t",
];

function romanizeHangulSyllable(syllable: string) {
  const index = syllable.charCodeAt(0) - 0xac00;
  const initial = HANGUL_INITIALS[Math.floor(index / 588)] ?? "";
  const medial = HANGUL_MEDIALS[Math.floor((index % 588) / 28)] ?? "";
  const final = HANGUL_FINALS[index % 28] ?? "";
  return initial + medial + final;
}

function hangulToRoman(text: string) {
  const romanized = text.replace(/[가-힣]+/g, (word) => {
    let result = "";
    for (const syllable of word) {
      result += romanizeHangulSyllable(syllable);
    }

    return ` ${result} `;
  });

  return collapseSpaces(romanized);
}

export class KoreanSpellings implements LanguageSpellings {
  detects(text: string) {
    return /[가-힣]/.test(text);
  }

  /** "봄날" -> "bomnal" */
  find(text: string) {
    return [hangulToRoman(text)];
  }
}
