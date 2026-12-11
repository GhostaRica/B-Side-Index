/**
 * Talks to the music server for the content scripts and the popup (content scripts can't:
 * CORS), runs lookups and sets the toolbar icon's badge.
 */
import { browser, type Browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { clearCoverCache, getCover } from "@/lib/covers";
import { loadKanjiReader } from "@/lib/kanji/reader";
import { setArtistAliases } from "@/lib/matching/aliases";
import { lookup } from "@/lib/matching/lookup";
import { setKanjiReader } from "@/lib/matching/romanize";
import type { LookupResult, PageTrack } from "@/lib/matching/types";
import { errorMessage, type BackgroundMessage, type Failure, type Reply } from "@/lib/messages";
import { loadProvider, ProviderError, type Provider } from "@/lib/providers";
import { getMatchingSettings, matchingSettings, serverSettings } from "@/lib/settings";

const LOOKUP_CACHE_MS = 10 * 60 * 1000;

/** Same colours as --found, --maybe, ... in theme.scss. */
const TOOLBAR_BADGES: Record<string, { text: string; color: string }> = {
  found: { text: "✓", color: "#2e7d32" },
  maybe: { text: "?", color: "#a07800" },
  similar: { text: "~", color: "#6d4c41" },
  none: { text: "✗", color: "#c62828" },
  error: { text: "!", color: "#616161" },
};

const lookupCache = new Map<string, { time: number; result: LookupResult }>();
let provider: Provider | null = null;

async function getProvider() {
  provider ??= await loadProvider();
  return provider;
}

/** Loads the kanji dictionary, if installed, once before the first lookup. */
let kanjiReaderLoading: Promise<void> | null = null;

function ensureKanjiReader() {
  kanjiReaderLoading ??= loadKanjiReader()
    .then((reader) => setKanjiReader(reader))
    .catch((error: unknown) => {
      console.warn("The kanji dictionary couldn't be loaded; matching continues without it", error);
      setKanjiReader(null);
    });
  return kanjiReaderLoading;
}

/** Loads the artist aliases once, before the first lookup. */
let aliasesLoading: Promise<void> | null = null;

function ensureAliases() {
  aliasesLoading ??= getMatchingSettings().then((settings) => setArtistAliases(settings.artistAliases));
  return aliasesLoading;
}

async function cachedLookup(track: PageTrack) {
  const key = [
    track.source,
    track.title,
    track.originalTitle ?? "",
    track.artist,
    Math.round(track.duration || 0),
  ].join("|");
  const cached = lookupCache.get(key);
  if (cached && Date.now() - cached.time < LOOKUP_CACHE_MS) {
    return cached.result;
  }
  await Promise.all([ensureKanjiReader(), ensureAliases()]);
  const result = await lookup(await getProvider(), track);
  lookupCache.set(key, { time: Date.now(), result });
  return result;
}

async function setToolbarBadge(tabId: number | undefined, status: string | null) {
  if (tabId === undefined) {
    return;
  }
  const badge = status ? TOOLBAR_BADGES[status] : undefined;
  try {
    await browser.action.setBadgeText({ tabId, text: badge?.text ?? "" });
    if (badge) {
      await browser.action.setBadgeBackgroundColor({ tabId, color: badge.color });
    }
  } catch {
    // The tab was closed meanwhile
  }
}

async function handle(
  message: BackgroundMessage,
  sender: Browser.runtime.MessageSender,
): Promise<Reply<BackgroundMessage["type"]>> {
  const tabId = sender.tab?.id;
  switch (message.type) {
    case "lookup": {
      try {
        const result = await cachedLookup(message.track);
        await setToolbarBadge(tabId, result.status);
        return { ok: true, result };
      } catch (error) {
        await setToolbarBadge(tabId, "error");
        throw error;
      }
    }
    case "clearBadge": {
      await setToolbarBadge(tabId, null);
      return { ok: true };
    }
    case "cover": {
      const dataUrl = await getCover(await getProvider(), message.coverArt);
      return { ok: true, dataUrl };
    }
    case "openSettings": {
      await browser.runtime.openOptionsPage();
      return { ok: true };
    }
    case "dictionaryChanged": {
      // Load it again before the next lookup; earlier results were matched without it
      setKanjiReader(null);
      kanjiReaderLoading = null;
      lookupCache.clear();
      return { ok: true };
    }
  }
}

export default defineBackground(() => {
  // Another server or other credentials: drop the connection and everything cached
  serverSettings.watch(() => {
    provider = null;
    lookupCache.clear();
    clearCoverCache();
  });

  // Other aliases can change the answer
  matchingSettings.watch(() => {
    aliasesLoading = null;
    lookupCache.clear();
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handle(message as BackgroundMessage, sender)
      .then(sendResponse)
      .catch((error: unknown) => {
        const failure: Failure = {
          ok: false,
          error: errorMessage(error),
          unconfigured: error instanceof ProviderError && error.unconfigured,
        };
        sendResponse(failure);
      });
    return true; // replies asynchronously
  });
});
