import { beforeEach, describe, expect, test } from "vitest";
import { Matcher, type LookupResult } from "@/features/matching";
import { fakeProvider, youtubeVideo, type LibraryTrack } from "../helpers/library";

const LIBRARY: LibraryTrack[] = [
  { title: "Song", artists: ["Singer"], album: "Album", duration: 200 },
  { title: "Song (Live)", artists: ["Singer"], album: "Live Album", duration: 260 },
  { title: "Song", artists: ["Other Band"], album: "Covers", duration: 180 },
  { title: "夜に駆ける", artists: ["YOASOBI"], album: "THE BOOK", duration: 261 },
  // The two songs from the GitHub issues, with the tags of the files in the library
  { title: "DEMON'S SHOT (feat. DEMONDICE)", artists: ["Aiobahn +81"], album: "DEMON'S SHOT (feat. DEMONDICE)" },
  { title: "午夜钟敲十三下", artists: ["塞壬唱片-MSR"], album: "午夜钟敲十三下" },
];

const library = fakeProvider(LIBRARY);

function bestMatch(result: LookupResult) {
  const best = result.matches[0];
  return best && { title: best.title, artists: best.artists, match: best.match };
}

let matcher = new Matcher();

beforeEach(() => {
  matcher = new Matcher();
});

describe("lookup", () => {
  test("found: same title and artist", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Singer - Song (Official Video)", "SingerVEVO"));
    expect(result.status).toBe("found");
    expect(bestMatch(result)).toEqual({ title: "Song", artists: ["Singer"], match: "found" });
  });

  test("found: same title and length, from an unrelated channel", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Song", "Random Uploads", { duration: 201 }));
    expect(bestMatch(result)).toEqual({ title: "Song", artists: ["Singer"], match: "found" });
  });

  test("maybe: another version by the same artist", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Singer - Song (Acoustic)", "Singer"));
    expect(result.status).toBe("maybe");
    const live = result.matches.find((match) => match.title === "Song (Live)");
    expect(live?.match).toBe("maybe");
  });

  test("similar: same title by another artist", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Nobody - Song", "Nobody"));
    expect(result.status).toBe("similar");
  });

  test("weak: only loosely matching songs, still listed to check", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Singer - Song Two", "Singer"));
    expect(result.status).toBe("weak");
    expect(result.matches.length).toBeGreaterThan(0);
  });

  test("none: not in the library", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Singer - Unknown Track", "Singer"));
    expect(result.status).toBe("none");
    expect(result.matches).toEqual([]);
  });

  test("searches the title first, then 'artist title'", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Nobody - Unknown Track", "Nobody"));
    expect(result.queries.slice(0, 2)).toEqual(["Unknown Track", "Nobody"]);
    expect(result.queries).toContain("Nobody Unknown Track");
  });

  test("without a match, falls back to single words and the artist", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Nobody - Unknown Track", "Nobody"));
    expect(result.queries).toEqual(expect.arrayContaining(["Unknown", "Track"]));
  });

  test("stops searching once a song is found", async () => {
    const result = await matcher.lookup(library, youtubeVideo("Singer - Song", "Singer"));
    expect(result.queries).toEqual(["Song", "Singer", "Singer - Song", "Singer Song"]);
  });

  test("uses the untranslated title when YouTube translated it", async () => {
    const video = youtubeVideo("YOASOBI - Racing into the Night", "Ayase / YOASOBI", {
      originalTitle: "YOASOBI「夜に駆ける」Official Music Video",
    });

    const result = await matcher.lookup(library, video);
    expect(bestMatch(result)).toEqual({ title: "夜に駆ける", artists: ["YOASOBI"], match: "found" });
  });

  test("artist aliases from the settings count", async () => {
    matcher.setArtistAliases([{ name: "Singer", aliases: ["Stage Name"] }]);
    const result = await matcher.lookup(library, youtubeVideo("Song", "Stage Name - Topic"));
    expect(bestMatch(result)).toEqual({ title: "Song", artists: ["Singer"], match: "found" });
  });

  test("the result shows the artists as the page has them, not the aliases", async () => {
    matcher.setArtistAliases([{ name: "Singer", aliases: ["Stage Name"] }]);
    const result = await matcher.lookup(library, youtubeVideo("Song", "Stage Name - Topic"));
    expect(result.interpretation.artists).toEqual(["Stage Name"]);
  });
});

describe("credits", () => {
  // https://github.com/GhostaRica/B-Side-Index/issues/1
  test("finds a song with a 'feat.' credit in the middle of the video title", async () => {
    const video = youtubeVideo(
      "Aiobahn +81 feat. DEMONDICE - DEMON'S SHOT (Official MV) [Theme for PUKEY GODDESS SHOT TRICK]",
      "Aiobahn",
    );

    const result = await matcher.lookup(library, video);
    expect(bestMatch(result)).toEqual({
      title: "DEMON'S SHOT (feat. DEMONDICE)",
      artists: ["Aiobahn +81"],
      match: "found",
    });
  });

  test("finds a song whose 'feat.' credit ends at a separator right after '。'", async () => {
    // The tags of the file in the library
    const aiobahn = fakeProvider([
      {
        title: "天天天国地獄国 (feat. ななひら & P丸様)",
        artists: ["Aiobahn +81"],
        album: "天天天国地獄0国 (feat. ななひら & P丸様)",
        duration: 228,
      },
    ]);

    const video = youtubeVideo(
      "Aiobahn +81 feat. ななひら & P丸様。- 天天天国地獄国 (Official Music Video)",
      "Aiobahn",
    );
    const result = await matcher.lookup(aiobahn, video);
    expect(bestMatch(result)).toEqual({
      title: "天天天国地獄国 (feat. ななひら & P丸様)",
      artists: ["Aiobahn +81"],
      match: "found",
    });
  });
});

