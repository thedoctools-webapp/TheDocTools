import { LucideIcon } from "lucide-react";
import { secureRandomIndices } from "@/tools/shared/secureRandom";
import { cssColor, parseColor } from "@/tools/shared/colorMath";

/** Shown instead of a result when a typed colour cannot be read; typed text is never written into the page as markup. */
const UNREADABLE_COLOR = '<p role="alert" class="text-sm text-destructive">This colour could not be read. Use a value such as #667eea, rgb(102, 126, 234) or a colour name.</p>';

// ── Input field definitions ──
export type InputType = "text" | "number" | "textarea" | "select" | "checkbox" | "slider" | "color";

export interface ToolInput {
  key: string;
  label: string;
  type: InputType;
  placeholder?: string;
  defaultValue?: string | number | boolean;
  options?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
}

export interface ToolConfig {
  name: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  category: string;
  inputs: ToolInput[];
  processLabel?: string;
  outputType: "text" | "html" | "color" | "download" | "custom";
  process: (inputs: Record<string, any>) => string | { html: string } | Promise<string | { html: string }>;
}

// ── Name lists ──
const firstNames = ["Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Hank", "Iris", "Jack", "Kara", "Leo", "Mia", "Noah", "Olivia", "Paul", "Quinn", "Rose", "Sam", "Tina"];
const lastNames = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Davis", "Miller", "Wilson", "Moore", "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris", "Martin", "Garcia", "Clark"];

