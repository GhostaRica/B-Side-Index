/** The login parameters the providers send: hashed the way each API expects. */
import type * as NobleUtils from "@noble/hashes/utils.js";
import { afterEach, describe, expect, test, vi } from "vitest";
import { CONFIG, type ConfigValues } from "@/core/config";
import { AmpacheProvider } from "@/features/provider/services/ampache";
import { SubsonicProvider } from "@/features/provider/services/subsonic";

// The salt from the example in the Subsonic API docs: "c19b2d"
vi.mock("@noble/hashes/utils.js", async (importOriginal) => {
  const original = await importOriginal<typeof NobleUtils>();
  return { ...original, randomBytes: () => new Uint8Array([0xc1, 0x9b, 0x2d]) };
});

function config(changes: Partial<ConfigValues>): ConfigValues {
  const values: Record<string, unknown> = {};
  for (const [key, definition] of Object.entries(CONFIG)) {
    values[key] = definition.default;
  }

  return { ...(values as unknown as ConfigValues), ...changes };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Subsonic", () => {
  test("token auth sends md5(password + salt), as in the API docs' example", () => {
    const subsonic = new SubsonicProvider(
      config({ "server.subsonic.url": "https://music.example", "server.subsonic.password": "sesame" }),
    );

    const query = new URL(subsonic.coverArtUrl("1", 100)).searchParams;
    expect(query.get("s")).toBe("c19b2d");
    expect(query.get("t")).toBe("26719a1196d2a940705a59634eb18eab");
    expect(query.has("p")).toBe(false);
  });

  test("legacy auth sends the password hex-encoded", () => {
    const subsonic = new SubsonicProvider(
      config({
        "server.subsonic.url": "https://music.example",
        "server.subsonic.password": "sesame",
        "server.subsonic.legacyAuth": true,
      }),
    );

    const query = new URL(subsonic.coverArtUrl("1", 100)).searchParams;
    expect(query.get("p")).toBe("enc:736573616d65");
  });
});

describe("Ampache", () => {
  test("password auth sends sha256(timestamp + sha256(password))", async () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    const requested: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      requested.push(url);
      return new Response("null");
    });

    const ampache = new AmpacheProvider(
      config({ "server.ampache.url": "https://music.example", "server.ampache.password": "secret" }),
    );

    // The fake server gives no session, so the connection fails after the handshake was sent
    await expect(ampache.testConnection()).rejects.toThrow();
    const query = new URL(requested[0]!).searchParams;
    expect(query.get("timestamp")).toBe("1700000000");
    // Computed with Python's hashlib
    expect(query.get("auth")).toBe("2dacec5a52c2f2ed668a2d9b9cad3e9f57c33e502542a7e25cdbd543bfab9488");
  });
});
