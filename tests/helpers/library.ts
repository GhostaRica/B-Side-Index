/** A music library in memory and YouTube page tracks, for testing lookups without a server. */
import type { PageTrack } from "@/lib/matching/types";
import type { Provider } from "@/lib/providers";
import type { Track } from "@/lib/providers/types";

export type LibraryTrack = Omit<Track, "id">;

/**
 * A provider that searches like a simple Subsonic server: a track is found when every word of
 * the query appears in its title, artists or album, ignoring case.
 */
export function fakeProvider(tracks: LibraryTrack[]): Provider {
  const library = tracks.map((track, index) => ({ id: String(index + 1), ...track }));

  async function search(query: string, options: { limit?: number } = {}) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = library.filter((track) => {
      const text = [track.title, ...track.artists, track.album ?? ""].join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    });
    return found.slice(0, options.limit ?? 30);
  }

  // lookup only calls search
  return { search } as unknown as Provider;
}

/** A video on youtube.com: the title and channel name as the page shows them. */
export function youtubeVideo(title: string, channel: string, extra: Partial<PageTrack> = {}): PageTrack {
  return { title, artist: channel, source: "youtube", duration: 0, ...extra };
}
