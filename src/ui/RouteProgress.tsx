"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

/** How long a navigation must take before the bar shows, so instant ones do not flash. */
const SHOW_AFTER_MS = 120;
/** Longest the bar waits for a navigation that never lands (a cancelled one) before it hides. */
const GIVE_UP_MS = 15_000;

type Phase = "idle" | "loading" | "done";

/** True when a click on this anchor will make Next.js navigate inside the app. */
function isAppNavigation(e: MouseEvent, a: HTMLAnchorElement): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (a.target && a.target !== "_self") return false;
  if (a.hasAttribute("download") || a.dataset.noProgress !== undefined) return false;
  const href = a.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return false;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  // Same page, different hash: the browser scrolls, nothing loads.
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<number[]>([]);

  const clear = () => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  };

  // Start on an in-app link click or Back/Forward.
  useEffect(() => {
    const start = () => {
      clear();
      timers.current.push(window.setTimeout(() => setPhase("loading"), SHOW_AFTER_MS));
      timers.current.push(window.setTimeout(() => setPhase("idle"), GIVE_UP_MS));
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (a instanceof HTMLAnchorElement && isAppNavigation(e, a)) start();
    };
    const onStart = () => start();
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onStart);
    // Code that navigates with router.push can announce it: window.dispatchEvent(new Event("vidy:navigate")).
    window.addEventListener("vidy:navigate", onStart);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onStart);
      window.removeEventListener("vidy:navigate", onStart);
      clear();
    };
  }, []);

  // The new page is in: finish the bar, then fade it out.
  useEffect(() => {
    clear();
    // Ends the bar for the navigation that just landed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase((p) => (p === "loading" ? "done" : "idle"));
    timers.current.push(window.setTimeout(() => setPhase("idle"), 450));
  }, [pathname, search]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div
        className="route-progress h-full origin-left bg-signal shadow-[0_0_12px_var(--signal)]"
        data-phase={phase}
      />
    </div>
  );
}

/** The thin bar across the top of the window while a page loads. */
export function RouteProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
