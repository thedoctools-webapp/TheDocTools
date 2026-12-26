import { throwIfAborted } from "../types";

/**
 * Opens locked PDFs in the browser. pdf-lib unpacks grouped objects (object streams, used by most PDFs since version 1.5)
 * while it reads, which cannot work on a locked file, so the reader below keeps them aside until they are decrypted.
 */
export type UnlockOutcome =
  | { state: "open" }
  | { state: "unlocked"; data: Uint8Array }
  | { state: "wrong_password" }
  | { state: "unsupported" };

type Lib = typeof import("pdf-lib");
type Crypto = typeof import("@pdfsmaller/pdf-decrypt");
type PdfObject = import("pdf-lib").PDFObject;
type Dict = import("pdf-lib").PDFDict;
type Ref = import("pdf-lib").PDFRef;
type Context = import("pdf-lib").PDFContext;
type Method = "none" | "rc4" | "aes128" | "aes256";

/** The parts of pdf-lib's reader that are replaced; its type marks them private. */
interface ReaderParts {
  context: Context;
  parseDocument(): Promise<Context>;
  parseIndirectObjectHeader(): Ref;
  skipWhitespaceAndComments(): void;
  parseObject(): PdfObject;
  matchKeyword(keyword: number[]): boolean;
  maybeRecoverRoot(): void;
}

interface Opened { context: Context; entries: [Ref, PdfObject][]; recoverRoot: () => void }

const ENDOBJ = Array.from("endobj", (c) => c.charCodeAt(0));
const PADDING = Uint8Array.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);
const BATCH = 100;
const YIELD_EVERY = 500;

const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);
const typeOf = (lib: Lib, dict: Dict) => dict.lookup(lib.PDFName.of("Type"))?.toString();

/** Reads every object in file order without unpacking grouped objects. Throws when the bytes are not a PDF. */
async function readObjects(lib: Lib, bytes: Uint8Array): Promise<Opened> {
  const Base = lib.PDFParser as unknown as new (bytes: Uint8Array, objectsPerTick: number) => ReaderParts;
  const entries: [Ref, PdfObject][] = [];
  class LockedReader extends Base {
    async parseIndirectObject(): Promise<Ref> {
      const ref = this.parseIndirectObjectHeader();
      this.skipWhitespaceAndComments();
      const object = this.parseObject();
      this.skipWhitespaceAndComments();
      this.matchKeyword(ENDOBJ);
      const type = object instanceof lib.PDFRawStream ? typeOf(lib, object.dict) : undefined;
      if (type === "/XRef") lib.PDFXRefStreamParser.forStream(object as import("pdf-lib").PDFRawStream).parseIntoContext();
      else {
        entries.push([ref, object]);
        if (type !== "/ObjStm") this.context.assign(ref, object);
      }
      return ref;
    }
    // Run once everything is decrypted; before that the document's root may still be packed away.
    maybeRecoverRoot() {}
  }
  const reader = new LockedReader(bytes, YIELD_EVERY);
  const context = await reader.parseDocument();
  const recoverRoot = (Base.prototype as ReaderParts).maybeRecoverRoot;
  return { context, entries, recoverRoot: () => recoverRoot.call(reader) };
}

const lockOf = (lib: Lib, context: Context): Dict | undefined => {
  const value = context.lookup(context.trailerInfo.Encrypt);
  return value instanceof lib.PDFDict ? value : undefined;
};

export async function isPdfLocked(bytes: Uint8Array): Promise<boolean> {
  const lib = await import("pdf-lib");
  return !!lockOf(lib, (await readObjects(lib, bytes)).context);
}

