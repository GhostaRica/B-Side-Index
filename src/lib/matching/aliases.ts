/** Artist aliases from the settings: names the user says belong to the same artist. */
import { looseKey, normalize, splitArtists } from "./normalize";

export interface ArtistAlias {
  /** The artist as named in the library. */
  name: string;
  /** Other names it goes by on YouTube, Bandcamp, ... */
  aliases: string[];
}

/** Each group holds every name of one artist. */
let groups: string[][] = [];

export function setArtistAliases(entries: ArtistAlias[]) {
  groups = entries.map((entry) => [entry.name, ...entry.aliases].filter((name) => name.trim()));
}

/** Ignores case, spacing, accents, "The" and romaji spelling differences. */
function nameKey(name: string) {
  return looseKey(normalize(name).replace(/^the /, ""));
}

/** The artists plus every alias of them, so both matching and searching try the other names too. */
export function withAliases(artists: string[]): string[] {
  if (!groups.length) {
    return artists;
  }
  const keys = new Set<string>();
  for (const artist of artists) {
    for (const part of [artist, ...splitArtists(artist)]) {
      keys.add(nameKey(part));
    }
  }

  const result = [...artists];
  for (const group of groups) {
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
