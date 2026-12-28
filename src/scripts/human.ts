/**
 * BS-R87, BS-D65: Cloudflare Turnstile for the sign-in of the organisers. It stops a robot that guesses passwords or orders letters.
 * The answer is checked by the sign-in service, not here. An empty answer means "no check": the service then refuses by itself.
 */
import { TURNSTILE_SITE_KEY } from "../lib/supabase";

interface Turnstile {
  render(box: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  execute(id: string): void;
}
const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | undefined;
let widget = "";
let answer: (token: string) => void = () => {};
/** A blocked check may say nothing at all; the organiser must not wait for ever. */
const PATIENCE = 20_000;
let silent: ReturnType<typeof setTimeout> | undefined;
let queue: Promise<unknown> = Promise.resolve();

/** The foreign script is loaded only when someone is about to sign in, never for one who is already inside. */
export function warmUp(): Promise<void> {
  loading ??= new Promise(done => {
    const script = document.createElement("script");
    script.src = document.getElementById("cabHuman")!.dataset.src!;
    script.onload = () => done();
    script.onerror = () => { script.remove(); loading = undefined; done(); }; // the next try loads it again
    document.head.append(script);
  });
  return loading;
}

async function ask(): Promise<string> {
  await warmUp();
  const turnstile = api();
  if (!turnstile) return "";
  const box = document.getElementById("cabHuman")!;
  return new Promise(done => {
    clearTimeout(silent);
    silent = setTimeout(() => answer(""), PATIENCE);
    answer = token => { clearTimeout(silent); box.classList.remove("is-asking"); done(token); };
    if (widget) turnstile.reset(widget);
    else widget = turnstile.render(box.querySelector("div")!, {
      sitekey: TURNSTILE_SITE_KEY, theme: "dark", language: "ru", execution: "execute", appearance: "interaction-only", retry: "never",
      callback: (token: string) => answer(token),
      "error-callback": () => { answer(""); return true; },
      "before-interactive-callback": () => { clearTimeout(silent); box.classList.add("is-asking"); box.focus(); }, // a person needs time to press it
      "timeout-callback": () => answer("")
    });
    turnstile.execute(widget);
  });
}

/** An answer works once, so every call to the sign-in service gets its own; two calls at once wait in line. */
export function human(): Promise<string> {
  const next = queue.then(ask, ask).catch(() => "");
  queue = next;
  return next;
}
