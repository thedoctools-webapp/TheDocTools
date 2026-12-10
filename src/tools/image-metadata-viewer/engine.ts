import type { EngineContext, EngineResult, FileInput } from "../types";
import { runPictureReport, sizeWithBytes } from "../shared/pictureReport";
import { METADATA_TYPES, readPictureMetadata, type MetaGroup } from "../shared/pictureMetadata";
import { endingFits, sniffPicture } from "../shared/pictureSniff";

const ORDER: MetaGroup[] = ["Location", "Date", "Camera", "Author", "Picture", "Other"];

export const run = (input: FileInput[], _options: unknown, ctx: EngineContext): Promise<EngineResult> => runPictureReport(input, ctx, (file) => {
  const found = sniffPicture(file.bytes), meta = readPictureMetadata(file.bytes);
  const rows: [string, string][] = [
    ["File type (read from the content)", found.type === "unknown" ? "Unknown" : `${found.label}${endingFits(file.name, found) ? "" : " (the file name says otherwise)"}`],
    ["File size", sizeWithBytes(file.bytes.byteLength)],
  ];
  if (found.width && found.height) rows.push(["Pixel size stored in the file", `${found.width} x ${found.height}`]);
  if (!meta.readable) {
    rows.push(["Hidden information", `Not read: this tool reads the hidden information of ${METADATA_TYPES} files only`]);
    return { title: "Picture information", rows, note: `${file.name}: hidden information is read for ${METADATA_TYPES} files only.` };
  }
  for (const group of ORDER) for (const item of meta.items.filter((i) => i.group === group)) rows.push([`${group}: ${item.label}`, item.value]);
  const hidden = meta.blocks.filter((b) => !b.name.startsWith("Colour profile"));
  for (const block of meta.blocks) rows.push([`Stored block: ${block.name}`, `${block.bytes.toLocaleString("en-US")} bytes`]);
  const onlyTurn = hidden.length === 1 && meta.items.length === 1 && meta.items[0].label === "Stored turn marker";
  const note = meta.location
    ? `${file.name} holds the place where it was taken, plus ${meta.items.length - 1} other details. Remove Image Metadata takes them out.`
    : hidden.length === 0 ? `${file.name} holds no hidden information this tool can find.`
    : onlyTurn ? `${file.name} holds only its right-way-up marker.`
    : `${file.name} holds ${hidden.length === 1 ? "1 block" : `${hidden.length} blocks`} of hidden information and no location.`;
  return { title: "Picture information", rows, note };
});
