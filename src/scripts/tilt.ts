/**
 * BS-R20: a card leans toward the pointer. Mouse only, motion on, no touch (no hover there).
 */
export function initTilt(scope: ParentNode = document): void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const root = document.documentElement;
  scope.querySelectorAll<HTMLElement>(".tour-card, .artist-card, .gallery-item").forEach(card => {
    card.addEventListener("pointermove", e => {
      if (root.dataset.motion === "off") return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--rx", `${(-y * 5).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
      card.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--rx"); card.style.removeProperty("--ry");
    });
  });
}
