/** Messages between the content scripts, the popup and the background. */
import { browser } from "wxt/browser";
import type { LookupResult, LookupStatus, PageTrack } from "./matching/types";

/** Requests the background handles, with what their `{ ok: true }` reply carries. */
interface BackgroundRequests {
  lookup: { request: { track: PageTrack }; reply: { result: LookupResult } };
  /** Clears the toolbar icon's badge for the sender's tab. */
  clearBadge: { request: object; reply: object };
  /** A small album cover as a data: URL. */
  cover: { request: { coverArt: string }; reply: { dataUrl: string | null } };
  openSettings: { request: object; reply: object };
  /** The kanji dictionary was installed or removed. */
  dictionaryChanged: { request: object; reply: object };
}

export type BackgroundRequestType = keyof BackgroundRequests;

export type BackgroundMessage<Type extends BackgroundRequestType = BackgroundRequestType> = {
  [Key in Type]: { type: Key } & BackgroundRequests[Key]["request"];
}[Type];

export interface Failure {
  ok: false;
  error: string;
  /** No music server set up yet. */
  unconfigured?: boolean;
}

export type Reply<Type extends BackgroundRequestType> = ({ ok: true } & BackgroundRequests[Type]["reply"]) | Failure;

export function errorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export async function sendToBackground<Type extends BackgroundRequestType>(
  message: BackgroundMessage<Type>,
): Promise<Reply<Type>> {
  try {
    return (await browser.runtime.sendMessage(message)) as Reply<Type>;
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export type CheckStatus = "idle" | "checking" | LookupStatus | "error" | "unconfigured";

/** What the badge on a page knows, also sent to the popup. */
export interface CheckState {
  track: PageTrack | null;
  status: CheckStatus;
  result: LookupResult | null;
  error: string | null;
}

/** Requests a content script handles. */
export type ContentMessage = { type: "getState" } | { type: "recheck" };

export type PageState = CheckState & { enabled: boolean };
