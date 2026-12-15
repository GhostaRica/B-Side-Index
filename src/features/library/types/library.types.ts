import type { LookupResult } from "@/features/matching";

/** A lookup result and when it was made. */
export interface CachedLookup {
  time: number;
  result: LookupResult;
}

/** What the toolbar icon shows for a result. */
export interface ToolbarBadge {
  text: string;
  color: string;
}
