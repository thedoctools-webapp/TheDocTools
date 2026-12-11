import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ChoiceButtonsProps<T extends string> { label: string; value: T; choices: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void }

/** A small group of pick-one buttons for text tool settings. */
export function ChoiceButtons<T extends string>({ label, value, choices, onChange }: ChoiceButtonsProps<T>) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {choices.map(([choice, text]) => (
        <Button key={choice} type="button" size="sm" variant={value === choice ? "default" : "outline"} aria-pressed={value === choice} onClick={() => onChange(choice)}>
          {text}
        </Button>
      ))}
    </div>
  );
}

/** A labelled on/off setting for text tools. */
export function CheckOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
      <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />
      {label}
    </label>
  );
}

/** A grid of live numbers shown beside a text tool's input. */
export function LiveStats({ label, entries }: { label: string; entries: ReadonlyArray<readonly [string, string | number]> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={label} aria-live="polite">
      {entries.map(([name, value]) => (
        <div key={name} className="rounded-md border border-border bg-card p-3 text-center">
          <div className="text-2xl font-bold tabular-nums text-foreground">{value}</div>
          <div className="text-xs text-muted-foreground">{name}</div>
        </div>
      ))}
    </div>
  );
}

/** A labelled number setting (whole numbers unless a step is given); an empty box is passed on as NaN so the engine can explain it. */
export function NumberField({ id, label, value, min, max, step, onChange }: { id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="number" inputMode={step ? "decimal" : "numeric"} min={min} max={max} step={step} className="h-11 w-28" value={Number.isFinite(value) ? value : ""} onChange={(event) => onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))} />
    </div>
  );
}

/** A named pick-one setting: the name is shown above the buttons. */
export function ChoiceRow<T extends string>({ label, value, choices, onChange }: ChoiceButtonsProps<T>) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <ChoiceButtons label={label} value={value} choices={choices} onChange={onChange} />
    </div>
  );
}

/** A labelled one-line text setting; what is typed is handed on unchanged for the engine to read or refuse. */
export function TextField({ id, label, value, onChange, className = "w-44", placeholder }: { id: string; label: string; value: string; onChange: (value: string) => void; className?: string; placeholder?: string }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className={`h-11 font-mono ${className}`} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** A labelled pick-one list for settings with too many choices for buttons. */
export function SelectField<T extends string>({ id, label, value, choices, onChange }: { id: string; label: string; value: T; choices: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className="block h-11 w-full max-w-xs rounded-md border border-input bg-background px-3 text-sm text-foreground" value={value} onChange={(event) => onChange(event.target.value as T)}>
        {choices.map(([choice, text]) => <option key={choice} value={choice}>{text}</option>)}
      </select>
    </div>
  );
}
