# Wave S10 | Rendering & Core Web Vitals

DocTools ships as a client-rendered SPA but must satisfy Google's
Core Web Vitals thresholds and remain legible to non-JS crawlers.
This wave codifies the render-mode contract every route follows.

## Render modes

| Mode      | When to use                                    | Rules |
| --------- | ---------------------------------------------- | ----- |
| critical  | Above-the-fold, LCP-owning content             | Never `React.lazy`. Included in the initial JS chunk. |
| eager     | On-mount, but not LCP                          | Route-level code split is OK; component-level lazy is not. |
| deferred  | Below-the-fold FAQ, related tools, CTAs        | Wrap in `<DeferredSection>` so a semantic placeholder ships to crawlers. |
| worker    | Heavy client compute (pdf-lib, tesseract)      | Run via `useHeavyTaskWorker`; never on the main thread. |

Each route declares a `RouteRenderContract` (see `src/seo/rendering.ts`)
so the CWV audit can flag drift.

## Budgets

- **LCP** <= 2500ms | preload the hero image or ensure the h1 renders
  in critical CSS.
- **CLS** <= 0.05 | every `<img>` declares `width`/`height`; skeletons
  reserve the exact final space.
- **INP** <= 200ms | keep the main thread free; move parsing/format
  work into web workers.
- **FCP** <= 1800ms | prefer system fonts until the self-hosted font
  loads (`font-display: swap` is already set by fontsource).
- **TTFB** <= 800ms | static assets served through Lovable hosting;
  no dynamic HTML rendering to slow the edge.

## Crawler-safe deferral

`<DeferredSection>` renders a real `<section>` with an `sr-only`
heading in the initial DOM, then swaps in the children on scroll or
idle. This gives Googlebot the semantic outline without paying the
render cost upfront.

## Web Vitals feedback loop

`src/lib/webVitals.ts` samples 20% of sessions and streams each
metric into the `events` pipeline tagged with pathname. Wave S12
surfaces this on the admin analytics dashboard so regressions are
caught before they hurt rankings.
