/**
 * Kanji -> kana reader built from the stored dictionary. Background only: building it takes a
 * second or two and some tens of MB of memory, so it's done once, before the first lookup.
 *
 * Uses kuromoji's dictionary classes directly: its own loader wants XMLHttpRequest, which a
 * service worker doesn't have, or Node's fs.
 */
import DynamicDictionaries from "kuromoji/src/dict/DynamicDictionaries";
import Tokenizer from "kuromoji/src/Tokenizer";
import type { DictionaryFiles, KanjiReader } from "../types/matching.types";
import { readDictionaryFiles } from "./kanji-dictionary";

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

/** Null when the dictionary isn't installed. */
export async function loadKanjiReader(): Promise<KanjiReader | null> {
  const files = await readDictionaryFiles();
  if (!files) {
    return null;
  }

  const tokenizer = await buildTokenizer(files);

  // "東京 feat. X" -> " トウキョウ  feat. X": Japanese words become their reading
  return (text: string) => {
    const words = tokenizer.tokenize(text).map((token) => {
      if (!JAPANESE.test(token.surface_form)) {
        return token.surface_form;
      }

      const hasReading = token.reading && token.reading !== "*";
      return ` ${hasReading ? token.reading : token.surface_form} `;
    });

    return words.join("");
  };
}
