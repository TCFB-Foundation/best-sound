/** BS-R64: an edit that is not saved is never dropped without a question. */
import { byId } from "./admin-dom";

export interface Editor {
  /** True while the open form differs from what is saved. */
  dirty(): boolean;
  /** False when something has to be corrected first; the form explains what. */
  save(): Promise<boolean>;
  discard(): void;
}
const editors: Editor[] = [];
export const guard = (editor: Editor) => { editors.push(editor); };
export const unsaved = () => editors.some(e => e.dirty());

/** Goes on at once when nothing is lost, otherwise asks. */
export function leave(next: () => void): void {
  const editor = editors.find(e => e.dirty());
  if (!editor) { editors.forEach(e => e.discard()); next(); return; }
  const dialog = byId<HTMLDialogElement>("cabLeave");
  dialog.returnValue = "";
  // one handler, set anew: the event of an earlier question may come late and must not use up this one
  dialog.onclose = async () => {
    if (dialog.returnValue === "save" && await editor.save()) next();
    else if (dialog.returnValue === "drop") { editor.discard(); next(); }
  };
  dialog.showModal();
}
