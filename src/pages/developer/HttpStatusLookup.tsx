import { Globe } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const HTTP_CODES: Record<number, string> = {
  100:"Continue",101:"Switching Protocols",200:"OK",201:"Created",202:"Accepted",
  204:"No Content",301:"Moved Permanently",302:"Found",304:"Not Modified",
  307:"Temporary Redirect",308:"Permanent Redirect",400:"Bad Request",
  401:"Unauthorized",403:"Forbidden",404:"Not Found",405:"Method Not Allowed",
  408:"Request Timeout",409:"Conflict",410:"Gone",413:"Payload Too Large",
  415:"Unsupported Media Type",418:"I'm a teapot",429:"Too Many Requests",
  500:"Internal Server Error",501:"Not Implemented",502:"Bad Gateway",
  503:"Service Unavailable",504:"Gateway Timeout",
};

const HttpStatusLookup = () => (
  <DevToolLayout
    title="HTTP Status Code Lookup"
    description="Look up HTTP status codes and their meanings"
    icon={Globe}
    colorClass="bg-tool-dev-web"
    href="/http-status-lookup"
    inputLabel="Status Code"
    outputLabel="Result"
    inputPlaceholder="Enter an HTTP status code (e.g. 404)..."
    actionLabel="Look Up"
    process={(input) => {
      const code = parseInt(input.trim());
      if (isNaN(code)) {
        return Object.entries(HTTP_CODES).map(([c, m]) => `${c} - ${m}`).join("\n");
      }
      const meaning = HTTP_CODES[code];
      if (!meaning) return `Unknown status code: ${code}\n\nAll known codes:\n` + Object.entries(HTTP_CODES).map(([c, m]) => `${c} - ${m}`).join("\n");
      const cat = code < 200 ? "Informational" : code < 300 ? "Success" : code < 400 ? "Redirection" : code < 500 ? "Client Error" : "Server Error";
      return `${code} ${meaning}\nCategory: ${cat} (${Math.floor(code/100)}xx)`;
    }}
    liveProcess
  />
);

export default HttpStatusLookup;
