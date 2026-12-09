import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { secureRandomIndices } from "../shared/secureRandom";

export interface PermissionOptions {
  allowPrinting: boolean;
  allowCopying: boolean;
  allowModifying: boolean;
  allowFillingForms: boolean;
  /** Needed to change the settings later. Empty: a random one is made and never shown or stored. */
  ownerPassword: string;
}

/** 24 random characters from WebCrypto, each equally likely. */
export function randomOwnerPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  return secureRandomIndices(24, chars.length).map((pick) => chars[pick]).join("");
}

/** Plain summary of what readers will block, e.g. "Blocks printing and copying". */
export function describeBlocks(o: Omit<PermissionOptions, "ownerPassword">): string {
  const blocked = [
    !o.allowPrinting && "printing",
    !o.allowCopying && "copying",
    !o.allowModifying && "editing",
    !o.allowFillingForms && "form filling",
  ].filter(Boolean) as string[];
  if (!blocked.length) return "Nothing blocked";
  const list = blocked.length === 1 ? blocked[0] : `${blocked.slice(0, -1).join(", ")} and ${blocked[blocked.length - 1]}`;
  return `Blocks ${list}`;
}

/** Pure: the PDF still opens without a password, but readers block the chosen actions. */
export async function run(input: FileInput[], o: PermissionOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const summary = describeBlocks(o);
  if (summary === "Nothing blocked") {
    return { ok: false, error: { code: "invalid_input", message: "Turn off at least one action to block." } };
  }
  if (o.ownerPassword && o.ownerPassword.length < 4) {
    return { ok: false, error: { code: "invalid_input", message: "Use at least 4 characters for the settings password, or leave it empty." } };
  }
  try {
    const [{ PDFDocument }, { encryptPDF }, { isEncrypted }] = await Promise.all([
      import("pdf-lib"), import("@pdfsmaller/pdf-encrypt"), import("@pdfsmaller/pdf-decrypt"),
    ]);
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    const info = await isEncrypted(file.bytes).catch(() => ({ encrypted: false }));
    if (info.encrypted) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" already has a password or limits. Remove them first, then try again.` } };
    }
    try {
      await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(45, "Applying limits");
    const data = await encryptPDF(file.bytes, "", {
      ownerPassword: o.ownerPassword || randomOwnerPassword(),
      algorithm: "AES-256",
      allowPrinting: o.allowPrinting,
      allowHighQualityPrint: o.allowPrinting,
      allowCopying: o.allowCopying,
      allowExtraction: o.allowCopying,
      allowModifying: o.allowModifying,
      allowAnnotating: o.allowModifying,
      allowAssembly: o.allowModifying,
      allowFillingForms: o.allowFillingForms,
    });
    ctx.onProgress(100, "Done");
    return { ok: true, data, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, note: summary } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("add-pdf-permissions failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The limits could not be applied. Please try again." } };
  }
}
