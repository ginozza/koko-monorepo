import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const publicPaths = new Set([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/billing",
  "/pricing",
  "/terms",
  "/privacy",
  "/about",
  "/vision",
  "/mission",
  "/faq",
  "/contact",
  "/courses",
]);

function isPublicPath(pathname: string) {
  if (publicPaths.has(pathname)) return true;
  if (/^\/courses\/[^/]+\/info$/.test(pathname)) return true;
  return false;
}

export function PlausibleAnalytics() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isPublicPath(pathname)) return;

    const t = window as unknown as Record<string, unknown>;
    if (typeof t.plausible === "function") {
      (t.plausible as (...a: unknown[]) => void)("pageview", {
        u: window.location.origin + pathname + window.location.search,
      });
    }
  }, [pathname]);

  return null;
}
