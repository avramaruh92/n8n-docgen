// Reads a folder of workflow exports and works out every page to write.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe } from "./describe.js";
import { merge } from "./markers.js";
import { renderIndex, renderPage } from "./render.js";
import { workflowsIn } from "./workflow.js";
const SKIP_DIRS = new Set(["node_modules", ".git"]);
function posix(p) {
    return p.split(sep).join("/");
}
export function findJsonFiles(dir, exclude = []) {
    const out = [];
    const walk = (d) => {
        for (const entry of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            const full = join(d, entry.name);
            if (entry.isDirectory()) {
                if (SKIP_DIRS.has(entry.name) || exclude.includes(resolve(full)))
                    continue;
                walk(full);
            }
            else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) {
                out.push(full);
            }
        }
    };
    walk(dir);
    return out;
}
export function slug(text) {
    return (text
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "workflow");
}
async function makeScrubber(deny, keep) {
    let mod;
    try {
        mod = await import("pasteproof");
    }
    catch {
        throw new Error("--scrub needs the pasteproof package: npm install pasteproof");
    }
    const scrubber = new mod.Scrubber({ deny, keep });
    return (text) => scrubber.scrub(text).text;
}
export async function plan(options) {
    const cwd = options.cwd ?? process.cwd();
    const input = resolve(cwd, options.input);
    const out = resolve(cwd, options.out);
    const indexName = options.index ?? "README.md";
    if (!existsSync(input) || !statSync(input).isDirectory()) {
        throw new Error(`not a folder: ${options.input}`);
    }
    const entries = [];
    const skipped = [];
    const errors = [];
    const used = new Set([indexName.toLowerCase()]);
    for (const file of findJsonFiles(input, [out])) {
        const source = posix(relative(cwd, file));
        let parsed;
        try {
            parsed = JSON.parse(readFileSync(file, "utf8"));
        }
        catch (e) {
            errors.push(`${source}: ${e.message}`);
            continue;
        }
        const wfs = workflowsIn(parsed);
        if (wfs.length === 0) {
            skipped.push(source);
            continue;
        }
        const base = posix(relative(input, file)).replace(/\.json$/i, "");
        for (const wf of wfs) {
            let page = wfs.length === 1 ? `${base}.md` : `${base}/${slug(wf.name)}.md`;
            for (let n = 2; used.has(page.toLowerCase()); n++)
                page = page.replace(/(-\d+)?\.md$/, `-${n}.md`);
            used.add(page.toLowerCase());
            entries.push({ wf, source, page });
        }
    }
    const byId = new Map();
    for (const e of entries) {
        if (typeof e.wf.id === "string" || typeof e.wf.id === "number")
            byId.set(String(e.wf.id), { name: e.wf.name, page: e.page });
    }
    const descriptions = entries.map((e) => describe(e.wf));
    const scrub = options.scrub
        ? await makeScrubber([...(options.deny ?? []), ...new Set(descriptions.flatMap((d) => d.webhookPaths))], options.keep ?? [])
        : (text) => text;
    const files = [];
    const add = (path, generated) => {
        const existing = existsSync(path) ? readFileSync(path, "utf8") : undefined;
        const content = merge(existing, generated);
        files.push({ path, content, state: existing === undefined ? "new" : existing === content ? "same" : "changed" });
    };
    entries.forEach((e, i) => {
        add(join(out, e.page), scrub(renderPage(e.wf, { source: e.source, page: e.page, byId }, descriptions[i])));
    });
    const rows = entries
        .map((e, i) => ({ wf: e.wf, page: e.page, d: descriptions[i] }))
        .sort((a, b) => a.wf.name.localeCompare(b.wf.name) || a.page.localeCompare(b.page));
    if (entries.length > 0)
        add(join(out, indexName), scrub(renderIndex(rows, options.title ?? "n8n workflows")));
    return { files, workflows: entries.length, skipped, errors };
}
export function write(p) {
    let n = 0;
    for (const f of p.files) {
        if (f.state === "same")
            continue;
        mkdirSync(dirname(f.path), { recursive: true });
        writeFileSync(f.path, f.content);
        n++;
    }
    return n;
}
