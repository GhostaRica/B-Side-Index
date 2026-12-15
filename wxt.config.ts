import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "wxt";

/** Your own settings for the dev browser: see "Local config" in the README. Never part of a build. */
const LOCAL_CONFIG_FILE = "config.local.json";

/** The local config, or null when the file doesn't exist. */
function readLocalConfig(): Record<string, unknown> | null {
  if (!existsSync(LOCAL_CONFIG_FILE)) {
    return null;
  }

  const config: unknown = JSON.parse(readFileSync(LOCAL_CONFIG_FILE, "utf8"));
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    throw new Error(`${LOCAL_CONFIG_FILE} must hold one object, like { "server.subsonic.url": "..." }`);
  }

  return config as Record<string, unknown>;
}

/**
 * The server URLs in the local config as host permissions, so the dev browser can reach the
 * server without the permission prompt that Save on the options page normally shows.
 */
function serverPermissions(localConfig: Record<string, unknown> | null) {
  const urls = [localConfig?.["server.subsonic.url"], localConfig?.["server.ampache.url"]];
  const permissions: string[] = [];

  for (const url of urls) {
    if (typeof url !== "string" || !URL.canParse(url)) {
      continue;
    }

    const parsed = new URL(url);
    permissions.push(`${parsed.protocol}//${parsed.hostname}/*`);
  }

  return permissions;
}

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: "src",
  publicDir: "src/public",
  modules: ["@wxt-dev/module-svelte"],
  manifestVersion: 3,
  // Always the same port: the dev profile keeps the extension between runs, and Firefox only
  // allows scripts from the port it saw first. A second dev server now fails instead of moving on.
  dev: { server: { port: 3000, strictPort: true } },
  // `npm run dev` only: build and zip never read the local config
  vite: ({ command }) => {
    const localConfig = command === "serve" ? readLocalConfig() : null;
    return { define: { "import.meta.env.LOCAL_CONFIG": JSON.stringify(localConfig) } };
  },
  manifest: ({ browser, command }) => ({
    name: "B-Side Index",
    short_name: "B-Side Index",
    description:
      "Checks if the song playing on YouTube, YouTube Music or Bandcamp is already in your Subsonic or Ampache music library.",
    permissions: ["storage"],
    host_permissions: [
      "*://www.youtube.com/*",
      "*://music.youtube.com/*",
      "*://*.bandcamp.com/*",
      ...(command === "serve" ? serverPermissions(readLocalConfig()) : []),
    ],
    optional_host_permissions: ["*://*/*"],
    action: { default_title: "B-Side Index" },
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "{296ee998-ab68-4b59-a6df-4be2b14c23a3}",
          // 140 is the first version with data_collection_permissions (Android: 142)
          strict_min_version: "140.0",
          data_collection_permissions: { required: ["none"] },
        },
      },
    }),
  }),
});
