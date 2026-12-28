// @ts-check
import { readdir, readFile } from "node:fs/promises";

/**
 * BS-R84: tells Yandex, Bing and the other IndexNow engines that the published pages have changed.
 * The key is public by design: the engine reads it back from the site (https://www.indexnow.org/documentation).
 * A key file outside the root covers only the addresses next to it, which is the whole site here.
 */
const folder = new URL("../public/", import.meta.url);
const file = (await readdir(folder)).find(f => /^[0-9a-f]{32}\.txt$/.test(f));
if (!file) throw new Error("no IndexNow key in public/");
const key = (await readFile(new URL(file, folder), "utf8")).trim();
const urlList = [...(await readFile(new URL("sitemap.xml", folder), "utf8")).matchAll(/<loc>(.+?)<\/loc>/g)].map(m => m[1] ?? "");
const home = urlList[0] ?? "";
const body = JSON.stringify({ host: new URL(home).host, key, keyLocation: home + file, urlList });

if (process.argv.includes("--print")) console.log(body);
else for (const engine of ["https://yandex.com/indexnow", "https://api.indexnow.org/indexnow"]) {
  const answer = await fetch(engine, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body });
  console.log(engine, answer.status, (await answer.text()).slice(0, 200));
  if (!answer.ok) process.exitCode = 1;
}
