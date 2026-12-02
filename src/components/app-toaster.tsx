"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";

export function AppToaster() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const root = document.documentElement;
    const read = () =>
      setTheme(root.dataset.theme === "dark" ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return (
    <Toaster
      theme={theme}
      position="top-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "!border !border-line !bg-surface !text-ink !shadow-[var(--shadow)] !rounded-xl",
          description: "!text-muted",
          actionButton: "!bg-navy !text-surface",
          cancelButton: "!bg-surface-2 !text-ink",
        },
      }}
    />
  );
}
