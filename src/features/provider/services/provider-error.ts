import type { ProviderErrorOptions } from "../types/provider.types";

/** A message meant to be shown to the user as-is. */
export class ProviderError extends Error {
  readonly code: string | undefined;
  readonly unconfigured: boolean;

  constructor(message: string, options: ProviderErrorOptions = {}) {
    super(buildMessage(message, options));
    this.name = "ProviderError";
    this.code = options.code === undefined ? undefined : String(options.code);
    this.unconfigured = options.unconfigured ?? false;
  }
}

function buildMessage(message: string, options: ProviderErrorOptions) {
  let text = message;
  if (options.code !== undefined && options.code !== "") {
    text += ` (code ${options.code})`;
  }

  if (options.hint) {
    text += `. ${options.hint}`;
  }

  return text;
}
