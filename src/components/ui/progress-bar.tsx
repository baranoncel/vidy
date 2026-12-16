"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import NProgress from "nprogress";

NProgress.configure({ showSpinner: false, speed: 400, minimum: 0.1 });

const BAR_CSS = `
#nprogress { pointer-events: none; }
#nprogress .bar { background: #0A009A; position: fixed; z-index: 9999; top: 0; left: 0; width: 100%; height: 3px; }
`;

/**
 * Top-of-page bar for client navigations. It starts on same-origin link
 * clicks and pushState, and finishes when the pathname changes.
 * Deliberately avoids useSearchParams, which would opt every page out of
 * server rendering.
 */
export function ProgressBar() {
  const pathname = usePathname();

  useEffect(() => {
    NProgress.done();
  }, [pathname]);

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = BAR_CSS;
    document.head.appendChild(style);

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement).closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname) NProgress.start();
    };

    const originalPushState = window.history.pushState;
    window.history.pushState = function (...args) {
      const next = args[2];
      if (next && new URL(String(next), window.location.href).pathname !== window.location.pathname) NProgress.start();
      return originalPushState.apply(window.history, args);
    };

    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      window.history.pushState = originalPushState;
      style.remove();
      NProgress.done();
    };
  }, []);

  return null;
}
