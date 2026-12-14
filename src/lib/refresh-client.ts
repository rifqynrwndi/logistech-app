export interface RefreshResult {
  ok: boolean;
  refreshedAt?: string;
  error?: string;
}

export async function refreshData(): Promise<RefreshResult> {
  try {
    const response = await fetch("/api/refresh", { method: "POST" });
    const data = (await response.json()) as RefreshResult;
    if (!response.ok && !data.error) {
      return { ok: false, error: "Gagal mengambil data terbaru." };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: "Gagal menghubungi server. Coba lagi.",
    };
  }
}
