import { expect, test, type Page } from "@playwright/test";

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const NOW = new Date("2027-02-01T10:00:00");

async function search(page: Page, path = "") {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await page.click("#searchToggle");
  await expect(page.locator("#searchPanel")).toBeVisible();
}

/** TC-BS-137 · BS-R88 · SC-BS-53 · UC-BS-40 */
for (const [lang, path, next, city] of [["ru", "", "Ближайшие концерты", "Калининград"], ["en", "lang-en.html", "Next concerts", "Kaliningrad"], ["it", "lang-it.html", "Prossimi concerti", "Kaliningrad"]] as const) {
  test(`TC-BS-137 ${lang}: suggestions before typing`, async ({ page }) => {
    await search(page, path);
    const list = page.locator("#searchResults");
    await expect(page.locator("#siteSearch")).toBeFocused();
    await expect(list.locator("h3").first()).toHaveText(next);
    await expect(list.locator("[data-tour]")).toHaveCount(3);
    await expect(list.locator("[data-tour]").first()).toContainText(city);
    await expect(list.locator("[data-artist]")).toHaveCount(3);
    await expect.poll(() => list.locator("[data-artist] img").evaluateAll(i => i.every(x => (x as HTMLImageElement).naturalWidth > 0))).toBe(true);
    const box = (await page.locator("#searchPanel").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    expect(await fits(page)).toBe(true);

    const word = (await list.locator("[data-word]").first().textContent())!;
    await list.locator("[data-word]").first().click();
    await expect(page.locator("#siteSearch")).toHaveValue(word);
    await expect(list.locator("[data-tour]").first()).toContainText(word);
    await page.click("#searchClear");
    await expect(list.locator("h3").first()).toHaveText(next);
    await expect(page.locator("#searchClear")).toBeHidden();
    await list.locator('a[href="#contacts"]').click();
    await expect(page.locator("#searchPanel")).toBeHidden();
    await expect(page).toHaveURL(/#contacts$/);
  });
}

/** TC-BS-138 · BS-R88 · SC-BS-53 · UC-BS-40 */
test("TC-BS-138 the search understands how people type", async ({ page }) => {
  await search(page);
  const list = page.locator("#searchResults"), first = list.locator(".search-row, .search-chip").first(), note = list.locator(".search-note");
  const find = (q: string) => page.fill("#siteSearch", q);
  await find("сафина");
  await expect(first).toContainText("Alessandro Safina");
  await expect(list.locator("h3")).toHaveText(["Артисты", "Ближайшие концерты", "Прошедшие концерты"]);
  for (const q of ["в казани", "rfpfym", "сафина казань"]) {
    await find(q);
    await expect(first, q).toContainText("Казань · 4 декабря 2026");
    await expect(list.locator("h3"), q).toHaveText(["Прошедшие концерты"]);
    await expect(note, q).toHaveCount(0);
  }
  await find("март 2027");
  await expect(first).toContainText("3 марта 2027");
  await expect(first).toContainText("ещё дат:");
  await find("сфина");
  await expect(note).toContainText("Вот похожее");
  await expect(first).toContainText("Alessandro Safina");
  await find("телефон");
  await expect(first).toHaveAttribute("href", "#contacts");
  await find("qwertyzz");
  await expect(page.locator("#searchSaid")).toHaveText("Совпадений не найдено");
  await expect(list.getByRole("link", { name: "Оставить заявку" })).toHaveAttribute("href", "#request");
  await find("<img src=x onerror=boom()>");
  await expect(list.locator("img[src=x]")).toHaveCount(0);
});

test("TC-BS-138 arrows, Enter and Escape", async ({ page }) => {
  await search(page);
  const field = page.locator("#siteSearch"), rows = page.locator("#searchResults button");
  await field.fill("казань");
  await expect(page.locator("#searchSaid")).toHaveText("Найдено: 3");
  await field.press("ArrowDown");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(field).toBeFocused();
  await field.press("Escape");
  await expect(page.locator("#searchPanel")).toBeHidden();
  await expect(page.locator("#searchToggle")).toBeFocused();
  await page.click("#searchToggle");
  await expect(page.locator("#searchResults h3").first()).toHaveText("Ближайшие концерты"); // Escape clears the field too
  await field.fill("казань");
  await field.press("Enter");
  await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", true);
  await expect(page.locator("#modalDates")).toContainText("Казань");
});

/** TC-BS-139 · BS-R89 · SC-BS-54 · UC-BS-29 */
test("TC-BS-139 the list of organisers explains itself", async ({ page }) => {
  const letters: unknown[] = [];
  const now = new Date("2026-12-28T12:00:00Z");
  await page.clock.setFixedTime(now);
  const people = [
    { email: "owner@example.com", owner: true, me: true, last_sign_in: "2026-12-28T11:00:00Z" },
    { email: "a.very.long.name.of.a.person@example.com", owner: false, me: false, last_sign_in: null }
  ];
  await page.route(/supabase\.co\//, route => {
    const url = route.request().url();
    if (url.includes("/otp")) letters.push(route.request().postDataJSON());
    return route.fulfill({ json: url.includes("is_admin") ? true : url.includes("admin_list") ? people : [] });
  });
  await page.addInitScript(expires => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires })), now.getTime() + 3e6);
  await page.goto("admin.html");
  await page.click("#cabSetOpen");
  const [me, other] = [page.locator(".admin-person").nth(0), page.locator(".admin-person").nth(1)];
  await expect(me.locator("em")).toHaveText(["Это вы", "Владелец"]);
  await expect(me).toContainText(/Последний вход: сегодня в \d\d:\d\d/);
  await expect(me.getByRole("button")).toHaveCount(0);
  await expect(other.locator("em")).toHaveText(["Организатор"]);
  await expect(other).toContainText("Ещё не входил");
  await expect(other).toContainText("«Спам»");
  const inside = () => other.evaluate(row => [...row.querySelectorAll<HTMLElement>("*")].filter(e => e.getClientRects().length &&
    (e.getBoundingClientRect().right > row.getBoundingClientRect().right || (e.matches(".btn") && e.scrollWidth > e.clientWidth))).map(e => e.outerHTML));
  expect(await inside()).toEqual([]);
  await other.getByRole("button", { name: /Отправить письмо ещё раз/ }).click();
  await expect(page.locator("#cabPeopleResult")).toHaveText(`Письмо со входом отправлено на ${people[1]!.email}.`);
  expect(letters).toEqual([{ email: people[1]!.email, create_user: true }]);
  await expect(page.locator(".cab-danger")).toBeHidden();
  await other.getByRole("button", { name: /^Удалить/ }).click();
  await expect(page.locator(".cab-danger")).toContainText("Опасная зона");
  expect(await inside()).toEqual([]);
  await expect(page.locator(".cab-danger")).toContainText("сразу перестанет видеть заявки");
  expect(await fits(page)).toBe(true);
});

