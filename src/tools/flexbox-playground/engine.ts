import type { EngineContext } from "../types";
import { cssLength, numberBetween, pick, printRule, px, runGenerator, type CssDecl } from "../shared/cssValues";

export const FLEX_DIRECTIONS = ["row", "row-reverse", "column", "column-reverse"] as const;
export const FLEX_WRAPS = ["nowrap", "wrap", "wrap-reverse"] as const;
export const FLEX_JUSTIFY = ["flex-start", "flex-end", "center", "space-between", "space-around", "space-evenly"] as const;
export const FLEX_ALIGN = ["stretch", "flex-start", "flex-end", "center", "baseline"] as const;
export const FLEX_ALIGN_CONTENT = ["stretch", ...FLEX_JUSTIFY] as const;
export const FLEX_ALIGN_SELF = ["auto", ...FLEX_ALIGN] as const;
export const MAX_FLEX_ITEMS = 12;

export interface FlexItem { grow: number; shrink: number; basis: string; alignSelf: string; order: number }
export interface FlexOptions { direction: string; wrap: string; justify: string; align: string; alignContent: string; gap: number; count: number; items: FlexItem[] }
export const DEFAULT_FLEX_ITEM: FlexItem = { grow: 0, shrink: 1, basis: "auto", alignSelf: "auto", order: 0 };
export const DEFAULT_FLEX_OPTIONS: FlexOptions = { direction: "row", wrap: "wrap", justify: "flex-start", align: "stretch", alignContent: "stretch", gap: 8, count: 6, items: [] };

export function flexContainer(options: FlexOptions): CssDecl[] {
  const wrap = pick(options.wrap, FLEX_WRAPS, "wrap");
  const out: CssDecl[] = [
    ["display", "flex"],
    ["flex-direction", pick(options.direction, FLEX_DIRECTIONS, "direction")],
    ["flex-wrap", wrap],
    ["justify-content", pick(options.justify, FLEX_JUSTIFY, "justify-content")],
    ["align-items", pick(options.align, FLEX_ALIGN, "align-items")],
  ];
  // align-content only has an effect when items can wrap onto several lines.
  if (wrap !== "nowrap") out.push(["align-content", pick(options.alignContent, FLEX_ALIGN_CONTENT, "align-content")]);
  out.push(["gap", px(numberBetween(options.gap, "Gap", 0, 200))]);
  return out;
}

/** Only what differs from the CSS defaults, so an untouched item gets no rule. */
export function flexItem(options: FlexOptions, index: number): CssDecl[] {
  const item = { ...DEFAULT_FLEX_ITEM, ...options.items[index] }, label = `Item ${index + 1}`;
  const out: CssDecl[] = [];
  const grow = numberBetween(item.grow, `${label} grow`, 0, 100, 2), shrink = numberBetween(item.shrink, `${label} shrink`, 0, 100, 2);
  const basis = cssLength(item.basis, `${label} basis`, true), order = numberBetween(item.order, `${label} order`, -100, 100);
  if (grow !== 0) out.push(["flex-grow", String(grow)]);
  if (shrink !== 1) out.push(["flex-shrink", String(shrink)]);
  if (basis !== "auto") out.push(["flex-basis", basis]);
  const self = pick(item.alignSelf, FLEX_ALIGN_SELF, `${label} align-self`);
  if (self !== "auto") out.push(["align-self", self]);
  if (order !== 0) out.push(["order", String(order)]);
  return out;
}

export function flexCount(options: FlexOptions): number {
  return numberBetween(options.count, "Number of items", 1, MAX_FLEX_ITEMS);
}

export function flexCss(options: FlexOptions): string {
  const rules = [printRule(".container", flexContainer(options))];
  for (let index = 0; index < flexCount(options); index++) {
    const declarations = flexItem(options, index);
    if (declarations.length) rules.push(printRule(`.container > :nth-child(${index + 1})`, declarations));
  }
  return rules.join("\n\n");
}

export const run = (_input: string, options: FlexOptions, ctx: EngineContext) => runGenerator(flexCss, DEFAULT_FLEX_OPTIONS, options, ctx, "flexbox rules");
