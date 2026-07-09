# How to pick a developer tool

A decision guide for the DocTools Developer category hub.

## Start with the outcome

| Outcome | Pick |
|---|---|
| Encode or decode data safely | Base64, URL, HTML encoders |
| Diff two payloads | JSON diff, text diff |
| Beautify or minify output | JSON, HTML, CSS formatters |
| Hash or verify a payload | SHA / MD5 hashers |

## Decision rules

1. **Local first.** Every tool runs in the browser; use them for secrets,
   API keys, and unreleased payloads that must not leave the device.
2. **Prefer strict parsers.** For JSON and YAML, validate before formatting
   so upstream errors surface early.
3. **Choose the right hash.** SHA-256 for integrity checks, bcrypt for
   passwords, never MD5 for security.

## Anti-patterns

- Do not paste production secrets into third-party tools; use the local
  DocTools equivalents.
- Do not treat "prettify" as validation; a formatter can produce output that
  a strict parser rejects.
