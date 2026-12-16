/** Text clean-up and comparison helpers shared by parsing and scoring. */

const OPENING_BRACKETS = "\\(\\[【「『（〔";
const CLOSING_BRACKETS = "\\)\\]】」』）〕";

/** An innermost bracket group; group 1 is the text inside. Global: use it with replace or matchAll. */
export const BRACKET_PATTERN = new RegExp(
  `[${OPENING_BRACKETS}]([^${OPENING_BRACKETS}${CLOSING_BRACKETS}]*)[${CLOSING_BRACKETS}]`,
  "g",
);

/** Removes every bracket group, nested ones included: "A [B (C)]" -> "A". */
export function removeBrackets(text: string) {
  let result = text;
  let previous = "";
  while (result !== previous) {
    previous = result;
    result = result.replace(BRACKET_PATTERN, " ");
  }

  return collapseSpaces(result);
}

/** The text inside every bracket group, inner groups first: "A [B (C)]" -> ["C", "B (C)"]. */
export function bracketContents(text: string) {
  const contents: string[] = [];
  // Each found group is swapped for a placeholder, so the group around it becomes innermost next round
  const originals: string[] = [];
  function restore(masked: string) {
    return masked.replace(/\u0003(\d+)\u0004/g, (_, index) => originals[Number(index)] ?? "");
  }

  let masked = text;
  let foundBefore = -1;
  while (originals.length !== foundBefore) {
    foundBefore = originals.length;
    masked = masked.replace(BRACKET_PATTERN, (bracket, inner: string) => {
      contents.push(restore(inner).trim());
      originals.push(restore(bracket));
      return `\u0003${originals.length - 1}\u0004`;
    });
  }

  return contents;
}

/** Marks a bracket or title part as YouTube noise rather than part of the song title. */
export const NOISE_PATTERN =
  /\b(official|video|audio|lyrics?|visuali[sz]er|mv|m\/v|pv|hd|hq|4k|1080p|explicit|clean|color coded|full album|audio only|videoclip|clip officiel|music video|performance video|animated video|topic|eng sub|sub)\b/i;

/**
 * Noise words at the end of a title part, outside brackets: "Song Official Music Video".
 * Leaves out words that are also real titles ("Clean", "Explicit"), and needs text before them.
 */
const TRAILING_NOISE_PATTERN =
  /(?<=\S)\s+(?:(?:official|video|audio|lyrics?|lyric video|visuali[sz]er|mv|m\/v|pv|hd|hq|4k|1080p|music video)\s*)+$/i;

// A "・" with only emoji or symbols after it, at the end: "Song・🥀"
const TRAILING_DECORATION_PATTERN = /\s*・(?:[\s\p{Extended_Pictographic}\p{S}]|\u200d|\ufe0f)*$/u;

/** "どうにかなっちゃいそう！ Official Music Video" -> "どうにかなっちゃいそう！", "Song・🥀" -> "Song" */
export function stripTrailingNoise(part: string) {
  return part.replace(TRAILING_DECORATION_PATTERN, "").replace(TRAILING_NOISE_PATTERN, "").trim();
}

/** Marks a different version of the same song. */
export const VERSION_PATTERN =
  /\b(remaster(ed)?|version|ver\.?|edit|mix|remix|live|mono|stereo|demo|acoustic|instrumental|inst\.?|cover|covered|sped up|slowed|nightcore|extended|radio|karaoke|off vocal|reverb)\b/i;

/**
 * A bracket that only says the song is the uploader's own: "【Original】", "(オリジナル曲)". Not
 * "(Original Mix)", which libraries keep in the title.
 */
const ORIGINAL_SONG_PATTERN = /^\s*(?:original(?: song)?|オリジナル(?:曲|ソング)?)\s*$/i;

export const FEATURING_PATTERN = /^\s*(feat\.?|ft\.?|featuring|with|prod\.?|by)\s/i;

/**
 * " - ", " – ", " / ", " | ", " ~ " between title and artist. Japanese punctuation can take the
 * place of the space before it: in "P丸様。- Song" the "。" belongs to the name. Decorative
 * lines ("y3llowx︙Song") need no spaces: they don't occur inside names.
 */
export const SEPARATOR_PATTERN = /(?:\s+|(?<=[。、！？]))(?:[-–—~|｜／]|\/)\s+|\s*[︙┊┃∥]\s*/;

/**
 * "feat. X" in running text. The credit ends at the next separator or bracket, so in
 * "Artist feat. Guest - Song (Live)" only " feat. Guest" is a credit.
 */
const CREDIT_PATTERN = new RegExp(
  `\\s+(?:feat\\.?|ft\\.?|featuring|prod\\.?)\\s+.*?(?=${SEPARATOR_PATTERN.source}|\\s*[([【「『（〔]|$)`,
  "gi",
);

export function collapseSpaces(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

export function removeSpaces(text: string) {
  return text.replace(/ /g, "");
}

/** Removes "(Official Video)", "[Lyrics]", "feat. X", hashtags, ... */
export function stripNoise(title: string) {
  const withoutNoisyBrackets = title.replace(BRACKET_PATTERN, (bracket, inner: string) => {
    if (NOISE_PATTERN.test(inner) || FEATURING_PATTERN.test(inner) || ORIGINAL_SONG_PATTERN.test(inner)) {
      return " ";
    }

    return bracket;
  });

  // A space, not nothing: "Artist feat. Guest。- Song" keeps a space before its separator
  const withoutCredits = withoutNoisyBrackets.replace(CREDIT_PATTERN, " ");
  const withoutHashtags = withoutCredits.replace(/\s#\S+/g, "");
  return collapseSpaces(withoutHashtags);
}

/** The bare song title: no brackets, no "- Remastered 2011"-style suffix. */
export function stripVersion(title: string) {
  const withoutBrackets = removeBrackets(title);
  const withoutSuffix = withoutBrackets.replace(
    /\s+[-–—]\s+.*\b(remaster(ed)?|version|edit|mix|live|mono|stereo|demo|acoustic|instrumental)\b.*$/i,
    "",
  );

  return collapseSpaces(withoutSuffix);
}

/** Lowercase, without Latin accents and punctuation. */
export function normalize(text: string | undefined) {
  return (text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // Latin accents only: keeps Japanese dakuten
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’`´]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Ignores romaji spelling differences: ō, ou, oo and oh all become o, double letters become one. */
export function looseKey(text: string) {
  return removeSpaces(normalize(text))
    .replace(/ou|oh(?![aeiou])/g, "o")
    .replace(/(.)\1+/g, "$1");
}

/** How many words two normalised texts share (Dice coefficient), from 0 to 1. */
export function wordOverlap(first: string, second: string) {
  const firstWords = new Set(first.split(" ").filter(Boolean));
  const secondWords = new Set(second.split(" ").filter(Boolean));
  if (!firstWords.size || !secondWords.size) {
    return 0;
  }

  let shared = 0;
  for (const word of firstWords) {
    if (secondWords.has(word)) {
      shared++;
    }
  }

  return (2 * shared) / (firstWords.size + secondWords.size);
}

/** "A & B feat. C" -> ["A", "B", "C"]. Also splits on 、・× and similar. */
export function splitArtists(text: string | undefined) {
  const parts = (text || "").split(
    /\s*(?:,|、|&|\/|;|・|･|×|\bx\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bvs\.?|\band\b|\bwith\b)\s*/i,
  );

  return parts.map((part) => part.trim()).filter(Boolean);
}
