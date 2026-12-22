/** BS-R64, UC-BS-31: the page inside the organiser's cabinet. A tap opens the form in the cabinet; the page itself does nothing. */
import { localFiles, type ArtistRow } from "../lib/artists-view";
import { blocks, type Content } from "../lib/content-schema";
import type { Tour } from "../lib/tours-view";
import { held, type Part } from "./live";
import "../styles/edit-mode.css";

/** What the cabinet sends: whole lists, drafts included. */
export interface PreviewMessage { type: "bs-preview"; content?: Content; artists?: ArtistRow[]; tours?: Tour[]; files?: [string, string][]; at?: string }
export interface PickMessage { type: "bs-pick"; block: string; tour?: string | undefined; artist?: string | undefined }
interface Apply { content(c: Content): void; artists(r: ArtistRow[]): void; tours(r: Tour[]): void }

export function initEditMode(apply: Apply): void {
  const nodes = blocks.flatMap(block => {
    const node = document.querySelector<HTMLElement>(block.at);
    if (!node) return [];
    node.dataset.block = block.id;
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "edit-chip";
    chip.textContent = `✎ ${block.title}`;
    node.append(chip);
    return [node];
  });

  document.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = event.target as HTMLElement;
    const block = target.closest<HTMLElement>("[data-block]")?.dataset.block;
    if (!block) return;
    const tour = target.closest<HTMLElement>("[data-tour], [data-upcoming-tour]");
    const artist = target.closest<HTMLElement>("#artists [data-artist]");
    const pick: PickMessage = { type: "bs-pick", block, tour: tour?.dataset.tour ?? tour?.dataset.upcomingTour, artist: artist?.dataset.artist };
    window.parent.postMessage(pick, location.origin);
  }, true);
  document.addEventListener("submit", event => { event.preventDefault(); event.stopImmediatePropagation(); }, true);

  function show(at: string) {
    const node = document.querySelector<HTMLElement>(at);
    if (!node) return;
    const block = node.closest<HTMLElement>("[data-block]");
    nodes.forEach(n => n.classList.toggle("is-editing", n === block));
    const top = at === "#siteNav" ? 0 : node.getBoundingClientRect().top + window.scrollY - 90;
    window.scrollTo({ top, behavior: "instant" }); // scrollIntoView would also move the cabinet around the frame
  }

  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    const message = event.data as PreviewMessage;
    if (message?.type !== "bs-preview") return;
    message.files?.forEach(([src, url]) => localFiles.set(src, url));
    const take = (part: Part, go: () => void) => { held.add(part); go(); };
    if (message.content) take("content", () => apply.content(message.content!));
    if (message.artists) take("artists", () => apply.artists(message.artists!));
    if (message.tours) take("tours", () => apply.tours(message.tours!));
    if (message.at) show(message.at);
  });
  window.parent.postMessage({ type: "bs-ready" }, location.origin);
}
