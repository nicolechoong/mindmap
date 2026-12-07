import type { MindMapNode, SubNode } from '../types';

// ── Scheduled Item ────────────────────────────────────────────────────────

export type ScheduleStatus = 'overdue' | 'upcoming' | 'completed';

export interface ScheduledItem {
    id: string;             // subNode.id
    nodeId: string;         // owning MindMapNode id
    nodeText: string;       // owning node label (for context)
    text: string;           // subNode text
    checked: boolean;
    granularity: 'date' | 'datetime';
    startTime?: string;
    endTime?: string;
    /** When the item is considered due — end time if present, else start. */
    dueMs: number;
    /** Chronological sort key — start time if present, else end. */
    sortMs: number;
    status: ScheduleStatus;
    fillColor: string;      // owning node's fill, used as the row swatch
}

// ── Parsing ───────────────────────────────────────────────────────────────

/**
 * Parses an ISO string ("2026-03-03" or "2026-03-03T14:00") in *local* time.
 * Date-only strings resolve to the start or the end of that day depending on
 * `endOfDay` — an all-day item is only overdue once the whole day has passed.
 */
function parseLocal(iso: string, endOfDay: boolean): number {
    const [datePart, timePart] = iso.split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    if (!timePart) {
        return endOfDay
            ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
            : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    }
    const [hh, mm] = timePart.split(':').map(Number);
    return new Date(y, m - 1, d, hh, mm || 0, 0, 0).getTime();
}

// ── Extraction ────────────────────────────────────────────────────────────

function walkSubNodes(
    subNodes: SubNode[],
    nodeId: string,
    nodeText: string,
    fillColor: string,
    now: number,
    out: ScheduledItem[],
): void {
    for (const sn of subNodes) {
        if (sn.startTime || sn.endTime) {
            const granularity = sn.timeGranularity || 'date';

            const dueSource = sn.endTime ?? sn.startTime!;
            const sortSource = sn.startTime ?? sn.endTime!;
            const dueMs = parseLocal(dueSource, granularity === 'date');
            const sortMs = parseLocal(sortSource, false);

            const status: ScheduleStatus = sn.checked
                ? 'completed'
                : dueMs < now
                    ? 'overdue'
                    : 'upcoming';

            out.push({
                id: sn.id,
                nodeId,
                nodeText,
                text: sn.text,
                checked: sn.checked,
                granularity,
                startTime: sn.startTime,
                endTime: sn.endTime,
                dueMs,
                sortMs,
                status,
                fillColor,
            });
        }

        if (sn.subNodes.length > 0) {
            walkSubNodes(sn.subNodes, nodeId, nodeText, fillColor, now, out);
        }
    }
}

const STATUS_ORDER: Record<ScheduleStatus, number> = {
    overdue: 0,
    upcoming: 1,
    completed: 2,
};

/**
 * Collects every SubNode in the document that carries a start or end time,
 * ordered expired-first: overdue items (oldest / most overdue at the top),
 * then upcoming (soonest first), then completed (most recent first).
 */
export function extractScheduledItems(
    nodes: Record<string, MindMapNode>,
    now: number,
): ScheduledItem[] {
    const items: ScheduledItem[] = [];

    for (const node of Object.values(nodes)) {
        walkSubNodes(node.subNodes, node.id, node.text, node.style.fillColor, now, items);
    }

    items.sort((a, b) => {
        const order = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
        if (order !== 0) return order;
        // Completed items read best newest-first; everything else ascending.
        return a.status === 'completed' ? b.sortMs - a.sortMs : a.sortMs - b.sortMs;
    });

    return items;
}

// ── Formatting ────────────────────────────────────────────────────────────

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatDatePart(iso: string): string {
    const [y, m, d] = iso.substring(0, 10).split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return `${DAY_NAMES[date.getDay()]}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

function formatTimePart(iso: string): string | null {
    const timePart = iso.split('T')[1];
    if (!timePart) return null;
    const [hh, mm] = timePart.split(':');
    return `${hh.padStart(2, '0')}:${(mm || '00').padStart(2, '0')}`;
}

/** Human-readable "when" line, e.g. "Tue, 3 Mar 2026 · 14:00 – 15:00". */
export function formatItemWhen(item: ScheduledItem): string {
    const start = item.startTime;
    const end = item.endTime;

    if (start && end) {
        const startDate = formatDatePart(start);
        const endDate = formatDatePart(end);
        const startTime = formatTimePart(start);
        const endTime = formatTimePart(end);

        if (startDate === endDate) {
            if (startTime && endTime) return `${startDate} · ${startTime} – ${endTime}`;
            return startDate;
        }
        const left = startTime ? `${startDate} ${startTime}` : startDate;
        const right = endTime ? `${endDate} ${endTime}` : endDate;
        return `${left} → ${right}`;
    }

    const only = (start ?? end)!;
    const date = formatDatePart(only);
    const time = formatTimePart(only);
    const prefix = start ? 'Starts' : 'Due';
    return time ? `${prefix} ${date} · ${time}` : `${prefix} ${date}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function plural(n: number, unit: string): string {
    return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

function span(ms: number): string {
    if (ms < HOUR) return plural(Math.max(1, Math.round(ms / MINUTE)), 'min');
    if (ms < DAY) return plural(Math.round(ms / HOUR), 'hour');
    if (ms < 30 * DAY) return plural(Math.round(ms / DAY), 'day');
    if (ms < 365 * DAY) return plural(Math.round(ms / (30 * DAY)), 'month');
    return plural(Math.round(ms / (365 * DAY)), 'year');
}

function startOfDay(ms: number): number {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Relative badge text, e.g. "3 days overdue" / "in 2 hours" / "today". */
export function formatRelative(item: ScheduledItem, now: number): string {
    // Date-only items have no meaningful hour, so measure them in whole days.
    if (item.granularity === 'date') {
        const days = Math.round((startOfDay(item.dueMs) - startOfDay(now)) / DAY);
        if (days === 0) return 'today';
        if (days === 1) return 'tomorrow';
        if (days === -1) return 'yesterday';
        if (days < 0) return `${span(-days * DAY)} overdue`;
        return `in ${span(days * DAY)}`;
    }

    const diff = item.dueMs - now;
    if (diff < 0) return `${span(-diff)} overdue`;
    if (diff < MINUTE) return 'due now';
    return `in ${span(diff)}`;
}
