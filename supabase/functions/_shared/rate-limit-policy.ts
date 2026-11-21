export function rateLimitAllows(data: boolean | null, failed: boolean): boolean {
  return !failed && data === true;
}