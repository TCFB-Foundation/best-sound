/** BS-R74: a request saves itself. What is not in the database yet stays here and is sent again until it is. */
export interface Draft { status?: string; admin_note?: string | null }
export type State = "saving" | "saved" | "gone" | "down";
const AGAIN = 10_000;

/** `send` answers false when the request is no longer there; `told` hears about every step. */
export function autosave(send: (id: string, body: Draft) => Promise<boolean>, told: (id: string, state: State) => void) {
  const drafts = new Map<string, Draft>(), going = new Map<string, Promise<void>>(), timers = new Map<string, number>(), failed = new Set<string>();

  function later(id: string, ms: number) {
    clearTimeout(timers.get(id));
    timers.set(id, window.setTimeout(() => void push(id), ms));
  }
  async function deliver(id: string, sent: Draft) {
    let state: State = "saved";
    try { if (!await send(id, sent)) state = "gone"; } catch { state = "down"; }
    going.delete(id);
    const now = drafts.get(id);
    if (!now) return; // signed out or deleted meanwhile
    if (state === "saved") {
      // text typed while the answer was on its way stays a draft
      for (const key of Object.keys(sent) as (keyof Draft)[]) if (now[key] === sent[key]) delete now[key];
      if (!Object.keys(now).length) drafts.delete(id);
      failed.delete(id);
    } else failed.add(id);
    told(id, state);
    if (drafts.has(id) && state !== "gone") later(id, state === "down" ? AGAIN : 0);
  }
  function push(id: string): Promise<void> {
    const busy = going.get(id), draft = drafts.get(id);
    if (busy || !draft) return busy ?? Promise.resolve();
    clearTimeout(timers.get(id));
    told(id, "saving");
    const work = deliver(id, { ...draft });
    if (drafts.has(id)) going.set(id, work);
    return work;
  }
  function drop(id: string) {
    clearTimeout(timers.get(id));
    drafts.delete(id);
    failed.delete(id);
  }
  return {
    /** `stored` is what the database has now; `wait` lets a person finish the word. */
    set<K extends keyof Draft>(id: string, key: K, value: Draft[K], stored: Draft[K], wait = 0) {
      const draft = drafts.get(id) ?? {};
      if (value === stored && !going.has(id)) delete draft[key]; else draft[key] = value;
      if (!Object.keys(draft).length) { drop(id); return; }
      drafts.set(id, draft);
      if (wait) later(id, wait); else void push(id);
    },
    get: (id: string): Draft => drafts.get(id) ?? {},
    failed: (id: string) => failed.has(id),
    pending: () => drafts.size > 0,
    /** Sends everything now: the person leaves the screen. */
    async flush() {
      for (const id of [...drafts.keys()]) { await going.get(id); await push(id); }
    },
    drop,
    clear() { [...drafts.keys()].forEach(drop); }
  };
}
