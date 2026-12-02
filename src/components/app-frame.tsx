import type { User } from "@/lib/types";
import { MobileNav } from "./mobile-nav";
import { SideNav } from "./side-nav";
import { TopBar } from "./top-bar";

export function AppFrame({
  children,
  user,
  envLabel,
  authEnabled,
  readOnly,
}: {
  children: React.ReactNode;
  user: User;
  envLabel: "STAGING" | "LIVE" | "DEMO";
  authEnabled: boolean;
  readOnly: boolean;
}) {
  return (
    <div className="min-h-dvh bg-bg">
      <SideNav user={user} />
      <div className="lg:pl-[248px]">
        <TopBar
          user={user}
          envLabel={envLabel}
          authEnabled={authEnabled}
          readOnly={readOnly}
        />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
