import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTTP Request Builder",
  slug: "http-request-builder",
  category: "Advanced Developer",
  description: "Write an HTTP request once and get it as a curl command, JavaScript fetch code and the raw HTTP message.",
  tier: "free",
  keywords: ["http", "request", "curl", "fetch", "api", "headers"],
  faq: [
    { q: "Is the request sent?", a: "No. The tool only writes the request out. Nothing is sent to the address you type, and nothing leaves this device." },
    { q: "Is the curl command safe to paste into a terminal?", a: "Every value is placed in single quotes, so the shell does not expand or run anything inside it. The command is written for bash, zsh and other POSIX shells, not for the Windows command prompt." },
    { q: "How are headers entered?", a: "One per line, as Name: value. A header can be given more than once." },
    { q: "Why is there no Content-Type in the result?", a: "The tool adds only what you typed, plus Host and Content-Length in the raw message. If you send a body without a Content-Type, a note tells you what curl and fetch would send on their own." },
    { q: "How is Content-Length counted?", a: "In bytes of the body as UTF-8, which is what the server counts. Letters with accents and emoji are more than one byte each." },
  ],
  howToSteps: ["Choose the method and type the address", "Add headers, one per line, and a body if needed", "Build the request, then copy or download it"],
  related: ["http-header-parser", "url-parser", "query-string-builder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "http-request.txt" },
};

export default config;
