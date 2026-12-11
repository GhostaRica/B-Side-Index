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

  function readVideoTrack() {
    // On youtube.com the page itself is the most reliable for the current video
    const pageTitle = document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/, "");
    const title = textOf("ytd-watch-metadata h1 yt-formatted-string") || textOf("h1.ytd-watch-metadata") || pageTitle;
    const artist =
      textOf("ytd-watch-metadata #channel-name a") ||
      textOf("#owner #channel-name a") ||
      navigator.mediaSession?.metadata?.artist ||
      "";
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
      const { title, artist } = isMusic ? readMusicTrack() : readVideoTrack();
      if (!title) {
        return null;
      }
      return { title, artist, source: isMusic ? "youtubeMusic" : "youtube", duration: readDuration() };
    },
  };
}
