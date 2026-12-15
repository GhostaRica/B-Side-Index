import type { Provider, Track } from "@/features/provider";

/** An artist alias from the settings: names the user says belong to the same artist. */
export interface ArtistAlias {
  /** The artist as named in the library. */
  name: string;
  /** Other names it goes by on YouTube, Bandcamp, ... */
  aliases: string[];
}

/** Replaces Japanese words with their katakana reading. */
export type KanjiReader = (text: string) => string;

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
  /** Other spellings of the title: bracketed translations, romanised, ... */
  alternatives: string[];
  artists: string[];
  /** The most likely reading. */
  primary: boolean;
}

export type MatchKind = "found" | "maybe" | "similar" | "weak";

export interface MatchedTrack extends Track {
  match: MatchKind;
  score: number;
  artistMatch: boolean;
  durationMatch: boolean;
}

export type LookupStatus = "found" | "maybe" | "similar" | "none";

export interface LookupResult {
  status: LookupStatus;
  interpretation: Interpretation;
  queries: string[];
  matches: MatchedTrack[];
}

/** How well one library track matches, before it becomes a MatchedTrack. */
export type TrackScore = Pick<MatchedTrack, "match" | "score" | "artistMatch" | "durationMatch">;
