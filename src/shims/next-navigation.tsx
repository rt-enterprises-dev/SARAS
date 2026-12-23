import { SERVER_MODE } from "@/lib/runtime";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export class NotFoundError extends Error {
  constructor() {
    super("NEXT_HTTP_ERROR_FALLBACK;404");
    this.name = "NotFoundError";
  }
}

export class RedirectError extends Error {
  readonly url: string;
  constructor(url: string) {
    super(`NEXT_REDIRECT;${url}`);
    this.name = "RedirectError";
    this.url = url;
  }
}

export function notFound(): never {
  throw new NotFoundError();
}

export function redirect(url: string): never {
  throw new RedirectError(url);
}

export type NavigateOptions = { scroll?: boolean };

export type AppRouter = {
  push: (href: string, opts?: NavigateOptions) => void;
  replace: (href: string, opts?: NavigateOptions) => void;
  back: () => void;
  forward: () => void;
  refresh: () => void;
  prefetch: (href: string) => void;
};

type RouteLocation = {
  pathname: string;
  search: string;
};

function parseHref(raw: string): RouteLocation & { hash: string } {
  try {
    const u = new URL(raw, "https://saras.local");
    const pathname = u.pathname.replace(/\/+$/, "") || "/";
    return { pathname, search: u.search, hash: u.hash };
  } catch {
    return { pathname: "/", search: "", hash: "" };
  }
}

/** The address shown in the browser for a page: /colleges on the live site, #/colleges in the preview. */
export const pageHref = (path: string) => (SERVER_MODE ? path : `#${path}`);

function readInitialLocation(): RouteLocation {
  if (typeof window === "undefined") return { pathname: "/", search: "" };
  const h = window.location.hash;
  if (SERVER_MODE) {
    // Old shared links looked like /#/colleges. Send them to the real page.
    if (h.startsWith("#/")) window.history.replaceState(null, "", h.slice(1));
    const real = parseHref(window.location.pathname + window.location.search);
    return { pathname: real.pathname, search: real.search };
  }
  if (h.startsWith("#/")) {
    const parsed = parseHref(h.slice(1));
    return { pathname: parsed.pathname, search: parsed.search };
  }
  return { pathname: "/", search: "" };
}

type RouterContextValue = {
  pathname: string;
  search: string;
  searchParams: URLSearchParams;
  router: AppRouter;
  version: number;
};

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [loc, setLoc] = useState<RouteLocation>(() => readInitialLocation());
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash;
      // An old #/ address clicked while already on the site: send it to the real address.
      if (SERVER_MODE && h.startsWith("#/")) {
        window.history.replaceState(null, "", h.slice(1));
        const real = parseHref(window.location.pathname + window.location.search);
        setLoc((prev) => (prev.pathname === real.pathname && prev.search === real.search ? prev : { pathname: real.pathname, search: real.search }));
        return;
      }
      if (SERVER_MODE) return;
      if (h.startsWith("#/")) {
        const parsed = parseHref(h.slice(1));
        setLoc((prev) =>
          prev.pathname === parsed.pathname && prev.search === parsed.search
            ? prev
            : { pathname: parsed.pathname, search: parsed.search },
        );
      } else if (!h) {
        setLoc((prev) => (prev.pathname === "/" && prev.search === "" ? prev : { pathname: "/", search: "" }));
      }
    };
    const onPopState = () => {
      const h = window.location.hash;
      // Ignore bare in-page section anchors (e.g. #overview) so they never reset the hash route to "/".
      if (!SERVER_MODE && h && !h.startsWith("#/")) return;
      const next = readInitialLocation();
      setLoc((prev) =>
        prev.pathname === next.pathname && prev.search === next.search ? prev : next,
      );
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const navigate = useCallback((href: string, mode: "push" | "replace", opts?: NavigateOptions) => {
    if (href.startsWith("#") && !href.startsWith("#/")) {
      const id = decodeURIComponent(href.slice(1));
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    const parsed = parseHref(href);
    const targetHash = pageHref(`${parsed.pathname}${parsed.search}`);
    try {
      if (mode === "replace") {
        window.history.replaceState(null, "", targetHash);
      } else if ((SERVER_MODE ? window.location.pathname + window.location.search : window.location.hash) !== targetHash) {
        window.history.pushState(null, "", targetHash);
      }
    } catch {
      try {
        if (SERVER_MODE) window.location.assign(targetHash);
        else window.location.hash = targetHash;
      } catch {
        /* ignore in restricted contexts */
      }
    }
    setLoc({ pathname: parsed.pathname, search: parsed.search });
    if (parsed.hash) {
      const id = decodeURIComponent(parsed.hash.slice(1));
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }));
    } else if (opts?.scroll !== false) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, []);

  const router = useMemo<AppRouter>(
    () => ({
      push: (href, opts) => navigate(href, "push", opts),
      replace: (href, opts) => navigate(href, "replace", opts),
      back: () => window.history.back(),
      forward: () => window.history.forward(),
      refresh: () => setVersion((v) => v + 1),
      prefetch: () => {},
    }),
    [navigate],
  );

  const searchParams = useMemo(() => new URLSearchParams(loc.search), [loc.search]);

  const value = useMemo<RouterContextValue>(
    () => ({ pathname: loc.pathname, search: loc.search, searchParams, router, version }),
    [loc.pathname, loc.search, searchParams, router, version],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

function useRouterCtx() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("Router hooks must be used inside RouterProvider");
  return ctx;
}

export function usePathname(): string {
  return useRouterCtx().pathname;
}

export function useSearchParams(): URLSearchParams {
  return useRouterCtx().searchParams;
}

export function useRouter(): AppRouter {
  return useRouterCtx().router;
}

export function useRouteVersion(): number {
  return useRouterCtx().version;
}
