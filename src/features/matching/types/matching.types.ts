import type { Provider, Track } from "@/features/provider";
import type { PageTrack } from "@/features/sites";

/** An artist alias from the settings: names the user says belong to the same artist. */
export interface ArtistAlias {
  /** The artist as named in the library. */
  name: string;
  /** Other names it goes by on YouTube, Bandcamp, ... */
  aliases: string[];
}

/** Replaces Japanese words with their katakana reading. */
export type KanjiReader = (text: string) => string;

/** One kind of other spelling of a text: kana in romaji, the other Chinese form, ... */
export interface SpellingKind {
  /** Whether this kind has anything to add for the text. */
  detects(text: string): boolean;
  /** Other ways to write the text. May include the text itself or "": the SpellingService drops those. */
  find(text: string): string[];
}

/** The installed kanji dictionary. */
export interface DictionaryInfo {
  version: string;
  bytes: number;
  installedAt: number;
}

/** Gzipped dictionary file contents, keyed by file name. */
export type DictionaryFiles = Record<string, ArrayBuffer>;

/** What a lookup needs from the music server: only search, so tests can pass a library in memory. */
export type LibrarySearch = Pick<Provider, "search">;

/** One possible reading of a page track. */
export interface Interpretation {
  title: string;
  /** The title and its other spellings: bracketed translations, romanised, ... */
  spellings: string[];
  artists: string[];
  /** The most likely reading. */
  primary: boolean;
  /** Set when the page says it's a cover: "Song - Artist | Cover by Singer". */
  cover: CoverCredit | null;
}

export interface CoverCredit {
  /** Who sings the cover, when the page says. */
  artist: string | null;
}

export type MatchKind = "found" | "maybe" | "similar" | "weak";

export interface MatchedTrack extends Track {
  match: MatchKind;
  score: number;
  artistMatch: boolean;
  durationMatch: boolean;
}

/** The best match's kind, or "none" without any match. */
export type LookupStatus = MatchKind | "none";

export interface LookupResult {
  status: LookupStatus;
  interpretation: Interpretation;
  queries: string[];
  matches: MatchedTrack[];
}

/** How well one library track matches, before it becomes a MatchedTrack. */
export type TrackScore = Pick<MatchedTrack, "match" | "score" | "artistMatch" | "durationMatch">;

/** What one lookup works with while it searches. */
export interface LookupState {
  pageTrack: PageTrack;
  /** The readings of the page track, with the artists' aliases added. */
  interpretations: Interpretation[];
  /** Every library track that matched so far, by id. */
  matches: Map<string, MatchedTrack>;
}
