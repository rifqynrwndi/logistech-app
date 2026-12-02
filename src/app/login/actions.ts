"use server";

import { authConfigured } from "@/lib/auth-enabled";

export async function loginWithGoogle() {
  if (!authConfigured()) {
    throw new Error("Login Google belum dikonfigurasi.");
  }
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/" });
}
