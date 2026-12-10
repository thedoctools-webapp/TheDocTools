import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface HttpStatusOptions { query: string }
export const DEFAULT_HTTP_STATUS_OPTIONS: HttpStatusOptions = { query: "" };

/** The IANA HTTP Status Code Registry, with the names RFC 9110 uses today. */
const CODES: ReadonlyArray<readonly [number, string, string]> = [
  [100, "Continue", "The first part of the request was received; the client should send the rest."],
  [101, "Switching Protocols", "The server is changing protocol as the client asked, for example to WebSocket."],
  [102, "Processing", "WebDAV: the server is still working on the request. Deprecated."],
  [103, "Early Hints", "Headers sent ahead of the final response so the browser can start preloading."],
  [200, "OK", "The request succeeded."],
  [201, "Created", "The request succeeded and a new resource was created."],
  [202, "Accepted", "The request was accepted but has not been carried out yet."],
  [203, "Non-Authoritative Information", "A proxy changed the response from the origin server's 200."],
  [204, "No Content", "The request succeeded and there is no body to send."],
  [205, "Reset Content", "The request succeeded; the client should reset the form or view that sent it."],
  [206, "Partial Content", "Only the requested range of the resource is sent."],
  [207, "Multi-Status", "WebDAV: the body holds a separate status for each of several resources."],
  [208, "Already Reported", "WebDAV: these members were already listed earlier in the same response."],
  [226, "IM Used", "The response is the result of delta encodings applied to the resource."],
  [300, "Multiple Choices", "There are several versions of the resource; the client should choose one."],
  [301, "Moved Permanently", "The resource has a new permanent address. Clients may change POST to GET when following it."],
  [302, "Found", "The resource is temporarily at another address. Clients may change POST to GET when following it."],
  [303, "See Other", "The result is at another address, to be fetched with GET."],
  [304, "Not Modified", "The cached copy is still current; no body is sent."],
  [305, "Use Proxy", "Deprecated for security reasons; clients ignore it."],
  [306, "(Unused)", "Reserved. It was used in an old draft and is no longer in use."],
  [307, "Temporary Redirect", "The resource is temporarily at another address; the method and body must not change."],
  [308, "Permanent Redirect", "The resource has a new permanent address; the method and body must not change."],
  [400, "Bad Request", "The server cannot read the request, for example because of bad syntax."],
  [401, "Unauthorized", "The request needs valid sign-in details. Despite the name, it means not authenticated."],
  [402, "Payment Required", "Reserved for future use; some services use it for billing problems."],
  [403, "Forbidden", "The server understood the request and refuses it; signing in again will not help."],
  [404, "Not Found", "Nothing was found at this address, or the server will not say it exists."],
  [405, "Method Not Allowed", "The address exists but does not support this method; the Allow header lists the ones it does."],
  [406, "Not Acceptable", "No version of the resource matches the Accept headers the client sent."],
  [407, "Proxy Authentication Required", "The client must sign in to the proxy first."],
  [408, "Request Timeout", "The server gave up waiting for the client to finish sending the request."],
  [409, "Conflict", "The request conflicts with the current state of the resource."],
  [410, "Gone", "The resource was removed on purpose and will not return."],
  [411, "Length Required", "The server needs a Content-Length header."],
  [412, "Precondition Failed", "A condition in the request headers, such as If-Match, was not met."],
  [413, "Content Too Large", "The request body is larger than the server accepts. Formerly called Payload Too Large."],
  [414, "URI Too Long", "The address is longer than the server accepts."],
  [415, "Unsupported Media Type", "The server does not accept the format of the request body."],
  [416, "Range Not Satisfiable", "The requested range lies outside the resource."],
  [417, "Expectation Failed", "The server cannot meet the Expect header."],
  [418, "(Unused)", "Reserved. Known as \"I'm a teapot\" from the April Fools' RFC 2324; it is not a real status."],
  [421, "Misdirected Request", "The request reached a server that cannot answer for this host."],
  [422, "Unprocessable Content", "The request is well formed but its content has errors. Formerly called Unprocessable Entity."],
  [423, "Locked", "WebDAV: the resource is locked."],
  [424, "Failed Dependency", "WebDAV: the request failed because an earlier one it depended on failed."],
  [425, "Too Early", "The server will not risk processing a request that might be replayed."],
  [426, "Upgrade Required", "The client must switch to another protocol, named in the Upgrade header."],
  [428, "Precondition Required", "The server requires the request to be conditional, for example with If-Match."],
  [429, "Too Many Requests", "The client sent too many requests in a given time; Retry-After may say when to try again."],
  [431, "Request Header Fields Too Large", "The request headers are too large."],
  [451, "Unavailable For Legal Reasons", "The resource is withheld because of a legal demand."],
  [500, "Internal Server Error", "The server hit an unexpected problem."],
  [501, "Not Implemented", "The server does not support what is needed to fulfil the request."],
  [502, "Bad Gateway", "A gateway or proxy got an invalid response from the server behind it."],
  [503, "Service Unavailable", "The server cannot handle the request right now, usually overload or maintenance."],
  [504, "Gateway Timeout", "A gateway or proxy did not get a response in time from the server behind it."],
  [505, "HTTP Version Not Supported", "The server does not support the HTTP version of the request."],
  [506, "Variant Also Negotiates", "A server configuration error in content negotiation."],
  [507, "Insufficient Storage", "WebDAV: the server cannot store what is needed to complete the request."],
  [508, "Loop Detected", "WebDAV: the server found an endless loop while processing the request."],
  [510, "Not Extended", "Obsolete: further extensions to the request were required."],
  [511, "Network Authentication Required", "The client must sign in to the network, for example a hotel Wi-Fi page."],
];

