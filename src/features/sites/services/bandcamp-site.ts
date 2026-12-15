/**
 * Reads the current song on Bandcamp, from the best source available:
 *   1. the media session, set by Bandcamp's player once something plays (also on bandcamp.com)
 *   2. the page's `data-tralbum` JSON on track and album pages
 *   3. the track or album page itself
 * Artist sites on their own domain aren't covered: that would need access to every site.
 */
import type { ConfigValues } from "@/core/config";
import type { FoundTrack, Tralbum, TralbumTrack } from "../types/bandcamp.types";
import type { PageTrack, Site } from "../types/sites.types";

export class BandcampSite implements Site {
  readonly badgeClass = "bandcamp";

  /** Read once: the page doesn't change without a reload. Undefined until then. */
  private tralbum: Tralbum | null | undefined;

  isEnabled(config: ConfigValues) {
    return config["general.sites.bandcamp"];
  }

  readTrack(): PageTrack | null {
    const found = this.fromMediaSession() ?? this.fromPage();
    if (!found) {
      return null;
    }

    return { ...found, source: "bandcamp" };
  }

  private fromMediaSession(): FoundTrack | null {
    const metadata = navigator.mediaSession?.metadata;
    if (!metadata?.title) {
      return null;
    }

    const audio = document.querySelector("audio");
    const audioDuration = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
    const duration = this.findTralbumTrack(metadata.title)?.duration || audioDuration;
    return {
      title: metadata.title,
      artist: metadata.artist || this.pageArtist(),
      duration: Math.round(duration || 0),
    };
  }

  /** The song on a track page, or the player's current song on an album page. */
  private fromPage(): FoundTrack | null {
    const data = this.readTralbum();
    const isTrackPage = data?.item_type === "track";
    const playerTitle = textOf(".inline_player .title_link .title") || textOf(".inline_player .title");
    const tracks = (data?.trackinfo ?? []).filter((track): track is TralbumTrack => !!track?.title);

    let track: TralbumTrack | undefined;
    if (isTrackPage) {
      track = tracks[0];
    } else {
      track = (playerTitle && this.findTralbumTrack(playerTitle)) || tracks[0];
    }

    const title = track?.title || playerTitle || (isTrackPage ? textOf("#name-section .trackTitle") : "");
    if (!title) {
      return null;
    }

    const duration = Math.round(track?.duration || 0) || parseClock(textOf(".inline_player .time_total"));
    return { title, artist: track?.artist || this.pageArtist(), duration };
  }

  private readTralbum(): Tralbum | null {
    if (this.tralbum === undefined) {
      const json = document.querySelector("script[data-tralbum]")?.getAttribute("data-tralbum");
      try {
        this.tralbum = JSON.parse(json || "null");
      } catch {
        this.tralbum = null;
      }
    }

    return this.tralbum ?? null;
  }

  private findTralbumTrack(title: string) {
    const tracks = this.readTralbum()?.trackinfo ?? [];
    return tracks.find((track) => !!track?.title && sameTitle(track.title, title)) ?? undefined;
  }

  /** The release's artist as shown on the page ("by <Artist>"). */
  private pageArtist() {
    return (
      this.readTralbum()?.artist ||
      textOf("#name-section h3 span:last-of-type a") ||
      textOf("#band-name-location .title") ||
      ""
    );
  }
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
