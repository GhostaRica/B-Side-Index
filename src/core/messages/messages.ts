/** Sending messages between the content scripts, the popup and the background. */
import { browser } from "wxt/browser";
import type { BackgroundMessage, BackgroundRequestType, Reply } from "./types/messages.types";

export function errorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export async function sendToBackground<Type extends BackgroundRequestType>(
  message: BackgroundMessage<Type>,
): Promise<Reply<Type>> {
  try {
    return (await browser.runtime.sendMessage(message)) as Reply<Type>;
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}
