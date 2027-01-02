// Shared shell for tools built on the src/tools/<slug>/ pattern.
// Input (keyboard-operable dropzone) -> options -> processing (progress + cancel)
// -> result (before/after + download) | error (plain text + retry).
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowUp, Download, FileText, RotateCcw, ShieldCheck, Upload, X } from "lucide-react";
import ToolPageShell from "@/components/ToolPageShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { allTools } from "@/lib/toolCategories";
import { logger as appLogger } from "@/lib/logger";
import { safeError } from "../shared/safeLog";
import type { EngineContext, EngineResult, EngineSuccess, FileInput, ToolConfig, ToolReport } from "../types";

type Stage = "input" | "processing" | "done" | "error";

export interface ToolShellProps<O> {
  config: ToolConfig;
  icon: LucideIcon;
  colorClass?: string;
  /** Lazy engine loader, so heavy libraries load only when the user runs the tool. */
  loadEngine: () => Promise<{ run: (input: FileInput[], options: O, ctx: EngineContext) => Promise<EngineResult> }>;
  defaultOptions: O;
  /** Optional tool-specific capture or import controls above the shared file picker. */
  renderInputHeader?: (files: File[], addFiles: (list: FileList | File[]) => void) => ReactNode;
  /** A tool-owned notice shown under the privacy line at every stage, such as what a converter keeps and what it cannot. */
  notice?: ReactNode;
  renderOptions?: (options: O, setOptions: (o: O) => void, files: File[]) => ReactNode;
  actionLabel?: (count: number, options: O) => string;
  reorderable?: boolean;
}

/** Packs named outputs into one ZIP; duplicate names get a -1, -2 suffix. jszip loads on demand. */
async function zipFiles(outs: { name: string; data: Uint8Array }[]) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const used = new Set<string>();
  for (const o of outs) {
    let n = o.name, k = 1;
    while (used.has(n)) n = o.name.replace(/(\.[^.]+)?$/, `-${k++}$1`);
    used.add(n); zip.file(n, o.data);
  }
  return zip.generateAsync({ type: "uint8array" });
}

const fmt = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const PRIVACY_TEXT = { local: "Runs on your device. Files are never uploaded.", hybrid: "Processed on your device where possible.", server: "Processed securely on our servers." };

/** Every file type a tool takes, from the name endings in its accept list (JPEG and JPG count once). */
const SAME_TYPE: Record<string, string> = { JPEG: "JPG", HEIF: "HEIC", TIF: "TIFF", HTM: "HTML", YML: "YAML" };
function inputTypes(accept: string): string {
  if (accept === "*") return "Any file";
  if (accept === "image/*") return "Any picture";
  const parts = accept.split(",").map((part) => part.trim());
  const endings = parts.filter((part) => part.startsWith(".")).map((part) => part.slice(1).toUpperCase()).map((ending) => SAME_TYPE[ending] ?? ending);
  const types = [...new Set(endings)];
  return types.length ? types.join(", ") : parts[0].toUpperCase();
}

/** Grey squares behind a result picture, so see-through areas can be told from white ones. */
const RESULT_BACKDROP = { backgroundImage: "repeating-conic-gradient(hsl(var(--muted)) 0% 25%, hsl(var(--card)) 0% 50%)", backgroundSize: "16px 16px" } as const;

const REPORT_ROWS_SHOWN = 500;

