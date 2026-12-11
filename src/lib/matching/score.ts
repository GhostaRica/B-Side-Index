/** Compares a parsed page track with a library track. */
import type { Track } from "@/lib/providers/types";
import {
  BRACKET_PATTERN,
  FEATURING_PATTERN,
  looseKey,
  normalize,
  removeSpaces,
  splitArtists,
  stripVersion,
  wordOverlap,
} from "./normalize";
import { alternativeTitles } from "./parse";
import { romanize } from "./romanize";
import type { MatchKind } from "./types";

export const RANK: Record<MatchKind, number> = { found: 4, maybe: 3, similar: 2, weak: 1 };

const DURATION_TOLERANCE_SECONDS = 3;

/** 1 = same title, 0.85 = same song in another version, lower = some words in common. */
function compareTitles(pageTitle: string, libraryTitle: string) {
  const page = normalize(pageTitle);
  const library = normalize(libraryTitle);
  if (page && (page === library || removeSpaces(page) === removeSpaces(library) || looseKey(page) === looseKey(library))) {
    return 1;
  }
  const pageBare = normalize(stripVersion(pageTitle));
  const libraryBare = normalize(stripVersion(libraryTitle));
  if (pageBare && (pageBare === libraryBare || removeSpaces(pageBare) === removeSpaces(libraryBare))) {
    return 0.85;
  }
  return 0.8 * wordOverlap(pageBare, libraryBare);
}

/** The best score between any spelling of the page title and any spelling of the library title. */
export function titleScore(pageAlternatives: string[], libraryTitle: string) {
  const libraryAlternatives = alternativeTitles(libraryTitle);
  let best = 0;
  for (const pageTitle of pageAlternatives) {
    for (const libraryAlternative of libraryAlternatives) {
      best = Math.max(best, compareTitles(pageTitle, libraryAlternative));
    }
  }
  return best;
}

function artistKey(name: string) {
  return normalize(name).replace(/^the /, "");
}

/** Every way to write the names: split on "&", "feat." etc., and romanised. */
function nameKeys(names: (string | undefined)[]) {
  const keys = new Set<string>();
  for (const name of names) {
    if (!name) {
      continue;
    }
    for (const part of [name, ...splitArtists(name)]) {
      const key = artistKey(part);
      if (!key || /^(unknown|various)( artists?)?$/.test(key)) {
        continue;
      }
      keys.add(key);
      const romanized = romanize(part);
      if (romanized) {
        keys.add(artistKey(romanized)); // "カサネテト" -> "kasane teto"
        // Mixed kanji and kana ("読谷あかね" -> "読谷 akane"): also try the Latin words alone
        for (const word of romanized.match(/[a-z]{4,}/gi) ?? []) {
          keys.add(artistKey(word));
        }
      }
    }
  }
  return keys;
}

/** 1 = an artist matches, 0 = none match, null = the page gave no artist to compare. */
export function artistMatch(pageArtists: string[], track: Track): 1 | 0 | null {
  const pageNames = nameKeys(pageArtists);
  if (!pageNames.size) {
    return null;
  }

  const libraryArtists = [...track.artists];
  // Folders in the path are often the artist: "TRAP CHICK/Ghost Train.mp3"
  if (track.path) {
    const folders = track.path.split("/").slice(0, -1);
    libraryArtists.push(...folders.slice(-2));
  }
  // Credits in the title: "Melt ice cream (feat. Hatsune Miku, Kasane Teto)"
  for (const [, inner = ""] of track.title.matchAll(BRACKET_PATTERN)) {
    if (FEATURING_PATTERN.test(inner)) {
      libraryArtists.push(inner.replace(FEATURING_PATTERN, ""));
    }
  }
  const libraryNames = nameKeys(libraryArtists);

  for (const pageName of pageNames) {
    const pageCompact = removeSpaces(pageName);
    for (const libraryName of libraryNames) {
      const libraryCompact = removeSpaces(libraryName);
      if (pageCompact === libraryCompact || looseKey(pageName) === looseKey(libraryName)) {
        return 1;
      }
      // "TaylorSwiftVEVO" vs "Taylor Swift", "Daft Punk Official" vs "Daft Punk"
      const longEnough = Math.min(pageCompact.length, libraryCompact.length) >= 4;
      if (longEnough && (pageCompact.includes(libraryCompact) || libraryCompact.includes(pageCompact))) {
        return 1;
      }
    }
  }
  return 0;
}

/** null when either length is unknown. */
export function durationMatch(pageDuration: number, track: Track): boolean | null {
  if (!pageDuration || !track.duration) {
    return null;
  }
  return Math.abs(pageDuration - track.duration) <= DURATION_TOLERANCE_SECONDS;
}

export function classify(title: number, artist: 1 | 0 | null, duration: boolean | null): MatchKind | null {
  const confirmed = artist === 1 || duration === true;
  if (title === 1 && confirmed) {
    return "found";
  }
  if (title >= 0.85 && confirmed) {
    return "maybe"; // another version of the same song
  }
  if (title === 1 && artist === null) {
    return "maybe"; // artist unknown
  }
  if (title >= 0.85) {
    return "similar"; // same title, other artist (e.g. producer vs. singer)
  }
  if (title >= 0.5) {
    return "weak";
  }
  return null;
}
