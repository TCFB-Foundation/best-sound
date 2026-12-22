/**
 * BS-R17 / BS-NF07: generative cover for a tour, drawn on Canvas from its id.
 * Same id, same picture. Drawn only while visible; motion off or reduced: one still frame.
 */
const root = document.documentElement;

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Ribbon { amp: number; freq: number; phase: number; speed: number; y: number; width: number; hue: number }

function accent(): number {
  const a = root.dataset.accent;
  return a === "gold" ? 42 : a === "teal" ? 176 : 355;
}

function setup(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const rand = rng(hash(canvas.dataset.art ?? "art"));
  const count = 9 + Math.floor(rand() * 5);
  const ribbons: Ribbon[] = Array.from({ length: count }, (_, i) => ({
    amp: 0.05 + rand() * 0.2,
    freq: 1 + rand() * 3.2,
    phase: rand() * Math.PI * 2,
    speed: (rand() - 0.5) * 0.5,
    y: 0.12 + (i / count) * 0.8,
    width: 1 + rand() * 3,
    hue: (rand() - 0.5) * 50
  }));
  const dots = Array.from({ length: 26 }, () => ({ x: rand(), y: rand(), r: 0.6 + rand() * 2.2, a: 0.1 + rand() * 0.4 }));
  const tilt = (rand() - 0.5) * 0.5;

  const draw = (time: number) => {
    const { width: w, height: h } = canvas;
    const base = accent();
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, `hsl(${base} 55% 14%)`);
    bg.addColorStop(1, "hsl(230 14% 7%)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * (0.2 + tilt * 0.2), h * 0.85, 0, w * 0.3, h * 0.9, w * 0.8);
    glow.addColorStop(0, `hsl(${base} 90% 45% / .35)`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    for (const d of dots) {
      ctx.fillStyle = `hsl(${base} 70% 80% / ${d.a})`;
      ctx.beginPath(); ctx.arc(d.x * w, d.y * h, d.r * (w / 480), 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineCap = "round";
    for (const r of ribbons) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const u = x / w;
        const env = Math.sin(Math.PI * u);
        const y = (r.y + tilt * (u - 0.5)) * h + Math.sin(u * r.freq * Math.PI * 2 + r.phase + time * r.speed) * r.amp * h * env;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `hsl(${base + r.hue} 80% 62% / .55)`;
      ctx.lineWidth = r.width * (w / 480);
      ctx.stroke();
    }
  };
  return draw;
}
/** One still picture, for a list of covers. */
export const drawStill = (canvas: HTMLCanvasElement): void => setup(canvas)?.(0);

export function initGenerative(scope: ParentNode = document): void {
  const canvases = [...scope.querySelectorAll<HTMLCanvasElement>("canvas[data-art]")];
  if (!canvases.length) return;
  const draws = new Map<HTMLCanvasElement, (t: number) => void>();
  for (const c of canvases) { const d = setup(c); if (d) draws.set(c, d); }
  const visible = new Set<HTMLCanvasElement>();
  let raf = 0;
  const still = () => draws.forEach(d => d(0));
  const loop = (ms: number) => {
    raf = 0;
    if (root.dataset.motion === "off" || document.hidden) return;
    visible.forEach(c => draws.get(c)?.(ms / 1000));
    if (visible.size) raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (root.dataset.motion === "off") { if (raf) cancelAnimationFrame(raf); raf = 0; still(); return; }
    if (!raf && visible.size) raf = requestAnimationFrame(loop);
  };
  const io = new IntersectionObserver(entries => {
    for (const e of entries) { if (e.isIntersecting) visible.add(e.target as HTMLCanvasElement); else visible.delete(e.target as HTMLCanvasElement); }
    kick();
  });
  canvases.forEach(c => io.observe(c));
  still();
  new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
  window.addEventListener("bs-accent", () => { still(); });
  document.addEventListener("visibilitychange", kick);
}
