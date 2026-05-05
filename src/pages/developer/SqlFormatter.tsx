import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const KEYWORDS = ["SELECT","FROM","WHERE","AND","OR","INNER JOIN","LEFT JOIN","RIGHT JOIN","FULL JOIN","JOIN","ON","GROUP BY","ORDER BY","HAVING","LIMIT","OFFSET","INSERT INTO","VALUES","UPDATE","SET","DELETE FROM","CREATE TABLE","ALTER TABLE","DROP TABLE","UNION ALL","UNION","WITH","AS","CASE","WHEN","THEN","ELSE","END","RETURNING"];

const format = (sql: string): string => {
  let s = sql.replace(/\s+/g, " ").trim();
  // uppercase keywords
  for (const k of KEYWORDS) {
    const re = new RegExp(`\\b${k.replace(/ /g, "\\s+")}\\b`, "gi");
    s = s.replace(re, k);
  }
  // line breaks before major clauses
  const breakers = ["SELECT","FROM","WHERE","GROUP BY","ORDER BY","HAVING","LIMIT","OFFSET","INNER JOIN","LEFT JOIN","RIGHT JOIN","FULL JOIN","JOIN","UNION ALL","UNION","INSERT INTO","VALUES","UPDATE","SET","DELETE FROM","RETURNING"];
  for (const k of breakers) {
    s = s.replace(new RegExp(`\\s*${k.replace(/ /g, "\\s+")}\\s*`, "g"), `\n${k} `);
  }
  // indent AND/OR within WHERE
  s = s.replace(/\s+(AND|OR)\s+/g, "\n  $1 ");
  // commas in SELECT lists
  s = s.replace(/,\s*/g, ",\n  ");
  return s.split("\n").map(l => l.trimEnd()).join("\n").trim();
};

const SqlFormatter = () => (
  <DevToolLayout
    title="SQL Formatter"
    description="Format and beautify SQL queries with keyword uppercasing"
    icon={Code}
    colorClass="bg-tool-dev-formatter"
    href="/sql-formatter"
    inputLabel="SQL Query"
    outputLabel="Formatted SQL"
    inputLanguage="sql"
    outputLanguage="sql"
    inputPlaceholder="select * from users where id = 1"
    actionLabel="Format SQL"
    process={format}
    liveProcess
  />
);

export default SqlFormatter;
