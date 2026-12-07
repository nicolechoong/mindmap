import type { ReactNode } from 'react';
import { useAnchoredPosition } from '../../hooks/useAnchoredPosition';

interface ContextMenuSurfaceProps {
    x: number;
    y: number;
    children: ReactNode;
}

/**
 * The `.ctx-menu` panel, kept inside the window no matter where it was opened.
 * Used by every right-click menu so they all clamp the same way.
 */
export function ContextMenuSurface({ x, y, children }: ContextMenuSurfaceProps) {
    const { ref, style } = useAnchoredPosition<HTMLDivElement>(x, y);

    return (
        <div ref={ref} className="ctx-menu" style={style}>
            {children}
        </div>
    );
}
