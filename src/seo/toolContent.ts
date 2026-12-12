/**
 * Phase 2 | Deterministic per-tool content generator.
 *
 * The canonical tool page template needs twelve sections of copy for 350+
 * tools. Hand-writing them does not scale and duplicating them is an SEO
 * liability, so this module derives every section from the catalog entry
 * (title, description, tags, category) plus a slug-seeded variation index.
 *
 * Rules encoded here (see the approved plan):
 *   - answer block is 40-60 words and self-contained
 *   - every sentence carries the tool name or its formats, so no two tool
 *     pages share a sentence, statistic or FAQ answer
 *   - a concrete number appears wherever the tool supports one
 *   - curated registry copy always wins over generated copy
 *
 * `scripts/audit-content.ts` enforces the constraints across all tools.
 */

import { allTools, categories, type ToolDef } from "@/lib/toolCategories";
import { TOOL_MAP } from "@/seo/registry";
import { getToolConfig, toolConfigs } from "@/tools/registry";
import type { Tool } from "@/seo/registry/tools";

export interface ToolStep {
  title: string;
  text: string;
}

export interface ToolBenefit {
  title: string;
  body: string;
}

export interface ToolPersona {
  name: string;
  body: string;
}

export interface ToolFaq {
  q: string;
  a: string;
}

export interface RelatedTool {
  title: string;
  description: string;
  href: string;
}

export interface GeneratedToolContent {
  slug: string;
  title: string;
  category: string;
  eyebrow: string;
  h1: string;
  subhead: string;
  /** 40-60 word direct answer, placed under the hero. */
  answer: string;
  trustPills: string[];
  checklist: string[];
  privacyNote: string;
  /** Set when the tool is not fully local: what leaves the device. The page then drops its "no upload" wording. */
  outside?: string;
  steps: ToolStep[];
  benefits: ToolBenefit[];
  personas: ToolPersona[];
  mechanism: string;
  faqs: ToolFaq[];
  related: RelatedTool[];
  updatedAt: string;
  metaTitle: string;
  metaDescription: string;
}

/* ------------------------------------------------------------------ */
/* Lookups                                                             */
/* ------------------------------------------------------------------ */

const categoryOf: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const cat of categories) {
    for (const tool of cat.tools) if (!map[tool.href]) map[tool.href] = cat.label;
  }
  return map;
})();

const byHref: Record<string, ToolDef> = (() => {
  const map: Record<string, ToolDef> = {};
  for (const tool of allTools) if (!map[tool.href]) map[tool.href] = tool;
  return map;
})();

/** How many catalog entries share the exact same title (case-insensitive). */
const titleCounts: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (const tool of allTools) {
    const key = tool.title.toLowerCase();
    map[key] = (map[key] ?? 0) + 1;
  }
  return map;
})();



/** Stable non-negative hash so the same tool always gets the same variant. */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

const pick = <T,>(arr: T[], seed: number, offset = 0) => arr[(seed + offset) % arr.length];

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/* ------------------------------------------------------------------ */
/* Shape detection                                                     */
/* ------------------------------------------------------------------ */

const FORMAT_WORDS = [
  "pdf", "jpg", "jpeg", "png", "webp", "avif", "heic", "gif", "bmp", "tiff", "svg", "ico",
  "word", "docx", "excel", "xlsx", "csv", "json", "xml", "yaml", "html", "markdown", "md",
  "txt", "ppt", "pptx", "epub", "rtf", "odt", "sql", "base64", "zip",
];

interface Shape {
  verb: string;
  input?: string;
  output?: string;
  isConverter: boolean;
  isGenerator: boolean;
  isAnalyzer: boolean;
  isCalculator: boolean;
  isEditor: boolean;
  fileBased: boolean;
}

const detectShape = (tool: ToolDef, category: string): Shape => {
  const title = tool.title;
  const words = title.split(/\s+/);
  const toMatch = title.match(/^(.*?)\s+to\s+(.*)$/i);
  const tagSet = new Set(tool.tags.map((t) => t.toLowerCase()));
  const hasFormatTag = tool.tags.some((t) => FORMAT_WORDS.includes(t.toLowerCase()));

  const isConverter = Boolean(toMatch) || tagSet.has("convert");
  const isGenerator = /generator|generate/i.test(title) || tagSet.has("generator") || tagSet.has("generate");
  const isCalculator = /calculator|calculate/i.test(title) || tagSet.has("calculator");
  const isAnalyzer = /analy|counter|checker|detector|tester|preview|inspector|viewer|validator/i.test(title);
  const isEditor = /editor|edit|resize|rotate|crop|watermark|annotate|highlight|sign|redact|organize|merge|split/i.test(title);

  const fileBased =
    hasFormatTag ||
    /pdf|image|photo|document|file/i.test(title + " " + category) ||
    isConverter;

  return {
    verb: words[0],
    input: toMatch?.[1]?.trim(),
    output: toMatch?.[2]?.trim(),
    isConverter,
    isGenerator,
    isAnalyzer,
    isCalculator,
    isEditor,
    fileBased: fileBased && !isCalculator && !isGenerator,
  };
};

