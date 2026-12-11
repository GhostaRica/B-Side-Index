import { defineConfig } from "wxt";

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: "src",
  publicDir: "src/public",
  modules: ["@wxt-dev/module-svelte"],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "B-Side Index",
    short_name: "B-Side Index",
    description:
      "Checks if the song playing on YouTube, YouTube Music or Bandcamp is already in your Subsonic or Ampache music library.",
    permissions: ["storage"],
    host_permissions: ["*://www.youtube.com/*", "*://music.youtube.com/*", "*://*.bandcamp.com/*"],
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
        gecko_android: {
          strict_min_version: "142.0",
        },
      },
    }),
  }),
});
