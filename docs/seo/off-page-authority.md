# Wave S13 | Off-page authority & E-E-A-T

Once the site is fully indexed (S1-S12), further rank movement comes
from off-page authority and trust signals. Wave S13 codifies both so
the marketing and content teams stop reinventing the wheel per page.

## E-E-A-T primitives

Google's quality raters look for **Experience, Expertise,
Authoritativeness, Trust**. On a tools site we express these through:

- **Author bylines** on how-to guides (Experience + Expertise).
- **Outbound citations** to ISO/W3C/MDN on technical pages
  (Authoritativeness). Registry: `OUTBOUND_CITATIONS` in
  `src/seo/authority.ts`.
- **Trust signals** rendered via `<TrustSignals />`: privacy posture,
  security.txt, WCAG target, open architecture. Also emitted as
  `Organization` + `hasCredential` JSON-LD.
- **Consistent NAP** (name, address, publisher) across every JSON-LD
  graph | already handled by `organizationLd()` in `src/seo/jsonld.ts`.

## Outbound citation policy

- Every technical hub links to at least one authoritative source in
  its topic (ISO for PDF, W3C for image formats, MDN for web APIs).
- Never link out to a direct competitor from a tool page. Cite the
  underlying standard instead.
- Rendered with `rel="external"`; no `nofollow` unless the target
  is user-generated content.

## Backlink strategy

`BACKLINK_TARGETS` in `src/seo/authority.ts` seeds the outreach plan:

| Kind        | Play                                                             |
| ----------- | ---------------------------------------------------------------- |
| listicle    | "Best free PDF tools" round-ups | pitch the privacy angle.       |
| resource    | Uni/library/awesome-* lists | pitch the self-hosted criterion. |
| integration | Directories (AlternativeTo, G2) | claim listing, keep it fresh. |
| editorial   | Journalism/how-to guides | offer expert quote + demo link.   |
| community   | Reddit/HN/Stack Exchange | answer the question, link when it |
|             | actually helps. Never drop-and-run.                              |

Change control: this list is edited via PR so we keep an audit trail
and can diff priorities over time. Live status stays in the CRM.

## Anchor-text hygiene

- Prefer branded ("DocTools", "DocTools merge PDF") over exact-match
  keyword anchors. Google flags exact-match ratios above ~20%.
- When a partner lets us dictate anchor text, alternate:
  1. Brand
  2. Brand + keyword
  3. URL
  4. Naked keyword (sparingly)

## Reciprocal earn

We earn links back by shipping things worth linking to:

- **Free datasets / cheatsheets** on the glossary hub.
- **Open changelog** at `/changelog` (already indexed).
- **Public roadmap** so partners can plan around us.
- **Embeddable widgets** (`public/embed.js`) that carry a
  `data-source="doctools.dev"` attribute so implementers naturally
  credit us.
