const messages: Record<
  string,
  { title: string; description: string }
> = {
  OAuthAccountNotLinked: {
    title: "Akun Google belum terhubung",
    description:
      "Email ini sudah terdaftar di Logistech, tetapi belum terhubung ke login Google. Coba masuk lagi; jika masih gagal, hubungi supervisor.",
  },
  AccessDenied: {
    title: "Akses belum diberikan",
    description:
      "Akun Google ini belum terdaftar, masih menunggu persetujuan, atau sudah dinonaktifkan. Daftar lewat halaman pendaftaran atau hubungi admin.",
  },
  Configuration: {
    title: "Konfigurasi login bermasalah",
    description:
      "Server belum bisa memproses login Google. Periksa AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, dan redirect URI di Google Console.",
  },
  OAuthSignin: {
    title: "Gagal memulai login Google",
    description:
      "Coba lagi. Pastikan redirect URI http://localhost:3000/api/auth/callback/google (atau domain production) sudah benar.",
  },
  OAuthCallback: {
    title: "Google mengembalikan error",
    description:
      "Login dari Google tidak berhasil diproses. Coba lagi atau hubungi supervisor.",
  },
  OAuthCreateAccount: {
    title: "Gagal membuat akun",
    description:
      "Akun tidak bisa dibuat otomatis. Pastikan email sudah terdaftar dan aktif di Logistech.",
  },
  Verification: {
    title: "Tautan verifikasi tidak valid",
    description:
      "Tautan sudah kedaluwarsa atau sudah dipakai. Mulai login ulang dari halaman masuk.",
  },
  SessionRequired: {
    title: "Sesi berakhir",
    description: "Silakan masuk lagi untuk melanjutkan.",
  },
  Default: {
    title: "Login gagal",
    description:
      "Terjadi kesalahan saat masuk. Coba lagi; jika masih gagal, hubungi supervisor.",
  },
};

export function authErrorMessage(code?: string | null) {
  if (!code) return null;
  return messages[code] ?? messages.Default;
}
