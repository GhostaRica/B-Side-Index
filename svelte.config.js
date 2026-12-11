// Used by svelte-check (npm run check); the build gets the same preprocessing from WXT's Svelte module.
// The "@" alias is repeated here so SCSS `@use "@/styles/..."` resolves outside of WXT/Vite too.
import { fileURLToPath } from "node:url";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

export default {
  preprocess: vitePreprocess({
    style: { resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } } },
  }),
};
