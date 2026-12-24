import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { openSample } from "./model-file.js";

const site = JSON.parse(readFileSync("site.json")),
  shipped = new Set([
    ...site.pages,
    ...site.files,
    ...Object.keys(site.vendor),
  ]),
  own = [...site.pages, ...site.files],
  text = (name) => readFileSync(name, "utf8");

test("every shipped file exists and is listed once", () => {
  assert.equal(shipped.size, own.length + Object.keys(site.vendor).length);
  for (const name of own) assert(existsSync(name), name);
  for (const path of Object.values(site.vendor)) assert(existsSync(path), path);
});
test("pages and scripts ask only for shipped files, by relative address", () => {
  for (const name of own.filter((n) => /\.(html|js|css)$/.test(n))) {
    const code = text(name);
    const asked = [
      ...code.matchAll(/\bfrom\s+"([^"\n]+)"/g),
      ...code.matchAll(/\b(?:import|fetch|beside)\(\s*"([^"\n]+)"/g),
      ...code.matchAll(/\b(?:href|src|data-page)="([^"#$]+)"/g),
      ...code.matchAll(/url\(([^)]+)\)/g),
    ].map((m) => m[1]);
    for (const address of asked) {
      if (/^(blob:|data:|#)/.test(address)) continue;
      assert(!/^(\/|https?:)/.test(address), `${name} asks for ${address}`);
      assert(
        shipped.has(address.replace(/^\.\//, "")),
        `${name} asks for ${address}, which site.json does not list`,
      );
    }
    const outside = code
      .match(/https?:\/\/[^\s"'`)]+/g)
      ?.filter((u) => u !== "http://www.w3.org/2000/svg");
    assert.deepEqual(outside ?? [], [], name);
  }
});
test("fixed text on every page comes in three languages", () => {
  for (const name of site.pages) {
    const code = text(name);
    assert.match(
      code,
      /<title data-ko="[^"]+" data-ja="[^"]+">[^<]+<\/title>/,
      `${name} needs its title in three languages`,
    );
    assert.match(code, /name="description"/);
    assert.match(code, /<header class="mast"><\/header>/);
    assert.equal((code.match(/<h1/g) ?? []).length, 1, name);
    for (const [tag] of code.matchAll(/<[a-z][^>]*\sdata-(?:ko|ja)="[^>]*>/g))
      assert(/data-ko="[^"]+"/.test(tag) && /data-ja="[^"]+"/.test(tag), tag);
    for (const [, label] of code.matchAll(/data-label="([^"]+)"/g))
      assert.equal(label.split("|").length, 3, `${name}: ${label}`);
    // Korean or Japanese outside those attributes would stay untranslated.
    const bare = code
      .replace(/<style>[\s\S]*?<\/style>/g, "")
      .replace(/="[^"]*"/g, "");
    assert.doesNotMatch(bare, /[가-힣ぁ-んァ-ヶ]/, name);
  }
});
test("the build holds the listed files and the licences, nothing else", () => {
  execFileSync(process.execPath, ["build.mjs"]);
  assert.deepEqual(
    readdirSync("dist").sort(),
    [...shipped, "THIRD-PARTY-NOTICES.txt"].sort(),
  );
  const notices = readFileSync("dist/THIRD-PARTY-NOTICES.txt", "utf8");
  for (const words of [
    "three 0.180.0 · MIT",
    "web-ifc 0.0.72 · MPL-2.0",
    "Mozilla Public License",
    "github.com",
  ])
    assert(notices.includes(words), words);
});
test("a sample that does not arrive is reported in words", async (t) => {
  for (const reply of [
    () => Promise.reject(new TypeError("Failed to fetch")),
    async () => ({ ok: false }),
  ]) {
    t.mock.method(globalThis, "fetch", reply);
    await assert.rejects(openSample(), /did not load/);
  }
});

test("links and pictures in the documents lead somewhere", () => {
  const docs = ["README.md", ...readdirSync("docs").map((f) => "docs/" + f)];
  for (const name of docs.filter((f) => f.endsWith(".md")))
    for (const [, link] of text(name).matchAll(/\]\((?!https?:)([^)#]+)/g))
      assert(
        existsSync(new URL(link, new URL(name, import.meta.url))),
        `${name}: ${link}`,
      );
});
