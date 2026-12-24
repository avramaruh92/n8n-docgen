// Turns a workflow into plain facts: triggers and schedules, credentials,
// execution settings and warnings. No Markdown here; render.ts formats it.
import { isStickyNote, shortType } from "./workflow.js";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function str(v) {
    if (typeof v === "string" && v.length > 0)
        return v;
    if (typeof v === "number" && Number.isFinite(v))
        return String(v);
    return undefined;
}
function num(v, fallback) {
    if (typeof v === "number" && Number.isFinite(v))
        return v;
    if (typeof v === "string" && v.length > 0)
        return v; // an expression
    return fallback;
}
function time(hour, minute) {
    const h = num(hour, 0);
    const m = num(minute, 0);
    if (typeof h === "number" && typeof m === "number") {
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
    return `${h}:${m}`;
}
function every(n, unit) {
    return n === 1 ? `Every ${unit}` : `Every ${n} ${unit}s`;
}
function weekdays(v) {
    const list = Array.isArray(v) ? v : v === undefined ? [0] : [v];
    return list.map((d) => (typeof d === "number" && DAYS[d] ? DAYS[d] : String(d))).join(", ");
}
function asRecord(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v) ? v : {};
}
/** Schedule Trigger (`rule.interval`), n8n 1.x and later. */
export function describeScheduleRules(parameters) {
    const rule = asRecord(parameters.rule);
    const intervals = Array.isArray(rule.interval) && rule.interval.length > 0 ? rule.interval : [{}];
    return intervals.map((raw) => {
        const r = asRecord(raw);
        const field = str(r.field) ?? "days";
        switch (field) {
            case "seconds":
                return every(num(r.secondsInterval, 30), "second");
            case "minutes":
                return every(num(r.minutesInterval, 5), "minute");
            case "hours":
                return `${every(num(r.hoursInterval, 1), "hour")} at minute ${num(r.triggerAtMinute, 0)}`;
            case "days":
                return `${every(num(r.daysInterval, 1), "day")} at ${time(r.triggerAtHour, r.triggerAtMinute)}`;
            case "weeks":
                return `${every(num(r.weeksInterval, 1), "week")} on ${weekdays(r.triggerAtDay)} at ${time(r.triggerAtHour, r.triggerAtMinute)}`;
            case "months":
                return `${every(num(r.monthsInterval, 1), "month")} on day ${num(r.triggerAtDayOfMonth, 1)} at ${time(r.triggerAtHour, r.triggerAtMinute)}`;
            case "cronExpression":
                return `Cron \`${str(r.expression) ?? "?"}\``;
            default:
                return `Every ${field}`;
        }
    });
}
/** Legacy Cron node (`triggerTimes`) and polling triggers (`pollTimes`). */
export function describeTimeItems(times) {
    const items = asRecord(times).item;
    if (!Array.isArray(items) || items.length === 0)
        return [];
    return items.map((raw) => {
        const t = asRecord(raw);
        const mode = str(t.mode) ?? "everyDay";
        switch (mode) {
            case "everyMinute":
                return "Every minute";
            case "everyHour":
                return `Every hour at minute ${num(t.minute, 0)}`;
            case "everyDay":
                return `Every day at ${time(t.hour, t.minute)}`;
            case "everyWeek":
                return `Every week on ${weekdays(t.weekday ?? 1)} at ${time(t.hour, t.minute)}`;
            case "everyMonth":
                return `Every month on day ${num(t.dayOfMonth, 1)} at ${time(t.hour, t.minute)}`;
            case "everyX": {
                const unit = (str(t.unit) ?? "hours").replace(/s$/, "");
                return every(num(t.value, 2), unit);
            }
            case "custom":
                return `Cron \`${str(t.cronExpression) ?? "?"}\``;
            default:
                return mode;
        }
    });
}
function triggerOf(node) {
    const type = shortType(node.type);
    const p = node.parameters ?? {};
    const base = { node: node.name, type };
    switch (type) {
        case "scheduleTrigger":
            return { ...base, kind: "schedule", details: describeScheduleRules(p) };
        case "cron":
            return { ...base, kind: "schedule", details: describeTimeItems(p.triggerTimes) };
        case "interval": {
            const unit = (str(p.unit) ?? "seconds").replace(/s$/, "");
            return { ...base, kind: "schedule", details: [every(num(p.interval, 1), unit)] };
        }
        case "webhook": {
            const method = str(p.httpMethod) ?? "GET";
            const path = str(p.path);
            return { ...base, kind: "webhook", details: [path ? `${method} \`${path}\`` : method] };
        }
        case "formTrigger": {
            const path = str(p.path);
            return { ...base, kind: "form", details: path ? [`Form at \`${path}\``] : [] };
        }
        case "manualTrigger":
        case "start":
            return { ...base, kind: "manual", details: [] };
        case "executeWorkflowTrigger":
            return { ...base, kind: "workflow", details: ["Called by another workflow"] };
        case "errorTrigger":
            return { ...base, kind: "error", details: ["Runs when a workflow that names this one as its Error Workflow fails"] };
        case "chatTrigger":
            return { ...base, kind: "chat", details: ["Chat message"] };
        default:
            if (!/trigger$/i.test(type))
                return undefined;
            if (p.pollTimes !== undefined)
                return { ...base, kind: "poll", details: describeTimeItems(p.pollTimes).map((d) => `Polls: ${d}`) };
            return { ...base, kind: "event", details: ["Event"] };
    }
}
export function triggers(wf) {
    const out = [];
    for (const node of wf.nodes) {
        if (isStickyNote(node))
            continue;
        const t = triggerOf(node);
        if (t)
            out.push(t);
    }
    return out;
}
export function isTriggerNode(node) {
    return triggerOf(node) !== undefined;
}
/** Names and types only. Credential IDs are never read. */
export function credentials(wf) {
    const byKey = new Map();
    for (const node of wf.nodes) {
        for (const [type, ref] of Object.entries(node.credentials ?? {})) {
            const name = typeof ref?.name === "string" && ref.name ? ref.name : "(unnamed)";
            const key = `${type}\u0000${name}`;
            const entry = byKey.get(key) ?? { name, type, nodes: [] };
            if (!entry.nodes.includes(node.name))
                entry.nodes.push(node.name);
            byKey.set(key, entry);
        }
    }
    return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type));
}
function saveSetting(v) {
    if (v === "all" || v === true)
        return "Saved";
    if (v === "none" || v === false)
        return "Not saved";
    return "Instance default";
}
const CALLER_POLICY = {
    any: "Any workflow",
    none: "No workflows",
    workflowsFromSameOwner: "Workflows from the same owner",
    workflowsFromAList: "Selected workflows",
};
export function settings(wf) {
    const s = wf.settings ?? {};
    const timeout = s.executionTimeout;
    const tz = str(s.timezone);
    const caller = str(s.callerPolicy);
    return [
        { label: "Successful runs", value: saveSetting(s.saveDataSuccessExecution) },
        { label: "Failed runs", value: saveSetting(s.saveDataErrorExecution) },
        { label: "Manual runs", value: saveSetting(s.saveManualExecutions) },
        { label: "Progress of each node", value: saveSetting(s.saveExecutionProgress) },
        {
            label: "Timeout",
            value: typeof timeout === "number" && timeout > 0 ? `${timeout} s` : "None",
        },
        { label: "Timezone", value: tz && tz !== "DEFAULT" ? tz : "Instance default" },
        { label: "Can be called by", value: caller ? (CALLER_POLICY[caller] ?? caller) : "Instance default" },
    ];
}
const OWNER_KEYS = ["shared", "homeProject", "ownedBy", "owner", "createdBy", "updatedBy"];
/** Names of nodes with pinned test data in the export. */
export function pinnedNodes(wf) {
    return Object.keys(wf.pinData ?? {});
}
/** Export fields that can hold user names and emails. */
export function ownerFields(wf) {
    return OWNER_KEYS.filter((k) => {
        const v = wf[k];
        return v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0);
    });
}
/** Disabled nodes of an active workflow: easy to forget, because runs skip them without an error. */
export function disabledInActive(wf) {
    if (!wf.active)
        return [];
    return wf.nodes.filter((n) => n.disabled && !isStickyNote(n)).map((n) => n.name);
}
export function warnings(wf) {
    const out = [];
    const pinned = pinnedNodes(wf);
    if (pinned.length > 0) {
        out.push(`Pinned data on ${pinned.length} node${pinned.length === 1 ? "" : "s"} (${pinned.join(", ")}). Pinned test data is exported with the workflow and can hold real records. Unpin it before you commit.`);
    }
    const owner = ownerFields(wf);
    if (owner.length > 0) {
        out.push(`Owner data in the export (${owner.map((k) => `\`${k}\``).join(", ")}). It can hold user names and emails. Export without it or strip it before you commit.`);
    }
    const disabled = disabledInActive(wf);
    if (disabled.length > 0) {
        out.push(`Disabled node${disabled.length === 1 ? "" : "s"} in an active workflow (${disabled.join(", ")}). Runs skip ${disabled.length === 1 ? "it" : "them"} without an error. Turn ${disabled.length === 1 ? "it" : "them"} on, or delete ${disabled.length === 1 ? "it" : "them"} if no longer needed.`);
    }
    return out;
}
export function describe(wf) {
    const t = triggers(wf);
    const webhookPaths = wf.nodes
        .filter((n) => ["webhook", "formTrigger"].includes(shortType(n.type)))
        .map((n) => str(n.parameters?.path))
        .filter((p) => p !== undefined && !p.startsWith("="));
    return {
        triggers: t,
        credentials: credentials(wf),
        settings: settings(wf),
        errorWorkflowId: str(wf.settings?.errorWorkflow),
        warnings: warnings(wf),
        webhookPaths,
    };
}
