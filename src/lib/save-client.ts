export interface SaveRowsResult {
  ok: boolean;
  ids?: string[];
  error?: string;
}

export async function saveRows(rows: unknown[]): Promise<SaveRowsResult> {
  try {
    const response = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const data = (await response.json()) as SaveRowsResult;
    if (!response.ok && !data.error) {
      return { ok: false, error: "Gagal menyimpan transaksi." };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: "Gagal menghubungi server. Coba lagi.",
    };
  }
}
