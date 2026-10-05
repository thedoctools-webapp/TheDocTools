# DocTools | Remaining work, phase by phase

Already done: speed and blank-page fixes, mobile redesign, look-alike tools merged, batch mode for PDF tools, empty-table cleanup (56 removed, 17 kept), new tool waves A-C (Image Upscaler added and tested).

## Phase 1 | E-sign with multiple signers
- Add a "Signers" list to Sign PDF: name, color, order (up to 5 signers).
- Each signer places a signature, initials, date or text field on any page.
- Signing happens one after another on the same device; the file never leaves the browser.
- A signing summary page goes at the end of the PDF (who signed, when, the file's fingerprint).
- Done when: two signers sign a 3-page PDF on a phone and a laptop, the download opens cleanly, and there are no page errors.

## Phase 2 | Trust and speed for every file tool
- One shared size limit per tool type (PDF 100 MB, image 40 MP, batch 50 files), with a clear message before processing starts.
- A Cancel button during processing that stops the work and returns to upload.
- Load the heavy engines (OCR, background removal, office conversion) only when the tool is opened.
- An "Estimated time" hint for large files.
- Done when: the top 40 tools show the limit message, cancel works mid-run, and first-open time drops on a slow phone.

## Phase 3 | Safer two-factor for admins
- Ask for a fresh 6-digit code before showing or regenerating recovery codes.
- Email alerts when a recovery code is used or a new trusted device is added.
- Trusted devices expire after 30 days, plus a "Sign out everywhere" button.
- Limit recovery-code attempts to 5 per hour per account.
- Optional passkey (fingerprint or face) as a second sign-in option.
- Done when: each rule is tested with a test account, and audit log entries appear.

## Phase 4 | Full staff dashboards
- Replace the light Support, Growth, Developer and Team pages with full versions: lists, filters, detail views and actions.
- Support: ticket queue, the AI triage helper, reply drafts, and status changes.
- Growth: tool usage trends, top searches, sign-up funnel.
- Developer: API keys, usage, webhook logs.
- Team: members, invites, seats, roles.

## Phase 5 | Testing and quality
- Extend output checks from 35 to the top 60 tools.
- Re-run the accessibility suite (keyboard, screen reader, contrast) on phone, tablet and desktop.
- Admin page tests: you sign in with your phone code once, then I run the checks during that session.
- Add tests for multi-signer e-sign, cancel, and size limits.

## Phase 6 | Launch and growth
- Publish, then run a speed check on the top 40 tool pages on the live site.
- Connect Google Search Console and submit the sitemap.
- Fix the gap under the Monthly/Yearly pricing switch.
- Write the first 5 blog articles for the most-used tools.

## Needs you
- Approve publishing when we reach Phase 6.
- Sign in with your two-factor code for the admin tests in Phase 5.
- Connect Google Search Console (your Google account).

## Technical details
- E-sign: pdf-lib for field placement, SHA-256 fingerprint in the summary page, signers stored only in memory.
- Limits and cancel: a shared `toolLimits` config plus an AbortController passed into runBatch and useToolRun.
- 2FA: changes to the mfa-recovery function, a trusted_devices expires_at column, an attempts table with an hourly window, and email through the existing notification pipeline.
- Passkeys: WebAuthn through the auth provider, if supported. Otherwise this item is deferred.
