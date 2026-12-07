import type { MindMapNode } from '../types';

// ── Layout Configuration ──────────────────────────────────────────────────

export interface LayoutConfig {
    direction: 'horizontal' | 'vertical';
    horizontalSpacing: number;  // space between levels
    verticalSpacing: number;    // space between siblings
    nodeWidth: number;
    nodeBaseHeight: number;
    subNodeRowHeight: number;
}

const DEFAULT_CONFIG: LayoutConfig = {
    direction: 'horizontal',
    horizontalSpacing: 200,
    verticalSpacing: 20,
    nodeWidth: 160,
    nodeBaseHeight: 50,
    subNodeRowHeight: 24,
};

// ── Layout Result ─────────────────────────────────────────────────────────

export interface NodeLayoutInfo {
    x: number;
    y: number;
    width: number;
    height: number;
}

// ── Height Calculation ────────────────────────────────────────────────────

function calcNodeHeight(node: MindMapNode, config: LayoutConfig): number {
    let height = config.nodeBaseHeight;

    const countSubNodes = (subs: typeof node.subNodes): number => {
        let count = 0;
        for (const sn of subs) {
            count += 1;
            count += countSubNodes(sn.subNodes);
        }
        return count;
    };

    const subNodeCount = countSubNodes(node.subNodes);
    if (subNodeCount > 0) {
        height += subNodeCount * config.subNodeRowHeight + 8;
    }

    return height;
}

// ── Modified Reingold-Tilford Tree Layout ─────────────────────────────────

interface LayoutNode {
    id: string;
    width: number;
    height: number;
    children: LayoutNode[];
    x: number;
    y: number;
    subtreeHeight: number;
    side?: 'left' | 'right';
}

function buildLayoutTree(
    nodes: Record<string, MindMapNode>,
    nodeId: string,
    config: LayoutConfig,
    nodeHeights?: Map<string, number>,
): LayoutNode | null {
    const node = nodes[nodeId];
    if (!node) return null;

    const height = nodeHeights?.get(nodeId) ?? calcNodeHeight(node, config);

    // Collect IDs of children whose promoter subnode is collapsed
    const collapsedChildIds = new Set<string>();
    const gatherCollapsed = (subs: typeof node.subNodes) => {
        for (const sn of subs) {
            if (sn.childNodeId && sn.collapsed) {
                collapsedChildIds.add(sn.childNodeId);
            }
            gatherCollapsed(sn.subNodes);
        }
    };
    gatherCollapsed(node.subNodes);

    const children: LayoutNode[] = [];
    if (!node.collapsed) {
        for (const childId of node.children) {
            if (collapsedChildIds.has(childId)) continue;
            const childLayout = buildLayoutTree(nodes, childId, config, nodeHeights);
            if (childLayout) children.push(childLayout);
        }
    }

    return {
        id: nodeId,
        width: config.nodeWidth,
        height,
        children,
        x: 0,
        y: 0,
        subtreeHeight: 0,
        side: node.side,
    };
}

function computeSubtreeHeight(
    node: LayoutNode, 
    config: LayoutConfig,
    depth = 0,
    manualPositions?: Record<string, { x: number; y: number }>,
    rootX = 0
): number {
    if (node.children.length === 0) {
        node.subtreeHeight = node.height;
        return node.subtreeHeight;
    }

    if (depth === 0 && manualPositions) {
        let leftHeight = 0;
        let rightHeight = 0;
        let leftCount = 0;
        let rightCount = 0;
        
        for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i];
            const side = child.side || (manualPositions[child.id] && manualPositions[child.id].x < rootX ? 'left' : 'right');
            const h = computeSubtreeHeight(child, config, depth + 1, manualPositions, rootX);
            if (side === 'left') {
                leftHeight += h;
                leftCount++;
            } else {
                rightHeight += h;
                rightCount++;
            }
        }
        if (leftCount > 1) leftHeight += (leftCount - 1) * config.verticalSpacing;
        if (rightCount > 1) rightHeight += (rightCount - 1) * config.verticalSpacing;
        
        node.subtreeHeight = Math.max(node.height, leftHeight, rightHeight);
        return node.subtreeHeight;
    } else {
        let totalChildrenHeight = 0;
        for (let i = 0; i < node.children.length; i++) {
            totalChildrenHeight += computeSubtreeHeight(node.children[i], config, depth + 1, manualPositions, rootX);
            if (i < node.children.length - 1) {
                totalChildrenHeight += config.verticalSpacing;
            }
        }

        node.subtreeHeight = Math.max(node.height, totalChildrenHeight);
        return node.subtreeHeight;
    }
}

