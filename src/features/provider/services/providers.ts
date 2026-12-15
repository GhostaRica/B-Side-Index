/** The server types the extension knows, and creating the one the config chooses. */
import type { ConfigValues } from "@/core/config";
import { AmpacheProvider } from "./ampache";
import type { Provider, ProviderType } from "./provider";
import { SubsonicProvider } from "./subsonic";

export class Providers {
  /** The first one is the default. Each one's values also need adding to CONFIG. */
  static readonly all: ProviderType[] = [SubsonicProvider, AmpacheProvider];

  /** No id, or an unknown one, gives the default provider. */
  static find(id: string | null | undefined): ProviderType {
    const found = this.all.find((provider) => provider.id === id);
    return found ?? this.all[0]!;
  }

  /** The provider the config chooses. Throws an "unconfigured" ProviderError if a required field is empty. */
  static create(config: ConfigValues): Provider {
    const providerType = this.find(config["server.connection.provider"]);
    providerType.requireFields(config);
    return new providerType(config);
  }
}