/** On-screen findings for read-only tools. Cells are plain text on purpose: values come from the user's file. */
function ReportTable({ report, note }: { report: ToolReport; note?: string }) {
  if (report.rows.length === 0) return <p className="text-sm text-foreground">{report.empty ?? "Nothing found."}</p>;
  const shown = report.rows.slice(0, REPORT_ROWS_SHOWN);
  return (
    <div className="space-y-2">
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <div className="max-h-[28rem] overflow-auto rounded-xl border border-border" tabIndex={0} role="region" aria-label={report.title}>
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-muted">
            <tr>{report.headers.map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium text-foreground">{h}</th>)}</tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i} className="border-t border-border">
                {r.map((c, k) => <td key={k} className="min-w-[7rem] px-3 py-2 align-top text-foreground [overflow-wrap:anywhere]">{/^#[0-9A-Fa-f]{6}$/.test(c) && <span aria-hidden="true" className="mr-2 inline-block h-4 w-4 rounded border border-border align-[-3px]" style={{ backgroundColor: c }} />}{c || <span className="text-muted-foreground">-</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report.rows.length > shown.length && (
        <p className="text-sm text-muted-foreground">Showing the first {shown.length} of {report.rows.length}. The download has them all.</p>
      )}
    </div>
  );
}

export default function ToolShell<O>({
  config, icon, colorClass = "bg-role-document", loadEngine, defaultOptions, renderInputHeader, notice, renderOptions, actionLabel, reorderable = true,
}: ToolShellProps<O>) {
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<O>(defaultOptions);
  const [stage, setStage] = useState<Stage>("input");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // invalid_input errors (wrong password, bad range) need a settings change, so retry goes back to the options.
  const [fixable, setFixable] = useState(false);
  const [inputNote, setInputNote] = useState("");
  const [result, setResult] = useState<Extract<EngineResult, { ok: true }> | null>(null);
  const [dragging, setDragging] = useState(false);
  const [output, setOutput] = useState({ name: config.output.fileName, mime: config.output.mime });
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hintId = useId();
  const { minFiles = 1, maxFiles = 1, maxSizeMb = 100, accept, multiple } = config.input;

  const downloadUrl = useMemo(
    () => (result ? URL.createObjectURL(new Blob([result.data as BlobPart], { type: output.mime })) : ""),
    [result, output.mime],
  );
  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);

  const addFiles = useCallback((list: FileList | File[]) => {
    const exts = accept.split(",").map((s) => s.trim().toLowerCase());
    const incoming = Array.from(list);
    // "*" takes any file; "image/*" takes a whole family; ".png" matches the name ending; anything else the exact type.
    const ok = incoming.filter((f) => exts.some((e) => e === "*" || (e.startsWith(".") ? f.name.toLowerCase().endsWith(e) : e.endsWith("/*") ? f.type.startsWith(e.slice(0, -1)) : f.type === e)));
    const sized = ok.filter((f) => f.size <= maxSizeMb * 1048576);
    const notes: string[] = [];
    if (ok.length < incoming.length) notes.push(`${incoming.length - ok.length} file(s) skipped: wrong type.`);
    if (sized.length < ok.length) notes.push(`${ok.length - sized.length} file(s) skipped: larger than ${maxSizeMb} MB.`);
    setFiles((prev) => {
      const next = multiple ? [...prev, ...sized] : sized.slice(0, 1);
      if (next.length > maxFiles) notes.push(`Only the first ${maxFiles} files were kept.`);
      return next.slice(0, maxFiles);
    });
    setInputNote(notes.join(" "));
  }, [accept, maxFiles, maxSizeMb, multiple]);

  const move = (i: number, d: -1 | 1) => setFiles((prev) => {
    const j = i + d; if (j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });

  const start = async () => {
    const ac = new AbortController();
    abortRef.current = ac;
    setStage("processing"); setProgress(0); setMessage("Starting"); setError("");
    try {
      const [engine, input] = await Promise.all([
        loadEngine(),
        Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))),
      ]);
      const logger = {
        // Reports are stored on the backend, so only the fixed message and the place in the code go out: never a
        // file name, the error's own words or other data from the engine.
        info: (m: string) => { appLogger.info(m); },
        warn: (m: string, d?: unknown) => { const e = safeError(d); appLogger.warn(m, e ? { stack: e.stack } : undefined); },
        error: (m: string, d?: unknown) => { appLogger.error(m, safeError(d)); },
      };
      const perFile = config.input.batch === true;
      let res: EngineResult;
      if (!perFile) {
        res = await engine.run(input, options, {
          signal: ac.signal,
          onProgress: (p, m) => { setProgress(p); if (m) setMessage(m); },
          logger,
        });
        if (!("error" in res)) {
          const many = res.files ?? [];
          if (many.length === 1) {
            res = { ...res, data: many[0].data };
            setOutput({ name: many[0].name, mime: many[0].mime ?? config.output.mime });
          } else if (many.length > 1) {
            setMessage("Packing ZIP");
            const zipped = await zipFiles(many);
            res = { ...res, data: zipped, stats: { ...res.stats, bytesOut: zipped.byteLength, note: res.stats.note ?? `ZIP with ${many.length} files` } };
            setOutput({ name: `${config.slug}.zip`, mime: "application/zip" });
          } else {
            setOutput({ name: config.output.fileName, mime: config.output.mime });
          }
        }
      } else {
        // Batch: the engine runs once per file; several outputs are packed into one ZIP.
        const outs: { name: string; data: Uint8Array; mime?: string }[] = [];
        let finished = 0;
        let bytesOut = 0;
        let lastStats: EngineSuccess["stats"] | undefined;
        res = { ok: false, error: { code: "processing_failed", message: "Nothing was processed." } };
        for (let i = 0; i < input.length; i++) {
          const share = 100 / input.length;
          const r = await engine.run([input[i]], options, {
            signal: ac.signal,
            onProgress: (p, m) => {
              setProgress(Math.round(i * share + (p * share) / 100));
              setMessage(input.length > 1 ? `File ${i + 1} of ${input.length}: ${m ?? input[i].name}` : m ?? "Working");
            },
            logger,
          });
          if ("error" in r) {
            res = r.error.code === "cancelled" || input.length === 1
              ? r
              : { ok: false, error: { ...r.error, message: r.error.message.includes(input[i].name) ? r.error.message : `${input[i].name}: ${r.error.message}` } };
            outs.length = 0;
            break;
          }
          lastStats = r.stats;
          // An engine that names its own outputs (a different type, or several per file) keeps those names.
          if (r.files?.length) { for (const f of r.files) { outs.push(f); bytesOut += f.data.byteLength; } }
          else { outs.push({ name: `${config.output.prefix ?? ""}${input[i].name}`, data: r.data }); bytesOut += r.data.byteLength; }
          finished++;
        }
        if (finished === input.length) {
          const bytesIn = input.reduce((s, f) => s + f.bytes.byteLength, 0);
          if (outs.length === 1) {
            res = { ok: true, data: outs[0].data, stats: { bytesIn, bytesOut, itemsIn: 1, itemsOut: lastStats?.itemsOut, note: lastStats?.note } };
            setOutput({ name: config.output.prefix || outs[0].mime ? outs[0].name : config.output.fileName, mime: outs[0].mime ?? config.output.mime });
          } else {
            setMessage("Packing ZIP");
            const data = await zipFiles(outs);
            res = { ok: true, data, stats: { bytesIn, bytesOut: data.byteLength, itemsIn: input.length, note: input.length === 1 && lastStats?.note ? `${lastStats.note}, ZIP with ${outs.length} files` : `ZIP with ${outs.length} files` } };
            setOutput({ name: `${config.slug}.zip`, mime: "application/zip" });
          }
        }
      }
      if (!("error" in res)) { setResult(res); setStage("done"); }
      else if (res.error.code === "cancelled") { setStage("input"); setInputNote(res.error.message); }
      else { setError(res.error.message); setFixable(res.error.code === "invalid_input"); setStage("error"); }
    } catch {
      setError("Something went wrong while processing. Please try again."); setFixable(false); setStage("error");
    } finally { abortRef.current = null; }
  };

  const reset = () => { setFiles([]); setOptions(defaultOptions); setResult(null); setStage("input"); setProgress(0); setInputNote(""); };
  const related = config.related.map((s) => allTools.find((t) => t.href === `/${s}`)).filter(Boolean) as typeof allTools;

  return (
    <ToolPageShell title={config.name} description={config.description} icon={icon} colorClass={colorClass} compactPage={config.compactPage}
      specs={{ input: inputTypes(accept), output: config.output.label ?? config.output.fileName.split(".").pop()?.toUpperCase(), maxSize: `${maxSizeMb} MB`, batch: maxFiles > 1 && minFiles < maxFiles ? `${maxFiles} files` : undefined }}>
      <div className="space-y-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> {PRIVACY_TEXT[config.privacy]}
        </p>
        {notice}

        {/* Live region: progress, notes and errors are announced to screen readers. */}
        <div aria-live="polite" className="sr-only">
          {stage === "processing" ? `${message} ${progress}%` : stage === "done" ? "Done. Your file is ready to download." : inputNote}
        </div>

        {stage === "input" && (
          <section aria-labelledby="ts-input" className="space-y-4">
            <h2 id="ts-input" className="sr-only">Add files</h2>
            {renderInputHeader?.(files, addFiles)}
            <div
              role="button" tabIndex={0} aria-label={`Choose files for ${config.name}`} aria-describedby={hintId}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
              className={`flex min-h-[180px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${dragging ? "border-primary bg-accent" : "border-border bg-card hover:border-primary"}`}
            >
              <Upload className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <span className="font-medium text-foreground">Drop files here or press to choose</span>
              <span id={hintId} className="text-sm text-muted-foreground">
                {!multiple ? "One file" : minFiles === maxFiles ? `${maxFiles} files` : `${minFiles} to ${maxFiles} files`}, up to {maxSizeMb} MB each
              </span>
            </div>
            <input ref={inputRef} type="file" className="sr-only" tabIndex={-1} accept={accept === "*" ? undefined : accept} multiple={multiple}
              aria-label={`Choose files for ${config.name}`}
              onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
            {inputNote && <p className="text-sm text-muted-foreground" role="status">{inputNote}</p>}

            {files.length > 0 && (
              <ol className="space-y-2" aria-label="Selected files">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-xl border border-border bg-card p-2">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">{i + 1}. {f.name}</span>
                    <span className="text-xs text-muted-foreground">{fmt(f.size)}</span>
                    {reorderable && files.length > 1 && (<>
                      <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Move ${f.name} down`} disabled={i === files.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                    </>)}
                    <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove ${f.name}`} onClick={() => setFiles((p) => p.filter((_, k) => k !== i))}><X className="h-4 w-4" /></Button>
                  </li>
                ))}
              </ol>
            )}

            {renderOptions && files.length > 0 && (
              <section aria-labelledby="ts-options" className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <h2 id="ts-options" className="text-sm font-semibold text-foreground">Options</h2>
                {renderOptions(options, setOptions, files)}
              </section>
            )}

            {files.length > 0 && (
              <div className="flex justify-center">
                <Button size="lg" onClick={start} disabled={files.length < minFiles}>
                  {actionLabel ? actionLabel(files.length, options) : `Run ${config.name}`}
                </Button>
              </div>
            )}
            {files.length > 0 && files.length < minFiles && (
              <p className="text-center text-sm text-muted-foreground">Add at least {minFiles} files to continue.</p>
            )}
          </section>
        )}

        {stage === "processing" && (
          <section aria-labelledby="ts-proc" className="space-y-4 rounded-2xl border border-border bg-card p-6" aria-busy="true">
            <h2 id="ts-proc" className="text-sm font-semibold text-foreground">{message}</h2>
            <Progress value={progress} aria-label="Progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} />
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{progress}%</span>
              <Button variant="outline" onClick={() => abortRef.current?.abort()}>Cancel</Button>
            </div>
          </section>
        )}

        {stage === "done" && result && (
          <section aria-labelledby="ts-result" className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 id="ts-result" className="text-lg font-semibold text-foreground">{result.report ? result.report.title : "Your file is ready"}</h2>
            {result.report ? (
              <ReportTable report={result.report} note={result.stats.note} />
            ) : (
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-muted p-3"><dt className="text-muted-foreground">Before</dt><dd className="break-words font-medium text-foreground">{result.stats.itemsIn} file(s), {fmt(result.stats.bytesIn)}</dd></div>
                <div className="rounded-xl bg-muted p-3"><dt className="text-muted-foreground">After</dt><dd className="break-words font-medium text-foreground">1 file{result.stats.note ? `, ${result.stats.note}` : ""}, {fmt(result.stats.bytesOut)}</dd></div>
              </dl>
            )}
            {!result.report && output.mime.startsWith("image/") && downloadUrl && (
              <img src={downloadUrl} alt={`Result: ${output.name}`} style={RESULT_BACKDROP} className="mx-auto max-h-[28rem] max-w-full rounded-md border border-border object-contain" />
            )}
            <div className="flex flex-wrap gap-3">
              {(!result.report || result.report.rows.length > 0) && (
                <Button asChild size="lg" className="h-auto min-h-11 max-w-full py-2"><a href={downloadUrl} download={output.name} title={output.name}><Download className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{result.report ? "Download CSV" : `Download ${output.name}`}</span></a></Button>
              )}
              <Button variant="outline" size="lg" onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden="true" /> {result.report ? "Check another file" : "Start over"}</Button>
            </div>
          </section>
        )}

        {stage === "error" && (
          <section role="alert" aria-labelledby="ts-error" className="space-y-3 rounded-2xl border border-destructive bg-card p-6">
            <h2 id="ts-error" className="font-semibold text-destructive">That didn't work</h2>
            <p className="text-sm text-foreground">{error}</p>
            <div className="flex flex-wrap gap-3">
              {fixable
                ? <Button onClick={() => setStage("input")}>Change settings</Button>
                : <Button onClick={start}>Try again</Button>}
              <Button variant="outline" onClick={() => setStage("input")}>Change files</Button>
            </div>
          </section>
        )}

        {related.length > 0 && (
          <nav aria-label="Related tools" className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Related tools</h2>
            <ul className="flex flex-wrap gap-2">
              {related.map((t) => (
                <li key={t.href}>
                  <Link to={t.href} className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t.title}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </ToolPageShell>
  );
}
