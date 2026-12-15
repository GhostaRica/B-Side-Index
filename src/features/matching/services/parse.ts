/** Turns what YouTube and Bandcamp show (title, channel or artist) into possible title + artist readings. */
import {
  BRACKET_PATTERN,
  bracketContents,
  collapseSpaces,
  NOISE_PATTERN,
  removeBrackets,
  SEPARATOR_PATTERN,
  stripNoise,
  VERSION_PATTERN,
} from "./text";

import { loanwordVariants, romanize } from "./romanize";
import type { PageTrack } from "@/features/sites";
import type { Interpretation } from "../types/matching.types";

/**
 * Other spellings of one title: "東京 (Tokyo)" -> "Tokyo", "東京", ...
 * Brackets holding version info, like "(Remix)", don't count as another title.
 */
export function alternativeTitles(title: string): string[] {
  const cleaned = stripNoise(title);
  const alternatives = [cleaned];
  let hasBracketTitle = false;
  // Nested brackets count too: in "Singer [Song (English Ver.)]" the title is "Song (English Ver.)"
  for (const inner of bracketContents(cleaned)) {
    const ownWords = removeBrackets(inner);
    if (ownWords && !VERSION_PATTERN.test(ownWords) && !NOISE_PATTERN.test(ownWords)) {
      alternatives.push(inner);
      hasBracketTitle = true;
    }
  }

  if (hasBracketTitle) {
    alternatives.push(removeBrackets(cleaned));
  }

  for (const alternative of [...alternatives]) {
    alternatives.push(romanize(alternative)); // "トウキョウ" -> "toukyou"
  }

  for (const alternative of [...alternatives]) {
    alternatives.push(...loanwordVariants(alternative)); // "ストーリー" -> "stoory"
  }

  return [...new Set(alternatives.filter(Boolean))];
}

/** Splits on separators that aren't inside brackets. */
function splitTopLevel(text: string) {
  const brackets: string[] = [];
  const masked = text.replace(BRACKET_PATTERN, (bracket) => {
    brackets.push(bracket);
    return `\u0001${brackets.length - 1}\u0002`;
  });

  const parts = masked.split(SEPARATOR_PATTERN).map((part) => {
    const restored = part.replace(/\u0001(\d+)\u0002/g, (_, index) => brackets[Number(index)] ?? "");
    return restored.trim();
  });

  return parts.filter(Boolean);
}

// A quote that opens at the start or after a space and closes at the end or before a space,
// so apostrophes inside words ("Don't", "Rock'n'Roll") aren't taken for quotes
const QUOTE_PATTERN = /(?:^|\s)(?:'([^']+)'|‘([^’]+)’|"([^"]+)"|“([^”]+)”)(?=\s|$)|[「『]([^」』]+)[」』]/;

/** "'Song' 東京 & Tokyo" -> title "Song", around ["東京 & Tokyo"] */
function quotedTitle(text: string) {
  const match = text.match(QUOTE_PATTERN);
  if (!match) {
    return null;
  }

  const title = match.slice(1).find(Boolean)?.trim();
  if (!title || title === text.trim()) {
    return null;
  }

  const start = match.index ?? 0;
  const before = text.slice(0, start).trim();
  const after = text.slice(start + match[0].length).trim();
  const around = [before, after].filter((part) => part && !NOISE_PATTERN.test(part));
  return { title, around };
}

function interpretation(title: string, artists: (string | undefined)[], primary = true): Interpretation {
  // The same artist often comes from both the title and the channel
  const unique: string[] = [];
  for (const artist of artists) {
    const isNew = artist && !unique.some((existing) => existing.toLowerCase() === artist.toLowerCase());
    if (isNew) {
      unique.push(artist);
    }
  }

  return { title, alternatives: alternativeTitles(title), artists: unique, primary };
}

export function parseTrack(track: PageTrack): Interpretation[] {
  const title = (track.title || "").trim();
  const artist = (track.artist || "").trim();
  if (track.source === "bandcamp") {
    return parseBandcamp(title, artist);
  }

  const isTopicChannel = /\s-\sTopic$/i.test(artist);
  const channel = artist
    .replace(/\s-\sTopic$/i, "")
    .replace(/vevo$/i, "")
    .replace(/\b(official|music|records|tv|channel)\b/gi, "")
    .trim();

  // YouTube Music and "- Topic" channels give a clean title and artist
  if (track.source === "youtubeMusic" || isTopicChannel) {
    return [interpretation(title, [channel])];
  }

  return parseYouTubeTitle(title, channel);
}

/** "Artist - Title (Official Video)", "Title / Singer", "Artist「Title」", ... */
function parseYouTubeTitle(title: string, channel: string): Interpretation[] {
  const cleaned = stripNoise(title);

  // A bracket holding "Title / Artist" is a translated copy of the whole line:
  // "歌 / 東京 (Song / Tokyo)" -> parse both lines
  const lines: string[] = [];
  let mainLine = cleaned;
  for (const [bracket, inner = ""] of cleaned.matchAll(BRACKET_PATTERN)) {
    if (SEPARATOR_PATTERN.test(inner)) {
      lines.push(inner.trim());
      mainLine = mainLine.replace(bracket, " ");
    }
  }

  lines.unshift(collapseSpaces(mainLine));

  const interpretations: Interpretation[] = [];
  function add(candidate: string, artists: (string | undefined)[], primary = true) {
    if (!candidate || interpretations.some((existing) => existing.title === candidate)) {
      return;
    }

    interpretations.push(interpretation(candidate, artists, primary));
  }

  const allParts = lines.flatMap(splitTopLevel);
  for (const line of lines) {
    // Drop parts that are only noise ("Song | Official Video")
    const parts = splitTopLevel(line).filter((part) => !(NOISE_PATTERN.test(part) && part.split(" ").length <= 4));
    if (parts.length >= 2) {
      // Usually "Artist - Title"; "Title / Singer", common in J-pop and K-pop, puts the title first
      const separator = SEPARATOR_PATTERN.exec(line)?.[0].trim();
      const order = separator === "/" ? [0, 1] : [1, 0];
      for (const index of [...order, ...parts.keys()]) {
        const part = parts[index]!;
        const others = allParts.filter((other) => other !== part);
        const primary = index === order[0];
        // "Tokyo - 'Song' 東京": the quoted bit is the title, the rest are singers
        const quoted = quotedTitle(part);
        if (quoted) {
          add(quoted.title, [...quoted.around, ...others, channel], primary);
        }

        add(part, [...others, channel], primary);
      }
    } else {
      const quoted = quotedTitle(line);
      if (quoted) {
        add(quoted.title, [...quoted.around, channel]);
      }
    }
  }

  for (const line of lines) {
    add(line, [channel]);
  }

  // Split readings first, the whole lines last as a fallback
  function isWholeLine(item: Interpretation) {
    return lines.includes(item.title) ? 1 : 0;
  }

  return interpretations.sort((first, second) => isWholeLine(first) - isWholeLine(second));
}

/**
 * Bandcamp gives a clean title and a real artist. Compilations and label pages put the
 * performer in the title instead: "Artist - Title" by <Label>.
 */
function parseBandcamp(title: string, artist: string): Interpretation[] {
  const match = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (!match?.[1] || !match[2]) {
    return [interpretation(title, [artist])];
  }

  // Both are plausible ("Part 1 - Intro" is a real title); the split one is more common
  return [interpretation(match[2], [match[1], artist]), interpretation(title, [artist])];
}
