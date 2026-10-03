// Warms a tool page's code when its card is hovered or touched, so the click opens instantly.
const pages = import.meta.glob("../pages/**/*.tsx");
const byName = new Map<string, () => Promise<unknown>>();
for (const [path, loader] of Object.entries(pages)) {
  const name = path.split("/").pop()!.replace(/\.tsx$/, "");
  if (!byName.has(name)) byName.set(name, loader);
}
const done = new Set<string>();

const toPascal = (slug: string) =>
  slug.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("");

export function preloadRoute(href: string) {
  const slug = href.split(/[?#]/)[0].replace(/^\/+|\/+$/g, "");
  if (!slug || slug.includes("/") || done.has(slug)) return;
  done.add(slug);
  const loader = byName.get(toPascal(slug));
  if (loader) loader().catch(() => done.delete(slug));
}
