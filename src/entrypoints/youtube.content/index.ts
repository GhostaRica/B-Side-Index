/** Reads the current song on youtube.com and music.youtube.com. */
import { defineContentScript } from "wxt/utils/define-content-script";
import { runChecker, type Site } from "@/lib/badge/checker.svelte";
import "@/styles/theme.scss";

export default defineContentScript({
  matches: ["*://www.youtube.com/*", "*://music.youtube.com/*"],
  cssInjectionMode: "ui",
  async main(context) {
    await runChecker(context, youtubeSite());
  },
});

function textOf(selector: string) {
  return document.querySelector(selector)?.textContent?.trim() || "";
}

function youtubeSite(): Site {
  const isMusic = location.hostname === "music.youtube.com";

  /** Seconds, or 0 when unknown or while an ad plays. */
  function readDuration() {
    const player = document.querySelector<HTMLElement>(isMusic ? "#movie_player, ytmusic-player" : "#movie_player");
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

  function readMusicTrack() {
    // YouTube Music keeps clean media session metadata
    const metadata = navigator.mediaSession?.metadata;
    const title = metadata?.title || textOf("ytmusic-player-bar .title");
    const byline = textOf("ytmusic-player-bar .byline").split(" • ")[0] ?? "";
    const artist = metadata?.artist || byline;
    return { title, artist };
  }

  /**
   * The uploader's own titles, by video id. YouTube translates the title on the page (and in the
   * tab and media controls) into the browser's language; its oEmbed info keeps the original.
   */
  const originalTitles = new Map<string, string | null>();

  function fetchOriginalTitle(videoId: string) {
    originalTitles.set(videoId, null);
    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `/oembed?format=json&url=${encodeURIComponent(videoUrl)}`;
    fetch(oembedUrl, { credentials: "omit" })
      .then((response) => (response.ok ? response.json() : null))
      .then((info: { title?: string } | null) => {
        if (info?.title) {
          originalTitles.set(videoId, info.title);
        }
      })
      .catch(() => {
        // Without it, matching uses the title on the page
      });
  }

  /** Empty until the oEmbed info has arrived; the checker looks again once it has. */
  function readOriginalTitle() {
    const videoId = new URLSearchParams(location.search).get("v");
    if (!videoId) {
      return "";
    }
    if (!originalTitles.has(videoId)) {
      fetchOriginalTitle(videoId);
    }
    return originalTitles.get(videoId) ?? "";
  }

  function readVideoTrack() {
    // On youtube.com the page itself is the most reliable for the current video
    const originalTitle = readOriginalTitle();
    const pageTitle = document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/, "");
    const title =
      textOf("ytd-watch-metadata h1 yt-formatted-string") || textOf("h1.ytd-watch-metadata") || pageTitle;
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

  return {
    badgeClass: isMusic ? "youtube-music" : "",
    isEnabled(settings) {
      return isMusic ? settings.showOnYouTubeMusic : settings.showOnYouTube;
    },
    readTrack() {
      if (!isMusic && location.pathname !== "/watch") {
        return null;
      }
      const track: { title: string; originalTitle?: string; artist: string } = isMusic
        ? readMusicTrack()
        : readVideoTrack();
      if (!track.title) {
        return null;
      }
      return { ...track, source: isMusic ? "youtubeMusic" : "youtube", duration: readDuration() };
    },
  };
}
