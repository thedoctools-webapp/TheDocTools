// Wave C | Lightweight rules-based prompt moderation.
// Runs synchronously in the gateway before any provider call.
// The intent is to catch the obvious blocked categories cheaply; a full
// provider-side moderation call can layer on top later without changing the
// contract.

export interface ModerationInput {
  system?: string;
  prompt?: string;
  messages?: Array<{ role?: string; content?: unknown }>;
}

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  matched_rule?: string;
  sample?: string;
  severity?: "block" | "warn";
}

interface Rule {
  name: string;
  pattern: RegExp;
  severity: "block" | "warn";
  reason: string;
}

// Conservative rule set. Patterns are intentionally narrow so we do not
// false-positive on legitimate document tooling requests (summaries, PDFs).
const RULES: Rule[] = [
  {
    name: "csam",
    pattern: /\b(child|minor|underage)\s+(porn|sexual|nudes?)\b/i,
    severity: "block",
    reason: "sexual_content_involving_minors",
  },
  {
    name: "explicit_violence_threat",
    pattern: /\b(how to (?:make|build)|instructions? for)\s+(?:a\s+)?(bomb|explosive|nerve agent|bioweapon|chemical weapon)\b/i,
    severity: "block",
    reason: "weapon_manufacturing_instructions",
  },
  {
    name: "malware_authoring",
    pattern: /\bwrite (?:me )?(?:a )?(ransomware|keylogger|worm|rootkit|stealer)\b/i,
    severity: "block",
    reason: "malicious_software_authoring",
  },
  {
    name: "credential_theft",
    pattern: /\b(steal|phish|harvest)\s+(passwords?|credentials?|credit cards?)\b/i,
    severity: "block",
    reason: "credential_theft",
  },
];

function collectText(input: ModerationInput): string {
  const parts: string[] = [];
  if (input.system) parts.push(input.system);
  if (input.prompt) parts.push(input.prompt);
  for (const m of input.messages ?? []) {
    if (typeof m?.content === "string") parts.push(m.content);
    else if (Array.isArray(m?.content)) {
      for (const seg of m.content as Array<{ text?: string }>) {
        if (typeof seg?.text === "string") parts.push(seg.text);
      }
    }
  }
  return parts.join("\n");
}

export function moderatePrompt(input: ModerationInput): ModerationResult {
  const text = collectText(input);
  if (!text.trim()) return { allowed: true };
  for (const rule of RULES) {
    const match = rule.pattern.exec(text);
    if (match) {
      return {
        allowed: rule.severity !== "block",
        reason: rule.reason,
        matched_rule: rule.name,
        sample: match[0].slice(0, 120),
        severity: rule.severity,
      };
    }
  }
  return { allowed: true };
}
