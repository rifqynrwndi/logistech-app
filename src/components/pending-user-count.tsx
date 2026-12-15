"use client";

import { useEffect, useState } from "react";

export function PendingUserCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;

    async function load() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/users/pending-count", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { count?: number };
        if (alive) setCount(Number(data.count) || 0);
      } catch {
        // Keep the last known count.
      }
    }

    function onVisible() {
      if (document.visibilityState === "visible") load();
    }

    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("users-updated", load);
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("users-updated", load);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (count <= 0) return null;

  return (
    <span className="ml-auto rounded-full bg-amber/15 px-1.5 py-0.5 text-[10px] font-medium text-amber">
      {count}
    </span>
  );
}
