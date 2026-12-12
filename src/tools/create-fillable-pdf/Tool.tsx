import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, FileInput as FileInputIcon, Plus, RotateCcw, Trash2 } from "lucide-react";
import ToolPageShell from "@/components/ToolPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckOption, ChoiceRow, SelectField } from "../shared/TextOptionControls";
import { silentLogger, type EngineSuccess } from "../types";
import config from "./tool.config";
import { MAX_QUESTIONS, QUESTION_KINDS, type CreateFormOptions, type Question } from "./engine";

const PAPERS = [["a4", "A4"], ["letter", "US Letter"]] as const;
const START: CreateFormOptions = { title: "", intro: "", paper: "a4", questions: [{ label: "Full name", kind: "text", required: true }, { label: "Email", kind: "text" }] };
type Row = Question & { id: number };

export default function CreateFillablePdfTool() {
  const nextId = useRef(START.questions.length);
  const [title, setTitle] = useState(START.title);
  const [intro, setIntro] = useState(START.intro);
  const [paper, setPaper] = useState<CreateFormOptions["paper"]>(START.paper);
  const [rows, setRows] = useState<Row[]>(() => START.questions.map((q, id) => ({ ...q, id })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<EngineSuccess | null>(null);
  const [moved, setMoved] = useState("");

  const url = useMemo(() => (result ? URL.createObjectURL(new Blob([result.data as BlobPart], { type: config.output.mime })) : ""), [result]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const change = (id: number, patch: Partial<Question>) => { setRows((list) => list.map((row) => (row.id === id ? { ...row, ...patch } : row))); setError(""); };
  const add = () => { setRows((list) => [...list, { id: nextId.current++, label: "", kind: "text" }]); setError(""); };
  const remove = (id: number) => { setRows((list) => list.filter((row) => row.id !== id)); setError(""); };
  const move = (index: number, by: -1 | 1) => setRows((list) => {
    const to = index + by;
    if (to < 0 || to >= list.length) return list;
    const next = [...list]; [next[index], next[to]] = [next[to], next[index]];
    setMoved(`Question moved to position ${to + 1} of ${list.length}.`);
    return next;
  });

  const create = async () => {
    setBusy(true); setError("");
    try {
      const { run } = await import("./engine");
      const out = await run([], { title, intro, paper, questions: rows.map(({ id: _id, ...question }) => question) }, { onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
      if ("error" in out) setError(out.error.message); else setResult(out);
    } catch {
      setError("The form could not be created. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolPageShell title={config.name} description={config.description} icon={FileInputIcon} colorClass="bg-role-document" specs={{ input: "Your questions", output: "PDF", maxSize: `${MAX_QUESTIONS} questions` }} nextTools={config.related}>
      <div className="space-y-5 py-4">
        {result ? (
          <section aria-labelledby="cf-result" className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 id="cf-result" className="text-lg font-semibold text-foreground">Your form is ready</h2>
            <p className="text-sm text-foreground" role="status">{result.stats.note}</p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-auto min-h-11 py-2"><a href={url} download={config.output.fileName}><Download className="h-4 w-4 shrink-0" aria-hidden="true" /> Download {config.output.fileName}</a></Button>
              <Button variant="outline" size="lg" onClick={() => setResult(null)}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Change the form</Button>
            </div>
            <p className="text-sm text-muted-foreground">Open the PDF in a reader and try the fields before you send it out. To fill it in here, use Fill PDF Forms.</p>
          </section>
        ) : (
          <>
            <div className="space-y-1">
              <Label htmlFor="cf-title">Form title (optional)</Label>
              <Input id="cf-title" className="min-h-11" value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cf-intro">Text under the title (optional)</Label>
              <textarea id="cf-intro" rows={2} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={intro} onChange={(e) => { setIntro(e.target.value); setError(""); }} />
            </div>
            <ChoiceRow<CreateFormOptions["paper"]> label="Paper size" value={paper} choices={PAPERS} onChange={setPaper} />
            <section aria-labelledby="cf-questions" className="space-y-3">
              <h2 id="cf-questions" className="text-sm font-semibold text-foreground">Questions ({rows.length} of {MAX_QUESTIONS})</h2>
              <ol className="space-y-3">
                {rows.map((row, index) => {
                  const needsOptions = row.kind === "dropdown" || row.kind === "choice";
                  return (
                    <li key={row.id} className="space-y-3 rounded-md border border-border bg-card p-3">
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="min-w-0 flex-1 basis-56 space-y-1">
                          <Label htmlFor={`cf-label-${row.id}`}>Question {index + 1} label</Label>
                          <Input id={`cf-label-${row.id}`} className="min-h-11" value={row.label} onChange={(e) => change(row.id, { label: e.target.value })} />
                        </div>
                        <div className="basis-56">
                          <SelectField id={`cf-kind-${row.id}`} label="Type" value={row.kind} choices={QUESTION_KINDS} onChange={(kind) => change(row.id, { kind })} />
                        </div>
                      </div>
                      {needsOptions && (
                        <div className="space-y-1">
                          <Label htmlFor={`cf-options-${row.id}`}>Options, one per line</Label>
                          <textarea id={`cf-options-${row.id}`} rows={3} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={row.options ?? ""} onChange={(e) => change(row.id, { options: e.target.value })} />
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CheckOption label="Must be filled in" checked={row.required === true} onChange={(required) => change(row.id, { required })} />
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp className="h-4 w-4" aria-hidden="true" /></Button>
                          <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Move question ${index + 1} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}><ArrowDown className="h-4 w-4" aria-hidden="true" /></Button>
                          <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Remove question ${index + 1}`} onClick={() => remove(row.id)}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Button type="button" variant="outline" className="min-h-11" onClick={add} disabled={rows.length >= MAX_QUESTIONS}><Plus className="h-4 w-4" aria-hidden="true" /> Add a question</Button>
              <p className="sr-only" role="status">{moved}</p>
            </section>
            <p className="text-sm text-muted-foreground">Labels and options are printed with the PDF's built-in font, which holds Latin letters, numbers and common punctuation. Questions are placed one under the other and continue on further pages.</p>
            {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
            <Button size="lg" className="min-h-11" onClick={create} disabled={busy}>{busy ? "Creating the form..." : "Create form"}</Button>
          </>
        )}
      </div>
    </ToolPageShell>
  );
}
