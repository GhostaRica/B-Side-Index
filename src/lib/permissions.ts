import { browser } from "wxt/browser";

/** Firefox treats host_permissions as optional, so these are asked for too. */
const SITES = ["*://www.youtube.com/*", "*://music.youtube.com/*", "*://*.bandcamp.com/*"];

/**
 * Call it from a click handler before any `await`: browsers only show the prompt during a user gesture.
 * Throws for an invalid URL; resolves to whether access was granted.
 */
export function requestServerAccess(serverUrl: string): Promise<boolean> {
  const url = new URL(serverUrl.trim());
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("The URL must start with http:// or https://");
  }
  return browser.permissions
    .request({ origins: [`${url.protocol}//${url.hostname}/*`, ...SITES] })
    .catch(() => false);
}
