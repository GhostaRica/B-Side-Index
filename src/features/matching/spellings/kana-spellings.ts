/** Japanese kana to Hepburn romaji. Anything else, kanji included, is left as it is. */
import { collapseSpaces } from "../services/text";
import type { SpellingKind } from "../types/matching.types";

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
function kanaToRomaji(input: string, { longVowels = false } = {}) {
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

export class KanaSpellings implements SpellingKind {
  detects(text: string) {
    return /[\u3040-\u30ff]/.test(text);
  }

  /** "トウキョウ" -> "toukyou"; "夜に駆ける" -> "夜 ni 駆 keru" */
  find(text: string) {
    return [kanaToRomaji(text)];
  }

  /** Also for the kanji and loanword spellings, which both end in romaji. */
  toRomaji(text: string, options: { longVowels?: boolean } = {}) {
    return kanaToRomaji(text, options);
  }
}