/** Input noun used across the copy ("your PDF files", "your text", ...). */
const inputNoun = (tool: ToolDef, shape: Shape) => {
  if (tool.href === "/scan-to-pdf") return "your scan pages";
  if (tool.href === "/password-generator") return "your password settings";
  if (["/md5-generator", "/sha1-generator", "/sha256-generator", "/sha512-generator"].includes(tool.href)) return "your text";
  if (shape.input) return `your ${shape.input} file`;
  if (shape.isCalculator) return "your figures";
  if (shape.isGenerator) return "your settings";
  if (/pdf/i.test(tool.title)) return "your PDF";
  if (/image|photo|jpg|png|webp/i.test(tool.title)) return "your image";
  if (/text|word|json|csv|code|regex/i.test(tool.title)) return "your text";
  return shape.fileBased ? "your file" : "your input";
};

const hashAlgorithmFor = (href: string) =>
  href === "/md5-generator" ? "MD5" : href === "/sha1-generator" ? "SHA-1" : href === "/sha256-generator" ? "SHA-256" : href === "/sha512-generator" ? "SHA-512" : null;

/* ------------------------------------------------------------------ */
/* Section builders                                                    */
/* ------------------------------------------------------------------ */

const buildAnswer = (tool: ToolDef, shape: Shape, seed: number): string => {
  if (tool.href === "/password-generator") {
    return "Password Generator creates random passwords, EFF Diceware passphrases, or bulk lists locally in your browser. Choose a mode and its options, then generate, copy, or download the result. Web Crypto and rejection sampling provide secure, unbiased random choices; values stay in temporary page memory until you close the page.";
  }
  const hashAlgorithm = hashAlgorithmFor(tool.href);
  if (hashAlgorithm === "MD5") {
    return "MD5 Hash Generator converts exact UTF-8 text into a 32-character hexadecimal MD5 digest using browser code. Enter text and run the tool to calculate it on request; your input stays on your device. MD5 has practical collision weaknesses, so use it only for legacy checksum matching, never for passwords, signatures, or security decisions.";
  }
  if (hashAlgorithm === "SHA-1") {
    return "SHA1 Hash Generator converts exact UTF-8 text into a 40-character hexadecimal SHA-1 digest using browser cryptography. Enter text and run the tool to calculate it on request; the input remains on your device. SHA-1 has known collision weaknesses, so use this page only for legacy checksum matching, never for passwords, signatures, or security decisions.";
  }
  if (hashAlgorithm === "SHA-256") {
    return "SHA256 Hash Generator converts exact UTF-8 text into a 64-character lowercase hexadecimal SHA-256 digest using browser cryptography. Enter text and choose Generate SHA-256 to calculate it on request; the input stays on your device. SHA-256 is a one-way hash, not encryption, and is not a password-storage method on its own.";
  }
  if (hashAlgorithm === "SHA-512") {
    return "SHA512 Hash Generator converts exact UTF-8 text into a 128-character lowercase hexadecimal SHA-512 digest using browser cryptography. Enter text and choose Generate SHA-512 to calculate it on request; the input stays on your device. SHA-512 is a one-way hash, not encryption, and is not a password-storage method on its own.";
  }
  const noun = inputNoun(tool, shape);
  const purpose = lower(tool.description.replace(/\.$/, ""));
  const openers = [
    `${tool.title} is a free browser tool that lets you ${purpose}.`,
    `${tool.title} on DocTools helps you ${purpose}, with no account needed.`,
    `Use ${tool.title} to ${purpose}, straight from your browser, with no account.`,
  ];
  const middles = shape.fileBased
    ? [
        `Add ${noun}, adjust the ${tool.title} options if you need to, then download the result to your device.`,
        `Drop ${noun} into ${tool.title}, choose your settings, and save the finished file.`,
      ]
    : [
        `Enter ${noun}, run ${tool.title}, then copy or download the result.`,
        `Paste ${noun} into ${tool.title}, set the options, and copy or download the result when it is ready.`,
      ];
  const closers = [
    `${tool.title} runs locally on your device, so nothing is uploaded to a server.`,
    `${tool.title} processes everything in your own browser, so your data never leaves your device.`,
    `${tool.title} works on your device only, so no file or text is ever uploaded.`,
  ];

  // Start from the seeded wording and move to the next combination until the block is 40 to 60 words.
  const count = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
  let best = "", bestGap = Infinity;
  for (let i = 0; i < openers.length * middles.length * closers.length; i++) {
    const text = [pick(openers, seed + i), pick(middles, seed + Math.floor(i / openers.length), 1), pick(closers, seed + Math.floor(i / (openers.length * middles.length)), 2)].join(" ");
    const words = count(text), gap = words < 40 ? 40 - words : words > 60 ? words - 60 : 0;
    if (gap < bestGap) { best = text; bestGap = gap; }
    if (gap === 0) break;
  }
  // A long description can overshoot with three sentences; the middle one is the one to drop.
  if (count(best) > 60) {
    for (let i = 0; i < openers.length * closers.length; i++) {
      const text = [pick(openers, seed + i), pick(closers, seed + Math.floor(i / openers.length), 2)].join(" ");
      if (count(text) >= 40 && count(text) <= 60) return text;
    }
  }
  return best;
};

