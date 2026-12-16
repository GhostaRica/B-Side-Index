import { describe, expect, test } from "vitest";
import { SpellingService } from "@/features/matching/services/spelling-service";
import { TrackParser } from "@/features/matching/services/track-parser";
import { youtubeVideo } from "../helpers/library";

const parser = new TrackParser(new SpellingService());

/** The most likely reading: the title and artists the lookup tries first. */
function mainReading(title: string, channel: string) {
  const [first] = parser.parse(youtubeVideo(title, channel));
  return { title: first!.title, artists: first!.artists };
}

function allTitles(title: string, channel: string) {
  return parser.parse(youtubeVideo(title, channel)).map((reading) => reading.title);
}

describe("YouTube titles", () => {
  test("'Artist - Title' puts the title after the dash", () => {
    expect(mainReading("Artist - Song (Official Video)", "Some Channel")).toEqual({
      title: "Song",
      artists: ["Artist", "Some"],
    });
  });

  test("'Title / Singer' puts the title first", () => {
    expect(mainReading("Song / Singer", "Uploader")).toEqual({ title: "Song", artists: ["Singer", "Uploader"] });
  });

  test("the other order is tried too, as a less likely reading", () => {
    const readings = parser.parse(youtubeVideo("Artist - Song", "Uploader"));
    const swapped = readings.find((reading) => reading.title === "Artist");
    expect(swapped?.primary).toBe(false);
  });

  test("the whole title is the last fallback", () => {
    expect(allTitles("Artist - Song", "Uploader").at(-1)).toBe("Artist - Song");
  });

  test("Japanese quote brackets mark the title", () => {
    expect(mainReading("YOASOBI「夜に駆ける」Official Music Video", "Ayase / YOASOBI")).toEqual({
      title: "夜に駆ける",
      artists: ["YOASOBI", "Ayase / YOASOBI"],
    });
  });

  test("quotes mark the title and the rest are singers", () => {
    expect(mainReading("Tokyo - 'Song' 東京", "Tokyo")).toEqual({ title: "Song", artists: ["東京", "Tokyo"] });
  });

  test("a translated copy in brackets is read as a second line", () => {
    const titles = allTitles("歌 / 東京 (Song / Tokyo)", "Tokyo");
    expect(titles).toContain("歌");
    expect(titles).toContain("Song");
  });

  test("the channel loses VEVO and words like Official and Music", () => {
    expect(mainReading("Song", "ArtistVEVO").artists).toEqual(["Artist"]);
    expect(mainReading("Song", "Artist Official Music").artists).toEqual(["Artist"]);
  });

  test("'Official Music Video' after a Japanese title, outside brackets, is left out", () => {
    const titles = allTitles(
      "NOMELON NOLEMON / どうにかなっちゃいそう！ Official Music Video",
      "ツミキ / NOMELON NOLEMON",
    );
    expect(titles).toContain("どうにかなっちゃいそう！");
  });

  test("each name of a song joined by 〜 is also read on its own", () => {
    const titles = allTitles("真夜中のドア〜stay with me / 宝鐘マリン cover", "Marine Ch. 宝鐘マリン hololive3期生");
    expect(titles).toEqual(expect.arrayContaining(["真夜中のドア〜stay with me", "真夜中のドア", "stay with me"]));
  });

  test("a subtitle wrapped in 〜 or after ＊ is read on its own", () => {
    expect(allTitles("Song 〜Subtitle〜", "Singer")).toEqual(expect.arrayContaining(["Song", "Subtitle"]));
    expect(allTitles("Treasure Box ＊たからばこ", "Singer")).toEqual(
      expect.arrayContaining(["Treasure Box", "たからばこ"]),
    );
  });

  test("a trailing ～ for a long sound isn't a subtitle", () => {
    expect(allTitles("すき～", "Singer")).toEqual(["すき～"]);
  });

  test("'Song | Official Video' leaves only the song title", () => {
    expect(mainReading("Song | Official Video", "Artist").title).toBe("Song");
  });

  test("the same artist from title and channel is listed once", () => {
    expect(mainReading("Artist - Song", "artist").artists).toEqual(["Artist"]);
  });
});

