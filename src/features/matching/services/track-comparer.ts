/** Compares a parsed page track with a library track. */
import type { Track } from "@/features/provider";
import type { CoverCredit, MatchKind } from "../types/matching.types";
import type { SpellingService } from "./spelling-service";
import {
  BRACKET_PATTERN,
  bracketContents,
  FEATURING_PATTERN,
  looseKey,
  normalize,
  removeSpaces,
  splitArtists,
  stripVersion,
  wordOverlap,
} from "./text";

const DURATION_TOLERANCE_SECONDS = 3;

/** 1 = same title, 0.85 = same song in another version, lower = some words in common. */
function compareTitles(pageTitle: string, libraryTitle: string) {
  const page = normalize(pageTitle);
  const library = normalize(libraryTitle);
  if (
    page &&
    (page === library || removeSpaces(page) === removeSpaces(library) || looseKey(page) === looseKey(library))
  ) {
    return 1;
  }

  const pageBare = normalize(stripVersion(pageTitle));
  const libraryBare = normalize(stripVersion(libraryTitle));
  if (pageBare && (pageBare === libraryBare || removeSpaces(pageBare) === removeSpaces(libraryBare))) {
    return 0.85;
  }

  return 0.8 * wordOverlap(pageBare, libraryBare);
}

/** "Song (Singer cover)", "Song [歌ってみた]": the library file is itself a cover. */
function isCoverTitle(title: string) {
  return bracketContents(title).some((inner) => /\bcover(?:ed)?\b|歌ってみた/i.test(inner));
}

function artistKey(name: string) {
  return normalize(name).replace(/^the /, "");
}

export class TrackComparer {
  /** Better kinds of match rank higher. */
  static readonly RANK: Record<MatchKind, number> = { found: 4, maybe: 3, similar: 2, weak: 1 };

  private spellings: SpellingService;

  constructor(spellings: SpellingService) {
    this.spellings = spellings;
  }

  /** The best score between any spelling of the page title and any spelling of the library title. */
  titleScore(pageSpellings: string[], libraryTitle: string) {
    const librarySpellings = this.spellings.titleSpellings(libraryTitle);
    let best = 0;
    for (const pageTitle of pageSpellings) {
      for (const libraryTitleSpelling of librarySpellings) {
        best = Math.max(best, compareTitles(pageTitle, libraryTitleSpelling));
      }
    }

    return best;
  }

  /**
   * Whether the page title is the track's album name. Singles are often tagged with the title in
   * one script and the English name as the album: "クイン" on the album "Quinn".
   */
  isAlbumName(pageSpellings: string[], track: Track) {
    return !!track.album && this.titleScore(pageSpellings, track.album) === 1;
  }

  /**
   * A cover on the page is another version of the library's original: at most 0.85. A cover in
   * the library by the same singer is the same recording: 1.
   */
  coverTitleScore(title: number, cover: CoverCredit | null, track: Track) {
    if (!cover) {
      return title;
    }

    if (!isCoverTitle(track.title)) {
      return Math.min(title, 0.85);
    }

    const sameSinger = cover.artist !== null && this.artistMatch([cover.artist], track) === 1;
    return sameSinger && title >= 0.85 ? 1 : title;
  }

  /** Every way to write the names: split on "&", "feat." etc., and in other spellings. */
  private nameKeys(names: (string | undefined)[]) {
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
        for (const spelling of this.spellings.find(part)) {
          keys.add(artistKey(spelling)); // "トウキョウ" -> "toukyou"
          // Mixed kanji and kana ("東京まち" -> "東京 machi"): also try the Latin words alone
          for (const word of spelling.match(/[a-z]{4,}/gi) ?? []) {
            keys.add(artistKey(word));
          }
        }
      }
    }

    return keys;
  }

  /** 1 = an artist matches, 0 = none match, null = the page gave no artist to compare. */
  artistMatch(pageArtists: string[], track: Track): 1 | 0 | null {
    const pageNames = this.nameKeys(pageArtists);
    if (!pageNames.size) {
      return null;
    }

    const libraryArtists = [...track.artists];
    // Folders in the path are often the artist: "Tokyo/Song.mp3"
    if (track.path) {
      const folders = track.path.split("/").slice(0, -1);
      libraryArtists.push(...folders.slice(-2));
    }

    // Credits in the title: "Song (feat. Tokyo)"
    for (const [, inner = ""] of track.title.matchAll(BRACKET_PATTERN)) {
      if (FEATURING_PATTERN.test(inner)) {
        libraryArtists.push(inner.replace(FEATURING_PATTERN, ""));
      }
    }

    const libraryNames = this.nameKeys(libraryArtists);

    for (const pageName of pageNames) {
      const pageCompact = removeSpaces(pageName);
      for (const libraryName of libraryNames) {
        const libraryCompact = removeSpaces(libraryName);
        if (pageCompact === libraryCompact || looseKey(pageName) === looseKey(libraryName)) {
          return 1;
        }

        // "TokyoVEVO" vs "Tokyo", "Tokyo Official" vs "Tokyo"
        const longEnough = Math.min(pageCompact.length, libraryCompact.length) >= 4;
        if (longEnough && (pageCompact.includes(libraryCompact) || libraryCompact.includes(pageCompact))) {
          return 1;
        }
      }
    }

    return 0;
  }

  /** null when either length is unknown. */
  durationMatch(pageDuration: number, track: Track): boolean | null {
    if (!pageDuration || !track.duration) {
      return null;
    }

    return Math.abs(pageDuration - track.duration) <= DURATION_TOLERANCE_SECONDS;
  }

  classify(title: number, artist: 1 | 0 | null, duration: boolean | null): MatchKind | null {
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
}
