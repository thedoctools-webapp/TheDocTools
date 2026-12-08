import { useState, useMemo, useCallback } from "react";
import { Code, ChevronRight, ChevronDown, Copy, Check } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import CodeEditor from "@/components/CodeEditor";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { JsonNumber, parseJsonLossless, reprintJson } from "@/tools/shared/jsonText";
import { toast } from "sonner";

// Long numbers arrive as JsonNumber so the tree shows the digits as written.
const kindOf = (v: unknown): string => v instanceof JsonNumber ? "number" : Array.isArray(v) ? "array" : v === null ? "null" : typeof v;

interface TreeNode {
  key: string;
  value: any;
  type: string;
  path: string;
}

const JsonTreeNode = ({ node, depth = 0 }: { node: TreeNode; depth?: number }) => {
  const [expanded, setExpanded] = useState(depth < 2);
  const [copied, setCopied] = useState(false);
  const isExpandable = node.type === "object" || node.type === "array";
  const children = useMemo(() => {
    if (!isExpandable) return [];
    const val = node.value;
    return Object.keys(val).map((k) => ({
      key: k,
      value: val[k],
      type: kindOf(val[k]),
      path: `${node.path}.${k}`,
    }));
  }, [node, isExpandable]);

  const copyPath = () => {
    navigator.clipboard.writeText(node.path);
    setCopied(true);
    toast.success("Path copied!");
    setTimeout(() => setCopied(false), 1500);
  };

  const renderValue = () => {
    if (node.type === "string") return <span className="text-accent">&quot;{String(node.value)}&quot;</span>;
    if (node.type === "number") return <span className="text-primary">{String(node.value)}</span>;
    if (node.type === "boolean") return <span className="text-warning">{String(node.value)}</span>;
    if (node.type === "null") return <span className="text-muted-foreground">null</span>;
    if (node.type === "array") return <span className="text-muted-foreground">[{children.length}]</span>;
    if (node.type === "object") return <span className="text-muted-foreground">{`{${children.length}}`}</span>;
    return null;
  };

  return (
    <div style={{ paddingLeft: depth * 16 }}>
      <div className="group flex items-center gap-1 py-0.5 hover:bg-muted/30 rounded px-1 -mx-1">
        {isExpandable ? (
          <button onClick={() => setExpanded(!expanded)} className="p-0.5 hover:bg-muted rounded">
            {expanded ? <ChevronDown className="h-3 w-3 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
          </button>
        ) : <span className="w-4" />}
        <span className="font-mono text-xs text-foreground font-medium">{node.key}</span>
        <span className="text-muted-foreground text-xs">:</span>
        <span className="font-mono text-xs">{renderValue()}</span>
        <button onClick={copyPath} className="opacity-0 group-hover:opacity-100 ml-auto p-0.5 hover:bg-muted rounded transition-opacity">
          {copied ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
        </button>
      </div>
      {isExpandable && expanded && children.map((child, i) => (
        <JsonTreeNode key={i} node={child} depth={depth + 1} />
      ))}
    </div>
  );
};

const JsonFormatter = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [indent, setIndent] = useState(2);
  const [viewMode, setViewMode] = useState<"formatted" | "tree">("formatted");
  const [pathSearch, setPathSearch] = useState("");
  const [liveMode, setLiveMode] = useState(false);

  const parsed = useMemo(() => {
    if (!input.trim()) return { data: null, error: "" };
    try {
      return { data: JSON.parse(input), error: "" };
    } catch (e: any) {
      return { data: null, error: e.message };
    }
  }, [input]);

  const formatted = useMemo(() => {
    if (!parsed.data) return "";
    // Copy values exactly as written: re-serialising would round large numbers.
    return reprintJson(input, indent);
  }, [parsed.data, indent, input]);

  // Live mode auto-format
  const effectiveOutput = liveMode ? formatted : output;

  const treeNodes = useMemo((): TreeNode[] => {
    if (!parsed.data) return [];
    const val = parseJsonLossless(input) as Record<string, unknown>;
    return Object.keys(val).map((k) => ({
      key: k,
      value: val[k],
      type: kindOf(val[k]),
      path: `$.${k}`,
    }));
  }, [parsed.data, input]);

  const handleFormat = useCallback(() => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    if (parsed.error) { toast.error("Invalid JSON: " + parsed.error); return; }
    setOutput(formatted);
    toast.success("JSON formatted!");
  }, [input, parsed, formatted]);

  const handleMinify = useCallback(() => {
    if (!parsed.data) { toast.error("Invalid JSON."); return; }
    setOutput(reprintJson(input, 0));
    toast.success("JSON minified!");
  }, [parsed, input]);

  const stats = useMemo(() => {
    if (!parsed.data) return null;
    const countNodes = (v: any): number => {
      if (v === null || typeof v !== "object") return 1;
      return Object.values(v).reduce<number>((s, c) => s + countNodes(c), 1);
    };
    return {
      nodes: countNodes(parsed.data),
      depth: (() => {
        const getDepth = (v: any): number => {
          if (v === null || typeof v !== "object") return 0;
          const vals = Object.values(v);
          return vals.length === 0 ? 0 : 1 + Math.max(...vals.map(getDepth));
        };
        return getDepth(parsed.data);
      })(),
      keys: (() => {
        const getKeys = (v: any): number => {
          if (v === null || typeof v !== "object") return 0;
          return Object.keys(v).length + Object.values(v).reduce<number>((s, c) => s + getKeys(c), 0);
        };
        return getKeys(parsed.data);
      })(),
    };
  }, [parsed.data]);

  return (
    <ToolPageLayout title="JSON Formatter" description="Format, validate, and explore JSON data with tree visualization" icon={Code} colorClass="bg-role-dev">
      <div className="space-y-4 py-6">
        {/* Controls bar */}
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleFormat} size="sm">Format</Button>
          <Button onClick={handleMinify} variant="outline" size="sm">Minify</Button>
          <select value={indent} onChange={(e) => setIndent(Number(e.target.value))} className="rounded-md border border-border bg-card px-3 py-1.5 text-sm">
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
            <option value={8}>Tab (8)</option>
          </select>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground ml-auto cursor-pointer">
            <input type="checkbox" checked={liveMode} onChange={(e) => setLiveMode(e.target.checked)} className="rounded" />
            Live format
          </label>
        </div>

        {/* Error display */}
        {parsed.error && input.trim() && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-sm text-destructive font-mono">
            {parsed.error}
          </div>
        )}

        {/* Stats bar */}
        {stats && (
          <div className="flex gap-4 text-xs text-muted-foreground font-mono">
            <span>{stats.nodes} nodes</span>
            <span>{stats.keys} keys</span>
            <span>depth {stats.depth}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <CodeEditor
            value={input}
            onChange={setInput}
            placeholder="Paste your JSON here..."
            label="Input"
            language="json"
            showClearButton
            minHeight={300}
            maxHeight={600}
          />

          <div>
            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)}>
              <TabsList className="mb-2">
                <TabsTrigger value="formatted">Formatted</TabsTrigger>
                <TabsTrigger value="tree">Tree View</TabsTrigger>
              </TabsList>
              <TabsContent value="formatted">
                <CodeEditor
                  value={effectiveOutput}
                  readOnly
                  label="Output"
                  language="json"
                  minHeight={300}
                  maxHeight={600}
                />
              </TabsContent>
              <TabsContent value="tree">
                <div className="rounded-xl border border-border bg-card p-4 overflow-auto" style={{ minHeight: 300, maxHeight: 600 }}>
                  {treeNodes.length > 0 ? (
                    treeNodes.map((node, i) => <JsonTreeNode key={i} node={node} />)
                  ) : (
                    <p className="text-sm text-muted-foreground">Format valid JSON to see the tree view</p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      <HowToUseSection steps={["Paste your JSON data into the input editor", "Click Format or enable Live format mode", "Switch between Formatted and Tree View", "Click any path in tree view to copy the JSON path"]} />
      <FAQSection toolName="JSON Formatter" />
      <RelatedToolsGrid currentToolHref="/json-formatter" />
    </ToolPageLayout>
  );
};

export default JsonFormatter;
