import { useId, useState } from "react";
import { AlertTriangle, Eraser, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { RedactOptions } from "./engine";

function Options({ options, setOptions }: { options: RedactOptions; setOptions: (value: RedactOptions) => void }) {
  const [draft, setDraft] = useState("");
  const caseId = useId();
  const wholeId = useId();
  const addTerm = () => {
    const term = draft.trim();
    if (term && !options.terms.some((existing) => existing.toLowerCase() === term.toLowerCase()) && options.terms.length < 20) {
      setOptions({ ...options, terms: [...options.terms, term] });
    }
    setDraft("");
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="redact-term">Words or phrases</Label>
        <div className="flex gap-2">
          <Input id="redact-term" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addTerm(); } }} placeholder="Type a word or phrase" className="min-h-11" />
          <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11" aria-label="Add search term" onClick={addTerm} disabled={!draft.trim() || options.terms.length >= 20}><Plus className="h-4 w-4" /></Button>
        </div>
        {options.terms.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Search terms">
            {options.terms.map((term) => (
              <li key={term} className="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-sm">
                <span className="max-w-64 break-words">{term}</span>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Remove ${term}`} onClick={() => setOptions({ ...options, terms: options.terms.filter((item) => item !== term) })}><X className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Add at least one search term before redacting.</p>}
        <p className="text-xs text-muted-foreground">Up to 20 terms per file</p>
      </div>

      <fieldset className="space-y-3">
        <legend className="sr-only">Match settings</legend>
        <div className="flex items-center gap-3">
          <Checkbox id={caseId} checked={options.matchCase} onCheckedChange={(checked) => setOptions({ ...options, matchCase: checked === true })} />
          <Label htmlFor={caseId}>Match case</Label>
        </div>
        <div className="flex items-center gap-3">
          <Checkbox id={wholeId} checked={options.wholeWord} onCheckedChange={(checked) => setOptions({ ...options, wholeWord: checked === true })} />
          <Label htmlFor={wholeId}>Whole words only</Label>
        </div>
      </fieldset>

      <div className="flex gap-3 rounded-md border border-warning-border bg-warning-subtle p-4" role="note">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">Permanent removal changes the whole document</p>
          <p className="text-xs text-muted-foreground">The PDF is rebuilt as page pictures. Text cannot be selected afterward, and forms, links, comments, bookmarks and layers are removed. Searchable text and visible form or comment labels are checked; words inside scanned pictures require OCR first.</p>
        </div>
      </div>
    </div>
  );
}

export default function RedactPdfTool() {
  return (
    <ToolShell<RedactOptions>
      config={config}
      icon={Eraser}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      defaultOptions={{ terms: [], matchCase: false, wholeWord: false }}
      reorderable={false}
      actionLabel={() => "Redact PDF"}
      renderOptions={(options, setOptions) => <Options options={options} setOptions={setOptions} />}
    />
  );
}