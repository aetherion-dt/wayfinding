// Copy what site.json lists into dist/. The result is a folder of plain files
// that any static host can serve from any address. Nothing is bundled.
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const root = import.meta.dirname,
  out = join(root, "dist"),
  read = (...path) => readFileSync(join(root, ...path), "utf8");
const site = JSON.parse(read("site.json"));
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const name of [...site.pages, ...site.files])
  copyFileSync(join(root, name), join(out, name));
for (const [name, path] of Object.entries(site.vendor))
  copyFileSync(join(root, path), join(out, name));

// The libraries travel with their licences and the address of their source.
const packages = new Set(
  Object.values(site.vendor).map((path) => path.split("/")[1]),
);
const notices = [...packages].map((name) => {
  const folder = join("node_modules", name),
    about = JSON.parse(read(folder, "package.json")),
    licence = readdirSync(join(root, folder)).find((f) =>
      /^licen[cs]e/i.test(f),
    ),
    files = Object.entries(site.vendor)
      .filter(([, path]) => path.startsWith(`node_modules/${name}/`))
      .map(([file]) => file);
  const source = String(
    about.repository?.url ?? about.repository ?? about.homepage,
  )
    .replace(/^git\+/, "")
    .replace(/\.git$/, "");
  return [
    `${name} ${about.version} · ${about.license}`,
    `Files: ${files.join(", ")} (unchanged)`,
    `Source: ${source}`,
    "",
    read(folder, licence).trim(),
  ].join("\n");
});
writeFileSync(
  join(out, "THIRD-PARTY-NOTICES.txt"),
  notices.join("\n\n" + "=".repeat(72) + "\n\n") + "\n",
);
const sizes = readdirSync(out).map((name) => statSync(join(out, name)).size);
console.log(
  `dist/: ${sizes.length} files, ${(sizes.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`,
);
