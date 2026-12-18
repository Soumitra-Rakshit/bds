export function announceNavigation(href: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("bds:navigate", { detail: href }));
}
