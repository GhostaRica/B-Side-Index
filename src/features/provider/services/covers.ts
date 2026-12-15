/**
 * Album covers, fetched by the background only: the image URL holds the user's credentials,
 * so pages only ever get a small data: URL.
 */
import type { Provider } from "./provider";

/** Shown at 40–48 CSS pixels, so this stays sharp on high-DPI screens. */
const COVER_SIZE = 96;
const MAX_CACHED = 200;
/** When the image can't be downscaled, only send it if it's smaller than this. */
const MAX_UNSCALED_BYTES = 300_000;

export class CoverCache {
  /** Covers being loaded or loaded, by cover id; the oldest is dropped past MAX_CACHED. */
  private readonly covers = new Map<string, Promise<string | null>>();

  clear() {
    this.covers.clear();
  }

  /** A data: URL of a small cover, or null when the track has none or it can't be loaded. */
  get(provider: Provider, coverArt: string): Promise<string | null> {
    const cached = this.covers.get(coverArt);
    if (cached) {
      return cached;
    }

    const url = provider.coverArtUrl(coverArt, COVER_SIZE);
    const loading = loadCover(url).catch(() => null);
    this.covers.set(coverArt, loading);
    if (this.covers.size > MAX_CACHED) {
      const oldest = this.covers.keys().next().value!;
      this.covers.delete(oldest);
    }

    return loading;
  }
}

async function loadCover(url: string | null) {
  if (!url) {
    return null;
  }

  const response = await fetch(url, { credentials: "omit" });
  const contentType = response.headers.get("content-type") ?? "";
  // Subsonic answers "no cover" with an error JSON
  if (!response.ok || !contentType.startsWith("image/")) {
    return null;
  }

  const image = await thumbnail(await response.blob());
  return toDataUrl(image);
}

async function thumbnail(image: Blob) {
  try {
    const bitmap = await createImageBitmap(image);
    const scale = Math.min(1, COVER_SIZE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    return await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  } catch {
    if (image.size > MAX_UNSCALED_BYTES) {
      throw new Error("Cover too large");
    }

    return image;
  }
}

async function toDataUrl(image: Blob) {
  const bytes = new Uint8Array(await image.arrayBuffer());
  let binary = "";

  // In chunks: String.fromCharCode can't take a whole image at once
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }

  return `data:${image.type || "image/jpeg"};base64,${btoa(binary)}`;
}
