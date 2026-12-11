// https://ampache.org/api/
import { passwordField, usernameField } from "./helpers/config";
import { sha256Hex } from "./helpers/hash";
import { addParams, cleanBaseUrl, fetchJson, type QueryParams } from "./helpers/http";
import { defineProvider, ProviderError, type ProviderClient, type ProviderConfig, type Track } from "./types";

const API_VERSION = "6.0.0";

/** Expired or invalid session. */
const SESSION_ERROR_CODES = new Set(["4701", "401"]);

const AUTH_MODE = {
  password: "password",
  apiKey: "apikey",
} as const;

type AmpacheConfig = ProviderConfig<"serverUrl" | "authMode" | "username" | "password" | "apiKey">;

/** Ampache sends numbers either as numbers or as text. */
type NumberLike = number | string | null | undefined;
type Named = { name?: string } | undefined;

interface AmpacheSong {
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

interface AmpacheResponse {
  error?: { errorCode?: string | number; code?: string | number; errorMessage?: string; message?: string };
  auth?: string;
  api?: string;
  version?: string;
  song?: AmpacheSong[];
}

/** Error field names differ between API versions. */
function errorOf(response: AmpacheResponse) {
  const error = response.error;
  if (!error) {
    return null;
  }
  return {
    code: String(error.errorCode ?? error.code ?? ""),
    message: error.errorMessage ?? error.message ?? "Unknown Ampache error",
  };
}

function toNumber(value: NumberLike) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return Number(value);
}

/** Newer versions report bits per second, older ones kbps. */
function toKbps(bitrate: number | undefined) {
  if (!bitrate) {
    return undefined;
  }
  if (bitrate > 10000) {
    return Math.round(bitrate / 1000);
  }
  return Math.round(bitrate);
}

function formatOf(song: AmpacheSong) {
  if (song.filename) {
    return song.filename.split(".").pop();
  }
  return song.mime?.split("/").pop();
}

function toTrack(song: AmpacheSong): Track {
  const artistNames = [
    song.artist?.name,
    ...(song.artists ?? []).map((artist) => artist?.name),
    song.albumartist?.name,
  ].filter((name): name is string => !!name);
  return {
    id: String(song.id),
    title: song.title ?? song.name ?? "",
    artists: [...new Set(artistNames)],
    album: song.album?.name,
    year: toNumber(song.year) || undefined,
    duration: toNumber(song.time),
    format: formatOf(song),
    bitRate: toKbps(toNumber(song.bitrate)),
    path: song.filename,
    // A ready-to-use image URL, with a session token in it
    coverArt: song.art || undefined,
  };
}

interface Session {
  token: string;
  apiVersion: string;
}

function createClient(config: AmpacheConfig): ProviderClient {
  // Accept ".../ampache", ".../server/json.server.php", ...
  const base = cleanBaseUrl(config.serverUrl).replace(/\/server(\/.*)?$/, "");
  const endpoint = `${base}/server/json.server.php`;
  let session: Session | null = null;

  async function credentials(): Promise<QueryParams> {
    if (config.authMode === AUTH_MODE.apiKey) {
      return { auth: config.apiKey };
    }
    const timestamp = String(Math.floor(Date.now() / 1000));
    const passwordHash = await sha256Hex(config.password);
    return {
      auth: await sha256Hex(timestamp + passwordHash),
      timestamp,
      user: config.username,
    };
  }

  async function handshake(): Promise<Session> {
    const query = new URLSearchParams({ action: "handshake", version: API_VERSION });
    addParams(query, await credentials());
    const response = await fetchJson<AmpacheResponse | null>(`${endpoint}?${query}`);
    if (!response) {
      throw new ProviderError("Not an Ampache response – check the URL.");
    }
    const error = errorOf(response);
    if (error) {
      throw new ProviderError(`Ampache sign-in failed: ${error.message}`, { code: error.code });
    }
    if (!response.auth) {
      throw new ProviderError("Not an Ampache response – check the URL.");
    }
    return {
      token: response.auth,
      apiVersion: response.api ?? response.version ?? "",
    };
  }

  /** Signs in first if needed, and once more if the session expired. */
  async function call(action: string, params: QueryParams, retry = true): Promise<AmpacheResponse> {
    session ??= await handshake();
    const query = new URLSearchParams({ action, auth: session.token });
    addParams(query, params);
    const response = await fetchJson<AmpacheResponse | AmpacheSong[] | null>(`${endpoint}?${query}`);

    // Some servers answer a song list as a bare array
    if (Array.isArray(response)) {
      return { song: response };
    }
    if (!response) {
      return {};
    }

    const error = errorOf(response);
    if (error) {
      if (retry && SESSION_ERROR_CODES.has(error.code)) {
        session = null;
        return call(action, params, false);
      }
      throw new ProviderError(error.message, { code: error.code });
    }
    return response;
  }

  return {
    async testConnection() {
      session = await handshake();
      return { description: `Ampache API ${session.apiVersion || "?"}` };
    },

    async search(query, { limit }) {
      const response = await call("search_songs", { filter: query, limit });
      const songs = response.song ?? [];
      return songs.map(toTrack);
    },

    coverArtUrl(coverArt) {
      return coverArt;
    },
  };
}

export const ampache = defineProvider({
  id: "ampache",
  name: "Ampache",
  description: "Ampache servers and Nextcloud Music's Ampache endpoint.",
  serverUrl: {
    help:
      "Ampache: the server's address. Nextcloud Music: Music app → Settings → " +
      "“Ampache and Subsonic”, usually https://<cloud>/index.php/apps/music/ampache.",
  },
  fields: [
    {
      key: "authMode",
      label: "Sign-in method",
      type: "select",
      options: [
        { value: AUTH_MODE.password, label: "Username + password" },
        { value: AUTH_MODE.apiKey, label: "API key" },
      ],
    },
    {
      ...usernameField(),
      visible: (config) => config.authMode === AUTH_MODE.password,
    },
    {
      ...passwordField(),
      visible: (config) => config.authMode === AUTH_MODE.password,
    },
    {
      key: "apiKey",
      label: "API key",
      type: "password",
      required: true,
      help: "Found in Ampache under your account's preferences.",
      visible: (config) => config.authMode === AUTH_MODE.apiKey,
    },
  ],
  create: createClient,
});
