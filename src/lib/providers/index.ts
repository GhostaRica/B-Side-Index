/**
 * Where the rest of the extension gets a provider from:
 *
 *   const provider = await loadProvider();
 *   const tracks = await provider.search("Song title");
 *
 * To add a server type, write a file like ./subsonic.ts and add it to PROVIDERS.
 */
import { getServerSettings } from "../settings";
import { ampache } from "./ampache";
import { cleanConfig, requireFields } from "./helpers/config";
import { subsonic } from "./subsonic";
import {
  ProviderError,
  type ConnectionInfo,
  type ProviderClient,
  type ProviderConfig,
  type ProviderDefinition,
  type SearchOptions,
  type Track,
} from "./types";

/** The first one is the default. */
export const PROVIDERS: ProviderDefinition[] = [subsonic, ampache];

const DEFAULT_SEARCH_LIMIT = 30;

/** Wraps a provider's client with what every provider would otherwise repeat: defaults and error handling. */
export class Provider {
  readonly definition: ProviderDefinition;
  readonly #client: ProviderClient;

  constructor(definition: ProviderDefinition, client: ProviderClient) {
    this.definition = definition;
    this.#client = client;
  }

  testConnection(): Promise<ConnectionInfo> {
    return this.#run(() => this.#client.testConnection());
  }

  search(query: string, options: SearchOptions = {}): Promise<Track[]> {
    const limit = options.limit ?? DEFAULT_SEARCH_LIMIT;
    return this.#run(() => this.#client.search(query, { limit }));
  }

  /** The URL may carry credentials: never hand it to a web page. */
  coverArtUrl(coverArt: string | undefined, size: number): string | null {
    if (!coverArt) {
      return null;
    }
    return this.#client.coverArtUrl(coverArt, size);
  }

  /** Rewords errors that aren't already meant for the user. */
  async #run<Result>(task: () => Promise<Result>): Promise<Result> {
    try {
      return await task();
    } catch (error) {
      if (error instanceof ProviderError) {
        throw error;
      }
      const reason = error instanceof Error ? error.message : String(error);
      throw new ProviderError(`${this.definition.name}: unexpected error (${reason})`);
    }
  }
}

/** No id, or an unknown one, gives the default provider. */
export function getProviderDefinition(id: string | null | undefined): ProviderDefinition {
  const found = PROVIDERS.find((provider) => provider.id === id);
  return found ?? PROVIDERS[0]!;
}

/** Throws an "unconfigured" ProviderError if a required field is empty. */
export function createProvider(id: string | null, config?: Partial<ProviderConfig>): Provider {
  const definition = getProviderDefinition(id);
  const cleaned = cleanConfig(definition, config);
  requireFields(definition, cleaned);
  return new Provider(definition, definition.create(cleaned));
}

export async function loadProvider(): Promise<Provider> {
  const settings = await getServerSettings();
  const definition = getProviderDefinition(settings.provider);
  return createProvider(definition.id, settings.configs[definition.id]);
}

export { cleanConfig, formFields, isOn, isVisible, missingFields, visibleFields, withDefaults } from "./helpers/config";
export { ProviderError } from "./types";
export type * from "./types";
