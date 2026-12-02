import { authConfigured } from "@/lib/auth-enabled";
import { getCurrentUser } from "@/lib/data";
import { AppFrame } from "./app-frame";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const env = process.env.APP_ENV;
  const envLabel =
    env === "staging" ? "STAGING" : env === "production" ? "LIVE" : "DEMO";

  return (
    <AppFrame
      user={user}
      envLabel={envLabel}
      authEnabled={authConfigured()}
      readOnly={process.env.SHEETS_WRITE !== "true"}
    >
      {children}
    </AppFrame>
  );
}
