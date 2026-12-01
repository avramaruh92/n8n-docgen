export interface Options {
    /** Folder with workflow JSON files (searched recursively). */
    input: string;
    /** Folder for the Markdown pages. */
    out: string;
    /** File name of the index page inside `out`. */
    index?: string;
    /** Title of the index page. */
    title?: string;
    /** Run generated text through pasteproof's scrubber. */
    scrub?: boolean;
    deny?: string[];
    keep?: string[];
    /** Base for paths shown on pages (default: the current folder). */
    cwd?: string;
}
export interface PlannedFile {
    /** Absolute path. */
    path: string;
    content: string;
    /** "new", "changed" or "same". */
    state: "new" | "changed" | "same";
}
export interface Plan {
    files: PlannedFile[];
    workflows: number;
    /** JSON files that hold no workflow, relative to cwd. */
    skipped: string[];
    /** Files that could not be parsed, with the reason. */
    errors: string[];
}
export declare function findJsonFiles(dir: string, exclude?: string[]): string[];
export declare function slug(text: string): string;
export declare function plan(options: Options): Promise<Plan>;
export declare function write(p: Plan): number;
