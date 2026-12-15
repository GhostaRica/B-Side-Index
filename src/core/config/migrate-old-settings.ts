/**
 * Moves the settings from the old format (three objects: "server", "general" and "matching")
 * to one key per setting. Delete this file, and its call in the background, once every user has
 * updated: a few releases after the one that added it.
 *
 * It reads the old data as it was stored, without the old code: nothing else depends on the
 * old format. Running it again does nothing, because the old keys are removed at the end.
 */
import { browser } from "wxt/browser";

const OLD_KEYS = ["server", "general", "matching"];

type OldObject = Record<string, unknown>;

function objectOf(value: unknown): OldObject {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as OldObject;
  }

  return {};
}

export async function migrateOldSettings() {
  const old = await browser.storage.local.get(OLD_KEYS);
  if (!Object.keys(old).length) {
    return; // already migrated, or a new install
  }

  const converted: Record<string, unknown> = {};
  // Only values that were set: everything else gets its default
  function copy(newKey: string, value: unknown) {
    if (value !== undefined && value !== null && value !== "") {
      converted[newKey] = value;
    }
  }

  // Toggles were stored as "true" or "false"
  function copyToggle(newKey: string, value: unknown) {
    if (value === "true" || value === "false") {
      converted[newKey] = value === "true";
    }
  }

  const general = objectOf(old.general);
  copy("general.sites.youtubeMusic", general.showOnYouTubeMusic);
  copy("general.sites.youtube", general.showOnYouTube);
  copy("general.sites.bandcamp", general.showOnBandcamp);
  copy("general.interface.theme", general.theme);
  copy("general.interface.hideWhenNotFound", general.hideWhenNotFound);

  const server = objectOf(old.server);
  const configs = objectOf(server.configs);
  copy("server.connection.provider", server.provider);

  const subsonic = objectOf(configs.subsonic);
  copy("server.subsonic.url", subsonic.serverUrl);
  copy("server.subsonic.username", subsonic.username);
  copy("server.subsonic.password", subsonic.password);
  copyToggle("server.subsonic.legacyAuth", subsonic.legacyAuth);

  const ampache = objectOf(configs.ampache);
  copy("server.ampache.url", ampache.serverUrl);
  copy("server.ampache.authMode", ampache.authMode);
  copy("server.ampache.username", ampache.username);
  copy("server.ampache.password", ampache.password);
  copy("server.ampache.apiKey", ampache.apiKey);

  const matching = objectOf(old.matching);
  copy("matching.aliases.artists", matching.artistAliases);

  // New keys first: if the browser closes in between, the next run converts them again
  await browser.storage.local.set(converted);
  await browser.storage.local.remove(OLD_KEYS);
}
