import type { Track } from "@/lib/providers/types";

export type TrackSource = "youtube" | "youtubeMusic" | "bandcamp";

/** What a content script reads from the page. */
export interface PageTrack {
  /** The title as the page shows it, which YouTube may have translated. */
  title: string;
  /** The uploader's own title, when the page shows a translation instead. */
  originalTitle?: string;
  /** The channel on YouTube, the artist on YouTube Music and Bandcamp. */
  artist: string;
  source: TrackSource;
  /** Seconds, 0 when unknown. */
  duration: number;
}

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