const CLASSES: Record<string, string> = { 1: "Informational", 2: "Success", 3: "Redirection", 4: "Client error", 5: "Server error" };
const line = ([code, name, meaning]: readonly [number, string, string]) => `${code} ${name}\n  ${meaning}`;
const classLine = (digit: string) => `Class: ${digit}xx ${CLASSES[digit]}`;

export function lookUpHttpStatus(query: string): string {
  const text = query.trim();
  if (text === "") return `All ${CODES.length} registered HTTP status codes:\n\n${CODES.map(line).join("\n")}`;
  const group = /^([1-5])xx$/i.exec(text);
  if (group) {
    const found = CODES.filter(([code]) => String(code)[0] === group[1]);
    return `${classLine(group[1])}\n${found.length} registered codes:\n\n${found.map(line).join("\n")}`;
  }
  if (/^\d+$/.test(text)) {
    if (!/^[1-5]\d\d$/.test(text)) throw new InvalidTextInput(`${text} cannot be an HTTP status code. Status codes are three digits from 100 to 599.`);
    const found = CODES.find(([code]) => String(code) === text);
    if (found) return `${found[0]} ${found[1]}\n${classLine(text[0])}\nMeaning: ${found[2]}`;
    return `${text} is not a registered HTTP status code.\n${classLine(text[0])}\nA client that does not know a code treats it like ${text[0]}00. Some servers use codes of their own that are not in the registry, for example nginx 499 and Cloudflare 520 to 527.`;
  }
  const wanted = text.toLowerCase();
  const found = CODES.filter(([, name, meaning]) => name.toLowerCase().includes(wanted) || meaning.toLowerCase().includes(wanted));
  if (found.length === 0) throw new InvalidTextInput(`No status code mentions "${text}". Type a code such as 404, a class such as 4xx, or a word such as "redirect".`);
  return `${found.length} ${found.length === 1 ? "code mentions" : "codes mention"} "${text}":\n\n${found.map(line).join("\n")}`;
}

export function run(_input: string, options: HttpStatusOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => lookUpHttpStatus(options?.query ?? ""), ctx, { working: "Looking up", done: "Result ready", failed: "Status lookup" });
}
