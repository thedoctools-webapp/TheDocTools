// Builds public/licences/third-party.json from the installed packages listed
// under "dependencies" in package.json: name, version, licence, source link
// and the licence text shipped inside each package. Run after any dependency
// change: `bun scripts/generate-licences.mjs`.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const LICENCE_FILE = /^(licen[cs]e|copying|notice)(\.|-|$)/i;

function repoUrl(repository, homepage) {
  let url = typeof repository === "string" ? repository : repository?.url;
  if (!url) return homepage ?? null;
  url = url.replace(/^git\+/, "").replace(/^git:\/\//, "https://").replace(/^ssh:\/\/git@/, "https://").replace(/\.git$/, "");
  if (/^github:/.test(url)) url = "https://github.com/" + url.slice(7);
  if (/^[\w.-]+\/[\w.-]+$/.test(url)) url = "https://github.com/" + url;
  return /^https?:\/\//.test(url) ? url : homepage ?? null;
}

function licenceName(meta) {
  const l = meta.license ?? meta.licenses;
  if (!l) return "Not stated";
  if (typeof l === "string") return l;
  if (Array.isArray(l)) return l.map((x) => x.type ?? x).join(" OR ");
  return l.type ?? "Not stated";
}

const out = [];
for (const name of Object.keys(pkg.dependencies).sort((a, b) => a.localeCompare(b))) {
  const dir = path.join(root, "node_modules", name);
  if (!fs.existsSync(path.join(dir, "package.json"))) {
    throw new Error(`Package not installed: ${name}`);
  }
  const meta = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const files = fs.readdirSync(dir).filter((f) => LICENCE_FILE.test(f) && fs.statSync(path.join(dir, f)).isFile()).sort();
  const text = files.map((f) => fs.readFileSync(path.join(dir, f), "utf8").trim()).join("\n\n----\n\n");
  out.push({
    name,
    version: meta.version,
    licence: licenceName(meta),
    source: repoUrl(meta.repository, meta.homepage),
    text: text || null,
  });
}

fs.mkdirSync(path.join(root, "public/licences"), { recursive: true });
fs.writeFileSync(path.join(root, "public/licences/third-party.json"), JSON.stringify(out));
const missing = out.filter((p) => !p.text).map((p) => p.name);
console.log(`${out.length} packages written; without a licence file in the package: ${missing.length ? missing.join(", ") : "none"}`);
