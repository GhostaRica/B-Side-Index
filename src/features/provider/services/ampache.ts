// https://ampache.org/api/
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import type { ConfigValues } from "@/core/config";
import { passwordField, serverUrlField, usernameField } from "../utils/fields";
import { addParams, cleanBaseUrl } from "../utils/http";
import { Provider } from "./provider";
import type { AmpacheResponse, AmpacheSong, NumberLike, Session } from "../types/ampache.types";
import type { Field, QueryParams, Track } from "../types/provider.types";
import { ProviderError } from "./provider-error";

const API_VERSION = "6.0.0";
const REQUEST_TIMEOUT_MS = 12000;

/** Expired or invalid session. */
const SESSION_ERROR_CODES = new Set(["4701", "401"]);

const AUTH_MODE = {
  password: "password",
  apiKey: "apikey",
} as const;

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

export class AmpacheProvider extends Provider {
  static override id = "ampache";
  static override label = "Ampache";
  static override description = "Ampache servers and Nextcloud Music's Ampache endpoint.";
  static override fields: Field[] = [
    serverUrlField(
      "server.ampache.url",
      "Ampache: the server's address. Nextcloud Music: Music app → Settings → " +
        "“Ampache and Subsonic”, usually https://<cloud>/index.php/apps/music/ampache.",
    ),
    {
      key: "server.ampache.authMode",
      label: "Sign-in method",
      type: "select",
      options: [
        { value: AUTH_MODE.password, label: "Username + password" },
        { value: AUTH_MODE.apiKey, label: "API key" },
      ],
    },
    {
      ...usernameField("server.ampache.username"),
      visible: (config) => config["server.ampache.authMode"] === AUTH_MODE.password,
    },
    {
      ...passwordField("server.ampache.password"),
      visible: (config) => config["server.ampache.authMode"] === AUTH_MODE.password,
    },
    {
      key: "server.ampache.apiKey",
      label: "API key",
      type: "password",
      required: true,
      help: "Found in Ampache under your account's preferences.",
      visible: (config) => config["server.ampache.authMode"] === AUTH_MODE.apiKey,
    },
  ];

  private readonly endpoint: string;
  private readonly authMode: string;
  private readonly username: string;
  private readonly password: string;
  private readonly apiKey: string;
  /** Signed in on the first request; null again once it expires. */
  private session: Session | null = null;

  constructor(config: ConfigValues) {
    super();
    // Accept ".../ampache", ".../server/json.server.php", ...
    const baseUrl = cleanBaseUrl(config["server.ampache.url"]).replace(/\/server(\/.*)?$/, "");
    this.endpoint = `${baseUrl}/server/json.server.php`;
    this.authMode = config["server.ampache.authMode"];
    this.username = config["server.ampache.username"];
    this.password = config["server.ampache.password"];
    this.apiKey = config["server.ampache.apiKey"];
  }

  async testConnection() {
    this.session = await this.handshake();
    return { description: `Ampache API ${this.session.apiVersion || "?"}` };
  }

  async search(query: string, limit: number) {
    const response = await this.call("search_songs", { filter: query, limit });
    const songs = response.song ?? [];
    return songs.map(toTrack);
  }

  /** Ampache already gives a ready-to-use image URL. */
  coverArtUrl(coverArt: string) {
    return coverArt;
  }

  private credentials(): QueryParams {
    if (this.authMode === AUTH_MODE.apiKey) {
      return { auth: this.apiKey };
    }

    const timestamp = String(Math.floor(Date.now() / 1000));
    // The passphrase is sha256(timestamp + sha256(password))
    const passwordHash = bytesToHex(sha256(utf8ToBytes(this.password)));
    return {
      auth: bytesToHex(sha256(utf8ToBytes(timestamp + passwordHash))),
      timestamp,
      user: this.username,
    };
  }

  private async handshake(): Promise<Session> {
    const query = new URLSearchParams({ action: "handshake", version: API_VERSION });
    addParams(query, this.credentials());
    const response = (await this.get(`${this.endpoint}?${query}`)) as AmpacheResponse | null;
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
  private async call(action: string, params: QueryParams, retry = true): Promise<AmpacheResponse> {
    this.session ??= await this.handshake();
    const query = new URLSearchParams({ action, auth: this.session.token });
    addParams(query, params);
    const response = (await this.get(`${this.endpoint}?${query}`)) as AmpacheResponse | AmpacheSong[] | null;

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
        this.session = null;
        return this.call(action, params, false);
      }

      throw new ProviderError(error.message, { code: error.code });
    }

    return response;
  }

  /** A GET request whose answer is JSON, with readable errors. */
  private async get(url: string): Promise<unknown> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      // No cookies: a Nextcloud session cookie would make the request fail its CSRF check
      response = await fetch(url, { signal: abort.signal, credentials: "omit", cache: "no-store" });
    } catch (error) {
      let reason = String(error);
      if (error instanceof Error) {
        reason = error.name === "AbortError" ? "timeout" : error.message;
      }

      throw new ProviderError(
        `Can't reach the server (${reason}). Check the URL and that the extension may access it (Settings → Save).`,
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new ProviderError(`The server answered HTTP ${response.status} – is the URL right?`);
    }

    try {
      return await response.json();
    } catch {
      throw new ProviderError("The response wasn't JSON – the URL probably points to the wrong Ampache endpoint.");
    }
  }
}