/** TC-BS-106 · BS-R67: the sign and the year, the owner, then the rights. */
test("TC-BS-106 the line of rights reads in the usual order", async ({ page }) => {
  for (const [path, text] of [["", /^© \d{4} BEST SOUND\. Все права защищены$/], ["lang-en.html", /^© \d{4} BEST SOUND\. All rights reserved$/], ["lang-it.html", /^© \d{4} BEST SOUND\. Tutti i diritti riservati$/]] as const) {
    await page.goto(path);
    await expect(page.locator(".footer-meta > span")).toHaveText(text);
  }
});

/** TC-BS-140 · BS-R90 · SC-BS-55 */
test("TC-BS-140 the caption follows the shape of its card", async ({ page }) => {
  await page.goto("");
  const shape = await page.locator("#artistScroller .artist-card").evaluateAll(cards => cards.map(card => {
    const box = card.querySelector<HTMLElement>(".card-content")!, outer = getComputedStyle(card), inner = getComputedStyle(box);
    const text = document.createRange();
    text.selectNodeContents(box.lastElementChild!);
    const r = parseFloat(inner.borderBottomLeftRadius), a = box.getBoundingClientRect(), t = [...text.getClientRects()].at(-1)!;
    const x = t.left - a.left, y = a.bottom - t.bottom;
    return {
      gap: parseFloat(inner.left), outerLeft: parseFloat(outer.borderBottomLeftRadius), innerLeft: r, outerRight: parseFloat(outer.borderBottomRightRadius), cut: outer.clipPath, innerRight: parseFloat(inner.borderBottomRightRadius),
      textInside: x >= r || y >= r || Math.hypot(r - x, r - y) <= r
    };
  }));
  const [big, , round] = shape;
  expect(round!.innerLeft).toBe(round!.outerLeft - round!.gap);
  expect(big!.innerRight).toBe(big!.outerRight - big!.gap);
  expect(big!.outerRight).toBe(round!.outerLeft);
  expect(shape.map(s => s.cut)).toEqual(shape.map(() => "none"));
  expect(shape.every(s => s.textInside)).toBe(true);
});