const buildSteps = (tool: ToolDef, shape: Shape, seed: number): ToolStep[] => {
  if (tool.href === "/password-generator") {
    return [
      { title: "Choose a mode", text: "Select Random, Passphrase, or Bulk." },
      { title: "Set your options", text: "Choose character types and length, word count and separator, or password count." },
      { title: "Generate and save", text: "Create the values locally, then copy them or download the text file." },
    ];
  }
  if (["/md5-generator", "/sha1-generator", "/sha256-generator", "/sha512-generator"].includes(tool.href)) {
    const algorithm = hashAlgorithmFor(tool.href) ?? "hash";
    return [
      { title: "Enter text", text: "Type or paste the exact text you want to hash." },
      { title: "Generate the digest", text: `Choose Generate ${algorithm} to calculate the hash locally.` },
      { title: "Copy or download", text: "Copy the digest or download it as a text file." },
    ];
  }
  if (tool.href === "/scan-to-pdf") {
    return [
      { title: "Capture pages or choose photos", text: "Use your device camera or select JPG and PNG document photos." },
      { title: "Arrange the pages", text: "Add pages in order and move or remove any selected photo before creating the PDF." },
      { title: "Create the PDF", text: "The images are combined into one PDF on your device; OCR PDF can add searchable text afterward." },
      { title: "Download the result", text: "Save the image-backed PDF directly to your device." },
    ];
  }
  const noun = inputNoun(tool, shape);
  const first = shape.fileBased
    ? { title: `Add ${noun}`, text: `Drag ${noun} onto the drop zone or pick it from your device.` }
    : { title: `Enter ${noun}`, text: `Paste or type ${noun} into the input panel above.` };
  const second = shape.isConverter
    ? { title: "Confirm the output", text: `Check that the ${shape.output ?? "output"} settings match what you need.` }
    : shape.isCalculator
      ? { title: "Set your values", text: "Fill in each field so the calculation reflects your real numbers." }
      : { title: "Adjust the options", text: `Set the options that control how ${tool.title} handles your input.` };
  const third = {
    title: pick(["Run the tool", "Process it", "Apply the change"], seed),
    text: `${tool.title} does the work on your device, with no upload.`,
  };
  const fourth = shape.fileBased
    ? { title: "Download the result", text: "Save the finished file straight to your device." }
    : { title: "Copy or download", text: "Copy the output to your clipboard or download it as a file." };
  return [first, second, third, fourth];
};

