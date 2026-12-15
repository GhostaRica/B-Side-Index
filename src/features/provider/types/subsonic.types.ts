/** The parts of the Subsonic API's answers we use: https://www.subsonic.org/pages/api.jsp */

export interface SubsonicSong {
  id: string | number;
  title?: string;
  artist?: string;
  displayArtist?: string;
  artists?: { name: string }[];
  albumArtist?: string;
  albumArtists?: { name: string }[];
  album?: string;
  year?: number;
  duration?: number;
  suffix?: string;
  bitRate?: number;
  path?: string;
  coverArt?: string;
}

export interface SubsonicResponse {
  status: "ok" | "failed";
  version?: string;
  type?: string;
  serverVersion?: string;
  error?: { code?: number; message?: string };
  searchResult3?: { song?: SubsonicSong[] };
}

export interface SubsonicEnvelope {
  "subsonic-response"?: SubsonicResponse;
}
