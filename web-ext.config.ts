// The browser that `npm run dev` opens.
// https://wxt.dev/guide/essentials/config/browser-startup.html
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { defineWebExtConfig } from "wxt";

// Outside the project, so Firefox writing to its profile doesn't trigger a rebuild
const PROFILES_FOLDER = join(homedir(), ".cache", "b-side-index");
const FIREFOX_PROFILE = join(PROFILES_FOLDER, "firefox-profile");
const CHROMIUM_PROFILE = join(PROFILES_FOLDER, "chromium-profile");

// web-ext needs the Firefox profile folder to exist; WXT creates the Chromium one itself
mkdirSync(FIREFOX_PROFILE, { recursive: true });

export default defineWebExtConfig({
  // Your own profiles for the dev browser, kept between runs: log in to YouTube once
  firefoxProfile: FIREFOX_PROFILE,
  chromiumProfile: CHROMIUM_PROFILE,
  keepProfileChanges: true,
});
