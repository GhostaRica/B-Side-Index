/**
 * The on-page logic shared by the content scripts: watches the page for the current track,
 * asks the background whether it's in the library, and shows the badge.
 */
import { mount, unmount } from "svelte";
import { browser } from "wxt/browser";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import type { ConfigService } from "@/core/config";
import { sendToBackground, type CheckState, type ContentMessage, type PageState } from "@/core/messages";
import type { PageTrack, Site } from "@/features/sites";
import Badge from "../components/Badge.svelte";

const POLL_INTERVAL_MS = 700;
/** Polls to wait for the player to report the song's length (ads, buffering) before going without it. */
const MAX_DURATION_WAITS = 6;

const IDLE: CheckState = { track: null, status: "idle", result: null, error: null };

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

    browser.runtime.onMessage.addListener(this.handleMessage);

    this.context.setInterval(() => this.poll(), POLL_INTERVAL_MS);
    this.poll();
  }

  /** Answers the popup. An arrow function, so `this` stays the checker and it can be removed again. */
  private readonly handleMessage = (
    message: ContentMessage,
    _sender: unknown,
    sendResponse: (reply: unknown) => void,
  ) => {
    if (message.type === "getState") {
      const state: PageState = { ...$state.snapshot(this.state), enabled: this.isEnabled() };
      sendResponse(state);
    }

    if (message.type === "recheck") {
      this.recheck();
      sendResponse({ ok: true });
    }
  };

  /** Removes what the context doesn't remove by itself: the message listener and the config watcher. */
  stop() {
    browser.runtime.onMessage.removeListener(this.handleMessage);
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
    void sendToBackground({ type: "clearBadge" });
  }

  private async check(track: PageTrack, key: string) {
    const reply = await sendToBackground({ type: "lookup", track });
    if (key !== this.currentKey) {
      return; // the track changed meanwhile
    }

    if (reply.ok) {
      this.state = { track, status: reply.result.status, result: reply.result, error: null };
    } else {
      const status = reply.unconfigured ? "unconfigured" : "error";
      this.state = { track, status, result: null, error: reply.error };
    }
  }
}
