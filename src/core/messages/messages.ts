/**
 * Sending messages between the content scripts, the popup and the background, typed by their
 * protocol. Each part of the extension handles a message with `onMessage(type, handler)`;
 * a handler's thrown error is thrown again where the message was sent.
 */
import { defineExtensionMessaging } from "@webext-core/messaging";
import type { BackgroundProtocol, PageProtocol } from "./types/messages.types";

/** To the background: `backgroundMessages.sendMessage("lookup", track)`. */
export const backgroundMessages = defineExtensionMessaging<BackgroundProtocol>();

/** To the content script of one tab: `pageMessages.sendMessage("getState", undefined, tabId)`. */
export const pageMessages = defineExtensionMessaging<PageProtocol>();

export function errorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
