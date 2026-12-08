import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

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