function assignPositions(
    node: LayoutNode,
    x: number,
    yStart: number,
    config: LayoutConfig,
    manualPositions: Record<string, { x: number; y: number }>,
    rootX: number,
    depth = 0,
    parentDirection = 1
): void {
    const manualPos = manualPositions[node.id];

    if (depth === 0) {
        // Root node: Fully respect manual position if it exists
        node.x = manualPos ? manualPos.x : x;
        node.y = manualPos ? manualPos.y : yStart + node.subtreeHeight / 2 - node.height / 2;
        
        // Partition children into left and right
        const leftChildren: LayoutNode[] = [];
        const rightChildren: LayoutNode[] = [];
        for (const child of node.children) {
            const side = child.side || (manualPositions[child.id] && manualPositions[child.id].x < rootX ? 'left' : 'right');
            if (side === 'left') {
                leftChildren.push(child);
            } else {
                rightChildren.push(child);
            }
        }
        
        // Helper to layout a list of children
        const layoutHemisphere = (children: LayoutNode[], direction: number) => {
            if (children.length === 0) return;
            const totalHeight = children.reduce((sum, c) => sum + c.subtreeHeight, 0) + (children.length - 1) * config.verticalSpacing;
            const nodeCenterY = node.y + node.height / 2;
            let currentY = nodeCenterY - totalHeight / 2;
            const childX = node.x + direction * config.horizontalSpacing;
            
            for (const child of children) {
                assignPositions(child, childX, currentY, config, manualPositions, rootX, depth + 1, direction);
                currentY += child.subtreeHeight + config.verticalSpacing;
            }
        };

        layoutHemisphere(leftChildren, -1);
        layoutHemisphere(rightChildren, 1);
        return; // Root node handles children manually here
    } else {
        // Child nodes: Enforce neat auto-layout
        // Only 1st level children can determine their branch hemisphere (left/right) from manual pos
        let direction = parentDirection;
        if (depth === 1) {
            const side = node.side || (manualPos && manualPos.x < rootX ? 'left' : 'right');
            direction = side === 'left' ? -1 : 1;
        }

        // Snap X to the exact grid position based on depth and direction
        node.x = depth === 1 ? rootX + direction * config.horizontalSpacing : x;
        
        // Always geometrically center Y within the available subtree slot
        node.y = yStart + node.subtreeHeight / 2 - node.height / 2;
        
        // Store direction for next level
        parentDirection = direction;
    }

    if (node.children.length === 0) return;

    // We calculate children from our perfectly rigid snap
    const childX = node.x + parentDirection * config.horizontalSpacing;
    const nodeCenterY = node.y + node.height / 2;
    let currentY = nodeCenterY - sumChildrenHeight(node, config) / 2;

    for (let i = 0; i < node.children.length; i++) {
        assignPositions(
            node.children[i], 
            childX, 
            currentY, 
            config, 
            manualPositions, 
            rootX, 
            depth + 1, 
            parentDirection
        );
        currentY += node.children[i].subtreeHeight + config.verticalSpacing;
    }
}

function sumChildrenHeight(node: LayoutNode, config: LayoutConfig): number {
    let total = 0;
    for (let i = 0; i < node.children.length; i++) {
        total += node.children[i].subtreeHeight;
        if (i < node.children.length - 1) total += config.verticalSpacing;
    }
    return total;
}

function flattenLayout(
    node: LayoutNode,
    result: Map<string, NodeLayoutInfo>,
): void {
    result.set(node.id, {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
    });
    for (const child of node.children) {
        flattenLayout(child, result);
    }
}

interface Bounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

