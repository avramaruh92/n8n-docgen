import { type Description } from "./describe.ts";
import { type N8nWorkflow } from "./workflow.ts";
export interface PageRef {
    /** Workflow name. */
    name: string;
    /** Page path relative to the output folder, with forward slashes. */
    page: string;
}
export interface RenderContext {
    /** Source file, relative to where the command runs (shown on the page). */
    source: string;
    /** This page's path relative to the output folder. */
    page: string;
    /** Workflow ID -> page, to link Error Workflows found in the same folder. */
    byId: Map<string, PageRef>;
}
/** Table cell text: one line, no pipe that would split the cell. */
export declare function cell(text: string): string;
/** Relative link from one page to another, both relative to the output folder. */
export declare function relativeLink(from: string, to: string): string;
export declare function renderPage(wf: N8nWorkflow, ctx: RenderContext, d?: Description): string;
export interface IndexRow {
    wf: N8nWorkflow;
    page: string;
    d: Description;
}
export declare function renderIndex(rows: IndexRow[], title: string): string;
