import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "GraphQL Formatter",
  slug: "graphql-formatter",
  category: "Advanced Developer",
  description: "Indent GraphQL queries and schemas, on your device.",
  tier: "free",
  keywords: ["graphql", "format", "query", "schema"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change my query?", a: "No. Spacing and commas outside quotes have no meaning in GraphQL, and they are all that is rearranged. Quoted text, text blocks and comments are copied exactly. The query is not validated." },
  ],
  howToSteps: ["Paste a GraphQL query or schema", "Format it", "Copy or download the result"],
  related: ["json-validator", "sql-formatter", "js-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "formatted.graphql" },
};

export default config;
