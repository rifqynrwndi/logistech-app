export interface PageResult<T> {
  rows: T[];
  page: number;
  totalPages: number;
  total: number;
  start: number;
  end: number;
}

export function paginate<T>(
  rows: T[],
  page: number,
  pageSize: number,
): PageResult<T> {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const startIndex = (current - 1) * pageSize;
  const sliced = rows.slice(startIndex, startIndex + pageSize);

  return {
    rows: sliced,
    page: current,
    totalPages,
    total,
    start: total === 0 ? 0 : startIndex + 1,
    end: Math.min(startIndex + pageSize, total),
  };
}
