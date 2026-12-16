/** Artist aliases from the settings: names the user says belong to the same artist. */
import type { ArtistAlias } from "../types/matching.types";
import { looseKey, normalize, splitArtists } from "./text";

/** Ignores case, spacing, accents, "The" and romaji spelling differences. */
function nameKey(name: string) {
  return looseKey(normalize(name).replace(/^the /, ""));
}

export class ArtistAliases {
  /** Each group holds every name of one artist. */
  private groups: string[][] = [];

  set(entries: ArtistAlias[]) {
    this.groups = entries.map((entry) => [entry.name, ...entry.aliases].filter((name) => name.trim()));
  }

  /** The artists plus every alias of them, so both matching and searching try the other names too. */
  expand(artists: string[]): string[] {
    if (!this.groups.length) {
      return artists;
    }

    const keys = new Set<string>();
    for (const artist of artists) {
      for (const part of [artist, ...splitArtists(artist)]) {
        keys.add(nameKey(part));
      }
    }

    const result = [...artists];
    for (const group of this.groups) {
      const belongs = group.some((name) => keys.has(nameKey(name)));
      if (!belongs) {
        continue;
      }

      for (const name of group) {
        if (!result.includes(name)) {
          result.push(name);
        }
      }
    }

    return result;
  }
}
