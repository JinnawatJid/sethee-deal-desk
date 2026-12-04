import { useEffect, useState } from "react";

export type Route =
  | { name: "dashboard" }
  | { name: "deal"; id: string }
  | { name: "compare" }
  | { name: "plan" }
  | { name: "learn" }
  | { name: "settings" };

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [segment, id] = clean.split("/");
  switch (segment) {
    case "deal":
      return { name: "deal", id: id || "new" };
    case "compare":
      return { name: "compare" };
    case "plan":
      return { name: "plan" };
    case "learn":
      return { name: "learn" };
    case "settings":
      return { name: "settings" };
    default:
      return { name: "dashboard" };
  }
}

export function navigate(path: string): void {
  const next = path.startsWith("#") ? path : `#${path.startsWith("/") ? "" : "/"}${path}`;
  if (window.location.hash === next) return;
  window.location.hash = next;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
