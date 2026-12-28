// BS-R93: draws public/assets/mail/request.jpg, the head of the letter about a new request.
// Run by hand when the picture has to change: node scripts/mail-picture.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url).pathname;
const data = (path, type) => `data:${type};base64,${readFileSync(root + path).toString("base64")}`;
const html = `<!doctype html><meta charset="utf-8"><style>
${["cyrillic", "latin"].map(set => `@font-face{font-family:${set};src:url(${data(`public/assets/fonts/inter-${set}-wght-normal.woff2`, "font/woff2")});font-weight:100 900}`).join("")}
*{box-sizing:border-box}body{margin:0;width:1120px;height:760px;position:relative;overflow:hidden;background:#08090b;font-family:latin,cyrillic;color:#111}
.photo{position:absolute;inset:0;background:url(${data("src/assets/photos/hero-slide-hall.jpg", "image/jpeg")}) center 40%/cover;filter:saturate(.9) brightness(.62)}
.shade{position:absolute;inset:0;background:radial-gradient(60% 70% at 50% 42%,rgba(229,9,20,.30),transparent 70%),linear-gradient(180deg,rgba(8,9,11,.35),rgba(8,9,11,.25) 45%,#08090b 97%)}
svg{position:absolute;inset:0}
.card{position:absolute;left:220px;top:92px;width:680px;height:560px;border-radius:22px;background:linear-gradient(#fffefb,#f7ecd9);transform:rotate(-2deg);text-align:center;padding-top:62px;box-shadow:0 30px 70px rgba(0,0,0,.55)}
.card::after{content:"";position:absolute;inset:18px;border:3px solid #d2a243;border-radius:12px}
small{display:block;font-size:24px;font-weight:700;letter-spacing:.26em;color:#97691a}
b{display:block;margin-top:14px;font-size:88px;line-height:1;font-weight:850;letter-spacing:-.05em;color:#e50914}
span{display:block;margin-top:18px;font-size:33px;font-weight:650;letter-spacing:-.02em;color:#24252b}
</style><div class="photo"></div><div class="shade"></div>
<svg viewBox="0 0 1120 760"><path d="M150 420 560 150 970 420V730H150Z" fill="#7d0a10"/></svg>
<div class="card"><small>BEST SOUND</small><b>Новая заявка</b><span>Вам написали с сайта</span></div>
<svg viewBox="0 0 1120 760"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="-6" stdDeviation="12" flood-opacity=".45"/></filter></defs>
<path d="M150 420 500 610 150 730Z" fill="#c20812"/><path d="M970 420 620 610 970 730Z" fill="#c20812"/>
<path d="M150 730 516 486Q560 458 604 486L970 730Z" fill="#e50914" filter="url(#s)"/>
<g transform="translate(560 612)"><circle r="54" fill="#d2a243"/><circle r="43" fill="none" stroke="#8a601a" stroke-width="3"/><path d="M-12 20V-20L16-26V14" fill="none" stroke="#5d3f0e" stroke-width="6"/><ellipse cx="-20" cy="21" rx="11" ry="8" fill="#5d3f0e"/><ellipse cx="8" cy="15" rx="11" ry="8" fill="#5d3f0e"/></g></svg>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1120, height: 760 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${root}public/assets/mail/request.jpg`, type: "jpeg", quality: 82 });
await browser.close();