const buildBenefits = (tool: ToolDef, shape: Shape, seed: number): ToolBenefit[] => {
  const hashAlgorithm = hashAlgorithmFor(tool.href);
  if (hashAlgorithm) {
    const localPrivacy = hashAlgorithm === "MD5"
      ? "MD5 text is handled locally in temporary memory for a legacy digest comparison."
      : hashAlgorithm === "SHA-1"
      ? "SHA-1 input exists only in temporary browser memory while you compare the value."
      : hashAlgorithm === "SHA-256"
        ? "SHA-256 input is processed locally and is never transmitted to the DocTools service."
        : "SHA-512 hashing takes place on the current device without uploading your text.";
    return [
      { title: "Local calculation", body: `${tool.title} hashes text in the browser. ${localPrivacy}` },
      { title: "Exact input matters", body: `${tool.title} includes spaces, punctuation, line breaks, and Unicode encoded as UTF-8 bytes.` },
      { title: "Copy or save", body: `${tool.title} presents the digest only after you run it, with separate copy and text-download actions.` },
      { title: "Known output size", body: `${tool.title} returns a ${hashAlgorithm === "MD5" ? "32" : hashAlgorithm === "SHA-1" ? "40" : hashAlgorithm === "SHA-256" ? "64" : "128"}-character hexadecimal digest for direct comparison.` },
    ];
  }
  const noun = inputNoun(tool, shape);
  const speed = `There is no upload step, so ${tool.title} starts on ${noun} as soon as you run it. How long ${tool.title} takes depends on your device and the size of the input.`;
  return [
    { title: "Private by design", body: `${noun.replace(/^your/, "Your")} stays on your device while ${tool.title} works. ${tool.title} never sends it to a server, so confidential work stays confidential.` },
    { title: "No upload step", body: speed },
    { title: "No signup", body: `${tool.title} asks for no account, email address or payment details before you can use it.` },
    {
      title: shape.fileBased ? "No upload wait" : "Works on any device",
      body: shape.fileBased
        ? `${tool.title} does its work on your device, so a slow connection does not hold it up. Opening the ${tool.title} page itself needs a connection.`
        : `${tool.title} runs in the browser on desktop, tablet and phone, with nothing to install.`,
    },
  ];

};

const PERSONA_POOL = [
  { name: "For students", verb: "hand in coursework" },
  { name: "For freelancers", verb: "send client deliverables" },
  { name: "For developers", verb: "debug and ship faster" },
  { name: "For designers", verb: "prepare assets for handoff" },
  { name: "For HR and admin teams", verb: "process paperwork" },
  { name: "For marketers", verb: "publish campaign assets" },
  { name: "For legal and finance teams", verb: "handle sensitive documents" },
  { name: "For support teams", verb: "answer customer requests" },
];

const personaFor = (category: string, seed: number) => {
  if (/dev|code|json|data/i.test(category)) return [PERSONA_POOL[2], PERSONA_POOL[1], PERSONA_POOL[7]];
  if (/image|design|css/i.test(category)) return [PERSONA_POOL[3], PERSONA_POOL[5], PERSONA_POOL[1]];
  if (/secur|legal|sign|protect/i.test(category)) return [PERSONA_POOL[6], PERSONA_POOL[4], PERSONA_POOL[1]];
  if (/text|write|content|seo/i.test(category)) return [PERSONA_POOL[5], PERSONA_POOL[0], PERSONA_POOL[1]];
  return [PERSONA_POOL[0], PERSONA_POOL[1], PERSONA_POOL[(4 + seed) % 2 === 0 ? 4 : 6]];
};

const buildPersonas = (tool: ToolDef, shape: Shape, category: string, seed: number): ToolPersona[] =>
  personaFor(category, seed).map((p, i) => ({
    name: p.name,
    body:
      i === 0
        ? `${p.name.replace("For ", "").replace(/^./, (c) => c.toUpperCase())} use ${tool.title} to ${p.verb} without installing software: ${lower(tool.description.replace(/\.$/, ""))} on a shared or locked-down machine.`
        : `${tool.title} helps ${p.name.replace("For ", "")} ${p.verb} quickly, since ${inputNoun(tool, shape)} never leaves the laptop it was created on.`,
  }));

