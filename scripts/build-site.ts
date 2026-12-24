// Builds the browser page into _site/: one script file, no CDN, plus the
// licences of the packages bundled into it.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const OUT = "_site";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);

const result = await build({
  entryPoints: ["site/app.ts"],
  outfile: `${OUT}/app.js`,
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  metafile: true,
  legalComments: "none",
});

for (const f of ["index.html", "style.css"]) cpSync(`site/${f}`, `${OUT}/${f}`);

const packages = new Set<string>();
for (const path of Object.keys(result.metafile.inputs)) {
  const m = /^node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path);
  if (m) packages.add(m[1]!);
}
const notices = [...packages].sort().flatMap((name) => {
  const dir = `node_modules/${name}`;
  const { version } = JSON.parse(readFileSync(`${dir}/package.json`, "utf8")) as { version: string };
  const texts = ["LICENSE", "THIRD_PARTY_NOTICES"].map((f) => `${dir}/${f}`).filter((f) => existsSync(f));
  if (texts.length === 0) throw new Error(`no licence file in ${dir}`);
  return [`${name} ${version}`, ...texts.map((f) => readFileSync(f, "utf8").trim())];
});
writeFileSync(`${OUT}/licenses.txt`, `${notices.join("\n\n")}\n`);
process.stdout.write(`built ${OUT}/ with ${[...packages].join(", ")}\n`);
