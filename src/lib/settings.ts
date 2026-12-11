// Local storage, not sync: the settings hold credentials
import { storage } from "wxt/utils/storage";
import type { ProviderConfig } from "./providers/types";

export interface ServerSettings {
  provider: string | null;
  configs: Record<string, ProviderConfig>;
}

export const DEFAULT_SERVER_SETTINGS: ServerSettings = {
  provider: null,
  configs: {},
};

export const serverSettings = storage.defineItem<ServerSettings>("local:server", {
  fallback: DEFAULT_SERVER_SETTINGS,
});

export async function getServerSettings(): Promise<ServerSettings> {
  return { ...DEFAULT_SERVER_SETTINGS, ...(await serverSettings.getValue()) };
}

export interface GeneralSettings {
  showOnYouTubeMusic: boolean;
  showOnYouTube: boolean;
  showOnBandcamp: boolean;
  hideWhenNotFound: boolean;
}

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  showOnYouTubeMusic: true,
  showOnYouTube: true,
  showOnBandcamp: true,
  hideWhenNotFound: false,
};

export const generalSettings = storage.defineItem<GeneralSettings>("local:general", {
  fallback: DEFAULT_GENERAL_SETTINGS,
});

export async function getGeneralSettings(): Promise<GeneralSettings> {
  return { ...DEFAULT_GENERAL_SETTINGS, ...(await generalSettings.getValue()) };
}
