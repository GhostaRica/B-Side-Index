/** What providers give back, the settings fields they ask for, and their errors. */
import type { ConfigKey, ConfigValues } from "@/core/config";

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

export interface ConnectionInfo {
  /** E.g. "Subsonic API 1.16.1, navidrome 0.53". */
  description: string;
}

/** A setting the server page shows for a provider. Its default is in CONFIG. */
interface FieldBase {
  key: ConfigKey;
  label: string;
  help?: string;
  /** Only checked while the field is visible. */
  required?: boolean;
  visible?: (config: ConfigValues) => boolean;
}

export interface InputField extends FieldBase {
  type: "url" | "text" | "password";
  placeholder?: string;
}

export interface SelectField extends FieldBase {
  type: "select";
  options: { value: string; label: string }[];
}

export interface ToggleField extends FieldBase {
  type: "toggle";
}

export type Field = InputField | SelectField | ToggleField;

export interface ProviderErrorOptions {
  code?: string | number;
  hint?: string;
  /** The provider isn't set up yet: the UI can offer to open the settings. */
  unconfigured?: boolean;
}

/** Query string parameters of an API request. */
export type QueryParams = Record<string, string | number>;
