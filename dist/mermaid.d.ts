import { type N8nWorkflow } from "./workflow.ts";
/** Mermaid entity codes, so any node name is a safe label. */
export declare function mermaidLabel(text: string): string;
export declare function mermaid(wf: N8nWorkflow): string;
