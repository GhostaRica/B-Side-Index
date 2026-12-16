/** Messages between the parts of the extension, through WXT's fake browser. */
import { afterEach, describe, expect, test } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { backgroundMessages } from "@/core/messages";
import type { LookupResult } from "@/features/matching";
import { ProviderError } from "@/features/provider/services/provider-error";
import type { PageTrack } from "@/features/sites";

const TRACK: PageTrack = { title: "Song", artist: "Singer", source: "youtube", duration: 200 };

afterEach(() => {
  backgroundMessages.removeAllListeners();
  fakeBrowser.reset();
});

describe("backgroundMessages", () => {
  test("the handler's answer comes back to the sender", async () => {
    const result: LookupResult = {
      status: "none",
      interpretation: { title: "Song", spellings: ["Song"], artists: [], primary: true, cover: null },
      queries: [],
      matches: [],
    };
    backgroundMessages.onMessage("lookup", (message) => {
      expect(message.data).toEqual(TRACK);
      return result;
    });

    await expect(backgroundMessages.sendMessage("lookup", TRACK)).resolves.toEqual(result);
  });

  test("a thrown ProviderError keeps its message and `unconfigured`", async () => {
    backgroundMessages.onMessage("lookup", () => {
      throw new ProviderError("Server URL missing - open the extension settings.", { unconfigured: true });
    });

    const error = await backgroundMessages.sendMessage("lookup", TRACK).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({ message: "Server URL missing - open the extension settings.", unconfigured: true });
  });
});
