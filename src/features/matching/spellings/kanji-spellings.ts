/**
 * Japanese kanji in romaji, through its reading: "夜に駆ける" -> "yoru ni kakeru". Only with the
 * optional kanji dictionary: `load` builds the reader from it, and without it kanji gets no
 * spelling of its own.
 *
 * Building the reader takes a second or two and some tens of MB of memory, so it's done once,
 * in the background, before the first lookup. It uses kuromoji's dictionary classes directly:
 * its own loader wants XMLHttpRequest, which a service worker doesn't have, or Node's fs.
 */
import DynamicDictionaries from "kuromoji/src/dict/DynamicDictionaries";
import Tokenizer from "kuromoji/src/Tokenizer";
import { readDictionaryFiles } from "../services/kanji-dictionary";
import type { DictionaryFiles, KanjiReader, SpellingKind } from "../types/matching.types";
import type { KanaSpellings } from "./kana-spellings";

const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u;

async function gunzip(buffer: ArrayBuffer) {
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

async function buildTokenizer(files: DictionaryFiles) {
  const unpacked: Record<string, ArrayBuffer> = {};
  await Promise.all(
    Object.entries(files).map(async ([name, gzipped]) => {
      unpacked[name] = await gunzip(gzipped);
    }),
  );

  const file = (name: string) => unpacked[`${name}.dat.gz`]!;

  const dictionaries = new DynamicDictionaries();
  dictionaries.loadTrie(new Int32Array(file("base")), new Int32Array(file("check")));
  dictionaries.loadTokenInfoDictionaries(
    new Uint8Array(file("tid")),
    new Uint8Array(file("tid_pos")),
    new Uint8Array(file("tid_map")),
  );
  dictionaries.loadConnectionCosts(new Int16Array(file("cc")));
  dictionaries.loadUnknownDictionaries(
    new Uint8Array(file("unk")),
    new Uint8Array(file("unk_pos")),
    new Uint8Array(file("unk_map")),
    new Uint8Array(file("unk_char")),
    new Uint32Array(file("unk_compat")),
    new Uint8Array(file("unk_invoke")),
  );

  return new Tokenizer(dictionaries);
}

/** "東京 feat. X" -> " トウキョウ  feat. X": Japanese words become their reading. */
function readWithTokenizer(tokenizer: Tokenizer, text: string) {
  const words = tokenizer.tokenize(text).map((token) => {
    if (!JAPANESE.test(token.surface_form)) {
      return token.surface_form;
    }

    const hasReading = token.reading && token.reading !== "*";
    return ` ${hasReading ? token.reading : token.surface_form} `;
  });

  return words.join("");
}

export class KanjiSpellings implements SpellingKind {
  private kana: KanaSpellings;
  /** Null until `load` has built it, and when the dictionary isn't installed. */
  private reader: KanjiReader | null = null;
  private loading: Promise<void> | null = null;

  constructor(kana: KanaSpellings) {
    this.kana = kana;
  }

  /** Builds the reader from the dictionary, if it's installed. Only the first call does the work. */
  load() {
    this.loading ??= this.buildReader()
      .then((reader) => this.useReader(reader))
      .catch((error: unknown) => {
        console.warn("The kanji dictionary couldn't be loaded; matching continues without it", error);
        this.useReader(null);
      });

    return this.loading;
  }

  /** Drops the reader, so the next `load` reads the dictionary again: after it's installed or removed. */
  unload() {
    this.reader = null;
    this.loading = null;
  }

  /** Sets the reader directly. `load` uses it; tests give a fake one, since they have no dictionary. */
  useReader(reader: KanjiReader | null) {
    this.reader = reader;
  }

  /** Han characters, which could also be Chinese: then the Chinese spellings are added too. */
  detects(text: string) {
    return this.reader !== null && /\p{Script=Han}/u.test(text);
  }

  find(text: string) {
    if (!this.reader) {
      return [];
    }

    let reading: string;
    try {
      reading = this.reader(text);
    } catch {
      return [];
    }

    // The reader gives katakana; words it doesn't know stay in kanji
    if (!/[぀-ヿ]/.test(reading)) {
      return [];
    }

    return [this.kana.toRomaji(reading)];
  }

  /** Null when the dictionary isn't installed. */
  private async buildReader(): Promise<KanjiReader | null> {
    const files = await readDictionaryFiles();
    if (!files) {
      return null;
    }

    const tokenizer = await buildTokenizer(files);
    return (text: string) => readWithTokenizer(tokenizer, text);
  }
}
