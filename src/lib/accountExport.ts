// Account data export helpers: read every row of a list in pages and stop on
// the first failed read, so an export file is never offered incomplete.

export interface PageResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

export class AccountExportError extends Error {
  constructor(
    public readonly list: string,
    message: string,
  ) {
    super(message);
    this.name = "AccountExportError";
  }
}

/**
 * Reads all rows of one list. `fetchPage` receives an inclusive row range and
 * must order by a unique key. The offset advances by the rows actually
 * received, because the server may return fewer rows than requested.
 */
export async function readAllRows<T>(
  list: string,
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize = 500,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await fetchPage(rows.length, rows.length + pageSize - 1);
    if (error) throw new AccountExportError(list, error.message);
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
}

export function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
