import { useLayoutEffect, useRef, useState } from 'react';

/** Gap kept between the popover and the window edge. */
const MARGIN = 8;

export interface AnchoredStyle {
    left: number;
    top: number;
    maxHeight?: number;
}

/**
 * Keeps a `position: fixed` popover anchored at (x, y) fully on screen.
 *
 * The element is measured after layout, then slid up / flipped to the left of
 * the anchor as needed so its bottom and right edges stay inside the window.
 * If it is taller than the window it is pinned to the top and given a
 * scrollable max-height, so a long menu is never cut off.
 */
export function useAnchoredPosition<T extends HTMLElement>(x: number, y: number) {
    const ref = useRef<T>(null);
    const [style, setStyle] = useState<AnchoredStyle>({ left: x, top: y });

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;

        const reposition = () => {
            // Measure unconstrained — drop any max-height an earlier pass applied.
            // offsetWidth/Height are used over getBoundingClientRect because the
            // open animation scales the element and would skew the rect.
            el.style.maxHeight = '';
            const w = el.offsetWidth;
            const h = el.offsetHeight;

            const vw = window.innerWidth;
            const vh = window.innerHeight;

            let left = x;
            if (left + w > vw - MARGIN) left = x - w;   // flip to the anchor's left
            if (left < MARGIN) left = Math.max(MARGIN, vw - MARGIN - w);
            if (left < MARGIN) left = MARGIN;           // wider than the window

            const available = vh - MARGIN * 2;
            let top = y;
            let maxHeight: number | undefined;
            if (h > available) {
                top = MARGIN;
                maxHeight = available;                  // too tall to fit — scroll it
            } else if (top + h > vh - MARGIN) {
                top = vh - MARGIN - h;                  // slide up so nothing is cut off
            }
            if (top < MARGIN) top = MARGIN;

            setStyle({ left, top, maxHeight });
        };

        reposition();
        window.addEventListener('resize', reposition);
        return () => window.removeEventListener('resize', reposition);
    }, [x, y]);

    return { ref, style };
}
