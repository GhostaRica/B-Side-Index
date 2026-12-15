import type { ConfigValues } from "@/core/config";

export type TrackSource = "youtube" | "youtubeMusic" | "bandcamp";

/** What a content script reads from the page. */
export interface PageTrack {
  /** The title as the page shows it, which YouTube may have translated. */
  title: string;
  /** The uploader's own title, when the page shows a translation instead. */
  originalTitle?: string;
  /** The channel on YouTube, the artist on YouTube Music and Bandcamp. */
  artist: string;
  source: TrackSource;
  /** Seconds, 0 when unknown. */
  duration: number;
}

/** A website the badge works on: how to read its current song. */
export interface Site {
  /** Extra class on the badge, to move it clear of the site's own controls. */
  readonly badgeClass: string;
  isEnabled(config: ConfigValues): boolean;
  /** The current track, or null when nothing is playing or shown. */
  readTrack(): PageTrack | null;
}
