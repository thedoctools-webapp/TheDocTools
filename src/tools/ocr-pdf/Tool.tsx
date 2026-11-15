import { ScanText } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import ToolShell from "../shell/ToolShell";
import { OCR_LANGUAGES, type OcrLanguage, type OcrPdfOptions } from "./engine";
import config from "./tool.config";

const LANGUAGES: { value: OcrLanguage; label: string }[] = [
  { value: "eng", label: "English" },
  { value: "fra", label: "French" },
  { value: "deu", label: "German" },
  { value: "spa", label: "Spanish" },
  { value: "ita", label: "Italian" },
  { value: "por", label: "Portuguese" },
  { value: "ara", label: "Arabic" },
  { value: "chi_sim", label: "Chinese (Simplified)" },
  { value: "jpn", label: "Japanese" },
  { value: "kor", label: "Korean" },
];

function OcrOptions({ options, setOptions }: { options: OcrPdfOptions; setOptions: (next: OcrPdfOptions) => void }) {
  const toggleLanguage = (value: OcrLanguage) => {
    const next = options.languages.includes(value)
      ? options.languages.filter((language) => language !== value)
      : [...options.languages, value];
    setOptions({ ...options, languages: next });
  };

  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">OCR languages</legend>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((language) => {
            const selected = options.languages.includes(language.value);
            return (
              <Button
                key={language.value}
                type="button"
                variant={selected ? "default" : "outline"}
                className="min-h-11"
                aria-pressed={selected}
                onClick={() => toggleLanguage(language.value)}
              >
                {language.label}
              </Button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="ocr-pages">Pages (optional)</Label>
        <Input
          id="ocr-pages"
          className="min-h-11"
          value={options.pages}
          placeholder="All pages, or 1-3, 5"
          onChange={(event) => setOptions({ ...options, pages: event.target.value })}
        />
      </div>

      <label className="flex min-h-11 items-start gap-3 text-sm text-foreground">
        <Checkbox
          checked={options.onlyScannedPages}
          onCheckedChange={(checked) => setOptions({ ...options, onlyScannedPages: checked === true })}
          aria-label="Skip pages that already contain text"
        />
        <span>Skip pages that already contain text</span>
      </label>

      <p className="text-sm text-muted-foreground">Language models load only when selected. Page images are rendered at up to 300 dpi, within browser memory limits.</p>
    </div>
  );
}

export default function OcrPdfTool() {
  return (
    <ToolShell<OcrPdfOptions>
      config={config}
      icon={ScanText}
      loadEngine={() => import("./engine")}
      defaultOptions={{ languages: [OCR_LANGUAGES[0]], pages: "", onlyScannedPages: true }}
      actionLabel={() => "Make PDF searchable"}
      reorderable={false}
      renderOptions={(options, setOptions) => <OcrOptions options={options} setOptions={setOptions} />}
    />
  );
}
