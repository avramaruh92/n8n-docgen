export declare const START = "<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->";
export declare const END = "<!-- n8n-docgen:end -->";
export declare function block(generated: string): string;
/**
 * The new file text: `existing` with its marked block replaced, or with the
 * block appended when it has no markers yet. A new file is the block alone.
 */
export declare function merge(existing: string | undefined, generated: string): string;
