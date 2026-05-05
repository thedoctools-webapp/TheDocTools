import { Regex } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const SHEET = `REGEX QUICK REFERENCE
─────────────────────
ANCHORS
  ^         start of line
  $         end of line
  \\b        word boundary
  \\B        non-word boundary

CHARACTER CLASSES
  .         any char (except newline)
  \\d \\D     digit / non-digit
  \\w \\W     word / non-word char
  \\s \\S     whitespace / non-whitespace
  [abc]     any of a,b,c
  [^abc]    none of a,b,c
  [a-z]     range

QUANTIFIERS
  *         0 or more (greedy)
  +         1 or more
  ?         0 or 1
  {n}       exactly n
  {n,}      n or more
  {n,m}     n to m
  *? +? ??  lazy versions

GROUPS
  (abc)     capture group
  (?:abc)   non-capture group
  (?<name>) named group
  \\1        backreference

LOOKAROUNDS
  (?=abc)   positive lookahead
  (?!abc)   negative lookahead
  (?<=abc)  positive lookbehind
  (?<!abc)  negative lookbehind

FLAGS
  g  global       i  ignore case
  m  multiline    s  dotall
  u  unicode      y  sticky

COMMON PATTERNS
  Email:    ^[\\w.-]+@[\\w.-]+\\.\\w+$
  URL:      https?:\\/\\/\\S+
  IPv4:     \\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b
  UUID:     [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
  Hex color:#[0-9a-fA-F]{3,8}
  Date ISO: \\d{4}-\\d{2}-\\d{2}`;

const RegexCheatsheet = () => (
  <DevToolLayout
    title="Regex Cheatsheet"
    description="Quick reference for regex syntax with common patterns"
    icon={Regex}
    colorClass="bg-tool-dev-web"
    href="/regex-cheatsheet"
    inputLabel="Search (filter rows)"
    outputLabel="Reference"
    inputPlaceholder="Type to filter, e.g. 'lookahead'"
    actionLabel="Filter"
    process={(q) => {
      if (!q.trim()) return SHEET;
      return SHEET.split("\n").filter(l => l.toLowerCase().includes(q.toLowerCase()) || /^[A-Z ─]+$/.test(l)).join("\n");
    }}
    liveProcess
  />
);

export default RegexCheatsheet;