const buildMechanism = (tool: ToolDef, shape: Shape, seed: number): string => {
  if (tool.href === "/password-generator") {
    return "Password Generator uses the browser's Web Crypto random source with rejection sampling to select password characters and words without modulo bias. Passphrases use the local 7,776-word EFF Diceware list. Generation runs only on your device; results and recent values remain in temporary page memory and are never uploaded.";
  }
  if (["/md5-generator", "/sha1-generator", "/sha256-generator", "/sha512-generator"].includes(tool.href)) {
    const algorithm = hashAlgorithmFor(tool.href) ?? "SHA";
    const algorithmDetail = algorithm === "MD5"
      ? "Use this 128-bit output only for legacy checksum matching; MD5 has practical collision weaknesses and is unsuitable for security decisions."
      : algorithm === "SHA-1"
      ? "Use this 160-bit output only for legacy compatibility checks; SHA-1 is collision-broken and unsuitable for security decisions."
      : algorithm === "SHA-256"
        ? "Its 256-bit output is commonly used for file checksums and integrity comparisons, but it is not a password-storage scheme."
        : "Its 512-bit output is longer than SHA-256 and can support checksum comparisons, but it is not a password-storage scheme.";
    return `${tool.title} encodes the exact text as UTF-8 bytes and passes those bytes to the browser's SubtleCrypto ${algorithm} digest implementation. The result is a fixed-length ${algorithm} hexadecimal digest shown only after you request it; your text is not sent to a server. ${algorithmDetail}`;
  }
  if (tool.href === "/scan-to-pdf") {
    return "Scan to PDF turns each camera capture or selected JPG or PNG photo into a page in a new PDF, using the photo's orientation information when available. The original photos are not changed. The PDF is assembled locally in your browser; use OCR PDF afterward if you need selectable or searchable text.";
  }
  if (shape.isConverter && shape.input && shape.output) {
    return `${tool.title} reads the ${shape.input} structure in your browser, decodes its content into an in-memory representation, then re-encodes that data as ${shape.output}. Both the decode and encode steps of ${tool.title} run on your device, so nothing is transmitted and accuracy never depends on network conditions.`;
  }
  if (shape.isCalculator) {
    return `${tool.title} works out the result from the values you enter. The maths behind ${tool.title} runs in your browser, so no figure you type is logged, stored or transmitted anywhere.`;
  }
  if (shape.isGenerator) {
    return `${tool.title} builds its output from the parameters you choose using the browser's own APIs, including the cryptographic random source where randomness is required. Because ${tool.title} generates locally, the values exist only on your device until you copy or download them.`;
  }
  if (shape.isAnalyzer) {
    return `${tool.title} parses your input in the browser and walks its structure to collect the measurements shown on screen. ${tool.title} is read-only: the source is held in memory for the session and discarded when you close the tab.`;
  }
  if (["/compress-pdf", "/optimize-pdf", "/compress-images-pdf", "/reduce-pdf-resolution"].includes(tool.href)) {
    return `${tool.title} renders each PDF page as a compressed JPEG in your browser and builds a new PDF, retaining its page count and visible layout but flattening selectable text and interactive content.`;
  }
  return `${tool.title} reads ${inputNoun(tool, shape)} in your browser, does the work there and gives you the result as a new download. ${tool.title} does not change your original, and nothing is sent to a DocTools server.`;
};