/** Reads the lock's settings and finds the file key for a password; null when the password is wrong. */
async function openLock(lib: Lib, crypto: Crypto, context: Context, lock: Dict, password: string) {
  const { PDFName, PDFNumber, PDFString, PDFHexString, PDFDict, PDFArray } = lib;
  const get = (name: string, from: Dict = lock) => from.lookup(PDFName.of(name));
  const number = (value: PdfObject | undefined) => value instanceof PDFNumber ? value.asNumber() : undefined;
  const bytes = (value: PdfObject | undefined) => value instanceof PDFString || value instanceof PDFHexString ? value.asBytes() : new Uint8Array();

  const version = number(get("V")) ?? 0, revision = number(get("R")) ?? 0;
  if (get("Filter")?.toString() !== "/Standard" || ![1, 2, 4, 5].includes(version) || revision < 2 || revision > 6) return "unsupported" as const;

  let keyBits = number(get("Length"));
  let streams: Method = "rc4", strings: Method = "rc4";
  if (version >= 4) {
    const filters = get("CF");
    const method = (name: string): Method | undefined => {
      if (!name || name === "/Identity") return "none";
      const filter = filters instanceof PDFDict ? filters.lookup(PDFName.of(name.slice(1))) : undefined;
      if (!(filter instanceof PDFDict)) return undefined;
      if (!keyBits) { const size = number(get("Length", filter)) ?? 16; keyBits = size < 40 ? size * 8 : size; }
      return ({ "/None": "none", "/V2": "rc4", "/AESV2": "aes128", "/AESV3": "aes256" } as Record<string, Method>)[get("CFM", filter)?.toString() ?? "/None"];
    };
    const forStreams = method(get("StmF")?.toString() ?? ""), forStrings = method(get("StrF")?.toString() ?? "");
    if (!forStreams || !forStrings) return "unsupported" as const;
    streams = forStreams; strings = forStrings;
  }

  const owner = bytes(get("O")), user = bytes(get("U"));
  const plainMetadata = get("EncryptMetadata")?.toString() === "false";
  const found = (key: Uint8Array) => ({ key, streams, strings, plainMetadata });

  if (version === 5) {
    const O = owner.slice(0, 48), U = user.slice(0, 48);
    const hash = async (pw: Uint8Array, salt: Uint8Array, extra: Uint8Array) =>
      revision === 5 ? crypto.sha256(join(pw, salt, extra)) : crypto.computeHash2B(pw, salt, extra);
    const none = new Uint8Array();
    for (const form of new Set([password, password.normalize("NFKC")])) {
      const pw = new TextEncoder().encode(form).slice(0, 127);
      for (const [check, wrapped, extra] of [[U, bytes(get("UE")), none], [O, bytes(get("OE")), U]] as const) {
        if (check.length < 48 || wrapped.length < 32) return "unsupported" as const;
        if (same(await hash(pw, check.slice(32, 40), extra), check.slice(0, 32))) {
          return found(await crypto.aes256CbcDecryptNoPad(wrapped.slice(0, 32), await hash(pw, check.slice(40, 48), extra), new Uint8Array(16)));
        }
      }
    }
    return null;
  }

  // Locks up to version 4: MD5 and RC4 based passwords.
  const { md5, RC4 } = crypto;
  const size = version === 1 ? 5 : Math.min(16, Math.max(5, (keyBits ?? 40) / 8));
  const permissions = (number(get("P")) ?? 0) | 0;
  const id = context.trailerInfo.ID;
  const fileId = id instanceof PDFArray ? bytes(id.lookup(0)) : new Uint8Array();
  const O = owner.slice(0, 32);
  const pad = (pw: Uint8Array) => join(pw, PADDING).slice(0, 32);
  const rounds = (key: Uint8Array, data: Uint8Array, order: number[]) => order.reduce((d, i) => new RC4(key.map((b) => b ^ i)).process(d), data);
  const upTo19 = Array.from({ length: 20 }, (_, i) => i);

  const asUser = (pw: Uint8Array): Uint8Array | null => {
    const p = Uint8Array.from([0, 8, 16, 24], (shift) => (permissions >> shift) & 0xff);
    let key = md5(join(pad(pw), O, p, fileId, revision >= 4 && plainMetadata ? new Uint8Array(4).fill(0xff) : new Uint8Array()));
    if (revision >= 3) for (let i = 0; i < 50; i++) key = md5(key.slice(0, size));
    key = key.slice(0, size);
    const expected = revision === 2 ? new RC4(key).process(PADDING.slice()) : rounds(key, md5(join(PADDING, fileId)), upTo19);
    const length = revision === 2 ? 32 : 16;
    return same(expected.slice(0, length), user.slice(0, length)) ? key : null;
  };
  const asOwner = (pw: Uint8Array): Uint8Array | null => {
    let key = md5(pad(pw));
    if (revision >= 3) for (let i = 0; i < 50; i++) key = md5(key);
    key = key.slice(0, size);
    return asUser(revision === 2 ? new RC4(key).process(O.slice()) : rounds(key, O.slice(), [...upTo19].reverse()));
  };
  // These locks store passwords in a one-byte encoding; some programs wrote UTF-8 instead.
  const forms = [new TextEncoder().encode(password)];
  if (![...password].some((c) => c.charCodeAt(0) > 255)) forms.unshift(Uint8Array.from(password, (c) => c.charCodeAt(0)));
  for (const pw of forms) {
    const key = asUser(pw) ?? asOwner(pw);
    if (key) return found(key);
  }
  return null;
}

