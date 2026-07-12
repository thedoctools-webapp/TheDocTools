// Legacy tool-usage tracker. Backing table was removed with the analytics
// module; kept as a no-op so existing callers compile.
export function trackToolUsage(_toolName: string): void {
  // no-op
}
