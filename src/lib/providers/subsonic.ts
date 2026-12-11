// https://www.subsonic.org/pages/api.jsp · https://opensubsonic.netlify.app
import { isOn, passwordField, usernameField } from "./helpers/config";
import { md5, randomHex, utf8Hex } from "./helpers/hash";
import { addParams, cleanBaseUrl, fetchJson, type QueryParams } from "./helpers/http";
import { defineProvider, ProviderError, type ProviderClient, type ProviderConfig, type Track } from "./types";

const CLIENT_NAME = "B-Side Index";
const API_VERSION = "1.16.1";

/** Wrong username or password, token auth not supported. */
const AUTH_ERROR_CODES = [40, 41];

type SubsonicConfig = ProviderConfig<"serverUrl" | "username" | "password" | "legacyAuth">;

interface SubsonicSong {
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

interface SubsonicResponse {
  status: "ok" | "failed";
  version?: string;
  type?: string;
  serverVersion?: string;
  error?: { code?: number; message?: string };
  searchResult3?: { song?: SubsonicSong[] };
}

interface SubsonicEnvelope {
  "subsonic-response"?: SubsonicResponse;
}

function toTrack(song: SubsonicSong): Track {
  const artistNames = [
    song.artist,
    song.displayArtist,
    ...(song.artists ?? []).map((artist) => artist.name),
    song.albumArtist,
    ...(song.albumArtists ?? []).map((artist) => artist.name),
  ].filter((name): name is string => !!name);
  return {
    id: String(song.id),
    title: song.title ?? "",
    artists: [...new Set(artistNames)],
    album: song.album,
    year: song.year,
    duration: song.duration,
    format: song.suffix,
    bitRate: song.bitRate,
    path: song.path,
    coverArt: song.coverArt,
  };
}

function createClient(config: SubsonicConfig): ProviderClient {
  // Accept ".../subsonic", ".../subsonic/rest", ".../rest/ping.view", ...
  const base = cleanBaseUrl(config.serverUrl).replace(/\/rest(\/.*)?$/, "");

  function url(endpoint: string, params: QueryParams = {}) {
    // The API's parameter names: u user, v version, c client, f format, p password, t token, s salt
    const query = new URLSearchParams({ u: config.username, v: API_VERSION, c: CLIENT_NAME, f: "json" });
    if (isOn(config.legacyAuth)) {
      query.set("p", `enc:${utf8Hex(config.password)}`);
    } else {
      const salt = randomHex(8);
      query.set("t", md5(config.password + salt));
      query.set("s", salt);
    }
    addParams(query, params);
    return `${base}/rest/${endpoint}.view?${query}`;
  }

  async function call(endpoint: string, params: QueryParams = {}) {
    const envelope = await fetchJson<SubsonicEnvelope | null>(url(endpoint, params));
    const response = envelope?.["subsonic-response"];
    if (!response) {
      throw new ProviderError("Not a Subsonic response – check the URL.");
    }
    if (response.status !== "ok") {
      const code = response.error?.code;
      const message = response.error?.message || "Unknown Subsonic error";
      let hint: string | undefined;
      if (code !== undefined && AUTH_ERROR_CODES.includes(code) && !isOn(config.legacyAuth)) {
        hint = "Some servers, like Nextcloud Music, need “Use legacy authentication” turned on.";
      }
      throw new ProviderError(message, { code, hint });
    }
    return response;
  }

  return {
    async testConnection() {
      const response = await call("ping");
      let description = `Subsonic API ${response.version ?? "?"}`;
      const server = [response.type, response.serverVersion].filter(Boolean).join(" ");
      if (server) {
        description += `, ${server}`;
      }
      return { description };
    },

    async search(query, { limit }) {
      const response = await call("search3", { query, songCount: limit, artistCount: 0, albumCount: 0 });
      const songs = response.searchResult3?.song ?? [];
      return songs.map(toTrack);
    },

    coverArtUrl(coverArt, size) {
      return url("getCoverArt", { id: coverArt, size });
    },
  };
}

export const subsonic = defineProvider({
  id: "subsonic",
  name: "Subsonic",
  description: "Navidrome, Nextcloud Music, Airsonic, Gonic and other (Open)Subsonic servers.",
  serverUrl: {
    help:
      "Navidrome, Airsonic, Gonic: the server's address. Nextcloud Music: Music app → Settings → " +
      "“Ampache and Subsonic”, usually https://<cloud>/index.php/apps/music/subsonic.",
  },
  fields: [
    usernameField(),
    passwordField(),
    {
      key: "legacyAuth",
      label: "Use legacy authentication",
      type: "toggle",
      help: "Sends the password itself instead of a salted token.",
    },
  ],
  create: createClient,
});
