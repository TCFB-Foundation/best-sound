/**
 * BS-R37 / BS-R38 / BS-R39 / BS-NF11 · UC-BS-17: the request form.
 * The browser sends the row to the verify-request function: an anonymous visitor cannot reach the table (BS-R77).
 * A filled hidden field (bot) gets a fake success and nothing is sent.
 */
import { CONTACT } from "../i18n/ui";
import { CONSENT_VERSION } from "../lib/company";
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";

type Config = { lang: string; ok: string; errName: string; errContact: string; errPhone: string; errEmail: string; errConsent: string; errLimit: string; errDown: string; errCheck: string; errOffline: string; sending: string; send: string };

export function initRequestForm(): void {
  const form = document.getElementById("requestForm") as HTMLFormElement | null;
  if (!form) return;
  const cfg = JSON.parse(form.dataset.config ?? "{}") as Config;
  const status = document.getElementById("rfStatus")!;
  const button = document.getElementById("rfSend") as HTMLButtonElement;
  const val = (n: string): string => (form.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value.trim();
  const orNull = (n: string): string | null => val(n) || null;
  const setErr = (key: string, msg: string) => { const el = form.querySelector<HTMLElement>(`[data-err="${key}"]`); if (el) el.textContent = msg; };

  // The page was opened offline: load the human check when the network returns.
  window.addEventListener("online", () => {
    const check = document.querySelector<HTMLScriptElement>('script[src*="challenges.cloudflare.com"]');
    if (!check || "turnstile" in window) return;
    const again = document.createElement("script");
    again.src = check.src;
    again.async = true;
    check.replaceWith(again);
  });

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    status.textContent = "";
    status.className = "rf-status";
    ["name", "contact", "consent"].forEach(k => setErr(k, ""));
    const phone = val("phone"), email = val("email");
    let bad = false;
    if (!val("name")) { setErr("name", cfg.errName); bad = true; }
    if (!phone && !email) { setErr("contact", cfg.errContact); bad = true; }
    else if (phone && phone.replace(/\D/g, "").length < 5) { setErr("contact", cfg.errPhone); bad = true; }
    else if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErr("contact", cfg.errEmail); bad = true; }
    if (!(form.elements.namedItem("consent") as HTMLInputElement).checked) { setErr("consent", cfg.errConsent); bad = true; }
    if (bad) { form.querySelector<HTMLElement>("[data-err]:not(:empty)")?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }

    if (val("website")) { form.reset(); status.textContent = cfg.ok; status.classList.add("is-ok"); return; } // trap: fake success

    if (!navigator.onLine) { status.textContent = cfg.errOffline; status.classList.add("is-err"); return; } // BS-R51

    const token = (form.querySelector('[name="cf-turnstile-response"]') as HTMLInputElement | null)?.value ?? "";
    if (!token) { setErr("check", cfg.errCheck); return; }

    button.disabled = true;
    button.textContent = cfg.sending;
    const row = {
      name: val("name"), phone: orNull("phone"), email: orNull("email"), artist: orNull("artist"), city: orNull("city"),
      event_date: orNull("event_date"), event_type: orNull("event_type"), budget: orNull("budget"), comment: orNull("comment"),
      lang: cfg.lang, consent: true, consent_version: CONSENT_VERSION
    };
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-request`, {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ row, token })
      });
      if (res.ok) { form.reset(); status.textContent = cfg.ok; status.classList.add("is-ok"); }
      else {
        const body = await res.text();
        const msg = body.includes("rate_limit") ? cfg.errLimit : body.includes("turnstile_failed") ? cfg.errCheck : `${cfg.errDown} ${CONTACT.email}`;
        status.textContent = msg;
        status.classList.add("is-err");
      }
    } catch {
      status.textContent = `${cfg.errDown} ${CONTACT.email}`;
      status.classList.add("is-err");
    } finally {
      (window as unknown as { turnstile?: { reset(): void } }).turnstile?.reset?.(); // a token works once: get a new one for the next try
      button.disabled = false;
      button.textContent = cfg.send;
    }
  });
}