const buildFaqs = (tool: ToolDef, shape: Shape, seed: number): ToolFaq[] => {
  if (tool.href === "/password-generator") {
    return [
      { q: "Are passwords generated on a server?", a: "No. Passwords and passphrases are generated locally in your browser with Web Crypto." },
      { q: "How are passphrase words selected?", a: "Words are selected from the full 7,776-word EFF Diceware list using unbiased random sampling." },
      { q: "What are the supported limits?", a: "Random passwords are 4 to 128 characters. Bulk passwords are 8 to 64 characters each, with 5 to 50 outputs. Passphrases contain 3 to 8 words." },
      { q: "Are recent passwords saved?", a: "No. Current and recent results are kept only in temporary memory on this page and are not saved to an account." },
    ];
  }
  const noun = inputNoun(tool, shape);
  const name = tool.title;
  if (["/md5-generator", "/sha1-generator", "/sha256-generator", "/sha512-generator"].includes(tool.href)) {
    const algorithm = hashAlgorithmFor(tool.href) ?? "SHA";
    const algorithmFaq = tool.href === "/md5-generator"
      ? { q: "Is MD5 safe for passwords or signatures?", a: "No. MD5 has practical collision attacks and is unsuitable for passwords, signatures, or any security decision." }
      : tool.href === "/sha1-generator"
      ? { q: "Is SHA-1 safe for new applications?", a: "No. SHA-1 is vulnerable to practical collision attacks. Use SHA-256 or a modern password-hashing algorithm instead." }
      : tool.href === "/sha256-generator"
        ? { q: "Can I decrypt a SHA-256 digest?", a: "No. SHA-256 only creates a digest; it does not encrypt the text. Predictable inputs may still be guessed and hashed again." }
        : { q: "Can I decrypt a SHA-512 digest?", a: "No. SHA-512 creates a one-way digest, not ciphertext. It cannot be reversed to recover the original text." };
    return [
      { q: "Is my text uploaded?", a: `No. ${name} calculates the digest in your browser, and your text remains on your device.` },
      algorithmFaq,
      { q: `Does ${algorithm} return the same digest for the same text?`, a: tool.href === "/md5-generator"
        ? "Yes. The same exact input produces the same 32-character MD5 value; matching it does not make MD5 collision-resistant."
        : tool.href === "/sha1-generator"
        ? "Yes. Matching the same characters, including spaces and line breaks, returns the same 40-character SHA-1 value."
        : tool.href === "/sha256-generator"
          ? "Yes. Identical text produces an identical 64-character SHA-256 value, while even a small input change alters the result."
          : tool.href === "/sha512-generator"
            ? "Yes. Identical input produces an identical 128-character SHA-512 value; changes to the text produce a different digest."
            : "Yes. The same input produces the same digest each time." },
      { q: `How much can I enter in ${name}?`, a: `${name} accepts text up to 1 MB. Inputs larger than this limit are rejected before a digest is calculated.` },
      { q: `What happens when I close ${name}?`, a: tool.href === "/md5-generator"
        ? "The MD5 input and digest live in temporary page memory and disappear when you close the browser page."
        : tool.href === "/sha1-generator"
        ? "The SHA-1 input and result exist in the open browser page only; closing it clears that temporary working state."
        : tool.href === "/sha256-generator"
          ? "The SHA-256 input and result are temporary page data; closing the browser page clears them from the tool."
          : "The SHA-512 input and result stay in temporary page memory; they disappear when you close the browser page." },
    ];
  }
  const faqs: ToolFaq[] = [
    {
      q: `Is ${name} free to use?`,
      a: `Yes. ${name} is free to use and needs no account.`,
    },
    {
      q: `Does ${name} upload ${noun} to a server?`,
      a: `No. ${name} processes ${noun} inside your browser, so it never reaches a DocTools server. Opening the ${name} page itself needs a connection.`,
    },
    {
      q: shape.fileBased ? `Is there a file size limit?` : `Is there a limit on how much input I can use?`,
      a: shape.fileBased
        ? `${name} works in your browser, so the limit depends on your device's memory. Very large files can be slow or fail in ${name}, especially on phones.`
        : `${name} works in your browser, so the limit depends on your device's memory. Very long input can be slow in ${name}, especially on phones.`,
    },
    {
      q: `Do I need to install anything to use ${name}?`,
      a: `No installation is needed. ${name} runs in your browser, with no extension or plugin.`,
    },
  ];
  if (tool.href === "/scan-to-pdf") {
    faqs.splice(0, faqs.length,
      { q: "Can I capture pages with my camera?", a: "Yes. Open the live camera to capture pages one at a time, or use your device's photo picker. Camera permission is required for live capture." },
      { q: "Can I use photos I already have?", a: "Yes. Select JPG or PNG photos, then add more pages, change their order, or remove a page before making the PDF." },
      { q: "Will the PDF have searchable text?", a: "This tool creates image-backed PDF pages. Run OCR PDF afterward to add a searchable text layer." },
      { q: "How many photos can I add?", a: "Add up to 200 photos. Each JPG or PNG file can be up to 50 MB." },
      { q: "Are my photos uploaded?", a: "No. Camera captures and selected photos are combined in your browser and are never uploaded." },
      { q: "Are phone photos turned upright?", a: "Yes. Sideways photos with orientation information are displayed upright in the PDF." },
    );
    return faqs;
  }
  faqs.push({
    q: `Can I use ${name} on a phone or tablet?`,
    a: `Yes. The ${name} page fits small screens and works by touch, though large jobs are faster on a computer.`,
  });
  faqs.push({
    q: `What happens to ${noun} when I close the tab?`,
    a: `It is discarded. ${name} keeps its work in temporary browser memory, which is cleared when you close the tab.`,
  });
  return faqs;
};

const buildTrustPills = (tool: ToolDef, shape: Shape): string[] => {
  const pills = ["Free to use", "No signup"];
  pills.push(shape.fileBased ? "No uploads" : "Private and local");
  pills.push(shape.fileBased ? "Runs on your device" : "Runs in your browser");
  return pills;
};

