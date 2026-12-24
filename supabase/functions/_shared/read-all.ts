// Reads every row of a list in pages for exports and reports. A failed read or
// a list larger than the allowed size raises an error, so no caller can hand
// out a file that silently stops part of the way through.

export interface PageResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

export class IncompleteReadError extends Error {
  constructor(
    public readonly list: string,
    public readonly reason: "read_failed" | "too_many_rows",
    message: string,
  ) {
    super(message);
    this.name = "IncompleteReadError";
  }
}

/**
 * `fetchPage` receives an inclusive row range and must order by a unique key
 * (or end its order with one). The offset advances by the rows received,
 * because the Data API may return fewer rows than requested.
 */
export async function readAllRows<T>(
  list: string,
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  opts: { pageSize?: number; maxRows?: number } = {},
): Promise<T[]> {
  const pageSize = opts.pageSize ?? 1000;
  const maxRows = opts.maxRows ?? Infinity;
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await fetchPage(rows.length, rows.length + pageSize - 1);
    if (error) throw new IncompleteReadError(list, "read_failed", `${list}: ${error.message}`);
    if (!data || data.length === 0) return rows;
    rows.push(...data);
    if (rows.length > maxRows) {
      throw new IncompleteReadError(list, "too_many_rows", `${list}: more than ${maxRows} rows`);
    }
  }
}
