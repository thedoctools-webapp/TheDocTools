import type { EngineContext, EngineResult, FileInput } from "../types";
import { runPictureReport, sizeWithBytes } from "../shared/pictureReport";
import { endingFits, nameEnding, sniffPicture } from "../shared/pictureSniff";

const hex = (bytes: Uint8Array) => Array.from(bytes.subarray(0, 16), (v) => v.toString(16).padStart(2, "0").toUpperCase()).join(" ");

export const run = (input: FileInput[], _options: unknown, ctx: EngineContext): Promise<EngineResult> => runPictureReport(input, ctx, (file) => {
  const found = sniffPicture(file.bytes), ending = nameEnding(file.name), known = found.type !== "unknown";
  const fits = !known ? "Cannot tell: the type is unknown" : ending === "" ? "The name has no ending" : endingFits(file.name, found) ? "Yes" : `No: the name ends in .${ending} but the content is ${found.label}`;
  const rows: [string, string][] = [
    ["Real file type", known ? found.label : "Unknown: not a picture type this tool recognises"],
    ["File name", file.name],
    ["Does the name match the content", fits],
  ];
  if (known) rows.push(["Usual name ending", found.extensions.map((e) => `.${e}`).join(", ")], ["MIME type", found.mime]);
  if (found.width && found.height) rows.push(["Pixel size stored in the file", `${found.width} x ${found.height}`]);
  if (found.orientation && found.orientation >= 5) rows.push(["Stored turn note", `${found.orientation}: shown turned on its side, as ${found.height} x ${found.width}`]);
  if (found.frames !== undefined) rows.push([found.type === "ico" ? "Pictures in the file" : "Frames", String(found.frames)]);
  if (found.animated !== undefined) rows.push(["Animated", found.animated ? "Yes" : "No"]);
  if (found.alpha !== undefined) rows.push(["Header says it holds see-through areas", found.alpha ? "Yes" : "No"]);
  rows.push(["File size", sizeWithBytes(file.bytes.byteLength)], ["First bytes", file.bytes.byteLength ? hex(file.bytes) : "The file is empty"]);
  const note = !known ? `${file.name} is not a picture type this tool recognises.` : endingFits(file.name, found) || ending === "" ? `${file.name} is a ${found.label} file.` : `${file.name} is really a ${found.label} file. Its name does not match.`;
  return { title: "File type", rows, note };
});
