/** BS-R64, BS-D46: the real site beside the form. It shows edits before they are saved; visitors do not see them yet. */
import { byId } from "./admin-dom";
import type { PickMessage, PreviewMessage } from "./edit-mode";

type Part = Omit<PreviewMessage, "type">;

export function initPreview(onPick: (pick: PickMessage) => void) {
  const box = byId("cabPreview"), frame = byId<HTMLIFrameElement>("cabFrame");
  const state: PreviewMessage = { type: "bs-preview" };
  const files = new Map<string, string>();
  let ready = false;
  const post = (message: PreviewMessage) => frame.contentWindow?.postMessage(message, location.origin);

  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    const message = event.data as { type?: string };
    if (message?.type === "bs-ready") {
      ready = true;
      box.classList.add("is-ready");
      post({ ...state, files: [...files] });
    } else if (message?.type === "bs-pick" && !box.hidden) onPick(event.data as PickMessage);
  });

  return {
    /** The page is loaded only when it is needed, and then stays. */
    open(shown: boolean) {
      box.hidden = !shown;
      if (shown && !frame.src) frame.src = frame.dataset.src!;
    },
    update(part: Part) {
      part.files?.forEach(([name, url]) => files.set(name, url));
      const { files: _, ...rest } = part;
      Object.assign(state, rest);
      if (ready) post({ type: "bs-preview", ...part });
    }
  };
}
export type Preview = ReturnType<typeof initPreview>;