describe("clean sources", () => {
  test("'- Topic' channels: the title as it is, the channel is the artist", () => {
    expect(parser.parse(youtubeVideo("Artist - Song", "Singer - Topic"))).toEqual([
      expect.objectContaining({ title: "Artist - Song", artists: ["Singer"] }),
    ]);
  });

  test("YouTube Music: the title as it is", () => {
    const readings = parser.parse({ title: "Artist - Song", artist: "Singer", source: "youtubeMusic", duration: 0 });
    expect(readings).toEqual([expect.objectContaining({ title: "Artist - Song", artists: ["Singer"] })]);
  });
});

describe("Bandcamp", () => {
  test("a clean title stays as it is", () => {
    const readings = parser.parse({ title: "Song", artist: "Band", source: "bandcamp", duration: 0 });
    expect(readings).toEqual([expect.objectContaining({ title: "Song", artists: ["Band"] })]);
  });

  test("'Performer - Title' on a label page tries the split first", () => {
    const readings = parser.parse({ title: "Singer - Song", artist: "Label", source: "bandcamp", duration: 0 });
    expect(readings.map((reading) => [reading.title, reading.artists])).toEqual([
      ["Song", ["Singer", "Label"]],
      ["Singer - Song", ["Label"]],
    ]);
  });
});

describe("credits", () => {
  // https://github.com/GhostaRica/B-Side-Index/issues/1
  test("a 'feat.' credit in the middle doesn't take the title with it", () => {
    const title = "Aiobahn +81 feat. DEMONDICE - DEMON'S SHOT (Official MV) [Theme for PUKEY GODDESS SHOT TRICK]";
    expect(mainReading(title, "Aiobahn")).toEqual({
      title: "DEMON'S SHOT [Theme for PUKEY GODDESS SHOT TRICK]",
      artists: ["Aiobahn +81", "Aiobahn"],
    });
  });

  test("a separator right after Japanese punctuation still splits artist and title", () => {
    const title = "Aiobahn +81 feat. ななひら & P丸様。- 天天天国地獄国 (Official Music Video)";
    expect(mainReading(title, "Aiobahn")).toEqual({ title: "天天天国地獄国", artists: ["Aiobahn +81", "Aiobahn"] });
  });

  test("a decorative line splits artist and title without spaces", () => {
    expect(mainReading("y3llowx︙Love Me Not・🥀【Original】", "Y3LLOW")).toEqual({
      title: "Love Me Not",
      artists: ["y3llowx", "Y3LLOW"],
    });
  });

  test("'Original Mix' in brackets stays in the title, a bare 'Original' doesn't", () => {
    expect(mainReading("Artist - Song (Original Mix)", "Artist").title).toBe("Song (Original Mix)");
    expect(mainReading("Artist - Song 【オリジナル曲】", "Artist").title).toBe("Song");
  });

  test("Japanese punctuation before a separator stays with the name", () => {
    expect(mainReading("P丸様。- Song", "Uploader")).toEqual({ title: "Song", artists: ["P丸様。", "Uploader"] });
  });
});

describe("covers", () => {
  test("a 'Cover by' part isn't a title, and its singer is an artist", () => {
    const readings = parser.parse(youtubeVideo("GUTS - KIRA | Cover by @Yoclesh", "Yoclesh"));
    expect(readings.map((reading) => reading.title)).not.toContain("Cover by @Yoclesh");
    expect(readings[0]!.artists).toContain("Yoclesh");
    expect(readings[0]!.cover).toEqual({ artist: "Yoclesh" });
  });

  test("'Singer cover' after the title marks a cover too", () => {
    const [main] = parser.parse(youtubeVideo("Song / Singer cover", "Channel"));
    expect(main).toEqual(expect.objectContaining({ title: "Song", cover: { artist: "Singer" } }));
  });

  test("a video without a cover credit isn't a cover", () => {
    expect(parser.parse(youtubeVideo("Artist - Song", "Artist"))[0]!.cover).toBeNull();
  });
});

describe("known problems", () => {
  // https://github.com/GhostaRica/B-Side-Index/issues/2: YouTube translates "Topic"
  test.fails("a translated '- Topic' suffix counts as a Topic channel", () => {
    expect(mainReading("午夜鐘敲十三下", "塞壬唱片-MSR - Onderwerp").artists).toEqual(["塞壬唱片-MSR"]);
  });
});
