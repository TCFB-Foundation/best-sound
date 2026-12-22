/** BS-R57 · UC-BS-26: the hero button plays a concert clip over the page and leads to the request form. */
import { goToRequest } from "./cta";
import { $ } from "./types";

export function initConcertDialog(): void {
  const dialog = $("concertDialog") as HTMLDialogElement;
  const video = $("concertVideo") as HTMLVideoElement;
  const opener = $("heroWatch");
  let toRequest = false;

  opener.addEventListener("click", event => {
    event.preventDefault(); // without JavaScript the link goes to the video section
    document.querySelectorAll("video").forEach(other => { if (other !== video) other.pause(); });
    dialog.showModal();
    video.currentTime = 0;
    video.play().catch(() => { /* the browser refused: the visitor presses play in the video itself */ });
  });
  $("concertClose").addEventListener("click", () => dialog.close());
  $("concertRequest").addEventListener("click", event => { event.preventDefault(); toRequest = true; dialog.close(); });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    video.pause();
    if (toRequest) { toRequest = false; goToRequest("safina"); }
    else opener.focus();
  });
}
