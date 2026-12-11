/**
 * A provider is a `ProviderDefinition` (name and settings fields, which the settings page
 * builds its form from) plus a `ProviderClient` that talks to the server.
 */

export interface Track {
  id: string;
  title: string;
  artists: string[];
  album?: string;
  year?: number;
  /** Seconds. */
  duration?: number;
  format?: string;
  /** kbps. */
  bitRate?: number;
  path?: string;
  /** Passed back to `coverArtUrl`. */
  coverArt?: string;
}

export type ProviderConfig<Key extends string = string> = Record<Key, string>;

/** Every provider gets this field automatically. */
export type ServerUrlKey = "serverUrl";

interface FieldBase<Key extends string> {
  key: Key;
  label: string;
  help?: string;
  /** Only checked while the field is visible. */
  required?: boolean;
  visible?: (config: ProviderConfig<Key>) => boolean;
}

export interface InputField<Key extends string = string> extends FieldBase<Key> {
  type: "url" | "text" | "password";
  placeholder?: string;
  default?: string;
}

export interface SelectField<Key extends string = string> extends FieldBase<Key> {
  type: "select";
  options: { value: string; label: string }[];
  /** Defaults to the first option. */
  default?: string;
}

/** Stored as "true" or "false": read it with `isOn`. */
export interface ToggleField<Key extends string = string> extends FieldBase<Key> {
  type: "toggle";
  /** Defaults to off. */
  default?: boolean;
}

export type Field<Key extends string = string> = InputField<Key> | SelectField<Key> | ToggleField<Key>;

export interface ServerUrlOptions {
  help: string;
  placeholder?: string;
}

export interface ProviderDefinition<Key extends string = string> {
  id: string;
  name: string;
  description: string;
  serverUrl: ServerUrlOptions;
  fields: Field<Key>[];
  // A property with NoInfer, not a method: that makes TypeScript check `create` only uses keys from `fields`
  create: (config: ProviderConfig<NoInfer<Key> | ServerUrlKey>) => ProviderClient;
}

export interface ConnectionInfo {
  /** E.g. "Subsonic API 1.16.1, navidrome 0.53". */
  description: string;
}

export interface SearchOptions {
  limit?: number;
}

/** What a provider implements. `Provider` wraps it with defaults and error handling. */
export interface ProviderClient {
  testConnection(): Promise<ConnectionInfo>;
  search(query: string, options: Required<SearchOptions>): Promise<Track[]>;
  coverArtUrl(coverArt: string, size: number): string | null;
}

export interface ProviderErrorOptions {
  code?: string | number;
  hint?: string;
  /** The provider isn't set up yet: the UI can offer to open the settings. */
  unconfigured?: boolean;
}

/** A message meant to be shown to the user as-is. */
export class ProviderError extends Error {
  readonly code: string | undefined;
  readonly unconfigured: boolean;

  constructor(message: string, options: ProviderErrorOptions = {}) {
    super(buildMessage(message, options));
    this.name = "ProviderError";
    this.code = options.code === undefined ? undefined : String(options.code);
    this.unconfigured = options.unconfigured ?? false;
  }
}

function buildMessage(message: string, options: ProviderErrorOptions) {
  let text = message;
  if (options.code !== undefined && options.code !== "") {
    text += ` (code ${options.code})`;
  }
  if (options.hint) {
    text += `. ${options.hint}`;
  }
  return text;
}

export function defineProvider<const Key extends string>(definition: ProviderDefinition<Key>): ProviderDefinition<Key> {
  return definition;
}
