import type { QueryParams } from "../types/provider.types";

export function cleanBaseUrl(url: string) {
  return url.trim().replace(/\/+$/, "");
}

export function addParams(searchParams: URLSearchParams, params: QueryParams) {
  for (const [name, value] of Object.entries(params)) {
    searchParams.set(name, String(value));
  }

  return searchParams;
}