function treeBounds(node: LayoutNode, b: Bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }): Bounds {
    b.minX = Math.min(b.minX, node.x);
    b.maxX = Math.max(b.maxX, node.x + node.width);
    b.minY = Math.min(b.minY, node.y);
    b.maxY = Math.max(b.maxY, node.y + node.height);
    for (const child of node.children) treeBounds(child, b);
    return b;
}

function shiftTree(node: LayoutNode, dy: number): void {
    node.y += dy;
    for (const child of node.children) shiftTree(child, dy);
}

/** True if two tree boxes come within `gap` of each other on both axes. */
function boundsCollide(a: Bounds, b: Bounds, gap: number): boolean {
    return a.minX < b.maxX + gap && b.minX < a.maxX + gap
        && a.minY < b.maxY + gap && b.minY < a.maxY + gap;
}

// ── Public API ────────────────────────────────────────────────────────────

/** Spacing between separate root trees. */
const TREE_GAP = 60;

/**
 * Compute layout positions for all visible nodes in the mind map.
 * Supports multiple root nodes — each tree is laid out independently,
 * then kept clear of the trees before it in `rootIds` order.
 *
 * A root's manual position is where it *asks* to be, not a guarantee. A tree
 * is centred on its root, so a tall branch reaches far above the root node
 * itself — dragging a root to a spot that looked free used to let its
 * branches grow into the tree above. Each tree is therefore pushed down,
 * whole, until its bounding box clears every tree already placed. It is never
 * pulled up, so the earlier tree is the one that stays put. An auto-placed
 * root stacks under the previous tree's *actual* bottom, wherever a manual
 * position put that tree.
 *
 * The returned root positions are authoritative: they equal the manual
 * position whenever nothing collides, and the canvas must render roots from
 * here rather than from `manualPositions`, or a shifted root would detach
 * from its own branches.
 */
export function computeLayout(
    nodes: Record<string, MindMapNode>,
    rootIds: string | string[],
    config: Partial<LayoutConfig> = {},
    nodeHeights?: Map<string, number>,
    manualPositions?: Record<string, { x: number; y: number }>,
): Map<string, NodeLayoutInfo> {
    const mergedConfig = { ...DEFAULT_CONFIG, ...config };
    const result = new Map<string, NodeLayoutInfo>();

    // Normalize to array for backward compat
    const ids = Array.isArray(rootIds) ? rootIds : [rootIds];

    // Build, measure, and position each tree
    const trees: LayoutNode[] = [];
    for (const rootId of ids) {
        const tree = buildLayoutTree(nodes, rootId, mergedConfig, nodeHeights);
        if (tree) {
            trees.push(tree);
        }
    }

    const posRecord = manualPositions || {};
    const placed: Bounds[] = [];
    let prevBottom = -TREE_GAP; // first auto-placed tree starts at y = 0
    for (const tree of trees) {
        const rootX = posRecord[tree.id]?.x ?? 0;
        computeSubtreeHeight(tree, mergedConfig, 0, posRecord, rootX);
        assignPositions(tree, 0, prevBottom + TREE_GAP, mergedConfig, posRecord, rootX);

        // Push down past any earlier tree it collides with. Each shift clears
        // one tree for good (we only ever move down), so this terminates in
        // at most placed.length shifts.
        const bounds = treeBounds(tree);
        let shifted = true;
        while (shifted) {
            shifted = false;
            for (const other of placed) {
                if (!boundsCollide(bounds, other, TREE_GAP)) continue;
                const dy = other.maxY + TREE_GAP - bounds.minY;
                shiftTree(tree, dy);
                bounds.minY += dy;
                bounds.maxY += dy;
                shifted = true;
            }
        }

        placed.push(bounds);
        prevBottom = bounds.maxY;
        flattenLayout(tree, result);
    }

    return result;
}

/**
 * Apply computed layout positions back to the store nodes.
 */
export function applyLayout(
    nodes: Record<string, MindMapNode>,
    layout: Map<string, NodeLayoutInfo>,
): void {
    for (const [nodeId, info] of layout) {
        const node = nodes[nodeId];
        if (node) {
            node.position = { x: info.x, y: info.y };
        }
    }
}
