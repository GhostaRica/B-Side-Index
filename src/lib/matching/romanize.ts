/**
 * Kana to Hepburn romaji, hangul to Revised Romanization (approximate). Kanji is left as it is,
 * unless the optional dictionary is installed: then the background sets a kanji reader.
 */
import { collapseSpaces } from "./normalize";

/** Replaces Japanese words with their katakana reading. */
export type KanjiReader = (text: string) => string;

let kanjiReader: KanjiReader | null = null;

export function setKanjiReader(reader: KanjiReader | null) {
  kanjiReader = reader;
}

const KANA: Record<string, string> = Object.fromEntries(
  (
    "あa いi うu えe おo かka きki くku けke こko がga ぎgi ぐgu げge ごgo さsa しshi すsu せse そso " +
    "ざza じji ずzu ぜze ぞzo たta ちchi つtsu てte とto だda ぢji づzu でde どdo なna にni ぬnu ねne のno " +
    "はha ひhi ふfu へhe ほho ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo まma みmi むmu めme もmo " +
    "やya ゆyu よyo らra りri るru れre ろro わwa ゐwi ゑwe をwo んn ゔvu"
  )
    .split(" ")
    .map((pair) => [pair[0], pair.slice(1)]),
);
const SMALL_Y: Record<string, string> = { ゃ: "a", ゅ: "u", ょ: "o" };
const SMALL_VOWELS: Record<string, string> = { ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o", ゎ: "a" };

/** ウォ wo, ファ fa, ティ ti, シェ she, ヴァ va, ツァ tsa */
function withSmallVowel(previous: string, vowel: string) {
  if (previous === "u") {
    return `w${vowel}`;
  }
  if (/^(fu|vu|tsu)$/.test(previous)) {
    return previous.slice(0, -1) + vowel;
  }
  return previous.replace(/[aeiou]$/, "") + vowel;
}

/** `longVowels`: write ー as a repeated vowel ("マー" -> "maa") instead of dropping it. */
export function kanaToRomaji(input: string, { longVowels = false } = {}) {
  const hiragana = input.replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
  let output = "";
  let previous = ""; // romaji of the previous kana
  let doubleNextConsonant = false; // after a small っ
  let afterOtherCharacter = false; // previous character wasn't kana or a space

  function append(romaji: string) {
    let syllable = romaji;
    if (afterOtherCharacter) {
      output += " "; // word boundary, e.g. between kanji and kana
    }
    afterOtherCharacter = false;
    if (doubleNextConsonant && /^[a-z]/.test(syllable) && !/^[aeiou]/.test(syllable)) {
      const doubled = syllable.startsWith("ch") ? "t" : syllable[0];
      syllable = doubled + syllable;
    }
    doubleNextConsonant = false;
    output += syllable;
    previous = syllable;
  }

  function replacePrevious(syllable: string) {
    output = output.slice(0, -previous.length) + syllable;
    previous = syllable;
  }

  for (const char of hiragana) {
    if (char === "っ") {
      doubleNextConsonant = true;
      continue;
    }

    if (char === "ー") {
      const vowel = previous.match(/[aeiou]$/)?.[0];
      if (longVowels && vowel) {
        output += vowel;
        previous = vowel;
      }
      continue;
    }

    // きゃ kya, しゃ sha, ちゃ cha, じゃ ja
    const smallY = SMALL_Y[char];
    if (smallY && previous.endsWith("i")) {
      const base = previous.slice(0, -1);
      if (/(sh|ch|j)$/.test(base)) {
        replacePrevious(base + smallY);
      } else {
        replacePrevious(`${base}y${smallY}`);
      }
      continue;
    }

    const smallVowel = SMALL_VOWELS[char];
    if (smallVowel && previous) {
      replacePrevious(withSmallVowel(previous, smallVowel));
      continue;
    }

    const romaji = KANA[char] ?? smallVowel ?? smallY;
    if (romaji) {
      append(romaji);
      continue;
    }

    // Not kana: keep it as it is
    doubleNextConsonant = false;
    const isSpace = /\s/.test(char);
    if (previous && !isSpace) {
      output += " ";
    }
    output += char;
    previous = "";
    afterOtherCharacter = !isSpace;
  }
  return collapseSpaces(output);
}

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

export function hangulToRoman(text: string) {
  const romanized = text.replace(/[가-힣]+/g, (word) => {
    let result = "";
    for (const syllable of word) {
      result += romanizeHangulSyllable(syllable);
    }
    return ` ${result} `;
  });
  return collapseSpaces(romanized);
}

/**
 * English spellings a katakana loanword may stand for: "ストーリー" -> "stoory", which compares equal to "story".
 * Only guesses, so they're compared exactly and never fuzzily.
 */
function loanwordGuesses(word: string): string[] {
  // Only words that look like loanwords: a long vowel mark or small vowel kana (ドゥ, ファ, ティ)
  if (!/[ーァィゥェォ]/.test(word)) {
    return [];
  }
  const romaji = kanaToRomaji(word, { longVowels: true });
  if (!/^[a-z]+$/.test(romaji)) {
    return [];
  }
  const withEnglishVowels = romaji
    .replace(/aa$/, "er") // マー -> mer
    .replace(/aa/g, "ar") // マーケット -> market
    .replace(/uu/g, "oo") // ドゥー -> doo
    .replace(/ii$/, "y") // ストーリー -> story
    .replace(/ii/g, "ee");
  // Without the vowels Japanese adds between consonants
  const withoutAddedVowels = withEnglishVowels
    .replace(/(?<=[bcdfgkmpstvz])u(?=[bcdfgkmpqrstvwxz]|$)/g, "") // スト -> st
    .replace(/(?<=[td])o(?=[bcdfgklmnpqrstvwxz]|$)/g, ""); // ドラ -> dr
  const guesses = new Set([withEnglishVowels, withoutAddedVowels]);
  return [...guesses].filter((guess) => guess !== romaji && guess.length >= 3);
}

/** The text with each katakana word replaced by an English guess: one variant per guess. */
export function loanwordVariants(text: string): string[] {
  if (!text || !/[ァ-ヶ]/.test(text)) {
    return [];
  }
  const variants = new Set<string>();
  for (const guessIndex of [0, 1]) {
    let changed = false;
    const variant = text.replace(/[ァ-ヶー]+/g, (word) => {
      const guesses = loanwordGuesses(word);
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

/** A romanised copy of the text, or "" when there's no kana or hangul in it. */
export function romanize(text: string | undefined) {
  if (!text) {
    return "";
  }
  let readable = text;
  if (kanjiReader && /\p{Script=Han}/u.test(text)) {
    try {
      readable = kanjiReader(text);
    } catch {
      // Fall back to romanising only the kana
    }
  }
  if (!/[぀-ヿ가-힣]/.test(readable)) {
    return "";
  }
  return hangulToRoman(kanaToRomaji(readable));
}
