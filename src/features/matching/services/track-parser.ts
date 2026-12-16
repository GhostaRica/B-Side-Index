/** Turns what YouTube and Bandcamp show (title, channel or artist) into possible title + artist readings. */
import type { PageTrack } from "@/features/sites";
import type { CoverCredit, Interpretation } from "../types/matching.types";
import type { SpellingService } from "./spelling-service";
import {
  BRACKET_PATTERN,
  collapseSpaces,
  NOISE_PATTERN,
  SEPARATOR_PATTERN,
  stripNoise,
  stripTrailingNoise,
} from "./text";

/** Splits on separators that aren't inside brackets. */
function splitTopLevel(text: string) {
  const brackets: string[] = [];
  const masked = text.replace(BRACKET_PATTERN, (bracket) => {
    brackets.push(bracket);
    return `\u0001${brackets.length - 1}\u0002`;
  });

  const parts = masked.split(SEPARATOR_PATTERN).map((part) => {
    const restored = part.replace(/\u0001(\d+)\u0002/g, (_, index) => brackets[Number(index)] ?? "");
    // Before the noise-only check, which counts words by spaces: Japanese titles have none
    return stripTrailingNoise(restored.trim());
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

// Joins two names of one song: "真夜中のドア〜stay with me", "Song ＊Subtitle", "Song 〜Subtitle〜"
const SUBTITLE_PATTERN = /[〜～＊]/;

/** "真夜中のドア〜stay with me" -> ["真夜中のドア", "stay with me"]; [] when there's only one name. */
function subtitleParts(text: string) {
  const pieces = text
    .split(SUBTITLE_PATTERN)
    .map((piece) => piece.trim())
    .filter(Boolean);

  return pieces.length >= 2 ? pieces : [];
}

/** "Cover by @Singer", "Covered by Singer", "Singer cover", "歌ってみた": a part that only credits a cover. */
function coverCredit(part: string): CoverCredit | null {
  const byName = part.match(/^(?:cover(?:ed)?|歌ってみた)\s+by\s+@?(.+)$/i) ?? part.match(/^@?(.+?)\s+cover$/i);
  if (byName?.[1]) {
    return { artist: byName[1].trim() };
  }

  return /^(?:cover|歌ってみた)$/i.test(part) ? { artist: null } : null;
}

export class TrackParser {
  private spellings: SpellingService;

  constructor(spellings: SpellingService) {
    this.spellings = spellings;
  }

  /** Possible title + artist readings of a page track, the most likely first. */
  parse(track: PageTrack): Interpretation[] {
    const title = (track.title || "").trim();
    const artist = (track.artist || "").trim();
    if (track.source === "bandcamp") {
      return this.parseBandcamp(title, artist);
    }

    const isTopicChannel = /\s-\sTopic$/i.test(artist);
    const channel = artist
      .replace(/\s-\sTopic$/i, "")
      .replace(/vevo$/i, "")
      .replace(/\b(official|music|records|tv|channel)\b/gi, "")
      .trim();

    // YouTube Music and "- Topic" channels give a clean title and artist
    if (track.source === "youtubeMusic" || isTopicChannel) {
      return [this.interpretation(title, [channel])];
    }

    return this.parseYouTubeTitle(title, channel);
  }

  private interpretation(title: string, artists: (string | undefined)[], primary = true): Interpretation {
    // The same artist often comes from both the title and the channel
    const unique: string[] = [];
    for (const artist of artists) {
      const isNew = artist && !unique.some((existing) => existing.toLowerCase() === artist.toLowerCase());
      if (isNew) {
        unique.push(artist);
      }
    }

    return { title, spellings: this.spellings.titleSpellings(title), artists: unique, primary, cover: null };
  }

  /** "Artist - Title (Official Video)", "Title / Singer", "Artist「Title」", ... */
  private parseYouTubeTitle(title: string, channel: string): Interpretation[] {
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

    // A cover credit isn't a title, but its singer is one of the artists
    const cover = lines.flatMap(splitTopLevel).map(coverCredit).find(Boolean) ?? null;
    const allParts = lines.flatMap(splitTopLevel).flatMap((part) => {
      const credit = coverCredit(part);
      if (!credit) {
        return [part];
      }

      return credit.artist ? [credit.artist] : [];
    });

    for (const line of lines) {
      // Drop parts that are only noise ("Song | Official Video") or a cover credit
      const parts = splitTopLevel(line).filter(
        (part) => !(NOISE_PATTERN.test(part) && part.split(" ").length <= 4) && !coverCredit(part),
      );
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
            this.addWithSubtitles(interpretations, quoted.title, [...quoted.around, ...others, channel], primary);
          }

          this.addWithSubtitles(interpretations, part, [...others, channel], primary);
        }
      } else {
        // A cover credit or noise split off ("Song / Singer cover"): the part left is the title
        const titlePart = parts[0] ?? line;
        const others = parts.length ? allParts.filter((other) => other !== titlePart) : [];
        const quoted = quotedTitle(titlePart);
        if (quoted) {
          this.addWithSubtitles(interpretations, quoted.title, [...quoted.around, ...others, channel]);
        }

        if (titlePart !== line) {
          this.addWithSubtitles(interpretations, titlePart, [...others, channel]);
        }
      }
    }

    for (const line of lines) {
      // A line that wasn't split is a title on its own, so its names count too
      if (splitTopLevel(line).length === 1) {
        this.addWithSubtitles(interpretations, line, [channel]);
      } else {
        this.add(interpretations, line, [channel]);
      }
    }

    // Split readings first, the whole lines last as a fallback
    function isWholeLine(item: Interpretation) {
      return lines.includes(item.title) ? 1 : 0;
    }

    for (const interpretation of interpretations) {
      interpretation.cover = cover;
    }

    return interpretations.sort((first, second) => isWholeLine(first) - isWholeLine(second));
  }

  /** Adds a reading, unless one with the same title is already there. */
  private add(interpretations: Interpretation[], candidate: string, artists: (string | undefined)[], primary = true) {
    if (!candidate || interpretations.some((existing) => existing.title === candidate)) {
      return;
    }

    interpretations.push(this.interpretation(candidate, artists, primary));
  }

  /** Adds a reading, then each name of a song that has two, as less likely readings. */
  private addWithSubtitles(
    interpretations: Interpretation[],
    candidate: string,
    artists: (string | undefined)[],
    primary = true,
  ) {
    this.add(interpretations, candidate, artists, primary);
    for (const piece of subtitleParts(candidate)) {
      this.add(interpretations, piece, artists, false);
    }
  }

  /**
   * Bandcamp gives a clean title and a real artist. Compilations and label pages put the
   * performer in the title instead: "Artist - Title" by <Label>.
   */
  private parseBandcamp(title: string, artist: string): Interpretation[] {
    const match = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (!match?.[1] || !match[2]) {
      return [this.interpretation(title, [artist])];
    }

    // Both are plausible ("Part 1 - Intro" is a real title); the split one is more common
    return [this.interpretation(match[2], [match[1], artist]), this.interpretation(title, [artist])];
  }
}
