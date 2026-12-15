/** Reads the current song on youtube.com and music.youtube.com. */
import type { ConfigValues } from "@/core/config";
import type { PageTrack, Site } from "../types/sites.types";

export class YouTubeSite implements Site {
  readonly badgeClass: string;

  private readonly isMusic = location.hostname === "music.youtube.com";

  /**
   * The uploader's own titles, by video id; null while being fetched. YouTube translates the title
   * on the page (and in the tab and media controls) into the browser's language; its oEmbed info
   * keeps the original.
   */
  private readonly originalTitles = new Map<string, string | null>();

  constructor() {
    this.badgeClass = this.isMusic ? "youtube-music" : "";
  }

  isEnabled(config: ConfigValues) {
    return this.isMusic ? config["general.sites.youtubeMusic"] : config["general.sites.youtube"];
  }

  readTrack(): PageTrack | null {
    if (!this.isMusic && location.pathname !== "/watch") {
      return null;
    }

    const track: { title: string; originalTitle?: string; artist: string } = this.isMusic
      ? this.readMusicTrack()
      : this.readVideoTrack();
    if (!track.title) {
      return null;
    }

    return { ...track, source: this.isMusic ? "youtubeMusic" : "youtube", duration: this.readDuration() };
  }

  /** Seconds, or 0 when unknown or while an ad plays. */
  private readDuration() {
    const player = document.querySelector<HTMLElement>(
      this.isMusic ? "#movie_player, ytmusic-player" : "#movie_player",
    );

    if (player?.classList.contains("ad-showing") || player?.classList.contains("ad-interrupting")) {
      return 0;
    }

    const video = player?.querySelector("video") ?? document.querySelector("video");
    const duration = video?.duration;
    if (!duration || !Number.isFinite(duration) || duration <= 0) {
      return 0;
    }

    return Math.round(duration);
  }

  private readMusicTrack() {
    // YouTube Music keeps clean media session metadata
    const metadata = navigator.mediaSession?.metadata;
    const title = metadata?.title || textOf("ytmusic-player-bar .title");
    const byline = textOf("ytmusic-player-bar .byline").split(" • ")[0] ?? "";
    const artist = metadata?.artist || byline;
    return { title, artist };
  }

  private readVideoTrack() {
    // On youtube.com the page itself is the most reliable for the current video
    const originalTitle = this.readOriginalTitle();
    const pageTitle = document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/, "");
    const title = textOf("ytd-watch-metadata h1 yt-formatted-string") || textOf("h1.ytd-watch-metadata") || pageTitle;
    const artist =
      textOf("ytd-watch-metadata #channel-name a") ||
      textOf("#owner #channel-name a") ||
      navigator.mediaSession?.metadata?.artist ||
      "";

    if (originalTitle && originalTitle !== title) {
      return { title, originalTitle, artist };
    }

    return { title, artist };
  }

  /** Empty until the oEmbed info has arrived; the checker looks again once it has. */
  private readOriginalTitle() {
    const videoId = new URLSearchParams(location.search).get("v");
    if (!videoId) {
      return "";
    }

    if (!this.originalTitles.has(videoId)) {
      this.fetchOriginalTitle(videoId);
    }

    return this.originalTitles.get(videoId) ?? "";
  }

  private fetchOriginalTitle(videoId: string) {
    this.originalTitles.set(videoId, null);

    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `/oembed?format=json&url=${encodeURIComponent(videoUrl)}`;

    fetch(oembedUrl, { credentials: "omit" })
      .then((response) => (response.ok ? response.json() : null))
      .then((info: { title?: string } | null) => {
        if (info?.title) {
          this.originalTitles.set(videoId, info.title);
        }
      })
      .catch(() => {
        // Without it, matching uses the title on the page
      });
  }
}

function textOf(selector: string) {
  return document.querySelector(selector)?.textContent?.trim() || "";
}
