# Opt-in conversion server | contract

The optional high-fidelity conversion runs on a server the owner hosts (package delivered 2026-12-13 as
`doctools-conversion-server.zip` in the project's Files; it is not part of this repository).

- Request: `POST {CONVERSION_SERVER_URL}/v1/convert/{tool}`, body = the file bytes, header `Authorization: Bearer <ticket>`.
- Tools: `word-to-pdf`, `ppt-to-pdf`, `excel-to-pdf`, `html-to-pdf`, `email-to-pdf`, `pdf-to-word`.
- Answer: the converted file, or `{"error": {"code", "message"}}` (message is safe to show). Headers `X-Conversion-Pages`, `X-Conversion-Note`.
- Ticket: `v1.<b64url(JSON)>.<b64url(HMAC-SHA256(secret, "v1.<b64url(JSON)>"))>`, JSON `{"tool", "exp" (unix seconds, at most 600 s ahead), "jti" (random, single use), "max" (bytes)}`.
- The ticket is signed by a Lovable Cloud function with the `CONVERSION_TICKET_SECRET` secret; the browser sends the file straight to the server, never through a function.
- The server stores nothing and answers in the same request; there is no job API.

Status: the app side (ticket function, labelled choice on the six tools, privacy wording) is not built. It needs the
server address and the shared secret from the owner, and a live conversion per tool before any tool is reported as working.
