import { useState, useRef, useCallback, useEffect } from "react";
import { countGraphemes } from "@/tools/shared/textStats";
import { Copy, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  language?: string;
  minHeight?: number;
  maxHeight?: number;
  showLineNumbers?: boolean;
  showCopyButton?: boolean;
  showClearButton?: boolean;
  showStats?: boolean;
  label?: string;
  className?: string;
}

const CodeEditor = ({
  value,
  onChange,
  readOnly = false,
  placeholder = "",
  language = "text",
  minHeight = 200,
  maxHeight = 500,
  showLineNumbers = true,
  showCopyButton = true,
  showClearButton = false,
  showStats = true,
  label,
  className,
}: CodeEditorProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const lines = value.split("\n");
  const lineCount = lines.length;
  const charCount = countGraphemes(value);

  const syncScroll = useCallback(() => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  }, []);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    const h = Math.max(minHeight, Math.min(ta.scrollHeight, maxHeight));
    ta.style.height = `${h}px`;
  }, [value, minHeight, maxHeight]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return;
    if (e.key === "Tab") {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const newVal = value.substring(0, start) + "  " + value.substring(end);
      onChange?.(newVal);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success("Copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={cn("rounded-xl border border-border bg-card overflow-hidden", className)}>
      {(label || showCopyButton || showClearButton) && (
        <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2">
            {label && <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</span>}
            {language !== "text" && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{language}</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {showClearButton && !readOnly && value && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => onChange?.("")}>
                <Trash2 className="h-3 w-3 mr-1" />Clear
              </Button>
            )}
            {showCopyButton && value && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={handleCopy}>
                {copied ? <Check className="h-3 w-3 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            )}
          </div>
        </div>
      )}
      <div className="relative flex">
        {showLineNumbers && (
          <div
            ref={lineNumbersRef}
            className="select-none overflow-hidden text-right px-3 py-3 bg-muted/20 border-r border-border"
            style={{ minHeight, maxHeight, overflowY: "hidden" }}
          >
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i} className="font-mono text-xs leading-5 text-muted-foreground/50">{i + 1}</div>
            ))}
          </div>
        )}
        <textarea
          ref={textareaRef}
          aria-label={label ?? "Text input"}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          onScroll={syncScroll}
          onKeyDown={handleKeyDown}
          readOnly={readOnly}
          placeholder={placeholder}
          spellCheck={false}
          className={cn(
            "flex-1 resize-none bg-transparent font-mono text-sm leading-5 p-3 outline-none text-foreground placeholder:text-muted-foreground/40",
            readOnly && "cursor-default opacity-80"
          )}
          style={{ minHeight, maxHeight, overflowY: "auto" }}
        />
      </div>
      {showStats && (
        <div className="flex items-center gap-4 px-3 py-1.5 border-t border-border bg-muted/20">
          <span className="text-[10px] text-muted-foreground font-mono">{lineCount} lines</span>
          <span className="text-[10px] text-muted-foreground font-mono">{charCount} chars</span>
        </div>
      )}
    </div>
  );
};

export default CodeEditor;
