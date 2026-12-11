/**
 * The optional Japanese dictionary (kuromoji's IPADIC, about 18 MB). Downloaded only when the
 * user asks for it, checked against known SHA-256 hashes, and kept in the extension's IndexedDB,
 * which the settings page and the background share.
 */

const VERSION = "kuromoji-0.1.2";
// The official kuromoji.js repository, at the 0.1.2 release tag
const BASE_URL = "https://raw.githubusercontent.com/takuyaa/kuromoji.js/0.1.2/dict/";

/** File name -> size in bytes and SHA-256 of each gzipped dictionary file. */
const DICTIONARY_FILES: Record<string, { size: number; sha256: string }> = {
  "base.dat.gz": { size: 3956825, sha256: "0803327762e1c93ca731e4319ab8343340f2806bb84941207782cde9d2d5a8eb" },
  "check.dat.gz": { size: 3111633, sha256: "193ae0035fff6fe812b58d9ee730e7a7d7ee601d918481ce51075c58114f6cc9" },
  "tid.dat.gz": { size: 1605820, sha256: "d43d831cb6fb0f0a411739cd287a6d5e998e121a8daca614df14a81a0dcac586" },
  "tid_pos.dat.gz": { size: 5916009, sha256: "60dbfc99a6ab993f30c5dab648bec6ad7f9aaefa5c14e1843837d95e509f8895" },
  "tid_map.dat.gz": { size: 1485576, sha256: "33efd5ffd87a70f669add093fa39dee44341d58f940844ef107c8fd98bb795b2" },
  "cc.dat.gz": { size: 1692067, sha256: "02b7631be0d4de3a1a75cd9f9cc51536e4f94c9e6b389b813e06ba0f6e7de765" },
  "unk.dat.gz": { size: 10512, sha256: "f7f991cdeb9bfd3e9c0e4577cc50ee0815a11c508cccd444a9d3ab3c81521100" },
  "unk_pos.dat.gz": { size: 10540, sha256: "5b183a29f281acc7e0542beca47b83f7985047c0a2d27e78a66f32276be5ad11" },
  "unk_map.dat.gz": { size: 1190, sha256: "6df12460e5477230bb6fd9641def918b699fc0a8868016b6c9f794488630509b" },
  "unk_char.dat.gz": { size: 306, sha256: "9a8e86fd9aff32d323fbb59f5a7006f05927a11f8173c90712cc56293aeb3225" },
  "unk_compat.dat.gz": { size: 338, sha256: "50f60aa29bc2e86c2903ab8c825bb6fa604d2b294d96941c1d3924259791899d" },
  "unk_invoke.dat.gz": { size: 1140, sha256: "6b210889548457c3006913afd12c8b525562255f2709e404604be9614a25e94c" },
};

const FILE_NAMES = Object.keys(DICTIONARY_FILES);

export const DICTIONARY_BYTES = Object.values(DICTIONARY_FILES).reduce((total, file) => total + file.size, 0);

export interface DictionaryInfo {
  version: string;
  bytes: number;
  installedAt: number;
}

/** Gzipped file contents, keyed by file name. */
export type DictionaryFiles = Record<string, ArrayBuffer>;

// ---- IndexedDB ----

const DATABASE_NAME = "kanji-dictionary";
const STORE_NAME = "files";
const INFO_KEY = "_meta";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs `work` in one transaction; resolves with the result of the request it returns, once it commits. */
async function inTransaction<Result>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<Result> | void,
): Promise<Result | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise<Result | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = work(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error ?? new Error("Dictionary storage failed"));
      transaction.onabort = transaction.onerror;
    });
  } finally {
    database.close();
  }
}

/** Null when the dictionary isn't installed. */
export async function dictionaryInfo(): Promise<DictionaryInfo | null> {
  const info = (await inTransaction("readonly", (store) => store.get(INFO_KEY))) as DictionaryInfo | undefined;
  if (info?.version !== VERSION) {
    return null;
  }
  return info;
}

/** Null when the dictionary isn't (completely) installed. */
export async function readDictionaryFiles(): Promise<DictionaryFiles | null> {
  if (!(await dictionaryInfo())) {
    return null;
  }
  const files: DictionaryFiles = {};
  await inTransaction("readonly", (store) => {
    for (const name of FILE_NAMES) {
      const request = store.get(name);
      request.onsuccess = () => {
        files[name] = request.result as ArrayBuffer;
      };
    }
  });
  const complete = FILE_NAMES.every((name) => files[name]);
  return complete ? files : null;
}

export async function removeDictionary() {
  await inTransaction("readwrite", (store) => store.clear());
}

// ---- Download ----

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function downloadFile(name: string, onBytes: (count: number) => void) {
  const response = await fetch(BASE_URL + name, { credentials: "omit", cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new Error(`Download of ${name} failed (HTTP ${response.status})`);
  }
  const chunks: Uint8Array[] = [];
  const reader = response.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    chunks.push(value);
    onBytes(value.byteLength);
  }
  const buffer = await new Blob(chunks as BlobPart[]).arrayBuffer();
  const hash = toHex(await crypto.subtle.digest("SHA-256", buffer));
  if (hash !== DICTIONARY_FILES[name]?.sha256) {
    throw new Error(`${name} isn't the expected file (checksum mismatch), so nothing was installed`);
  }
  return buffer;
}

/**
 * Downloads, checks and stores every file. Everything is written in one transaction,
 * so a failed download leaves nothing behind.
 */
export async function downloadDictionary(
  onProgress: (loadedBytes: number, totalBytes: number) => void = () => {},
): Promise<DictionaryInfo> {
  let loaded = 0;
  const files: DictionaryFiles = {};
  for (const name of FILE_NAMES) {
    files[name] = await downloadFile(name, (count) => {
      loaded += count;
      onProgress(loaded, DICTIONARY_BYTES);
    });
  }
  const info: DictionaryInfo = { version: VERSION, bytes: DICTIONARY_BYTES, installedAt: Date.now() };
  await inTransaction("readwrite", (store) => {
    store.clear();
    for (const [name, buffer] of Object.entries(files)) {
      store.put(buffer, name);
    }
    return store.put(info, INFO_KEY);
  });
  return info;
}
