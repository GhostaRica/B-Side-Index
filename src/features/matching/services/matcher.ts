/**
 * Finds a page track in the library: builds search queries, runs them and ranks the results.
 * Also works with servers that only do substring search, by trying several spellings and
 * falling back to single words and artist names.
 */
import type { Track } from "@/features/provider";
import type { PageTrack } from "@/features/sites";
import type {
  ArtistAlias,
  Interpretation,
  LibrarySearch,
  LookupResult,
  LookupState,
  MatchedTrack,
  MatchKind,
  TrackScore,
} from "../types/matching.types";
import { ArtistAliases } from "./artist-aliases";
import { SpellingService } from "./spelling-service";
import { collapseSpaces, stripVersion } from "./text";
import { TrackComparer } from "./track-comparer";
import { TrackParser } from "./track-parser";

const RANK = TrackComparer.RANK;

const MAX_QUERIES = 10;
const RESULTS_PER_QUERY = 100;
const MAX_MATCHES = 8;

function searchQueries(interpretations: Interpretation[]) {
  const queries: string[] = [];
  function add(query: string) {
    const cleaned = collapseSpaces(query);
    if (cleaned && !queries.includes(cleaned)) {
      queries.push(cleaned);
    }
  }

  for (const interpretation of interpretations) {
    for (const spelling of interpretation.spellings) {
      add(stripVersion(spelling));
    }
  }

  // Full-text servers (Navidrome, ...) also like "artist title"
  const first = interpretations[0];
  const artist = first?.artists[0];
  if (first && artist) {
    for (const spelling of first.spellings.slice(0, 2)) {
      add(`${artist} ${stripVersion(spelling)}`);
    }
  }

  return queries.slice(0, MAX_QUERIES);
}

function hasMatch(matches: Map<string, MatchedTrack>, kind: MatchKind) {
  for (const match of matches.values()) {
    if (match.match === kind) {
      return true;
    }
  }

  return false;
}

function isBetter(candidate: TrackScore, current: TrackScore | null) {
  if (!current) {
    return true;
  }

  if (RANK[candidate.match] !== RANK[current.match]) {
    return RANK[candidate.match] > RANK[current.match];
  }

  return candidate.score > current.score;
}

export class Matcher {
  private spellings = new SpellingService();
  private aliases = new ArtistAliases();
  private parser = new TrackParser(this.spellings);
  private comparer = new TrackComparer(this.spellings);

  /** The aliases from the settings; matching and searching also try the other names. */
  setArtistAliases(entries: ArtistAlias[]) {
    this.aliases.set(entries);
  }

  /** After the kanji dictionary was installed or removed: the next lookup reads it again. */
  reloadKanjiDictionary() {
    this.spellings.kanji.unload();
  }

