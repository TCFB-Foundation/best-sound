/** BS-R61, UC-BS-29: the list of administrators. The database checks every step again (migration 005). */
interface Person { email: string; owner: boolean; me: boolean; last_sign_in: string | null }
type Rest = (path: string, init?: RequestInit) => Promise<Response>;

const DOWN = "База сейчас не отвечает. Попробуйте ещё раз.";
const ANSWERS: Record<string, string> = {
  exists: "Эта почта уже в списке.",
  bad_email: "Проверьте адрес почты.",
  self: "Себя удалить нельзя.",
  owner: "Владельца удалить нельзя.",
  denied: "У вас больше нет доступа к этому списку."
};
/** BS-R89: «сегодня в 16:42», «вчера в 09:10», «23 декабря в 13:00», an older year is named. */
function seen(iso: string): string {
  const at = new Date(iso), now = new Date(), midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(at)) / 864e5), time = at.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const year = at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" } as const;
  const day = days === 0 ? "сегодня" : days === 1 ? "вчера" : at.toLocaleDateString("ru-RU", { day: "numeric", month: "long", ...year });
  return `${day} в ${time}`;
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

/** `mail` sends the letter with the way in and answers with a reason when it could not. */
export function initPeople(rest: Rest, mail: (email: string) => Promise<string>) {
  const list = document.getElementById("cabPeople") as HTMLUListElement;
  const form = document.getElementById("cabInvite") as HTMLFormElement;
  const field = document.getElementById("cabInviteEmail") as HTMLInputElement;
  const result = document.getElementById("cabPeopleResult") as HTMLElement;
  const say = (text: string, kind: "" | "is-good" | "is-bad" = "") => { result.textContent = text; result.className = `cab-said ${kind}`; };
  const call = async (name: string, body: object) =>
    await (await rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(body) })).json() as unknown;

  function item(person: Person): HTMLLIElement {
    const row = make("li", "", "admin-person"), letterOf = make("span", person.email.slice(0, 1).toUpperCase(), "cab-letter");
    letterOf.setAttribute("aria-hidden", "true");
    const about = make("div", "", "cab-person"), line = make("span", "");
    // An address breaks after «@» first, not in the middle of a word.
    const email = make("strong", ""), [box = "", host = ""] = person.email.split("@");
    email.append(box, document.createElement("wbr"), `@${host}`);
    const roles = [person.me && "Это вы", person.owner && "Владелец", !person.me && !person.owner && "Организатор"].filter(r => typeof r === "string");
    line.append(...roles.flatMap(r => [make("em", r), " "]), make("small", person.last_sign_in ? `Последний вход: ${seen(person.last_sign_in)}` : "Ещё не входил"));
    about.append(email, line);
    row.append(letterOf, about);
    if (person.me || person.owner) return row;

    const remove = make("button", "Удалить", "admin-remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Удалить ${person.email}`);
    row.append(remove);
    if (!person.last_sign_in) {
      const wait = make("div", "", "cab-wait"), again = make("button", "Отправить письмо ещё раз", "btn btn-dark");
      again.type = "button";
      again.setAttribute("aria-label", `Отправить письмо ещё раз на ${person.email}`);
      again.addEventListener("click", async () => { again.disabled = true; await letter(person.email); again.disabled = false; });
      wait.append(make("p", "Доступ уже открыт, осталось войти по кнопке из письма. Если письма нет, пусть человек посмотрит папку «Спам» и проверит, верна ли почта."), again);
      row.append(wait);
    }
    const confirm = make("div", "", "admin-confirm cab-danger");
    const yes = make("button", "Да, удалить", "btn btn-red"), no = make("button", "Отмена", "btn btn-dark");
    yes.type = no.type = "button";
    confirm.hidden = true;
    confirm.append(make("h3", "Опасная зона"), make("p", `Закрыть доступ для ${person.email}? Этот человек сразу перестанет видеть заявки и не сможет менять сайт. Заявки и сайт останутся как есть.`), no, yes);
    const ask = (open: boolean) => { confirm.hidden = !open; remove.hidden = open; (open ? no : remove).focus(); };
    remove.addEventListener("click", () => ask(true));
    no.addEventListener("click", () => ask(false));
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      try {
        const answer = await call("admin_remove", { old_email: person.email }) as string;
        if (answer === "ok" || answer === "missing") {
          await show();
          say(`${person.email}: доступ закрыт.`, "is-good");
          result.focus();
          return;
        }
        ask(false);
        say(ANSWERS[answer] ?? DOWN, "is-bad");
      } catch {
        ask(false);
        say(`Не удалено. ${DOWN}`, "is-bad");
      } finally {
        yes.disabled = false;
      }
    });
    row.append(confirm);
    return row;
  }

  /** BS-R76: the letter says that the access is open, so it goes only after the database has opened it. */
  async function letter(email: string, before = "") {
    say(`${before}Отправляю письмо…`);
    const problem = await mail(email);
    if (problem) say(`${before}Письмо не ушло. ${problem}${before && " Отправить снова можно кнопкой «Отправить письмо ещё раз» в списке."}`, "is-bad");
    else say(`${before}Письмо со входом отправлено на ${email}.`, "is-good");
    result.focus();
  }

  async function show() {
    say("");
    try { list.replaceChildren(...(await call("admin_list", {}) as Person[]).map(item)); }
    catch { say(DOWN, "is-bad"); }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = field.value.trim().toLowerCase();
    say("Открываю доступ…");
    try {
      const answer = await call("admin_add", { new_email: email }) as string;
      if (answer === "ok") {
        form.reset();
        await show();
        await letter(email, "Доступ открыт. ");
      } else say(ANSWERS[answer] ?? DOWN, "is-bad");
    } catch {
      say(`Не добавлено. ${DOWN}`, "is-bad");
    }
  });

  return { show, clear() { list.replaceChildren(); form.reset(); say(""); } };
}
