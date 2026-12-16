/**
 * The on-page logic shared by the content scripts: watches the page for the current track,
 * asks the background whether it's in the library, and shows the badge.
 */
import { mount, unmount } from "svelte";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import type { ConfigService } from "@/core/config";
import { backgroundMessages, errorMessage, pageMessages, type CheckState, type PageState } from "@/core/messages";
import type { PageTrack, Site } from "@/features/sites";
import Badge from "../components/Badge.svelte";

const POLL_INTERVAL_MS = 700;
/** Polls to wait for the player to report the song's length (ads, buffering) before going without it. */
const MAX_DURATION_WAITS = 6;

const IDLE: CheckState = { track: null, status: "idle", result: null, error: null };

/** A ProviderError from the background keeps its `unconfigured` field, though it arrives as a plain Error. */
function isUnconfigured(error: unknown) {
  return error instanceof Error && "unconfigured" in error && error.unconfigured === true;
}

export class LibraryChecker {
  /** Mounts the badge and starts watching the page. Call it from a content script's main(). */
  static async run(context: ContentScriptContext, site: Site, config: ConfigService) {
    const checker = new LibraryChecker(context, site, config);
    const ui = await createShadowRootUi(context, {
      name: "b-side-index-badge",
      position: "inline",
      anchor: "body",
      isolateEvents: true,
      onMount: (container) => mount(Badge, { target: container, props: { checker } }),
      onRemove: (app) => {
        if (app) {
          void unmount(app);
        }
      },
    });

    ui.mount();
    config.applyTheme(ui.shadowHost);

    context.onInvalidated(() => checker.stop());
    checker.start();
  }

  readonly site: Site;
  readonly config: ConfigService;
  state = $state<CheckState>(IDLE);
  /** The panel with the matches is open. */
  expanded = $state(false);
  /** The page is in fullscreen: keep out of the way. */
  fullscreen = $state(false);
  /** Key of the song on the page. */
  currentKey = $state<string | null>(null);
  /** Key of the track the user closed the badge for. */
  dismissedKey = $state<string | null>(null);

  visible = $derived.by(() => {
    if (this.state.status === "idle" || this.fullscreen) {
      return false;
    }

    if (this.dismissedKey === this.currentKey) {
      return false;
    }

    return !(this.config.values["general.interface.hideWhenNotFound"] && this.state.status === "none");
  });

  private readonly context: ContentScriptContext;
  /** Seen once, waiting to be the same on the next poll. */
  private candidateKey: string | null = null;
  private durationWaits = 0;
  private lookupStarted = false;
  private stopWatchingServer: (() => void) | null = null;
  /** The popup's listeners, removed again in `stop`. */
  private removePageListeners: (() => void)[] = [];

  constructor(context: ContentScriptContext, site: Site, config: ConfigService) {
    this.context = context;
    this.site = site;
    this.config = config;
  }

  /** Starts watching the page. The intervals and page listeners stop with the context. */
  start() {
    // Another server or other credentials can change the answer
    this.stopWatchingServer = this.config.onChange("server.", () => this.recheck());

    const updateFullscreen = () => {
      this.fullscreen = !!document.fullscreenElement;
    };

    this.context.addEventListener(document, "fullscreenchange", updateFullscreen);
    updateFullscreen();

    // The popup asks the page
    this.removePageListeners = [
      pageMessages.onMessage("getState", () => this.pageState()),
      pageMessages.onMessage("recheck", () => this.recheck()),
    ];

    this.context.setInterval(() => this.poll(), POLL_INTERVAL_MS);
    this.poll();
  }

  /** Removes what the context doesn't remove by itself: the popup's listeners and the config watcher. */
  stop() {
    for (const removeListener of this.removePageListeners) {
      removeListener();
    }

    this.removePageListeners = [];
    this.stopWatchingServer?.();
  }

  isEnabled() {
    return this.site.isEnabled(this.config.values);
  }

  recheck() {
    this.currentKey = null;
    this.candidateKey = null;
    this.dismissedKey = null;
  }

  dismiss() {
    this.dismissedKey = this.currentKey;
  }

  private poll() {
    const track = this.isEnabled() ? this.site.readTrack() : null;
    if (!track) {
      if (this.currentKey) {
        this.reset();
      }

      return;
    }

    // The original title counts too: it can update a moment after the shown one
    const key = [track.title, track.originalTitle ?? "", track.artist].join("\u0000");
    if (key !== this.currentKey) {
      // Another song: stop showing the previous one's result straight away
      this.currentKey = key;
      this.candidateKey = null;
      this.lookupStarted = false;
      this.state = { track, status: "checking", result: null, error: null };
      this.expanded = false;
    }

    if (this.lookupStarted) {
      return;
    }

    // Wait until the page shows the same song on two polls in a row: on navigation, the
    // title and the video change at slightly different times
    const candidate = `${key}\u0000${track.duration}`;
    if (candidate !== this.candidateKey) {
      this.candidateKey = candidate;
      this.durationWaits = 0;
      return;
    }

    if (!track.duration) {
      this.durationWaits++;
      if (this.durationWaits < MAX_DURATION_WAITS) {
        return;
      }
    }

    this.lookupStarted = true;
    void this.check(track, key);
  }

  private reset() {
    this.currentKey = null;
    this.candidateKey = null;
    this.state = IDLE;
    backgroundMessages.sendMessage("clearBadge").catch(() => {
      // The background is gone, e.g. after the extension was reloaded: nothing to clear
    });
  }

  private async check(track: PageTrack, key: string) {
    try {
      const result = await backgroundMessages.sendMessage("lookup", track);
      if (key !== this.currentKey) {
        return; // the track changed meanwhile
      }

      this.state = { track, status: result.status, result, error: null };
    } catch (error) {
      if (key !== this.currentKey) {
        return;
      }

      const status = isUnconfigured(error) ? "unconfigured" : "error";
      this.state = { track, status, result: null, error: errorMessage(error) };
    }
  }

  /** What the popup shows: the badge's state and whether the site is turned on. */
  private pageState(): PageState {
    return { ...$state.snapshot(this.state), enabled: this.isEnabled() };
  }
}
