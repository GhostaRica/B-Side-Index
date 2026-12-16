/**
 * Other ways to write a title or a name, so a title written one way on the page still matches
 * the library writing it another way: romaji for Japanese, romanisation for Korean, simplified
 * and traditional for Chinese. Each kind only adds spellings for text it has something to add for.
 */
import { ChineseSpellings } from "../spellings/chinese-spellings";
import { HangulSpellings } from "../spellings/hangul-spellings";
import { KanaSpellings } from "../spellings/kana-spellings";
import { KanjiSpellings } from "../spellings/kanji-spellings";
import { LoanwordSpellings } from "../spellings/loanword-spellings";
import type { KanjiReader, SpellingKind } from "../types/matching.types";
import { bracketContents, NOISE_PATTERN, removeBrackets, stripNoise, VERSION_PATTERN } from "./text";

export class SpellingService {
  private kana = new KanaSpellings();
  private kanji = new KanjiSpellings(this.kana);
  private kinds: SpellingKind[] = [
    this.kana,
    this.kanji,
    new LoanwordSpellings(this.kana),
    new HangulSpellings(),
    new ChineseSpellings(),
  ];

  /** Null when the kanji dictionary isn't installed: kanji then gets no romaji. */
  setKanjiReader(reader: KanjiReader | null) {
    this.kanji.kanjiReader = reader;
  }

  /** Every other spelling, from each kind that has one for the text: "時間" -> ["jikan", "时间"]. */
  find(text: string) {
    const spellings: string[] = [];
    for (const kind of this.kinds) {
      if (!kind.detects(text)) {
        continue;
      }

      for (const spelling of kind.find(text)) {
        if (spelling && spelling !== text && !spellings.includes(spelling)) {
          spellings.push(spelling);
        }
      }
    }

    return spellings;
  }

  /**
   * The title cleaned up, the titles in its brackets and every other spelling of those:
   * "東京 (Tokyo)" -> "東京 (Tokyo)", "Tokyo", "東京", "toukyou", "东京", ...
   * Brackets holding version info, like "(Remix)", don't count as another title.
   */
  titleSpellings(title: string) {
    const cleaned = stripNoise(title);
    const titles = [cleaned];
    let hasBracketTitle = false;
    // Nested brackets count too: in "Singer [Song (English Ver.)]" the title is "Song (English Ver.)"
    for (const inner of bracketContents(cleaned)) {
      const ownWords = removeBrackets(inner);
      if (ownWords && !VERSION_PATTERN.test(ownWords) && !NOISE_PATTERN.test(ownWords)) {
        titles.push(inner);
        hasBracketTitle = true;
      }
    }

    if (hasBracketTitle) {
      titles.push(removeBrackets(cleaned));
    }

    const spellings = [...titles];
    for (const written of titles) {
      spellings.push(...this.find(written));
    }

    return [...new Set(spellings.filter(Boolean))];
  }
}