  /** For servers without fuzzy search: distinctive single words, then artist names. */
  private fallbackQueries(interpretations: Interpretation[], used: string[]) {
    const words = new Set<string>();
    for (const interpretation of interpretations) {
      for (const spelling of interpretation.spellings) {
        for (const word of stripVersion(spelling).split(/[^\p{L}\p{N}']+/u)) {
          const isDistinctive = [...word].length >= 4 || /[^\x00-\x7f]{2,}/.test(word);
          if (isDistinctive) {
            words.add(word);
          }
        }
      }
    }

    const longestWords = [...words]
      .filter((word) => !used.includes(word))
      .sort((first, second) => second.length - first.length)
      .slice(0, 4);

    // Artist names, also romanised: when the page writes the title in kana and the library in
    // romaji, searching for the artist still finds the song
    const artists: string[] = [];
    const primaryInterpretations = interpretations.filter((interpretation) => interpretation.primary).slice(0, 2);
    for (const interpretation of primaryInterpretations) {
      for (const artist of interpretation.artists) {
        for (const name of [artist, ...this.spellings.find(artist)]) {
          if (name && !used.includes(name) && !artists.includes(name)) {
            artists.push(name);
          }
        }
      }
    }

    return [...longestWords, ...artists.slice(0, 3)];
  }

  /**
   * Readings of the shown title and, if YouTube translated it, of the original too. The main
   * reading of each goes first, so both get searched for.
   */
  private readTitles(pageTrack: PageTrack): Interpretation[] {
    const shown = this.parser.parse(pageTrack);
    const original = pageTrack.originalTitle;
    if (!original || original === pageTrack.title) {
      return shown;
    }

    const untranslated = this.parser.parse({ ...pageTrack, title: original });
    const [originalMain, ...originalRest] = untranslated;
    const [shownMain, ...shownRest] = shown;
    return [originalMain!, shownMain!, ...originalRest, ...shownRest];
  }

  /** The best match of a library track against any reading of the page track. */
  private scoreTrack(state: LookupState, track: Track): TrackScore | null {
    let best: TrackScore | null = null;
    for (const interpretation of state.interpretations) {
      const plainTitle = this.comparer.titleScore(interpretation.spellings, track.title);
      const title = this.comparer.coverTitleScore(plainTitle, interpretation.cover, track);
      const artist = this.comparer.artistMatch(interpretation.artists, track);
      const duration = this.comparer.durationMatch(state.pageTrack.duration, track);
      let match = this.comparer.classify(title, artist, duration);
      // Unlikely readings only count when they match well
      if (!interpretation.primary && (match === "similar" || match === "weak")) {
        match = null;
      }

      // A single tagged by its other name. Only "maybe": on a title track's album, every song
      // has that album name
      const isAlbumName = artist === 1 && this.comparer.isAlbumName(interpretation.spellings, track);
      if (isAlbumName && (!match || RANK[match] < RANK.maybe)) {
        match = "maybe";
      }

      if (!match) {
        continue;
      }

      const candidate = { match, score: title, artistMatch: artist === 1, durationMatch: duration === true };
      if (isBetter(candidate, best)) {
        best = candidate;
      }
    }

    return best;
  }

  /** Runs the queries and adds what matches to `matches`. Stops early once a song is found. */
  private async search(provider: LibrarySearch, queries: string[], state: LookupState) {
    for (const query of queries) {
      const tracks = await provider.search(query, RESULTS_PER_QUERY);
      for (const track of tracks) {
        if (state.matches.has(track.id)) {
          continue;
        }

        const match = this.scoreTrack(state, track);
        if (match) {
          state.matches.set(track.id, { ...track, ...match });
        }
      }

      if (hasMatch(state.matches, "found")) {
        return;
      }
    }
  }

  async lookup(provider: LibrarySearch, pageTrack: PageTrack): Promise<LookupResult> {
    // Only the first lookup waits for it; without the dictionary this resolves straight away
    await this.spellings.kanji.load();

    const detected = this.readTitles(pageTrack);
    // Aliases count for matching, but the result shows the artists as the page has them
    const interpretations = detected.map((interpretation) => ({
      ...interpretation,
      artists: this.aliases.expand(interpretation.artists),
    }));

    const queries = searchQueries(interpretations);
    const state: LookupState = { pageTrack, interpretations, matches: new Map() };

    await this.search(provider, queries, state);
    if (!hasMatch(state.matches, "found") && !hasMatch(state.matches, "maybe")) {
      const extra = this.fallbackQueries(interpretations, queries);
      queries.push(...extra);
      await this.search(provider, extra, state);
    }

    const ranked = [...state.matches.values()].sort((first, second) => {
      const byRank = RANK[second.match] - RANK[first.match];
      if (byRank !== 0) {
        return byRank;
      }

      return second.score - first.score;
    });

    const top = ranked.slice(0, MAX_MATCHES);
    const status = top[0]?.match ?? "none";
    // The parser always returns at least one interpretation
    return { status, interpretation: detected[0]!, queries, matches: top };
  }
}
