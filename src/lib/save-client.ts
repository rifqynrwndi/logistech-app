export interface SaveRowsResult {
  ok: boolean;
  ids?: string[];
  error?: string;
}

async function send(
  method: "POST" | "PUT" | "DELETE",
  body: unknown,
): Promise<SaveRowsResult> {
  try {
    const response = await fetch("/api/transactions", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as SaveRowsResult;
    if (!response.ok && !data.error) {
      return { ok: false, error: "Gagal menghubungi server. Coba lagi." };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: "Gagal menghubungi server. Coba lagi.",
    };
  }
}

export function saveRows(rows: unknown[]): Promise<SaveRowsResult> {
  return send("POST", { rows });
}

export function updateRow(input: {
  id: string;
  tanggal: string;
  qty: number;
  po: string;
  supplier: string;
  tujuan: string;
  keterangan: string;
}): Promise<SaveRowsResult> {
  return send("PUT", input);
}

export function deleteRow(id: string): Promise<SaveRowsResult> {
  return send("DELETE", { id });
}
