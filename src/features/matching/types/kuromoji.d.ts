/** kuromoji ships no types. Only the parts kanji-spellings.ts uses. */
declare module "kuromoji/src/dict/DynamicDictionaries" {
  export default class DynamicDictionaries {
    loadTrie(base: Int32Array, check: Int32Array): this;
    loadTokenInfoDictionaries(tid: Uint8Array, pos: Uint8Array, map: Uint8Array): this;
    loadConnectionCosts(cc: Int16Array): this;
    loadUnknownDictionaries(
      unk: Uint8Array,
      pos: Uint8Array,
      map: Uint8Array,
      char: Uint8Array,
      compat: Uint32Array,
      invoke: Uint8Array,
    ): this;
  }
}

declare module "kuromoji/src/Tokenizer" {
  import type DynamicDictionaries from "kuromoji/src/dict/DynamicDictionaries";
  export interface Token {
    surface_form: string;
    reading?: string;
  }
  export default class Tokenizer {
    constructor(dic: DynamicDictionaries);
    tokenize(text: string): Token[];
  }
}
