/**
 * Finds a page track in the library: builds search queries, runs them and ranks the results.
 * Also works with servers that only do substring search, by trying several spellings and
 * falling back to single words and artist names.
 */
import type { Provider } from "@/lib/providers";
import type { Track } from "@/lib/providers/types";
import { withAliases } from "./aliases";
import { collapseSpaces, stripVersion } from "./normalize";
import { parseTrack } from "./parse";
import { romanize } from "./romanize";
import { artistMatch, classify, durationMatch, RANK, titleScore } from "./score";
import type { Interpretation, LookupResult, MatchedTrack, MatchKind, PageTrack } from "./types";

type Match = Pick<MatchedTrack, "match" | "score" | "artistMatch" | "durationMatch">;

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
    for (const alternative of interpretation.alternatives) {
      add(stripVersion(alternative));
    }
  }
  // Full-text servers (Navidrome, ...) also like "artist title"
  const first = interpretations[0];
  const artist = first?.artists[0];
  if (first && artist) {
    for (const alternative of first.alternatives.slice(0, 2)) {
      add(`${artist} ${stripVersion(alternative)}`);
    }
  }
  return queries.slice(0, MAX_QUERIES);
}

/** For servers without fuzzy search: distinctive single words, then artist names. */
function fallbackQueries(interpretations: Interpretation[], used: string[]) {
  const words = new Set<string>();
  for (const interpretation of interpretations) {
    for (const alternative of interpretation.alternatives) {
      for (const word of stripVersion(alternative).split(/[^\p{L}\p{N}']+/u)) {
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
      for (const name of [artist, romanize(artist)]) {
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
function readTitles(pageTrack: PageTrack): Interpretation[] {
  const shown = parseTrack(pageTrack);
  const original = pageTrack.originalTitle;
  if (!original || original === pageTrack.title) {
    return shown;
  }
  const untranslated = parseTrack({ ...pageTrack, title: original });
  const [originalMain, ...originalRest] = untranslated;
  const [shownMain, ...shownRest] = shown;
  return [originalMain!, shownMain!, ...originalRest, ...shownRest];
}

function isBetter(candidate: Match, current: Match | null) {
  if (!current) {
    return true;
  }
  if (RANK[candidate.match] !== RANK[current.match]) {
    return RANK[candidate.match] > RANK[current.match];
  }
  return candidate.score > current.score;
}

/** The best match of a library track against any reading of the page track. */
function scoreTrack(pageTrack: PageTrack, interpretations: Interpretation[], track: Track): Match | null {
  let best: Match | null = null;
  for (const interpretation of interpretations) {
    const title = titleScore(interpretation.alternatives, track.title);
    const artist = artistMatch(interpretation.artists, track);
    const duration = durationMatch(pageTrack.duration, track);
    let match = classify(title, artist, duration);
    // Unlikely readings only count when they match well
    if (!interpretation.primary && (match === "similar" || match === "weak")) {
      match = null;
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

export async function lookup(provider: Provider, pageTrack: PageTrack): Promise<LookupResult> {
  const detected = readTitles(pageTrack);
  // Aliases count for matching, but the result shows the artists as the page has them
  const interpretations = detected.map((interpretation) => ({
    ...interpretation,
    artists: withAliases(interpretation.artists),
  }));
  const queries = searchQueries(interpretations);
  const matches = new Map<string, MatchedTrack>();

  function hasMatch(kind: MatchKind) {
    for (const match of matches.values()) {
      if (match.match === kind) {
        return true;
      }
    }
    return false;
  }

  async function run(batch: string[]) {
    for (const query of batch) {
      const tracks = await provider.search(query, { limit: RESULTS_PER_QUERY });
      for (const track of tracks) {
        if (matches.has(track.id)) {
          continue;
        }
        const match = scoreTrack(pageTrack, interpretations, track);
        if (match) {
          matches.set(track.id, { ...track, ...match });
        }
      }
      if (hasMatch("found")) {
        return;
      }
    }
  }

  await run(queries);
  if (!hasMatch("found") && !hasMatch("maybe")) {
    const extra = fallbackQueries(interpretations, queries);
    queries.push(...extra);
    await run(extra);
  }

  const ranked = [...matches.values()].sort((first, second) => {
    const byRank = RANK[second.match] - RANK[first.match];
    if (byRank !== 0) {
      return byRank;
    }
    return second.score - first.score;
  });
  const top = ranked.slice(0, MAX_MATCHES);
  const best = top[0]?.match;
  const status = best === "found" || best === "maybe" || best === "similar" ? best : "none";
  // parseTrack always returns at least one interpretation
  return { status, interpretation: detected[0]!, queries, matches: top };
}
