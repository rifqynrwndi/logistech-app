"use server";

import { authConfigured } from "@/lib/auth-enabled";

export async function loginWithGoogle() {
  if (!authConfigured()) {
    throw new Error("Login Google belum dikonfigurasi.");
  }
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/" });
}

export async function registerWithGoogle() {
  if (!authConfigured()) {
    throw new Error("Login Google belum dikonfigurasi.");
  }
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/" });
}