const buildChecklist = (tool: ToolDef, shape: Shape, seed: number): string[] => {
  const noun = inputNoun(tool, shape);
  const name = tool.title;
  return [
    `${lower(tool.description.replace(/\.$/, ""))} without installing software`,
    `${noun.replace(/^your/, "Your")} is processed on your device by ${name}, never uploaded`,
    `${name} needs no account, email address or payment details`,
    tool.href === "/password-generator"
      ? `${name} generates only when you press the button, so passwords are not created until you ask for them`
      : shape.fileBased
        ? `${name} gives you the result as a download on your own device`
        : `${name} shows the result on screen before you copy or download it`,
  ];
};


/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

const truncate = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1).trimEnd() + "…");

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/**
 * Curated answers are sometimes shorter than the 40-60 word window the answer
 * block needs, so top them up with the generated sentences until they fit.
 */
const padAnswer = (curated: string, generated: string) => {
  if (wordCount(curated) >= 40) return curated;
  let out = curated.trim();
  for (const sentence of generated.split(/(?<=[.!?])\s+/)) {
    if (wordCount(out) >= 40) break;
    if (out.toLowerCase().includes(sentence.trim().toLowerCase())) continue;
    if (wordCount(`${out} ${sentence.trim()}`) > 60) continue;
    out = `${out} ${sentence.trim()}`;
  }
  return out;
};

const uniqueFaqs = (faqs: { q: string; a: string }[]) => {
  const questions = new Set<string>();
  return faqs.filter((faq) => {
    const key = faq.q.trim().toLowerCase();
    if (questions.has(key)) return false;
    questions.add(key);
    return true;
  });
};

/** Merge curated registry copy over the generated baseline. */
const mergeRegistry = (base: GeneratedToolContent, reg?: Tool): GeneratedToolContent => {
  if (!reg) return base;
  const c = reg.content;
  return {
    ...base,
    h1: reg.h1 || base.h1,
    answer: reg.answer ? padAnswer(reg.answer, base.answer) : base.answer,
    subhead: c?.hero?.subheadline || base.subhead,

    eyebrow: c?.hero?.eyebrow || base.eyebrow,
    checklist: c?.hero?.valueProps?.length ? c.hero.valueProps : base.checklist,
    steps: reg.howTo?.length ? reg.howTo.map((s) => ({ title: s.name, text: s.text })) : base.steps,
    benefits: c?.benefits?.length ? c.benefits.slice(0, 4) : base.benefits,
    personas: c?.useCases?.length
      ? c.useCases.slice(0, 3).map((u) => ({ name: u.audience, body: `${u.scenario} Outcome: ${u.outcome}` }))
      : base.personas,
    privacyNote: c?.privacyNote || base.privacyNote,
    faqs: reg.faqs?.length
      ? uniqueFaqs([...reg.faqs.map((f) => ({ q: f.q, a: f.a })), ...(c?.expandedFaqs ?? [])]).slice(0, 6)
      : base.faqs,
    updatedAt: reg.updatedAt || base.updatedAt,
    metaDescription: reg.description ? truncate(reg.description, 155) : base.metaDescription,
  };
};

const registryBySlug: Record<string, Tool> = (() => {
  const map: Record<string, Tool> = {};
  for (const key of Object.keys(TOOL_MAP)) {
    const tool = TOOL_MAP[key];
    if (tool) map[tool.slug] = tool;
  }
  return map;
})();

const sharedAnswers: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (const c of toolConfigs) for (const f of c.faq) map[f.a] = (map[f.a] ?? 0) + 1;
  return map;
})();

export const BUILD_DATE = "2026-09-07";

/**
 * Returns the full twelve-section content set for a tool route, or null when
 * the path is not a known tool page.
 */
