/** Every config value's type, default and allowed values. Add new settings here and to ConfigValues. */
import type { ConfigDefinition, ConfigKey } from "./types/config.types";

export const CONFIG: Record<ConfigKey, ConfigDefinition> = {
  "general.sites.youtubeMusic": { type: "boolean", default: true },
  "general.sites.youtube": { type: "boolean", default: true },
  "general.sites.bandcamp": { type: "boolean", default: true },
  "general.interface.theme": { type: "string", default: "system", options: ["system", "dark", "light"] },
  "general.interface.hideWhenNotFound": { type: "boolean", default: false },

  "server.connection.provider": { type: "string", default: "subsonic", options: ["subsonic", "ampache"] },
  "server.subsonic.url": { type: "string", default: "" },
  "server.subsonic.username": { type: "string", default: "" },
  "server.subsonic.password": { type: "string", default: "" },
  "server.subsonic.legacyAuth": { type: "boolean", default: false },
  "server.ampache.url": { type: "string", default: "" },
  "server.ampache.authMode": { type: "string", default: "password", options: ["password", "apikey"] },
  "server.ampache.username": { type: "string", default: "" },
  "server.ampache.password": { type: "string", default: "" },
  "server.ampache.apiKey": { type: "string", default: "" },

  "matching.aliases.artists": { type: "array", default: [] },
};
