import { type N8nNode, type N8nWorkflow } from "./workflow.ts";
export interface TriggerInfo {
    node: string;
    type: string;
    /** One line per schedule rule or webhook; empty for plain triggers. */
    details: string[];
    kind: "schedule" | "webhook" | "manual" | "workflow" | "error" | "chat" | "form" | "poll" | "event";
}
export interface CredentialInfo {
    name: string;
    type: string;
    nodes: string[];
}
export interface SettingInfo {
    label: string;
    value: string;
}
export interface Description {
    triggers: TriggerInfo[];
    credentials: CredentialInfo[];
    settings: SettingInfo[];
    errorWorkflowId: string | undefined;
    warnings: string[];
    /** Webhook and form paths, for --scrub. */
    webhookPaths: string[];
}
/** Schedule Trigger (`rule.interval`), n8n 1.x and later. */
export declare function describeScheduleRules(parameters: Record<string, unknown>): string[];
/** Legacy Cron node (`triggerTimes`) and polling triggers (`pollTimes`). */
export declare function describeTimeItems(times: unknown): string[];
export declare function triggers(wf: N8nWorkflow): TriggerInfo[];
export declare function isTriggerNode(node: N8nNode): boolean;
/** Names and types only. Credential IDs are never read. */
export declare function credentials(wf: N8nWorkflow): CredentialInfo[];
export declare function settings(wf: N8nWorkflow): SettingInfo[];
/** Names of nodes with pinned test data in the export. */
export declare function pinnedNodes(wf: N8nWorkflow): string[];
/** Export fields that can hold user names and emails. */
export declare function ownerFields(wf: N8nWorkflow): string[];
/** Disabled nodes of an active workflow: easy to forget, because runs skip them without an error. */
export declare function disabledInActive(wf: N8nWorkflow): string[];
export declare function warnings(wf: N8nWorkflow): string[];
export declare function describe(wf: N8nWorkflow): Description;
