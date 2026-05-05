import { Minimize2 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const minify = (sql: string): string => sql
  .replace(/--.*$/gm, "")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\s*([(),;=<>])\s*/g, "$1")
  .trim();

const SqlMinifier = () => (
  <DevToolLayout
    title="SQL Minifier"
    description="Minify SQL by stripping comments and whitespace"
    icon={Minimize2}
    colorClass="bg-tool-dev-formatter"
    href="/sql-minifier"
    inputLabel="SQL Query"
    outputLabel="Minified SQL"
    inputLanguage="sql"
    outputLanguage="sql"
    inputPlaceholder="Paste SQL..."
    actionLabel="Minify SQL"
    process={minify}
    showSizeStats
    liveProcess
  />
);

export default SqlMinifier;
