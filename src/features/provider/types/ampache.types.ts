/** The parts of Ampache's API answers we use: https://ampache.org/api/ */

/** Ampache sends numbers either as numbers or as text. */
export type NumberLike = number | string | null | undefined;
export type Named = { name?: string } | undefined;

export interface AmpacheSong {
  id: string | number;
  title?: string;
  name?: string;
  artist?: Named;
  artists?: Named[];
  albumartist?: Named;
  album?: Named;
  year?: NumberLike;
  time?: NumberLike;
  filename?: string;
  mime?: string;
  bitrate?: NumberLike;
  art?: string;
}

export interface AmpacheResponse {
  error?: { errorCode?: string | number; code?: string | number; errorMessage?: string; message?: string };
  auth?: string;
  api?: string;
  version?: string;
  song?: AmpacheSong[];
}

/** A signed-in Ampache session. */
export interface Session {
  token: string;
  apiVersion: string;
}
