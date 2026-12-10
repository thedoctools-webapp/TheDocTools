# src/tools
- Zone and local times go through `shared/zoneTime` (browser zone data, own offset wording), never fixed offsets | fixed offsets ignore daylight saving.
- Tools that read HTML tags or attributes use `shared/htmlScan` (`scanHtml`, `openingTag`, `readAttributes`) and tools that read JavaScript structure use `shared/jsCode.parseJsAst`, never a regex over the whole text | comments, strings and scripts must not be counted as code.
- CSV attribute columns from XML are named `[@name]` | a header starting with @ is treated as a formula by spreadsheets.
- Colours are read, converted and compared only through `shared/colorMath` (`parseColor` refuses what it cannot read; `ratioText` cuts, never rounds up) with `shared/ColorControls` for the field and swatches | separate hex readers turned bad input into NaN and rounded failing contrast up to a pass.
