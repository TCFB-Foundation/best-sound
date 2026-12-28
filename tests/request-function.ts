import { readFileSync } from "node:fs";

export type Call = { url: string; body: Record<string, any>; headers: Record<string, string> };
export type Setup = { human?: boolean; insert?: () => Response; secrets?: Record<string, string>; answer?: (url: string) => Response | undefined };
export const SITE = "https://tcfb-foundation.github.io";
const ts = await import("typescript");

/** One file of the function as a plain module: the project has no Deno. */
function run(file: string, globals: Record<string, unknown>, require: (name: string) => unknown = () => ({})) {
  const code = ts.default.transpileModule(readFileSync(`supabase/functions/verify-request/${file}`, "utf8"), { compilerOptions: { target: ts.default.ScriptTarget.ES2022, module: ts.default.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  new Function(...Object.keys(globals), "require", "exports", code)(...Object.values(globals), require, exports);
  return exports;
}
export const { letter } = run("letter.ts", {}) as { letter(request: Record<string, unknown>, artist?: string, now?: Date): { subject: string; html: string; text: string } };

/** Runs the real function code with a fake Deno, Cloudflare, database and mail service. */
export function load({ human = true, insert = () => Response.json([{ id: "r-1" }], { status: 201 }), secrets = {}, answer = () => undefined }: Setup = {}) {
  const calls: Call[] = [], log: string[] = [], later: Promise<unknown>[] = [];
  let handler!: (req: Request) => Promise<Response>;
  const env: Record<string, string> = { TURNSTILE_SECRET: "s", SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "service", ...secrets };
  const Deno = { env: { get: (name: string) => env[name] }, serve: (h: typeof handler) => { handler = h; } };
  const fetch = async (url: string, init: RequestInit = {}) => {
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : {}, headers: init.headers as Record<string, string> });
    if (url.includes("siteverify")) return Response.json({ success: human, "error-codes": human ? [] : ["invalid-input-response"] });
    return answer(url) ?? insert();
  };
  const write = (...parts: unknown[]) => { log.push(parts.map(p => JSON.stringify(p)).join(" ")); };
  run("index.ts", { Deno, fetch, console: { warn: write, error: write, log: write }, EdgeRuntime: { waitUntil: (task: Promise<unknown>) => later.push(task) } }, () => ({ letter }));
  const post = (body: unknown) => handler(new Request("https://fn.test", { method: "POST", headers: { origin: SITE, "x-forwarded-for": "6.6.6.6, 1.2.3.4" }, body: JSON.stringify(body) }));
  return { calls, log, post, done: () => Promise.all(later), options: () => handler(new Request("https://fn.test", { method: "OPTIONS", headers: { origin: SITE } })) };
}
