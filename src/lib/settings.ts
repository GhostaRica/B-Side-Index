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
