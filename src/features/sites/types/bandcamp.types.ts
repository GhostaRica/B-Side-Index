/** The parts of Bandcamp's `data-tralbum` JSON we use. */
export interface Tralbum {
  item_type?: string;
  artist?: string;
  trackinfo?: (TralbumTrack | null)[];
}

export interface TralbumTrack {
  title?: string;
  artist?: string;
  duration?: number;
}

/** A song found on a Bandcamp page, before it becomes a PageTrack. */
export interface FoundTrack {
  title: string;
  artist: string;
  duration: number;
}
