export function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function utf8Hex(text: string) {
  return toHex(new TextEncoder().encode(text));
}

export function randomHex(byteCount: number) {
  return toHex(crypto.getRandomValues(new Uint8Array(byteCount)));
}

export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(new Uint8Array(digest));
}

// MD5 (RFC 1321) for Subsonic token auth: WebCrypto doesn't offer it.

const STEP_CONSTANTS = Array.from(
  { length: 64 },
  (_, step) => Math.floor(Math.abs(Math.sin(step + 1)) * 2 ** 32) >>> 0,
);

const STEP_ROTATIONS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

function rotateLeft(value: number, bits: number) {
  return (value << bits) | (value >>> (32 - bits));
}

export function md5(text: string) {
  const message = new TextEncoder().encode(text);
  const byteLength = message.length;

  // Message, a 1 bit, zero padding and the 64-bit length, as little-endian 32-bit words
  const blockCount = ((byteLength + 8) >>> 6) + 1;
  const words = new Uint32Array(blockCount * 16);
  for (let index = 0; index < byteLength; index++) {
    words[index >> 2]! |= message[index]! << ((index % 4) * 8);
  }

  words[byteLength >> 2]! |= 0x80 << ((byteLength % 4) * 8);
  words[blockCount * 16 - 2] = (byteLength * 8) >>> 0;
  words[blockCount * 16 - 1] = Math.floor(byteLength / 0x20000000);

  const hash = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let block = 0; block < blockCount; block++) {
    let [first, second, third, fourth] = hash as [number, number, number, number];
    for (let step = 0; step < 64; step++) {
      let mixed: number;
      let wordIndex: number;
      if (step < 16) {
        mixed = (second & third) | (~second & fourth);
        wordIndex = step;
      } else if (step < 32) {
        mixed = (fourth & second) | (~fourth & third);
        wordIndex = (5 * step + 1) % 16;
      } else if (step < 48) {
        mixed = second ^ third ^ fourth;
        wordIndex = (3 * step + 5) % 16;
      } else {
        mixed = third ^ (second | ~fourth);
        wordIndex = (7 * step) % 16;
      }

      mixed = (mixed + first + STEP_CONSTANTS[step]! + words[block * 16 + wordIndex]!) >>> 0;
      first = fourth;
      fourth = third;
      third = second;
      second = (second + rotateLeft(mixed, STEP_ROTATIONS[step]!)) >>> 0;
    }

    hash[0] = (hash[0]! + first) >>> 0;
    hash[1] = (hash[1]! + second) >>> 0;
    hash[2] = (hash[2]! + third) >>> 0;
    hash[3] = (hash[3]! + fourth) >>> 0;
  }

  const bytes = new Uint8Array(16);
  hash.forEach((word, wordIndex) => {
    for (let byte = 0; byte < 4; byte++) {
      bytes[wordIndex * 4 + byte] = (word >>> (byte * 8)) & 0xff;
    }
  });

  return toHex(bytes);
}
