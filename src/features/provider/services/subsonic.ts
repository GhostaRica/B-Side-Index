// https://www.subsonic.org/pages/api.jsp · https://opensubsonic.netlify.app
import { md5 } from "@noble/hashes/legacy.js";
import { bytesToHex, randomBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import type { ConfigValues } from "@/core/config";
import { passwordField, serverUrlField, usernameField } from "../utils/fields";
import { addParams, cleanBaseUrl } from "../utils/http";
import { Provider } from "./provider";
import type { SubsonicEnvelope, SubsonicSong } from "../types/subsonic.types";
import type { Field, QueryParams, Track } from "../types/provider.types";
import { ProviderError } from "./provider-error";

const CLIENT_NAME = "B-Side Index";
const API_VERSION = "1.16.1";
const REQUEST_TIMEOUT_MS = 12000;

/** Wrong username or password, token auth not supported. */
const AUTH_ERROR_CODES = [40, 41];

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

export class SubsonicProvider extends Provider {
  static override id = "subsonic";
  static override label = "Subsonic";
  static override description = "Navidrome, Nextcloud Music, Airsonic, Gonic and other (Open)Subsonic servers.";
  static override fields: Field[] = [
    serverUrlField(
      "server.subsonic.url",
      "Navidrome, Airsonic, Gonic: the server's address. Nextcloud Music: Music app → Settings → " +
        "“Ampache and Subsonic”, usually https://<cloud>/index.php/apps/music/subsonic.",
    ),
    usernameField("server.subsonic.username"),
    passwordField("server.subsonic.password"),
    {
      key: "server.subsonic.legacyAuth",
      label: "Use legacy authentication",
      type: "toggle",
      help: "Sends the password itself instead of a salted token.",
    },
  ];

  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly legacyAuth: boolean;

  constructor(config: ConfigValues) {
    super();
    // Accept ".../subsonic", ".../subsonic/rest", ".../rest/ping.view", ...
    this.baseUrl = cleanBaseUrl(config["server.subsonic.url"]).replace(/\/rest(\/.*)?$/, "");
    this.username = config["server.subsonic.username"];
    this.password = config["server.subsonic.password"];
    this.legacyAuth = config["server.subsonic.legacyAuth"];
  }

  async testConnection() {
    const response = await this.call("ping");
    let description = `Subsonic API ${response.version ?? "?"}`;
    const server = [response.type, response.serverVersion].filter(Boolean).join(" ");
    if (server) {
      description += `, ${server}`;
    }

    return { description };
  }

  async search(query: string, limit: number) {
    const response = await this.call("search3", { query, songCount: limit, artistCount: 0, albumCount: 0 });
    const songs = response.searchResult3?.song ?? [];
    return songs.map(toTrack);
  }

  coverArtUrl(coverArt: string, size: number) {
    return this.url("getCoverArt", { id: coverArt, size });
  }

  private url(endpoint: string, params: QueryParams = {}) {
    // The API's parameter names: u user, v version, c client, f format, p password, t token, s salt
    const query = new URLSearchParams({ u: this.username, v: API_VERSION, c: CLIENT_NAME, f: "json" });
    if (this.legacyAuth) {
      query.set("p", `enc:${bytesToHex(utf8ToBytes(this.password))}`);
    } else {
      // A new salt for every request; the token is md5(password + salt)
      const salt = bytesToHex(randomBytes(8));
      query.set("t", bytesToHex(md5(utf8ToBytes(this.password + salt))));
      query.set("s", salt);
    }

    addParams(query, params);
    return `${this.baseUrl}/rest/${endpoint}.view?${query}`;
  }

  private async call(endpoint: string, params: QueryParams = {}) {
    const envelope = (await this.get(this.url(endpoint, params))) as SubsonicEnvelope | null;
    const response = envelope?.["subsonic-response"];
    if (!response) {
      throw new ProviderError("Not a Subsonic response – check the URL.");
    }

    if (response.status !== "ok") {
      const code = response.error?.code;
      const message = response.error?.message || "Unknown Subsonic error";
      let hint: string | undefined;
      if (code !== undefined && AUTH_ERROR_CODES.includes(code) && !this.legacyAuth) {
        hint = "Some servers, like Nextcloud Music, need “Use legacy authentication” turned on.";
      }

      throw new ProviderError(message, { code, hint });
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
      throw new ProviderError("The response wasn't JSON – the URL probably points to the wrong Subsonic endpoint.");
    }
  }
}
