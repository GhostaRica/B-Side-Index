/**
 * Chinese: the simplified and the traditional form of a title. Converts character by character,
 * which is enough for matching: both titles are compared in simplified form.
 */
import type { LanguageSpellings } from "../types/matching.types";
import { SIMPLIFIED_TO_TRADITIONAL, TRADITIONAL_TO_SIMPLIFIED } from "./chinese-characters";

/** "萬万與与" -> 萬 → 万, 與 → 与 */
function readPairs(pairs: string) {
  // Array.from, not split: some characters take two UTF-16 units
  const characters = Array.from(pairs);
  const map = new Map<string, string>();
  for (let index = 0; index + 1 < characters.length; index += 2) {
    map.set(characters[index]!, characters[index + 1]!);
  }

  return map;
}

function convert(text: string, map: Map<string, string>) {
  let converted = "";
  for (const character of text) {
    converted += map.get(character) ?? character;
  }

  return converted;
}

export class ChineseSpellings implements LanguageSpellings {
  private toSimplified = readPairs(TRADITIONAL_TO_SIMPLIFIED);
  private toTraditional = readPairs(SIMPLIFIED_TO_TRADITIONAL);

  /** Han characters, which could also be Japanese kanji: then both languages add their spellings. */
  detects(text: string) {
    return /\p{Script=Han}/u.test(text);
  }

  /** "午夜鐘敲十三下" -> "午夜钟敲十三下"; "时间" -> "時間" */
  find(text: string) {
    return [convert(text, this.toSimplified), convert(text, this.toTraditional)];
  }
}
