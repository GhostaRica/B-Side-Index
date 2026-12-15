import type { ArtistAlias } from "@/features/matching";

/** "system" follows the light or dark setting of the operating system. */
export type Theme = "system" | "dark" | "light";

/**
 * Every config value and its type. A key is always "page.card.setting": the settings page it's
 * on, the card on that page, and the setting itself. On the server page the middle part is the
 * server type instead, so the values of Subsonic and Ampache are kept apart.
 */
export interface ConfigValues {
  "general.sites.youtubeMusic": boolean;
  "general.sites.youtube": boolean;
  "general.sites.bandcamp": boolean;
  "general.interface.theme": Theme;
  "general.interface.hideWhenNotFound": boolean;

  "server.connection.provider": string;
  "server.subsonic.url": string;
  "server.subsonic.username": string;
  "server.subsonic.password": string;
  "server.subsonic.legacyAuth": boolean;
  "server.ampache.url": string;
  "server.ampache.authMode": string;
  "server.ampache.username": string;
  "server.ampache.password": string;
  "server.ampache.apiKey": string;

  "matching.aliases.artists": ArtistAlias[];
}

export type ConfigKey = keyof ConfigValues;

export interface ConfigDefinition {
  type: "string" | "boolean" | "number" | "array";
  default: string | boolean | number | unknown[];
  /** The only values a string may have. */
  options?: string[];
}

/** What `browser.storage.onChanged` passes: the new value of every changed key. */
export type StorageChanges = Record<string, { newValue?: unknown }>;

/** A callback registered with `ConfigService.onChange`. */
export interface ChangeListener {
  prefix: string;
  callback: () => void;
}
