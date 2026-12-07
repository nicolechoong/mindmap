import { useEffect, useMemo, useState } from 'react';
import { useMindMapStore } from '../../store/store';
import { IconSchedule, IconX } from '../common/SimpleIcon';
import {
    extractScheduledItems,
    formatItemWhen,
    formatRelative,
} from '../../utils/scheduleUtils';
import type { ScheduledItem, ScheduleStatus } from '../../utils/scheduleUtils';

const GROUPS: { status: ScheduleStatus; label: string }[] = [
    { status: 'overdue', label: 'Expired' },
    { status: 'upcoming', label: 'Upcoming' },
    { status: 'completed', label: 'Completed' },
];

export function ScheduleModal() {
    const open = useMindMapStore((s) => s.scheduleListOpen);
    const setOpen = useMindMapStore((s) => s.setScheduleListOpen);
    const nodes = useMindMapStore((s) => s.nodes);
    const setSelectedSubNode = useMindMapStore((s) => s.setSelectedSubNode);

    // Re-stamped every time the dialog opens so "3 days overdue" is never stale.
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (open) setNow(Date.now());
    }, [open]);

    // Escape closes, matching the other overlays.
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    const items = useMemo(
        () => (open ? extractScheduledItems(nodes, now) : []),
        [open, nodes, now],
    );

    const overdueCount = items.filter((i) => i.status === 'overdue').length;

    if (!open) return null;

    const handleJump = (item: ScheduledItem) => {
        setOpen(false);
        setSelectedSubNode(item.nodeId, item.id);
        window.dispatchEvent(
            new CustomEvent('mindmap:center-node', { detail: { nodeId: item.nodeId } }),
        );
    };

    return (
        <div className="schedule-overlay" onClick={() => setOpen(false)}>
            <div className="schedule-modal" onClick={(e) => e.stopPropagation()}>
                <div className="schedule-header">
                    <IconSchedule size={20} />
                    <h2>Scheduled Items</h2>
                    {overdueCount > 0 && (
                        <span className="schedule-count-badge">{overdueCount} expired</span>
                    )}
                    <div style={{ flex: 1 }} />
                    <button
                        className="schedule-close-btn"
                        onClick={() => setOpen(false)}
                        title="Close (Esc)"
                    >
                        <IconX size={16} />
                    </button>
                </div>

                <div className="schedule-body">
                    {items.length === 0 && (
                        <div className="schedule-empty">
                            No scheduled items yet. Add a start or end time to a checklist
                            item to see it here.
                        </div>
                    )}

                    {GROUPS.map(({ status, label }) => {
                        const group = items.filter((i) => i.status === status);
                        if (group.length === 0) return null;
                        return (
                            <div key={status} className="schedule-group">
                                <div className={`schedule-group-header schedule-group-${status}`}>
                                    <span>{label}</span>
                                    <span className="schedule-group-count">{group.length}</span>
                                </div>
                                {group.map((item) => (
                                    <button
                                        key={`${item.nodeId}:${item.id}`}
                                        className={`schedule-item schedule-item-${item.status}`}
                                        onClick={() => handleJump(item)}
                                        title={`Go to “${item.nodeText}”`}
                                    >
                                        <span
                                            className="schedule-item-swatch"
                                            style={{ backgroundColor: item.fillColor }}
                                        />
                                        <span className="schedule-item-main">
                                            <span className="schedule-item-text">
                                                {item.text || 'Untitled item'}
                                            </span>
                                            <span className="schedule-item-meta">
                                                {formatItemWhen(item)}
                                                <span className="schedule-item-sep">·</span>
                                                {item.nodeText || 'Untitled Node'}
                                            </span>
                                        </span>
                                        <span className={`schedule-item-badge schedule-badge-${item.status}`}>
                                            {item.status === 'completed'
                                                ? 'Done'
                                                : formatRelative(item, now)}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
