# Link-graph (Wave S5)

Every internal link decision is deterministic and registry-driven. Never
hand-author a "related tools" list in a component; import the engine.

## Public API

`src/seo/linkGraph.ts`:

- `relatedTools(toolId, limit)` | ranked siblings (explicit, subcategory, format bridge, entity overlap, workflow co-participation)
- `workflowsForTool(toolId)` | workflows the tool is part of
- `nextStepsAfter(toolId)` | next tool in each workflow (powers `NextInWorkflow`)
- `adjacentCategories(categoryId, limit)` | peer hubs, ranked by shared entities
- `orphanTools()` | tools with no inbound link (CI signal)

## Components

- `<ContextualLinks toolId="compress-pdf" />` | full block: related + workflows + adjacent categories
- `<NextInWorkflow toolId="compress-pdf" />` | one card per workflow
- `<RegistryBreadcrumbs />` | registry-aware crumbs with BreadcrumbList JSON-LD

## Ranking

| Signal                             | Score |
| ---------------------------------- | ----: |
| Explicit `relatedIds`              |  +100 |
| Same subcategory                   |   +40 |
| Same category, other subcategory   |   +20 |
| Shared input/output format         |   +15 |
| Per shared entity id               |    +6 |
| Workflow co-participant            |    +8 |
| Source itself                      |  -100 |

Ties break by tool name (stable output for snapshot tests).

## Audit

`bunx tsx scripts/audit-link-graph.ts` runs the registry integrity checks and
prints orphan warnings. Wire it into CI once the registry is fully populated.
