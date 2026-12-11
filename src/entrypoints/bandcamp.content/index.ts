/**
 * Reads the current song on Bandcamp, from the best source available:
 *   1. the media session, set by Bandcamp's player once something plays (also on bandcamp.com)
 *   2. the page's `data-tralbum` JSON on track and album pages
 *   3. the track or album page itself
 * Artist sites on their own domain aren't covered: that would need access to every site.
 */
import { defineContentScript } from "wxt/utils/define-content-script";
import { runChecker, type Site } from "@/lib/badge/checker.svelte";
import "@/styles/theme.scss";

export default defineContentScript({
  matches: ["*://*.bandcamp.com/*"],
  cssInjectionMode: "ui",
  async main(context) {
    await runChecker(context, bandcampSite());
  },
});

/** The parts of Bandcamp's `data-tralbum` JSON we use. */
interface Tralbum {
  item_type?: string;
  artist?: string;
  trackinfo?: (TralbumTrack | null)[];
}

interface TralbumTrack {
  title?: string;
  artist?: string;
  duration?: number;
}

interface FoundTrack {
  title: string;
  artist: string;
  duration: number;
}

function textOf(selector: string) {
  return document.querySelector(selector)?.textContent?.trim() || "";
}

/** "03:45" or "1:02:03" in seconds, 0 when it can't be read. */
function parseClock(text: string) {
  if (!/^\d+(:\d{1,2})+$/.test(text)) {
    return 0;
  }
  let seconds = 0;
  for (const part of text.split(":")) {
    seconds = seconds * 60 + Number(part);
  }
  return seconds;
}

function sameTitle(first: string, second: string) {
  return first.trim().toLowerCase() === second.trim().toLowerCase();
}

function bandcampSite(): Site {
  // Read once: the page doesn't change without a reload
  let tralbum: Tralbum | null | undefined;

  function readTralbum(): Tralbum | null {
    if (tralbum === undefined) {
      const json = document.querySelector("script[data-tralbum]")?.getAttribute("data-tralbum");
      try {
        tralbum = JSON.parse(json || "null");
      } catch {
        tralbum = null;
      }
    }
    return tralbum ?? null;
  }

  function findTralbumTrack(title: string) {
    const tracks = readTralbum()?.trackinfo ?? [];
    return tracks.find((track) => !!track?.title && sameTitle(track.title, title)) ?? undefined;
  }

  /** The release's artist as shown on the page ("by <Artist>"). */
  function pageArtist() {
    return (
      readTralbum()?.artist ||
      textOf("#name-section h3 span:last-of-type a") ||
      textOf("#band-name-location .title") ||
      ""
    );
  }

  function fromMediaSession(): FoundTrack | null {
    const metadata = navigator.mediaSession?.metadata;
    if (!metadata?.title) {
      return null;
    }
    const audio = document.querySelector("audio");
    const audioDuration = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
    const duration = findTralbumTrack(metadata.title)?.duration || audioDuration;
    return { title: metadata.title, artist: metadata.artist || pageArtist(), duration: Math.round(duration || 0) };
  }

  /** The song on a track page, or the player's current song on an album page. */
  function fromPage(): FoundTrack | null {
    const data = readTralbum();
    const isTrackPage = data?.item_type === "track";
    const playerTitle = textOf(".inline_player .title_link .title") || textOf(".inline_player .title");
    const tracks = (data?.trackinfo ?? []).filter((track): track is TralbumTrack => !!track?.title);

    let track: TralbumTrack | undefined;
    if (isTrackPage) {
      track = tracks[0];
    } else {
      track = (playerTitle && findTralbumTrack(playerTitle)) || tracks[0];
    }

    const title = track?.title || playerTitle || (isTrackPage ? textOf("#name-section .trackTitle") : "");
    if (!title) {
      return null;
    }
    const duration = Math.round(track?.duration || 0) || parseClock(textOf(".inline_player .time_total"));
    return { title, artist: track?.artist || pageArtist(), duration };
  }

  return {
    badgeClass: "bandcamp",
    isEnabled(settings) {
      return settings.showOnBandcamp;
    },
    readTrack() {
      const found = fromMediaSession() ?? fromPage();
      if (!found) {
        return null;
      }
      return { ...found, source: "bandcamp" };
    },
  };
}
