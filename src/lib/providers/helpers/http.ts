import { ProviderError } from "../types";

export type QueryParams = Record<string, string | number>;

/** `Body` isn't checked at run time, so keep its properties optional. */
export async function fetchJson<Body>(url: string, timeoutMs = 12000): Promise<Body> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  let response: Response;
  try {
    // No cookies: a Nextcloud session cookie would make the request fail its CSRF check
    response = await fetch(url, { signal: abort.signal, credentials: "omit", cache: "no-store" });
  } catch (error) {
    const reason = networkErrorReason(error);
    throw new ProviderError(
      `Can't reach the server (${reason}). Check the URL and that the extension may access it (Settings → Save).`,
    );
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new ProviderError(`The server answered HTTP ${response.status} – is the URL right?`);
  }
  try {
    return (await response.json()) as Body;
  } catch {
    throw new ProviderError("The response wasn't JSON – the URL probably points to the wrong endpoint.");
  }
}

function networkErrorReason(error: unknown) {
  if (!(error instanceof Error)) {
    return String(error);
  }
  if (error.name === "AbortError") {
    return "timeout";
  }
  return error.message;
}

export function cleanBaseUrl(url: string) {
  return url.trim().replace(/\/+$/, "");
}

export function addParams(searchParams: URLSearchParams, params: QueryParams) {
  for (const [name, value] of Object.entries(params)) {
    searchParams.set(name, String(value));
  }
  return searchParams;
}
