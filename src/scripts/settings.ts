/**
 * BS-R14 / UC-BS-09: accent colour. The only personal setting besides the motion switch (BS-D13).
 * <html data-accent="red|gold|teal"> is applied before first paint by the inline script in Layout.astro.
 */
const KEY = "bs-accent";
const root = document.documentElement;

export function initSettings(): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-accent-set]")];
  const current = () => root.dataset.accent ?? "red";
  const sync = () => buttons.forEach(b => b.setAttribute("aria-checked", String(b.dataset.accentSet === current())));
  for (const b of buttons) {
    b.addEventListener("click", () => {
      root.dataset.accent = b.dataset.accentSet!;
      try { localStorage.setItem(KEY, root.dataset.accent); } catch { /* private mode */ }
      sync();
      window.dispatchEvent(new CustomEvent("bs-accent"));
    });
  }
  sync();
}
