/** Messages between the content scripts, the popup and the background. */
import type { LookupResult, LookupStatus } from "@/features/matching";
import type { PageTrack } from "@/features/sites";

/**
 * What the background answers. A failure arrives as a thrown error; when no music server is set
 * up yet, that error has `unconfigured: true`.
 */
export interface BackgroundProtocol {
  lookup(track: PageTrack): LookupResult;
  /** Clears the toolbar icon's badge for the sender's tab. */
  clearBadge(): void;
  /** A small album cover as a data: URL, or null when there is none. */
  cover(coverArt: string): string | null;
  openSettings(): void;
  /** The kanji dictionary was installed or removed. */
  dictionaryChanged(): void;
}

/** What the content script on a page answers: the popup asks it. */
export interface PageProtocol {
  getState(): PageState;
  recheck(): void;
}

export type CheckStatus = "idle" | "checking" | LookupStatus | "error" | "unconfigured";

/** What the badge on a page knows, also sent to the popup. */
export interface CheckState {
  track: PageTrack | null;
  status: CheckStatus;
  result: LookupResult | null;
  error: string | null;
}

export type PageState = CheckState & { enabled: boolean };
