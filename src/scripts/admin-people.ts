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
const seen = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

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
  const call = async (name: string, body: object) =>
    await (await rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(body) })).json() as unknown;

  function item(person: Person): HTMLLIElement {
    const row = make("li", "", "admin-person");
    const about = make("div", "");
    const note = person.me ? "это вы" : person.owner ? "владелец" : "";
    about.append(make("strong", person.email), make("span", [note, person.last_sign_in ? `последний вход ${seen.format(new Date(person.last_sign_in))}` : "ещё не входил"].filter(Boolean).join(" · ")));
    row.append(about);
    if (person.me || person.owner) return row;
    if (!person.last_sign_in) {
      const again = make("button", "Прислать письмо", "admin-link");
      again.type = "button";
      again.setAttribute("aria-label", `Прислать письмо на ${person.email}`);
      again.addEventListener("click", async () => { again.disabled = true; await letter(person.email); again.disabled = false; });
      about.append(again);
    }

    const remove = make("button", "Удалить", "admin-remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Удалить ${person.email}`);
    const confirm = make("div", "", "admin-confirm");
    const yes = make("button", "Да, удалить", "btn btn-red"), no = make("button", "Отмена", "btn btn-dark");
    yes.type = no.type = "button";
    confirm.hidden = true;
    confirm.append(make("p", "Закрыть доступ этому человеку? Он сразу перестанет видеть заявки и кабинет."), yes, no);
    const ask = (open: boolean) => { confirm.hidden = !open; remove.hidden = open; (open ? no : remove).focus(); };
    remove.addEventListener("click", () => ask(true));
    no.addEventListener("click", () => ask(false));
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      try {
        const answer = await call("admin_remove", { old_email: person.email }) as string;
        if (answer === "ok" || answer === "missing") {
          await show();
          result.textContent = `${person.email}: доступ закрыт.`;
          result.focus();
          return;
        }
        ask(false);
        result.textContent = ANSWERS[answer] ?? DOWN;
      } catch {
        ask(false);
        result.textContent = `Не удалено. ${DOWN}`;
      } finally {
        yes.disabled = false;
      }
    });
    row.append(remove, confirm);
    return row;
  }

  /** BS-R76: the letter says that the access is open, so it goes only after the database has opened it. */
  async function letter(email: string, before = "") {
    result.textContent = `${before}Отправляю письмо…`;
    const problem = await mail(email);
    result.textContent = before + (problem ? `Письмо не ушло. ${problem}` : `Письмо со входом отправлено на ${email}.`);
    if (problem && before) result.textContent += " Отправить снова можно кнопкой «Прислать письмо» в списке.";
    result.focus();
  }

  async function show() {
    result.textContent = "";
    try { list.replaceChildren(...(await call("admin_list", {}) as Person[]).map(item)); }
    catch { result.textContent = DOWN; }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = field.value.trim().toLowerCase();
    result.textContent = "Открываю доступ…";
    try {
      const answer = await call("admin_add", { new_email: email }) as string;
      if (answer === "ok") {
        form.reset();
        await show();
        await letter(email, "Доступ открыт. ");
      } else result.textContent = ANSWERS[answer] ?? DOWN;
    } catch {
      result.textContent = `Не добавлено. ${DOWN}`;
    }
  });

  return { show, clear() { list.replaceChildren(); form.reset(); result.textContent = ""; } };
}