// ── Export all tool configs as a registry ──
export function getAllProductivityConfigs(): Omit<ToolConfig, "icon" | "colorClass">[] {
  return [
    // ── GENERATORS ──
    {
      name: "QR Code Generator", description: "Generate QR codes from text or URLs", href: "/qr-code-generator", category: "Generators",
      inputs: [
        { key: "text", label: "Text or URL", type: "text", placeholder: "https://example.com", defaultValue: "" },
      ],
      processLabel: "Generate QR Code", outputType: "custom",
      process: async (inp) => {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(inp.text || "hello", { width: 300, margin: 2 });
        return { html: `<div class="flex flex-col items-center gap-3"><img src="${url}" alt="QR Code" class="rounded-lg border" /><a href="${url}" download="qrcode.png" class="text-sm text-primary underline">Download PNG</a></div>` };
      },
    },
    {
      name: "Barcode Generator", description: "Generate barcodes from text or numbers", href: "/barcode-generator", category: "Generators",
      inputs: [
        { key: "text", label: "Text / Number", type: "text", placeholder: "123456789", defaultValue: "" },
        { key: "format", label: "Format", type: "select", options: [{ label: "CODE128", value: "CODE128" }, { label: "EAN13", value: "EAN13" }, { label: "UPC", value: "UPC" }, { label: "CODE39", value: "CODE39" }], defaultValue: "CODE128" },
      ],
      processLabel: "Generate Barcode", outputType: "custom",
      process: (inp) => {
        // Barcode via canvas
        return { html: `<div id="barcode-result" class="flex justify-center"><svg id="barcode-svg"></svg></div>` };
      },
    },
    {
      name: "Random Name Generator", description: "Generate random full names", href: "/random-name-generator", category: "Generators",
      inputs: [{ key: "count", label: "Count", type: "number", defaultValue: 5, min: 1, max: 50 }],
      processLabel: "Generate Names", outputType: "text",
      process: (inp) => {
        const count = Math.min(Number(inp.count) || 5, 50);
        return Array.from({ length: count }, () => `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`).join("\n");
      },
    },
    {
      name: "Random Date Generator", description: "Generate random dates within a range", href: "/random-date-generator", category: "Generators",
      inputs: [
        { key: "startYear", label: "Start Year", type: "number", defaultValue: 2000 },
        { key: "endYear", label: "End Year", type: "number", defaultValue: 2025 },
        { key: "count", label: "Count", type: "number", defaultValue: 5, min: 1, max: 50 },
      ],
      processLabel: "Generate Dates", outputType: "text",
      process: (inp) => {
        const start = new Date(Number(inp.startYear) || 2000, 0, 1).getTime();
        const end = new Date(Number(inp.endYear) || 2025, 11, 31).getTime();
        const count = Math.min(Number(inp.count) || 5, 50);
        return Array.from({ length: count }, () => new Date(start + Math.random() * (end - start)).toISOString().split("T")[0]).join("\n");
      },
    },
    // ── TEXT UTILITIES ──
    // ── MISC UTILITIES ──
    {
      name: "Gradient Generator", description: "Generate CSS gradient code", href: "/gradient-generator", category: "Misc Utilities",
      inputs: [
        { key: "color1", label: "Color 1", type: "color", defaultValue: "#667eea" },
        { key: "color2", label: "Color 2", type: "color", defaultValue: "#764ba2" },
        { key: "direction", label: "Direction", type: "select", options: [{ label: "Right", value: "to right" }, { label: "Left", value: "to left" }, { label: "Bottom", value: "to bottom" }, { label: "Top Right", value: "to top right" }, { label: "Radial", value: "radial" }], defaultValue: "to right" },
      ],
      processLabel: "Generate", outputType: "custom",
      process: (inp) => {
        let c1: string, c2: string;
        try { c1 = cssColor(parseColor(String(inp.color1 ?? ""))); c2 = cssColor(parseColor(String(inp.color2 ?? ""))); }
        catch { return { html: UNREADABLE_COLOR }; }
        const direction = ["to right", "to left", "to bottom", "to top right"].includes(inp.direction) ? inp.direction : "to right";
        const css = inp.direction === "radial"
          ? `radial-gradient(circle, ${c1}, ${c2})`
          : `linear-gradient(${direction}, ${c1}, ${c2})`;
        return { html: `<div style="background:${css};height:120px;border-radius:12px;margin-bottom:12px"></div><code class="text-sm font-mono block p-3 bg-muted rounded">background: ${css};</code>` };
      },
    },
    {
      name: "CSS Shadow Generator", description: "Generate CSS box-shadow code", href: "/css-shadow-generator", category: "Misc Utilities",
      inputs: [
        { key: "x", label: "X Offset (px)", type: "number", defaultValue: 4 },
        { key: "y", label: "Y Offset (px)", type: "number", defaultValue: 4 },
        { key: "blur", label: "Blur (px)", type: "number", defaultValue: 10 },
        { key: "spread", label: "Spread (px)", type: "number", defaultValue: 0 },
        { key: "color", label: "Color", type: "color", defaultValue: "#00000033" },
      ],
      processLabel: "Generate", outputType: "custom",
      process: (inp) => {
        let color: string;
        try { color = cssColor(parseColor(String(inp.color ?? ""))); } catch { return { html: UNREADABLE_COLOR }; }
        const px = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);
        const shadow = `${px(inp.x)}px ${px(inp.y)}px ${Math.max(0, px(inp.blur))}px ${px(inp.spread)}px ${color}`;
        return { html: `<div style="box-shadow:${shadow};width:200px;height:200px;border-radius:12px;margin:40px auto;background:white;border:1px solid #eee"></div><code class="text-sm font-mono block p-3 bg-muted rounded mt-4">box-shadow: ${shadow};</code>` };
      },
    },
    {
      name: "Border Radius Generator", description: "Generate CSS border-radius values", href: "/border-radius-generator", category: "Misc Utilities",
      inputs: [
        { key: "tl", label: "Top-Left (px)", type: "number", defaultValue: 20 },
        { key: "tr", label: "Top-Right (px)", type: "number", defaultValue: 20 },
        { key: "br", label: "Bottom-Right (px)", type: "number", defaultValue: 20 },
        { key: "bl", label: "Bottom-Left (px)", type: "number", defaultValue: 20 },
      ],
      processLabel: "Generate", outputType: "custom",
      process: (inp) => {
        const px = (value: unknown) => (Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0);
        const br = `${px(inp.tl)}px ${px(inp.tr)}px ${px(inp.br)}px ${px(inp.bl)}px`;
        return { html: `<div style="border-radius:${br};width:200px;height:200px;margin:20px auto;background:hsl(var(--primary));opacity:0.7"></div><code class="text-sm font-mono block p-3 bg-muted rounded mt-4">border-radius: ${br};</code>` };
      },
    },
    {
      name: "Emoji Picker", description: "Browse and copy emojis", href: "/emoji-picker", category: "Misc Utilities",
      inputs: [{ key: "search", label: "Search Emoji", type: "text", placeholder: "smile, heart, star..." }],
      processLabel: "Search", outputType: "custom",
      process: (inp) => {
        const emojis = [
          { e: "😀", n: "smile" }, { e: "😂", n: "laugh" }, { e: "🥰", n: "love" }, { e: "😎", n: "cool" }, { e: "🤔", n: "think" },
          { e: "👍", n: "thumbs up" }, { e: "👎", n: "thumbs down" }, { e: "❤️", n: "heart" }, { e: "🔥", n: "fire" }, { e: "⭐", n: "star" },
          { e: "🎉", n: "party" }, { e: "💡", n: "idea" }, { e: "✅", n: "check" }, { e: "❌", n: "cross" }, { e: "⚡", n: "lightning" },
          { e: "🚀", n: "rocket" }, { e: "💻", n: "computer" }, { e: "📱", n: "phone" }, { e: "📧", n: "email" }, { e: "🎨", n: "art" },
          { e: "🌟", n: "glow star" }, { e: "💎", n: "diamond" }, { e: "🏆", n: "trophy" }, { e: "🎯", n: "target" }, { e: "📌", n: "pin" },
          { e: "🔑", n: "key" }, { e: "🛡️", n: "shield" }, { e: "⚙️", n: "gear" }, { e: "📊", n: "chart" }, { e: "📁", n: "folder" },
        ];
        const search = (inp.search || "").toLowerCase();
        const filtered = search ? emojis.filter(e => e.n.includes(search)) : emojis;
        const items = filtered.map(e => `<button onclick="navigator.clipboard.writeText('${e.e}')" class="text-3xl p-2 hover:bg-accent rounded cursor-pointer" title="${e.n}">${e.e}</button>`).join("");
        return { html: `<div class="grid grid-cols-6 sm:grid-cols-8 gap-1">${items || "No emojis found"}</div><p class="text-xs text-muted-foreground mt-2">Click any emoji to copy</p>` };
      },
    },
  ];
}