/** AES-CBC with the 16-byte start value in front. Never throws on damaged padding: what can be read is kept. */
async function aesDecrypt(key: CryptoKey, data: Uint8Array): Promise<Uint8Array> {
  const end = data.length - (data.length % 16);
  if (end < 32) return new Uint8Array();
  const iv = data.slice(0, 16), body = data.slice(16, end);
  const { subtle } = globalThis.crypto;
  // A block made to decrypt to valid padding goes on the end, so the browser hands back every real byte.
  const tail = new Uint8Array(await subtle.encrypt({ name: "AES-CBC", iv: body.slice(-16) }, key, new Uint8Array())).slice(0, 16);
  const out = new Uint8Array(await subtle.decrypt({ name: "AES-CBC", iv }, key, join(body, tail)));
  const pad = out[out.length - 1];
  return pad >= 1 && pad <= 16 && out.slice(-pad).every((b) => b === pad) ? out.slice(0, out.length - pad) : out;
}

function decrypter(crypto: Crypto, key: Uint8Array) {
  const load = (raw: Uint8Array) => globalThis.crypto.subtle.importKey("raw", raw.slice(), "AES-CBC", false, ["encrypt", "decrypt"]);
  let fileKey: Promise<CryptoKey> | undefined;
  return async (method: Method, ref: Ref, data: Uint8Array): Promise<Uint8Array> => {
    if (method === "none") return data;
    if (method === "aes256") return aesDecrypt(await (fileKey ??= load(key)), data);
    const n = ref.objectNumber, g = ref.generationNumber;
    const own = [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, g & 0xff, (g >> 8) & 0xff, ...(method === "aes128" ? [0x73, 0x41, 0x6c, 0x54] : [])];
    const objectKey = crypto.md5(join(key, Uint8Array.from(own))).slice(0, Math.min(key.length + 5, 16));
    return method === "aes128" ? aesDecrypt(await load(objectKey), data) : new crypto.RC4(objectKey).process(data);
  };
}

