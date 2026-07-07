# Tool Quality Matrix

Tracks the enterprise-grade audit for every tool in DocTools. A tool is "green"
once it passes every checklist item and runs inside `ToolQualityShell`.

## Checklist (per tool)

- [ ] Wrapped in `ToolQualityShell` with a `ToolContract`
- [ ] Correct MIME accept + size limit + max files
- [ ] Cancellable run via `AbortSignal`
- [ ] Progress indicator + retry
- [ ] Memory cleanup (revokeObjectURL, worker terminate)
- [ ] Keyboard support on all interactive elements
- [ ] Mobile layout verified at 375x667
- [ ] Standard error paths (validation, runtime, cancel)
- [ ] Related tools section
- [ ] FAQ section (>= 3 entries)
- [ ] SEO head (title, description, canonical, JSON-LD)
- [ ] Telemetry emits tool.start / tool.success / tool.error / tool.cancel

## Categories

Order of rollout: PDF -> Image -> Video -> Audio -> Text -> Developer -> Productivity.

### PDF (0/47)
_Pending audit._

### Image (0/60+)
_Pending audit._

### Video (0/n)
_Pending audit._

### Audio (0/n)
_Pending audit._

### Text (0/n)
_Pending audit._

### Developer (0/40+)
_Pending audit._

### Productivity (0/n)
_Pending audit._

## Notes

- Slice 3a (this PR): framework only. No tool page changes.
- Slice 3b: convert 5-10 tools per PR, starting with the highest-traffic PDF tools.
- Never break existing routes. `ToolQualityShell` is opt-in.