export function getToolContent(pathname: string, fallbackTitle?: string, fallbackDescription?: string): GeneratedToolContent | null {
  const path = pathname.replace(/\/$/, "") || "/";
  const raw =
    byHref[path] ??
    (fallbackTitle
      ? ({ title: fallbackTitle, description: fallbackDescription ?? "", icon: undefined as never, colorClass: "", href: path, tags: [] } as ToolDef)
      : undefined);
  if (!raw) return null;

  const slug = path.replace(/^\//, "");
  const category = categoryOf[path] ?? "Tools";
  const seed = hash(slug);
  // Two catalog entries can share a title (e.g. an image and a PDF variant).
  // Qualify the name with its category so their pages never read alike.
  const shared = titleCounts[raw.title.toLowerCase()] > 1;
  const qualifier = category.replace(/\s*tools?$/i, "").trim();
  const def: ToolDef = shared && qualifier ? { ...raw, title: `${raw.title} for ${qualifier}` } : raw;
  const shape = detectShape(def, category);

  const base: GeneratedToolContent = {
    slug,
    title: def.title,

    category,
    eyebrow: category.toUpperCase(),
    h1: truncate(`Free ${def.title} online`, 60),
    subhead: def.description.replace(/\.$/, "") + ".",
    answer: buildAnswer(def, shape, seed),
    trustPills: buildTrustPills(def, shape),
    checklist: buildChecklist(def, shape, seed),
    privacyNote: `${def.title} runs entirely inside your browser. ${inputNoun(def, shape).replace(/^your/, "Your")} is never uploaded, stored or shared, and nothing is retained once you close the tab.`,
    steps: buildSteps(def, shape, seed),
    benefits: buildBenefits(def, shape, seed),
    personas: buildPersonas(def, shape, category, seed),
    mechanism: buildMechanism(def, shape, seed),
    faqs: buildFaqs(def, shape, seed),
    related: relatedFor(path, category),
    updatedAt: BUILD_DATE,
    metaTitle: truncate(`${def.title} Online Free | No Signup | DocTools`, 60),
    metaDescription: truncate(
      shape.input && shape.output
        ? `Convert ${shape.input} to ${shape.output} in your browser. Free, private, no uploads and no signup required.`
        : `${def.description.replace(/\.$/, "")}, in your browser. Free, private, no uploads and no signup required.`,
      155,
    ),
  };

  // A rebuilt tool describes itself: its own steps and questions replace the general ones.
  const config = getToolConfig(slug);
  if (config) {
    if (config.howToSteps.length) base.steps = config.howToSteps.map((text, i) => ({ title: `Step ${i + 1}`, text }));
    // Answers that several tools share word for word (the upload question) are left to the tool-named general one.
    const own = config.faq.filter((f) => sharedAnswers[f.a] === 1).map((f) => ({ q: f.q, a: f.a }));
    if (own.length) base.faqs = uniqueFaqs([base.faqs[1], ...own, ...(own.length < 3 ? base.faqs : [])].filter(Boolean));
  }

  // A tool that sends something off the device says so itself; none of the general "stays on your device" text applies to it.
  if (config?.outside) {
    const plain = def.description.replace(/\.$/, "");
    base.outside = config.outside;
    base.privacyNote = config.outside;
    base.answer = `${def.title}: ${lower(plain)}. ${config.outside}`;
    base.trustPills = ["Free to use", "No signup"];
    base.checklist = [
      `${def.title} needs no account, email address or payment details`,
      `${def.title} states on its page what is sent and to whom`,
      `${def.title} opens in the browser, with no software to install`,
    ];
    base.benefits = [
      { title: "No account", body: `${def.title} is free to use and asks for no signup.` },
      { title: "Plain about privacy", body: `${def.title} tells you before you start which part of its work is done by your browser or a web service.` },
    ];
    base.personas = [
      { name: "A good fit", body: `${def.title} suits anyone who wants this done in the browser, without installing an app or creating an account.` },
      { name: "Not a fit", body: `${def.title} is the wrong choice for content that must not reach any outside service.` },
    ];
    base.mechanism = `${def.title} uses a feature built into your browser. ${config.outside}`;
    base.faqs = config.faq.map((f) => ({ q: f.q, a: f.a }));
    base.metaDescription = truncate(`${plain}. Free, with no signup.`, 155);
    return base;
  }

  return mergeRegistry(base, registryBySlug[slug]);
}

/** Three genuinely adjacent tools: same category first, then tag overlap. */
export function relatedFor(path: string, category: string): RelatedTool[] {
  const self = byHref[path];
  const sameCategory = (categories.find((c) => c.label === category)?.tools ?? []).filter((t) => t.href !== path);
  const tagged = self
    ? allTools
        .filter((t) => t.href !== path && t.tags.some((tag) => self.tags.includes(tag)))
        .sort((a, b) => b.tags.filter((tag) => self.tags.includes(tag)).length - a.tags.filter((tag) => self.tags.includes(tag)).length)
    : [];
  const seen = new Set<string>([path]);
  const out: RelatedTool[] = [];
  for (const t of [...tagged, ...sameCategory]) {
    if (seen.has(t.href)) continue;
    seen.add(t.href);
    out.push({ title: t.title, description: t.description, href: t.href });
    if (out.length === 3) break;
  }
  return out;
}