describe("other spellings", () => {
  test("finds a katakana loanword title once the artist's stage name has an alias", async () => {
    // The tags of the file in the library
    const tokyoManaka = fakeProvider([
      { title: "Brain Rot", artists: ["Tokyo Manaka"], album: "Brain Rot", duration: 123 },
    ]);
    matcher.setArtistAliases([{ name: "Tokyo Manaka", aliases: ["東京真中"] }]);

    const video = youtubeVideo("東京真中 - ブレインロット feat. 重音テト", "東京真中", { duration: 123 });
    const result = await matcher.lookup(tokyoManaka, video);
    expect(bestMatch(result)).toEqual({ title: "Brain Rot", artists: ["Tokyo Manaka"], match: "found" });
  });

  // https://github.com/GhostaRica/B-Side-Index/issues/2
  test("finds a simplified Chinese title from a traditional Chinese video", async () => {
    const result = await matcher.lookup(library, youtubeVideo("午夜鐘敲十三下", "塞壬唱片-MSR - Onderwerp"));
    expect(bestMatch(result)).toEqual({ title: "午夜钟敲十三下", artists: ["塞壬唱片-MSR"], match: "found" });
  });

  test("a single tagged in katakana is a maybe when the album has the page's title", async () => {
    // The tags of the file in the library
    const dada = fakeProvider([{ title: "クイン", artists: ["dada"], album: "Quinn", duration: 102 }]);
    const result = await matcher.lookup(dada, youtubeVideo("Quinn ft. Yi Xi", "dada"));
    expect(bestMatch(result)).toEqual({ title: "クイン", artists: ["dada"], match: "maybe" });
  });

  test("on a title track's album, the song itself still comes first", async () => {
    const album = fakeProvider([
      { title: "Other Song", artists: ["Singer"], album: "Thriller" },
      { title: "Thriller", artists: ["Singer"], album: "Thriller" },
    ]);

    const result = await matcher.lookup(album, youtubeVideo("Singer - Thriller", "Singer"));
    expect(bestMatch(result)).toEqual({ title: "Thriller", artists: ["Singer"], match: "found" });
  });

  test("finds a traditional Chinese title from a simplified Chinese video", async () => {
    const traditional = fakeProvider([{ title: "我們的愛", artists: ["Band"] }]);
    const result = await matcher.lookup(traditional, youtubeVideo("我们的爱", "Band"));
    expect(result.status).toBe("found");
  });
});

describe("covers", () => {
  // The tags of the file in the library: KIRA's own recording
  const kira = fakeProvider([{ title: "GUTS", artists: ["Kira"], album: "GUTS", duration: 196 }]);

  test("someone's cover of a song in the library is a maybe, not found", async () => {
    const result = await matcher.lookup(kira, youtubeVideo("GUTS - KIRA | Cover by @Yoclesh", "Yoclesh"));
    expect(bestMatch(result)).toEqual({ title: "GUTS", artists: ["Kira"], match: "maybe" });
  });

  test("another singer's cover in the library isn't found for this one", async () => {
    const otherCover = fakeProvider([{ title: "GUTS (Someone cover)", artists: ["Someone"] }]);
    const result = await matcher.lookup(otherCover, youtubeVideo("GUTS - KIRA | Cover by @Yoclesh", "Yoclesh"));
    expect(result.status).not.toBe("found");
  });
});

describe("subtitles", () => {
  test("finds a cover tagged by only one of the song's two names", async () => {
    // The tags of the file in the library
    const marine = fakeProvider([
      {
        title: "Stay with me (宝鐘マリン cover)",
        artists: ["Houshou Marine"],
        album: "Stay with me (宝鐘マリン cover)",
        duration: 309,
      },
    ]);

    const video = youtubeVideo("真夜中のドア〜stay with me / 宝鐘マリン cover", "Marine Ch. 宝鐘マリン hololive3期生");
    const result = await matcher.lookup(marine, video);
    expect(bestMatch(result)).toEqual({
      title: "Stay with me (宝鐘マリン cover)",
      artists: ["Houshou Marine"],
      match: "found",
    });
  });
});

describe("decoration", () => {
  test("finds a song from a title with a decorative separator, emoji and 【Original】", async () => {
    // The tags of the file in the library
    const y3llowx = fakeProvider([
      { title: "Love Me Not", artists: ["y3llowx", "Nine Studio"], album: "Love Me Not", duration: 178 },
    ]);

    const result = await matcher.lookup(y3llowx, youtubeVideo("y3llowx︙Love Me Not・🥀【Original】", "Y3LLOW"));
    expect(bestMatch(result)).toEqual({
      title: "Love Me Not",
      artists: ["y3llowx", "Nine Studio"],
      match: "found",
    });
  });
});

describe("noise", () => {
  test("finds a Japanese title followed by 'Official Music Video' outside brackets", async () => {
    const nomelon = fakeProvider([{ title: "どうにかなっちゃいそう！", artists: ["NOMELON NOLEMON"] }]);
    const video = youtubeVideo(
      "NOMELON NOLEMON / どうにかなっちゃいそう！ Official Music Video",
      "ツミキ / NOMELON NOLEMON",
    );

    const result = await matcher.lookup(nomelon, video);
    expect(bestMatch(result)).toEqual({
      title: "どうにかなっちゃいそう！",
      artists: ["NOMELON NOLEMON"],
      match: "found",
    });
  });
});
