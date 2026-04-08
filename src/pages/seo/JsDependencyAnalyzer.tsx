import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const JsDependencyAnalyzer = () => (
  <DevToolLayout title="JS Dependency Analyzer" description="Analyze import/require statements in JavaScript" icon={Code} colorClass="bg-tool-dev-formatter" href="/js-dependency-analyzer"
    inputLabel="JavaScript Code" outputLabel="Dependencies" inputLanguage="javascript" inputPlaceholder='import React from "react";\nconst fs = require("fs");' actionLabel="Analyze"
    process={(input) => {
      const imports = input.match(/import\s+.*?from\s+['"]([^'"]+)['"]/g) || [];
      const requires = input.match(/require\s*\(\s*['"]([^'"]+)['"]\s*\)/g) || [];
      const dynamicImports = input.match(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g) || [];
      const extractPkg = (s: string) => { const m = s.match(/['"]([^'"]+)['"]/); return m ? m[1] : s; };
      const all = [...imports, ...requires, ...dynamicImports].map(extractPkg);
      const external = all.filter(p => !p.startsWith(".") && !p.startsWith("/"));
      const local = all.filter(p => p.startsWith(".") || p.startsWith("/"));
      return `Dependencies Analysis\n${"─".repeat(30)}\nTotal: ${all.length}\nExternal: ${external.length}\nLocal: ${local.length}\n\nExternal Packages:\n${[...new Set(external)].map(p => `  📦 ${p}`).join("\n") || "  None"}\n\nLocal Modules:\n${[...new Set(local)].map(p => `  📄 ${p}`).join("\n") || "  None"}`;
    }} />
);
export default JsDependencyAnalyzer;
