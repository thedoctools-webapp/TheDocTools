// Pure word diff (Myers, greedy with per-step snapshots). Memory grows with the square of the number
// of edits, so callers pass a cap and get null back when two texts differ too much to list.

export type Op = { kind: "same" | "del" | "add"; a: number; b: number };

/** Returns edit steps turning `a` into `b` (indexes into each list), or null if more than `maxEdits` are needed. */
export function diffTokens(a: string[], b: string[], maxEdits: number): Op[] | null {
  // Trim the shared start and end first: most real comparisons change only a little.
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf);
  const n = A.length, m = B.length, max = n + m;

  const middle: Op[] = [];
  if (n === 0) for (let j = 0; j < m; j++) middle.push({ kind: "add", a: pre, b: pre + j });
  else if (m === 0) for (let i = 0; i < n; i++) middle.push({ kind: "del", a: pre + i, b: pre });
  else {
    const off = max + 1;
    let v = new Int32Array(2 * max + 3);
    const trace: Int32Array[] = [];
    let found = -1;
    for (let d = 0; d <= Math.min(max, maxEdits); d++) {
      trace.push(v.slice(off - d - 1, off + d + 2)); // snapshot of k in [-d-1, d+1]
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < n && y < m && A[x] === B[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= n && y >= m) { found = d; break; }
      }
      if (found >= 0) break;
    }
    if (found < 0) return null;
    // Walk back through the snapshots.
    let x = n, y = m;
    const rev: Op[] = [];
    for (let d = found; d > 0; d--) {
      const snap = trace[d]; // k index -> snap[k + d + 1]
      const at = (k: number) => snap[k + d + 1];
      const k = x - y;
      const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
      const prevX = at(prevK), prevY = prevX - prevK;
      while (x > prevX && y > prevY) { x--; y--; rev.push({ kind: "same", a: pre + x, b: pre + y }); }
      if (x === prevX) { y--; rev.push({ kind: "add", a: pre + x, b: pre + y }); }
      else { x--; rev.push({ kind: "del", a: pre + x, b: pre + y }); }
    }
    while (x > 0 && y > 0) { x--; y--; rev.push({ kind: "same", a: pre + x, b: pre + y }); }
    middle.push(...rev.reverse());
    v = new Int32Array(0);
  }
  const ops: Op[] = [];
  for (let i = 0; i < pre; i++) ops.push({ kind: "same", a: i, b: i });
  ops.push(...middle);
  for (let i = 0; i < suf; i++) ops.push({ kind: "same", a: a.length - suf + i, b: b.length - suf + i });
  return ops;
}

export interface Hunk { delFrom: number; delTo: number; addFrom: number; addTo: number }

/** Groups edit steps into changes. Changes split by a single shared word are joined so they read naturally. */
export function toHunks(ops: Op[]): Hunk[] {
  const hunks: Hunk[] = [];
  let cur: Hunk | null = null;
  let sameRun = 0;
  for (const op of ops) {
    if (op.kind === "same") {
      sameRun++;
      if (cur && sameRun > 1) { hunks.push(cur); cur = null; }
      continue;
    }
    if (!cur) cur = { delFrom: op.a, delTo: op.a, addFrom: op.b, addTo: op.b };
    if (op.kind === "del") cur.delTo = op.a + 1; else cur.addTo = op.b + 1;
    cur.delTo = Math.max(cur.delTo, op.kind === "add" ? op.a : cur.delTo);
    cur.addTo = Math.max(cur.addTo, op.kind === "del" ? op.b : cur.addTo);
    sameRun = 0;
  }
  if (cur) hunks.push(cur);
  return hunks;
}
