// Maps every catalog tool to the kind of input it expects, so the functional
// audit can feed each tool something realistic.
import { readFileSync } from "node:fs";

export const FIXTURES = {
  pdf: "tests/fixtures/sample.pdf",
  image: "tests/fixtures/sample.png",
  jpg: "tests/fixtures/sample.jpg",
  text: "tests/fixtures/sample.txt",
  csv: "tests/fixtures/sample.csv",
  json: "tests/fixtures/sample.json",
  xml: "tests/fixtures/sample.xml",
  excel: "tests/fixtures/sample.xlsx",
};

export function readCatalog(path = "src/lib/toolCategories.ts") {
  const src = readFileSync(path, "utf8");
  const out = [];
  let label = "unknown";
  for (const line of src.split("\n")) {
    const l = line.match(/label:\s*"([^"]+)"/);
    if (l) label = l[1];
    const h = line.match(/href:\s*"\/([^"]+)"/);
    const t = line.match(/title:\s*"([^"]+)"/);
    if (h) out.push({ slug: h[1], title: t ? t[1] : h[1], category: label });
  }
  return out;
}

const startsAny = (s, list) => list.some((p) => s.startsWith(p));

export function kindFor({ slug, category }) {
  const s = slug;
  if (/^jpg-|jpg-to-|-jpg$/.test(s) || s === "jpg-compressor") return "jpg";
  if (s.startsWith("excel-") || s.endsWith("-to-excel") || s.includes("xlsx")) return "excel";
  if (s.startsWith("csv-") || s.endsWith("-to-csv") || s.includes("tsv")) return "csv";
  if (s.startsWith("json-") || s.endsWith("-to-json") || s.includes("yaml")) return "json";
  if (s.startsWith("xml-") || s.endsWith("-to-xml")) return "xml";
  if (s.includes("pdf")) return "pdf";
  if (
    /image|photo|png|webp|heic|svg|bmp|gif|collage|instagram|screenshot|favicon|remove-background|blur|sharpen|pixelate|brightness|contrast|saturation|gamma|threshold|posterize|noise|mosaic|tiler|reflection|perspective|border/.test(
      s
    ) ||
    /Image/.test(category)
  )
    return "image";
  if (startsAny(s, ["word-", "ppt-"]) || /Word|PowerPoint/.test(category)) return "pdf";
  return "text";
}

export function catalogWithKinds(path) {
  return readCatalog(path).map((t) => ({ ...t, kind: kindFor(t) }));
}
