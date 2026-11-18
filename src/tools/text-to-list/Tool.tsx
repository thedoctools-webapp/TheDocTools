import { AlignLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { ListStyle } from "./engine";
import config from "./tool.config";

const STYLES: { value: ListStyle; label: string }[] = [
  { value: "numbered", label: "Numbered" },
  { value: "bulleted", label: "Bulleted" },
  { value: "html", label: "HTML list" },
];

export default function TextToListTool() {
  return (
    <TextToolShell<{ style: ListStyle }>
      config={config}
      icon={AlignLeft}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{ style: "numbered" }}
      actionLabel={(options) => options.style === "html" ? "Create HTML list" : `Create ${STYLES.find((style) => style.value === options.style)?.label.toLowerCase() ?? "numbered"} list`}
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-2" role="group" aria-label="List style">
          {STYLES.map((style) => (
            <Button key={style.value} type="button" size="sm" variant={options.style === style.value ? "default" : "outline"} aria-pressed={options.style === style.value} onClick={() => setOptions({ style: style.value })}>{style.label}</Button>
          ))}
        </div>
      )}
      specs={{ input: "Text lines", output: "Numbered, bulleted, or HTML list", maxSize: "1 MB" }}
    />
  );
}