/** Removes the lock from a PDF with its password (empty for files that open without one). Throws when the PDF cannot be read. */
export async function unlockPdf(bytes: Uint8Array, password: string, options: { signal?: AbortSignal; onProgress?: (percent: number) => void } = {}): Promise<UnlockOutcome> {
  const lib = await import("pdf-lib");
  const { PDFName, PDFDict, PDFArray, PDFString, PDFHexString, PDFRawStream } = lib;
  const { context, entries, recoverRoot } = await readObjects(lib, bytes);
  const lock = lockOf(lib, context);
  if (!lock) {
    await lib.PDFDocument.load(bytes, { updateMetadata: false }); // throws when the file is damaged
    return { state: "open" };
  }
  const crypto = await import("@pdfsmaller/pdf-decrypt");
  const opened = await openLock(lib, crypto, context, lock, password);
  if (opened === "unsupported") return { state: "unsupported" };
  if (!opened) return { state: "wrong_password" };
  const decrypt = decrypter(crypto, opened.key);

  /** Decrypts the strings inside an object; returns the replacement for a string, else the same object. */
  const clean = async (object: PdfObject, ref: Ref): Promise<PdfObject> => {
    if (object instanceof PDFString || object instanceof PDFHexString) {
      if (opened.strings === "none") return object;
      // Written back as hex, so brackets and backslashes in the text need no escaping.
      return PDFHexString.of(crypto.bytesToHex(await decrypt(opened.strings, ref, object.asBytes())));
    }
    if (object instanceof PDFDict) {
      const signed = object.has(PDFName.of("ByteRange")); // a signature's own bytes are never locked
      for (const [name, value] of object.entries()) {
        if (signed && name === PDFName.of("Contents")) continue;
        const next = await clean(value, ref);
        if (next !== value) object.set(name, next);
      }
    } else if (object instanceof PDFArray) {
      for (let i = 0; i < object.size(); i++) {
        const value = object.get(i), next = await clean(value, ref);
        if (next !== value) object.set(i, next);
      }
    }
    return object;
  };

  /** Drops a stream's own "Crypt" step and says whether it had one naming no lock. */
  const ownStep = (dict: Dict): boolean => {
    const filter = dict.lookup(PDFName.of("Filter")), crypt = PDFName.of("Crypt");
    const list = filter instanceof PDFArray ? filter.asArray() : filter ? [filter] : [];
    const at = list.indexOf(crypt);
    if (at < 0) return false;
    const stored = dict.lookup(PDFName.of("DecodeParms"));
    const settings = stored instanceof PDFArray ? stored.lookup(at) : stored;
    const name = settings instanceof PDFDict ? settings.lookup(PDFName.of("Name"))?.toString() : undefined;
    if (filter instanceof PDFArray && list.length > 1) {
      filter.remove(at);
      if (stored instanceof PDFArray) stored.remove(at);
    } else { dict.delete(PDFName.of("Filter")); dict.delete(PDFName.of("DecodeParms")); }
    return !name || name === "/Identity";
  };

  const lockRef = context.trailerInfo.Encrypt;
  const cleanEntry = async ([ref, object]: [Ref, PdfObject]): Promise<[Ref, PdfObject]> => {
    if (ref === lockRef) return [ref, object];
    if (!(object instanceof PDFRawStream)) return [ref, await clean(object, ref)];
    const open = ownStep(object.dict) || (opened.plainMetadata && typeOf(lib, object.dict) === "/Metadata");
    await clean(object.dict, ref);
    return [ref, open ? object : PDFRawStream.of(object.dict, await decrypt(opened.streams, ref, object.contents))];
  };

  // Put back in file order, so an object saved again later in the file still wins.
  let grouped = false;
  for (let i = 0; i < entries.length; i += BATCH) {
    throwIfAborted(options.signal ?? new AbortController().signal);
    for (const [ref, object] of await Promise.all(entries.slice(i, i + BATCH).map(cleanEntry))) {
      if (object instanceof PDFRawStream && typeOf(lib, object.dict) === "/ObjStm") {
        grouped = true;
        await lib.PDFObjectStreamParser.forStream(object).parseIntoContext();
      } else context.assign(ref, object);
    }
    options.onProgress?.(Math.min(100, Math.round(((i + BATCH) / entries.length) * 100)));
  }
  if (lockRef instanceof lib.PDFRef) {
    context.delete(lockRef);
    context.largestObjectNumber = context.enumerateIndirectObjects().reduce((most, [ref]) => Math.max(most, ref.objectNumber), 0);
  }
  delete context.trailerInfo.Encrypt;
  recoverRoot();

  const writer = grouped ? lib.PDFStreamWriter.forContext(context, YIELD_EVERY) : lib.PDFWriter.forContext(context, YIELD_EVERY);
  const data = await writer.serializeToBuffer();
  const saved = await lib.PDFDocument.load(data, { updateMetadata: false });
  if (saved.getPageCount() < 1) throw new Error("The unlocked PDF has no pages");
  return { state: "unlocked", data };
}
