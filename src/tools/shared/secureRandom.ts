type RandomSource = Pick<Crypto, "getRandomValues">;

/** Select random indexes without modulo bias, including injectable randomness for tests. */
export function secureRandomIndices(count: number, upperBound: number, source: RandomSource = globalThis.crypto): number[] {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid random count.");
  if (!Number.isSafeInteger(upperBound) || upperBound < 1 || upperBound > 0x1_0000_0000) throw new Error("Invalid random range.");

  const results: number[] = [];
  const range = 0x1_0000_0000;
  const limit = Math.floor(range / upperBound) * upperBound;
  while (results.length < count) {
    const remaining = count - results.length;
    const samples = new Uint32Array(Math.min(8192, Math.max(16, remaining * 2)));
    source.getRandomValues(samples);
    for (const sample of samples) {
      if (sample < limit) results.push(sample % upperBound);
      if (results.length === count) break;
    }
  }
  return results;
}

const TWO_53 = 2 ** 53;

/** One unbiased whole number from 0 up to (not including) span, for spans up to 2^53. */
export function secureRandomBelow(span: number, source: RandomSource = globalThis.crypto): number {
  if (!Number.isSafeInteger(span) && span !== TWO_53) throw new Error("Invalid random range.");
  if (span < 1) throw new Error("Invalid random range.");
  if (span <= 0x1_0000_0000) return secureRandomIndices(1, span, source)[0];
  const limit = TWO_53 - (TWO_53 % span);
  const pair = new Uint32Array(2);
  for (;;) {
    source.getRandomValues(pair);
    const value = (pair[0] & 0x1f_ffff) * 0x1_0000_0000 + pair[1];
    if (value < limit) return value % span;
  }
}
