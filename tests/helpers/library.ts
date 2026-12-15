/** A music library in memory and YouTube page tracks, for testing lookups without a server. */
import type { PageTrack } from "@/features/sites";
import type { Track } from "@/features/provider";

export type LibraryTrack = Omit<Track, "id">;

/**
 * Searches like a simple Subsonic server: a track is found when every word of the query
 * appears in its title, artists or album, ignoring case.
 */
export function fakeProvider(tracks: LibraryTrack[]) {
  const library = tracks.map((track, index) => ({ id: String(index + 1), ...track }));

  async function search(query: string, limit: number) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = library.filter((track) => {
      const text = [track.title, ...track.artists, track.album ?? ""].join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    });

    return found.slice(0, limit);
  }

  return { search };
}

/** A video on youtube.com: the title and channel name as the page shows them. */
export function youtubeVideo(title: string, channel: string, extra: Partial<PageTrack> = {}): PageTrack {
  return { title, artist: channel, source: "youtube", duration: 0, ...extra };
}
