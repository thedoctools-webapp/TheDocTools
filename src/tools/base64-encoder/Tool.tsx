import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { Base64EncodeOptions } from "./engine";
import config from "./tool.config";

const VARIANTS: { value: Base64EncodeOptions["variant"]; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "url-safe", label: "URL-safe" },
];

export default function Base64EncoderTool() {
  return (
    <TextToolShell<Base64EncodeOptions>
      config={config}
      icon={Lock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ variant: "standard" }}
      actionLabel="Encode to Base64"
      safetyNotice="Base64 is an encoding, not encryption. Anyone can decode it."
      renderOptions={(options, setOptions) => (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">Alphabet</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Base64 alphabet">
            {VARIANTS.map((variant) => (
              <Button key={variant.value} type="button" size="sm" variant={options.variant === variant.value ? "default" : "outline"} aria-pressed={options.variant === variant.value} onClick={() => setOptions({ variant: variant.value })}>
                {variant.label}
              </Button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">URL-safe uses - and _ instead of + and / and leaves out = padding.</p>
        </div>
      )}
      specs={{ input: "Text", output: "Base64 text", maxSize: "1 MB" }}
    />
  );
}
