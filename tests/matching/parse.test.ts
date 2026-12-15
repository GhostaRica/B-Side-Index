import { describe, expect, test } from "vitest";
import { alternativeTitles, parseTrack } from "@/features/matching/services/parse";
import { youtubeVideo } from "../helpers/library";

/** The most likely reading: the title and artists the lookup tries first. */
function mainReading(title: string, channel: string) {
  const [first] = parseTrack(youtubeVideo(title, channel));
  return { title: first!.title, artists: first!.artists };
}

function allTitles(title: string, channel: string) {
  return parseTrack(youtubeVideo(title, channel)).map((reading) => reading.title);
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
    const readings = parseTrack(youtubeVideo("Artist - Song", "Uploader"));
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

  test("the same artist from title and channel is listed once", () => {
    expect(mainReading("Artist - Song", "artist").artists).toEqual(["Artist"]);
  });
});

describe("clean sources", () => {
  test("'- Topic' channels: the title as it is, the channel is the artist", () => {
    expect(parseTrack(youtubeVideo("Artist - Song", "Singer - Topic"))).toEqual([
      expect.objectContaining({ title: "Artist - Song", artists: ["Singer"] }),
    ]);
  });

  test("YouTube Music: the title as it is", () => {
    const readings = parseTrack({ title: "Artist - Song", artist: "Singer", source: "youtubeMusic", duration: 0 });
    expect(readings).toEqual([expect.objectContaining({ title: "Artist - Song", artists: ["Singer"] })]);
  });
});

describe("Bandcamp", () => {
  test("a clean title stays as it is", () => {
    const readings = parseTrack({ title: "Song", artist: "Band", source: "bandcamp", duration: 0 });
    expect(readings).toEqual([expect.objectContaining({ title: "Song", artists: ["Band"] })]);
  });

  test("'Performer - Title' on a label page tries the split first", () => {
    const readings = parseTrack({ title: "Singer - Song", artist: "Label", source: "bandcamp", duration: 0 });
    expect(readings.map((reading) => [reading.title, reading.artists])).toEqual([
      ["Song", ["Singer", "Label"]],
      ["Singer - Song", ["Label"]],
    ]);
  });
});

describe("alternativeTitles", () => {
  test("a bracketed title is another spelling", () => {
    expect(alternativeTitles("東京 (Tokyo)")).toEqual(expect.arrayContaining(["東京 (Tokyo)", "Tokyo", "東京"]));
  });

  test("version info in brackets isn't another title", () => {
    expect(alternativeTitles("Song (Remix)")).not.toContain("Remix");
  });

  test("kana is romanised, loanwords also in their English-like spelling", () => {
    expect(alternativeTitles("ストーリー")).toEqual(expect.arrayContaining(["sutori", "stoory"]));
  });

  test("YouTube extras are removed first", () => {
    expect(alternativeTitles("Song (Official Video)")).toEqual(["Song"]);
  });
});

describe("known problems", () => {
  // https://github.com/GhostaRica/B-Side-Index/issues/1
  test.fails("a 'feat.' credit in the middle doesn't take the title with it", () => {
    const title = "Aiobahn +81 feat. DEMONDICE - DEMON'S SHOT (Official MV) [Theme for PUKEY GODDESS SHOT TRICK]";
    expect(allTitles(title, "Aiobahn")).toContain("DEMON'S SHOT [Theme for PUKEY GODDESS SHOT TRICK]");
  });

  // https://github.com/GhostaRica/B-Side-Index/issues/2: YouTube translates "Topic"
  test.fails("a translated '- Topic' suffix counts as a Topic channel", () => {
    expect(mainReading("午夜鐘敲十三下", "塞壬唱片-MSR - Onderwerp").artists).toEqual(["塞壬唱片-MSR"]);
  });

  test.fails("'Song | Official Video' leaves only the song title", () => {
    expect(mainReading("Song | Official Video", "Artist").title).toBe("Song");
  });
});
