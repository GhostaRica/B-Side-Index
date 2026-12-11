// Local storage, not sync: the settings hold credentials
import { storage } from "wxt/utils/storage";
import type { ArtistAlias } from "./matching/aliases";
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

/** "system" follows the light or dark setting of the operating system. */
export type Theme = "system" | "dark" | "light";

export interface GeneralSettings {
  showOnYouTubeMusic: boolean;
  showOnYouTube: boolean;
  showOnBandcamp: boolean;
  hideWhenNotFound: boolean;
  theme: Theme;
}

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  showOnYouTubeMusic: true,
  showOnYouTube: true,
  showOnBandcamp: true,
  hideWhenNotFound: false,
  theme: "system",
};

export const generalSettings = storage.defineItem<GeneralSettings>("local:general", {
  fallback: DEFAULT_GENERAL_SETTINGS,
});

export async function getGeneralSettings(): Promise<GeneralSettings> {
  return { ...DEFAULT_GENERAL_SETTINGS, ...(await generalSettings.getValue()) };
}

/** Keeps the element's data-theme attribute, which theme.scss reads, in step with the theme setting. */
export async function followThemeSetting(element: HTMLElement) {
  element.dataset.theme = (await getGeneralSettings()).theme;
  generalSettings.watch(async () => {
    element.dataset.theme = (await getGeneralSettings()).theme;
  });
}

export interface MatchingSettings {
  artistAliases: ArtistAlias[];
}

export const DEFAULT_MATCHING_SETTINGS: MatchingSettings = {
  artistAliases: [],
};

export const matchingSettings = storage.defineItem<MatchingSettings>("local:matching", {
  fallback: DEFAULT_MATCHING_SETTINGS,
});

export async function getMatchingSettings(): Promise<MatchingSettings> {
  return { ...DEFAULT_MATCHING_SETTINGS, ...(await matchingSettings.getValue()) };
}
