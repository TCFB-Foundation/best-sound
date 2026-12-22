/** Small helpers of the organiser's cabinet. Everything goes in through textContent. */
export type Api = (path: string, init?: RequestInit) => Promise<Response>;
export const DOWN = "База сейчас не отвечает. Ничего не потерялось, попробуйте ещё раз.";
export const SAVED = "Сохранено. Изменения уже на сайте.";

export const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
export function button(label: string, cls: string, act: () => void): HTMLButtonElement {
  const b = make("button", label, cls);
  b.type = "button";
  b.addEventListener("click", act);
  return b;
}
/** Everything typed in a form: two equal answers mean nothing was changed. */
export const formState = (form: HTMLFormElement) =>
  JSON.stringify([...form.querySelectorAll<HTMLInputElement>("input:not([type=file]), textarea, select")].map(i => i.type === "checkbox" ? i.checked : i.value));

/** BS-R69: a form took or left the screen; the cabinet keeps the «Back» button of the browser in step. */
export const formOpened = () => document.dispatchEvent(new Event("cab-open"));
export const formClosed = () => document.dispatchEvent(new Event("cab-close"));
export const today = () => new Date().toLocaleDateString("sv-SE");
