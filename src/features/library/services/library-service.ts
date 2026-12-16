/**
 * The background's work: talks to the music server for the content scripts and the popup
 * (content scripts can't: CORS), runs lookups and sets the toolbar icon's badge.
 */
import { browser, type Browser } from "wxt/browser";
import type { ConfigService } from "@/core/config";
import { errorMessage, type BackgroundMessage, type Failure, type Reply } from "@/core/messages";
import { loadKanjiReader, Matcher, type LookupResult } from "@/features/matching";
import { CoverCache, ProviderError, Providers, type Provider } from "@/features/provider";
import type { PageTrack } from "@/features/sites";
import type { CachedLookup, ToolbarBadge } from "../types/library.types";

const LOOKUP_CACHE_MS = 10 * 60 * 1000;

/** Same colours as --found, --maybe, ... in theme.scss. */
const TOOLBAR_BADGES: Record<string, ToolbarBadge> = {
  found: { text: "✓", color: "#2e7d32" },
  maybe: { text: "?", color: "#a07800" },
  similar: { text: "~", color: "#6d4c41" },
  none: { text: "✗", color: "#c62828" },
  error: { text: "!", color: "#616161" },
};

export class LibraryService {
  private readonly config: ConfigService;
  private readonly lookupCache = new Map<string, CachedLookup>();
  private readonly coverCache = new CoverCache();
  private readonly matcher = new Matcher();
  /** Created on first use, and again after the server config changes. */
  private provider: Provider | null = null;
  /** Resolves once the config has been read. */
  private configReady: Promise<void> = Promise.resolve();
  /** Loads the kanji dictionary, if installed, once before the first lookup. */
  private kanjiReaderLoading: Promise<void> | null = null;

  constructor(config: ConfigService) {
    this.config = config;
  }

  /** Call it straight away when the background starts: the browser wants its listeners right then. */
  start() {
    this.configReady = this.config.start().then(() => {
      this.matcher.setArtistAliases(this.config.values["matching.aliases.artists"]);
    });

    // Another server or other credentials: drop the connection and everything cached
    this.config.onChange("server.", () => {
      this.provider = null;
      this.lookupCache.clear();
      this.coverCache.clear();
    });

    // Other aliases can change the answer
    this.config.onChange("matching.", () => {
      this.matcher.setArtistAliases(this.config.values["matching.aliases.artists"]);
      this.lookupCache.clear();
    });

    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handle(message as BackgroundMessage, sender)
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
  }

  private async handle(
    message: BackgroundMessage,
    sender: Browser.runtime.MessageSender,
  ): Promise<Reply<BackgroundMessage["type"]>> {
    await this.configReady;
    const tabId = sender.tab?.id;

    switch (message.type) {
      case "lookup": {
        try {
          const result = await this.cachedLookup(message.track);
          await this.setToolbarBadge(tabId, result.status);
          return { ok: true, result };
        } catch (error) {
          await this.setToolbarBadge(tabId, "error");
          throw error;
        }
      }

      case "clearBadge": {
        await this.setToolbarBadge(tabId, null);
        return { ok: true };
      }

      case "cover": {
        const dataUrl = await this.coverCache.get(this.getProvider(), message.coverArt);
        return { ok: true, dataUrl };
      }

      case "openSettings": {
        await browser.runtime.openOptionsPage();
        return { ok: true };
      }

      case "dictionaryChanged": {
        // Load it again before the next lookup; earlier results were matched without it
        this.matcher.setKanjiReader(null);
        this.kanjiReaderLoading = null;
        this.lookupCache.clear();
        return { ok: true };
      }
    }
  }

  private getProvider() {
    this.provider ??= Providers.create(this.config.values);
    return this.provider;
  }

  private ensureKanjiReader() {
    this.kanjiReaderLoading ??= loadKanjiReader()
      .then((reader) => this.matcher.setKanjiReader(reader))
      .catch((error: unknown) => {
        console.warn("The kanji dictionary couldn't be loaded; matching continues without it", error);
        this.matcher.setKanjiReader(null);
      });
    return this.kanjiReaderLoading;
  }

  private async cachedLookup(track: PageTrack): Promise<LookupResult> {
    const key = [
      track.source,
      track.title,
      track.originalTitle ?? "",
      track.artist,
      Math.round(track.duration || 0),
    ].join("|");

    const cached = this.lookupCache.get(key);
    if (cached && Date.now() - cached.time < LOOKUP_CACHE_MS) {
      return cached.result;
    }

    await this.ensureKanjiReader();
    const result = await this.matcher.lookup(this.getProvider(), track);
    this.lookupCache.set(key, { time: Date.now(), result });
    return result;
  }

  private async setToolbarBadge(tabId: number | undefined, status: string | null) {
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
}
