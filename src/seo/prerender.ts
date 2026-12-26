/**
 * Pure HTML writers for the build-time copies of pages
 * (scripts/prerender-tools.ts). No file access here, so the rules are tested
 * in Node: one title, one description, one canonical per page, and every tag
 * the build adds is marked `data-prerender` so the live app can tell them
 * apart from its own.
 */
export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface PrerenderInput {
  /** Absolute address of this page. */
  canonical: string;
  /** Leave out to keep the fallback page's title and description. */
  title?: string;
  description?: string;
  jsonLd?: unknown;
  ogType?: "website" | "article";
  ogImage?: string;
  /** Extra head tags, already escaped. */
  extraHead?: string[];
  /** HTML placed inside #root; React replaces it when the app starts. */
  body?: string;
}

/** Remove the fallback page's own copies of the tags a page replaces. */
export function stripShellHead(shell: string, withText: boolean): string {
  let html = shell
    .replace(/[ \t]*<link\s+rel="canonical"[^>]*>\n?/gi, "")
    .replace(/[ \t]*<meta\s+property="og:(type|url)"[^>]*>\n?/gi, "");
  if (withText) {
    html = html
      .replace(/[ \t]*<title>[\s\S]*?<\/title>\n?/i, "")
      .replace(/[ \t]*<meta\s+name="description"[^>]*>\n?/gi, "")
      .replace(/[ \t]*<meta\s+property="og:(title|description)"[^>]*>\n?/gi, "")
      .replace(/[ \t]*<meta\s+name="twitter:(title|description)"[^>]*>\n?/gi, "");
  }
  return html;
}

export function renderPrerenderedPage(shell: string, input: PrerenderInput): string {
  const withText = Boolean(input.title && input.description);
  const tags: string[] = [];
  if (withText) {
    const t = escapeHtml(input.title!);
    const d = escapeHtml(input.description!);
    tags.push(
      `<title>${t}</title>`,
      `<meta name="description" content="${d}" data-prerender="true" />`,
      `<meta property="og:title" content="${t}" data-prerender="true" />`,
      `<meta property="og:description" content="${d}" data-prerender="true" />`,
      `<meta name="twitter:title" content="${t}" data-prerender="true" />`,
      `<meta name="twitter:description" content="${d}" data-prerender="true" />`,
    );
  }
  tags.push(
    `<link rel="canonical" href="${escapeHtml(input.canonical)}" data-prerender="true" />`,
    `<meta property="og:type" content="${input.ogType ?? "website"}" data-prerender="true" />`,
    `<meta property="og:url" content="${escapeHtml(input.canonical)}" data-prerender="true" />`,
    ...(input.extraHead ?? []),
  );
  if (input.ogImage) {
    tags.push(`<meta property="og:image" content="${escapeHtml(input.ogImage)}" data-prerender="true" />`, `<meta name="twitter:image" content="${escapeHtml(input.ogImage)}" data-prerender="true" />`);
  }
  if (input.jsonLd) {
    // "<" is escaped so text inside the data can never close the script tag.
    const json = JSON.stringify(input.jsonLd).replace(/</g, "\\u003c");
    tags.push(`<script type="application/ld+json" data-prerender="true">${json}</script>`);
  }

  const stripped = input.ogImage ? shell.replace(/[ \t]*<meta\s+(?:property="og:image"|name="twitter:image")[^>]*>\n?/gi, "") : shell;
  let html = stripShellHead(stripped, withText).replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
  if (input.body) {
    html = html.replace(/<div id="root">[\s\S]*?<\/div>/, () => `<div id="root">${input.body}</div>`);
  }
  return html;
}

/** A retired address: forwards at once, for readers that do not run the app. */
export function renderForwardingPage(shell: string, targetUrl: string, label = "all tools"): string {
  return renderPrerenderedPage(shell, {
    canonical: targetUrl,
    extraHead: [`<meta http-equiv="refresh" content="0; url=${escapeHtml(targetUrl)}" data-prerender="true" />`],
    body: `<main><p>This page has moved. <a href="${escapeHtml(targetUrl)}">Continue to ${escapeHtml(label)}</a>.</p></main>`,
  });
}
