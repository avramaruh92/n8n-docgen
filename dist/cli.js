#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { plan, write } from "./generate.js";
const HELP = `n8n-docgen: readable n8n workflows in git

Usage:
  n8n-docgen [folder] [options]

Writes a Markdown page with a Mermaid diagram for every exported workflow
JSON in [folder] (default: .), plus an index page. Text outside the
n8n-docgen marker comments is kept.

Options:
  -o, --out <folder>   Where pages go (default: docs/workflows)
      --check          Write nothing; exit 1 when pages are missing or out of date
      --scrub          Replace hostnames, IPs, emails, URL tokens and webhook
                       paths with placeholders (uses pasteproof)
      --deny <a,b>     With --scrub: more words to replace (names, domains)
      --keep <a,b>     With --scrub: values to leave alone
      --index <file>   Index page name inside --out (default: README.md)
      --title <text>   Index page title (default: n8n workflows)
      --format github  With --check: print GitHub annotations
  -q, --quiet          Print errors only
  -h, --help           Show this help
  -v, --version        Show the version

Exit codes: 0 ok, 1 docs out of date (--check), 2 usage or input error.
`;
function list(v) {
    return v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
}
function parse(argv) {
    const a = {
        input: ".",
        out: "docs/workflows",
        check: false,
        scrub: false,
        deny: [],
        keep: [],
        index: "README.md",
        title: "n8n workflows",
        github: false,
        quiet: false,
    };
    let positional = 0;
    for (let i = 0; i < argv.length; i++) {
        const raw = argv[i];
        const eq = raw.startsWith("--") ? raw.indexOf("=") : -1;
        const flag = eq > 0 ? raw.slice(0, eq) : raw;
        const value = () => {
            if (eq > 0)
                return raw.slice(eq + 1);
            const v = argv[++i];
            if (v === undefined)
                throw new Error(`${flag} needs a value`);
            return v;
        };
        switch (flag) {
            case "-h":
            case "--help":
                return "help";
            case "-v":
            case "--version":
                return "version";
            case "-o":
            case "--out":
                a.out = value();
                break;
            case "--check":
                a.check = true;
                break;
            case "--scrub":
                a.scrub = true;
                break;
            case "--deny":
                a.deny.push(...list(value()));
                break;
            case "--keep":
                a.keep.push(...list(value()));
                break;
            case "--index":
                a.index = value();
                break;
            case "--title":
                a.title = value();
                break;
            case "--format": {
                const f = value();
                if (f !== "github" && f !== "text")
                    throw new Error(`unknown format: ${f}`);
                a.github = f === "github";
                break;
            }
            case "-q":
            case "--quiet":
                a.quiet = true;
                break;
            default:
                if (flag.startsWith("-"))
                    throw new Error(`unknown option: ${flag}`);
                if (positional++ > 0)
                    throw new Error(`one folder only (got ${flag})`);
                a.input = flag;
        }
    }
    if (process.env.N8N_DOCGEN_DENY)
        a.deny.push(...list(process.env.N8N_DOCGEN_DENY));
    if (!a.index || /[\\/]/.test(a.index))
        throw new Error("--index is a file name, not a path");
    return a;
}
function version() {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    return pkg.version;
}
async function main(argv) {
    let args;
    try {
        args = parse(argv);
    }
    catch (e) {
        process.stderr.write(`n8n-docgen: ${e.message}\nRun n8n-docgen --help for usage.\n`);
        return 2;
    }
    if (args === "help") {
        process.stdout.write(HELP);
        return 0;
    }
    if (args === "version") {
        process.stdout.write(`${version()}\n`);
        return 0;
    }
    const log = (s) => {
        if (!args.quiet)
            process.stderr.write(`${s}\n`);
    };
    let p;
    try {
        p = await plan({
            input: args.input,
            out: args.out,
            index: args.index,
            title: args.title,
            scrub: args.scrub,
            deny: args.deny,
            keep: args.keep,
        });
    }
    catch (e) {
        process.stderr.write(`n8n-docgen: ${e.message}\n`);
        return 2;
    }
    for (const err of p.errors)
        process.stderr.write(`n8n-docgen: cannot read ${err}\n`);
    if (p.skipped.length > 0)
        log(`skipped ${p.skipped.length} JSON file${p.skipped.length === 1 ? "" : "s"} with no workflow`);
    if (p.workflows === 0) {
        process.stderr.write(`n8n-docgen: no workflow JSON found in ${args.input}\n`);
        return 2;
    }
    const rel = (path) => relative(process.cwd(), path).split("\\").join("/");
    const stale = p.files.filter((f) => f.state !== "same");
    if (args.check) {
        for (const f of stale) {
            const why = f.state === "new" ? "missing" : "out of date";
            if (args.github) {
                process.stdout.write(`::error file=${rel(f.path)},title=n8n-docgen::${why}, run n8n-docgen to update\n`);
            }
            else {
                process.stdout.write(`${rel(f.path)}: ${why}\n`);
            }
        }
        if (stale.length > 0) {
            log(`${stale.length} of ${p.files.length} page${p.files.length === 1 ? "" : "s"} need an update: run n8n-docgen ${args.input} --out ${args.out}${args.scrub ? " --scrub" : ""}`);
            return p.errors.length > 0 ? 2 : 1;
        }
        log(`${p.workflows} workflow${p.workflows === 1 ? "" : "s"}, docs up to date`);
        return p.errors.length > 0 ? 2 : 0;
    }
    const written = write(p);
    for (const f of stale)
        log(`${f.state === "new" ? "wrote" : "updated"} ${rel(f.path)}`);
    log(`${p.workflows} workflow${p.workflows === 1 ? "" : "s"}, ${written} page${written === 1 ? "" : "s"} written`);
    return p.errors.length > 0 ? 2 : 0;
}
process.exitCode = await main(process.argv.slice(2));
