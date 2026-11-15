/**
 * Wave S1 | Multi-tool workflow registry.
 *
 * A workflow is an ordered sequence of tool ids that solves a higher-intent
 * user goal (e.g. "Prepare a scanned contract for email"). Workflows get their
 * own hub page at `/workflows/{slug}` with:
 *   - Answer block + HowTo JSON-LD covering the whole flow.
 *   - Numbered steps that link into each tool.
 *   - ItemList schema referencing the tools in order.
 *
 * They matter for topical authority (they group semantically related tools
 * with an editorialized narrative) and for AI answers (LLMs can cite the
 * whole recipe with links to each step).
 */

export interface WorkflowStep {
  toolId: string;
  /** Why this step exists in the flow. Feeds visible copy + AI answer. */
  purpose: string;
}

export interface Workflow {
  id: string;
  slug: string;
  name: string;
  h1: string;
  answer: string;
  description: string;
  /** Ordered list of tools that make up the workflow. */
  steps: WorkflowStep[];
  /** Audience intent tags feeding /for/{audience} hubs. */
  audience: string[];
  updatedAt: string;
  indexable: boolean;
}

export const WORKFLOWS: Workflow[] = [
  {
    id: "prepare-pdf-for-email",
    slug: "prepare-pdf-for-email",
    name: "Prepare a PDF for email",
    h1: "Prepare a PDF for email in 3 steps",
    answer:
      "To prepare a PDF for email, first merge related files into one document, then compress the PDF to fit typical 25 MB inbox limits, and finally protect it with a password if it contains sensitive content. All three steps run in your browser at DocTools with no upload.",
    description: "Merge, compress, and protect a PDF for email in your browser. No upload, no signup.",
    steps: [
      { toolId: "merge-pdf", purpose: "Combine related attachments into a single document." },
      { toolId: "compress-pdf", purpose: "Shrink the merged PDF under typical inbox size limits." },
      { toolId: "protect-pdf", purpose: "Optionally lock the PDF with a password before sending." },
    ],
    audience: ["professionals", "students"],
    updatedAt: "2026-07-09",
    indexable: true,
  },
  {
    id: "scan-to-searchable-pdf",
    slug: "scan-to-searchable-pdf",
    name: "Turn a scan into a searchable PDF",
    h1: "Turn a scan into a searchable PDF",
    answer:
      "Capture document pages or choose photos to create a PDF, then run OCR to add a hidden text layer. Avoid image-based compression afterward because it removes searchable text.",
    description: "Create a PDF from camera captures or photos, then add searchable text with OCR in your browser.",
    steps: [
      { toolId: "scan-to-pdf", purpose: "Capture document pages or combine photos into a PDF." },
      { toolId: "ocr-pdf", purpose: "Recognize text while preserving the original page images." },
    ],
    audience: ["students", "researchers", "legal"],
    updatedAt: "2026-11-15",
    indexable: true,
  },
  {
    id: "images-to-web-ready",
    slug: "images-to-web-ready",
    name: "Prepare images for the web",
    h1: "Prepare images for the web",
    answer:
      "To prepare images for the web, resize them to the largest dimensions you actually render, convert them to WebP for smaller files, then run a final compression pass to hit your byte budget.",
    description: "Resize, convert to WebP, and compress images in your browser to hit web performance budgets.",
    steps: [
      { toolId: "image-resizer", purpose: "Downscale images to the largest rendered size." },
      { toolId: "png-to-webp", purpose: "Convert to WebP for smaller file sizes across browsers." },
      { toolId: "image-compressor", purpose: "Final compression pass to hit a byte budget." },
    ],
    audience: ["developers", "marketers"],
    updatedAt: "2026-07-09",
    indexable: true,
  },
];

export const WORKFLOW_MAP: Record<string, Workflow> = Object.fromEntries(
  WORKFLOWS.map((w) => [w.id, w]),
);

export const findWorkflow = (id: string) => WORKFLOW_MAP[id];
export const workflowUrl = (w: Workflow) => `/workflows/${w.slug}`;
