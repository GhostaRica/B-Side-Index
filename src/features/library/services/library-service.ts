/**
 * The background's work: talks to the music server for the content scripts and the popup
 * (content scripts can't: CORS), runs lookups and sets the toolbar icon's badge.
 */
import { browser } from "wxt/browser";
import type { ConfigService } from "@/core/config";
import { backgroundMessages } from "@/core/messages";
import { Matcher, type LookupResult } from "@/features/matching";
import { CoverCache, Providers, type Provider } from "@/features/provider";
import type { PageTrack } from "@/features/sites";
import type { CachedLookup, ToolbarBadge } from "../types/library.types";

const LOOKUP_CACHE_MS = 10 * 60 * 1000;

/** Same colours as --found, --maybe, ... in theme.scss. */
const TOOLBAR_BADGES: Record<string, ToolbarBadge> = {
  found: { text: "✓", color: "#2e7d32" },
  maybe: { text: "?", color: "#a07800" },
  similar: { text: "~", color: "#6d4c41" },
  weak: { text: "…", color: "#546e7a" },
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

    backgroundMessages.onMessage("lookup", (message) => this.lookup(message.data, message.sender.tab?.id));
    backgroundMessages.onMessage("clearBadge", (message) => this.setToolbarBadge(message.sender.tab?.id, null));
    backgroundMessages.onMessage("cover", (message) => this.cover(message.data));
    backgroundMessages.onMessage("openSettings", () => browser.runtime.openOptionsPage());
    backgroundMessages.onMessage("dictionaryChanged", () => this.reloadKanjiDictionary());
  }

  /** Looks the track up and shows the result on the toolbar icon of the tab it came from. */
  private async lookup(track: PageTrack, tabId: number | undefined) {
    await this.configReady;
    try {
      const result = await this.cachedLookup(track);
      await this.setToolbarBadge(tabId, result.status);
      return result;
    } catch (error) {
      await this.setToolbarBadge(tabId, "error");
      throw error; // a ProviderError keeps its `unconfigured` on the way to the page
    }
  }

  private async cover(coverArt: string) {
    await this.configReady;
    return this.coverCache.get(this.getProvider(), coverArt);
  }

  /** Loads it again before the next lookup; earlier results were matched without it. */
  private reloadKanjiDictionary() {
    this.matcher.reloadKanjiDictionary();
    this.lookupCache.clear();
  }

  private getProvider() {
    this.provider ??= Providers.create(this.config.values);
    return this.provider;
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
