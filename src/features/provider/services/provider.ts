/**
 * What every music server provider is built on. A provider is a class like `SubsonicProvider`:
 *
 *   - static `id`, `label`, `description` and `fields`, which the settings page builds its form
 *     from (there's no provider yet while the form is filled in);
 *   - a constructor that reads its own values from the config;
 *   - `testConnection`, `search` and `coverArtUrl`, with its own requests, sign-in and errors.
 *
 * To add a server type, write such a class and add it to Providers.all in ./providers.ts.
 */
import type { ConfigValues } from "@/core/config";
import type { ConnectionInfo, Field, Track } from "../types/provider.types";
import { ProviderError } from "./provider-error";

export abstract class Provider {
  static id = "";
  static label = "";
  static description = "";
  static fields: Field[] = [];

  /** The fields the settings page shows for the current config. */
  static visibleFields(config: ConfigValues): Field[] {
    return this.fields.filter((field) => !field.visible || field.visible(config));
  }

  /** Labels of the empty required fields. */
  static missingFields(config: ConfigValues): string[] {
    const missing = this.visibleFields(config).filter((field) => field.required && !String(config[field.key]).trim());
    return missing.map((field) => field.label);
  }

  /** Throws an "unconfigured" ProviderError if a required field is empty. */
  static requireFields(config: ConfigValues) {
    const missing = this.missingFields(config);
    if (missing.length) {
      const message = `${this.label}: ${missing.join(", ")} missing - open the extension settings.`;
      throw new ProviderError(message, { unconfigured: true });
    }
  }

  abstract testConnection(): Promise<ConnectionInfo>;

  /** At most `limit` songs for a search text. */
  abstract search(query: string, limit: number): Promise<Track[]>;

  /** The URL may carry credentials: never hand it to a web page. */
  abstract coverArtUrl(coverArt: string, size: number): string | null;
}

/** A provider class itself, such as SubsonicProvider: its form, and how to create one. */
export interface ProviderType {
  id: string;
  label: string;
  description: string;
  fields: Field[];
  visibleFields(config: ConfigValues): Field[];
  missingFields(config: ConfigValues): string[];
  requireFields(config: ConfigValues): void;
  new (config: ConfigValues): Provider;
}
