import dagre from '@dagrejs/dagre';
import type {
  LaidOutEdge,
  LaidOutNode,
  LayoutDirection,
  NodePropertyRow,
  PathSegment,
  VisGraph,
  VisNodeData,
} from '../types/data';
import {
  encodeNodeId,
  formatJsonPath,
  getAtPath,
  getPrimitiveType,
  isPlainObject,
  isPrimitive,
} from './pathUtils';

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const URL_RE = /^https?:\/\/\S+/i;

const NODE_MIN_WIDTH = 220;
const NODE_MAX_WIDTH = 360;
const HEADER_HEIGHT = 38;
const ROW_HEIGHT = 25;
const FOOTER_PADDING = 10;
const MAX_VISIBLE_ROWS_PER_NODE = 32;

export const DEFAULT_MAX_RENDERED_NODES = 220;
export const DEFAULT_MAX_CHILDREN_PER_NODE = 45;
export const WIDE_BRANCH_AUTO_COLLAPSE_THRESHOLD = 20;

export interface BuildGraphOptions {
  direction: LayoutDirection;
  collapsedIds: Set<string>;
  searchQuery?: string;
  activeMatchNodeId?: string;
  highlightedNodeIds?: Set<string>;
  focusPath?: PathSegment[];
  maxRenderedNodes?: number;
  maxChildrenPerNode?: number;
}

function formatPrimitiveDisplay(val: unknown): string {
  if (val === null) return 'null';
  if (typeof val === 'string') return val;
  return String(val);
}

/**
 * Counts container nodes up to `limit` so huge datasets never stall traversal.
 */
export function countContainerNodesBounded(value: unknown, limit = 50000): number {
  if (isPrimitive(value)) return 0;
  let count = 0;
  const stack: unknown[] = [value];
  while (stack.length > 0 && count < limit) {
    const curr = stack.pop();
    if (isPrimitive(curr)) continue;
    count++;
    if (Array.isArray(curr)) {
      for (let i = 0; i < curr.length; i++) {
        if (!isPrimitive(curr[i])) stack.push(curr[i]);
      }
    } else if (isPlainObject(curr)) {
      for (const v of Object.values(curr)) {
        if (!isPrimitive(v)) stack.push(v);
      }
    }
  }
  return count;
}

function getDirectContainerChildren(
  value: unknown,
  path: PathSegment[],
): { key: string; seg: PathSegment; value: unknown }[] {
  const out: { key: string; seg: PathSegment; value: unknown }[] = [];
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (!isPrimitive(value[i])) {
        out.push({ key: `[${i}]`, seg: i, value: value[i] });
      }
    }
  } else if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (!isPrimitive(v)) {
        out.push({ key: k, seg: k, value: v });
      }
    }
  }
  // Suppress unused warning on path if needed
  void path;
  return out;
}

/**
 * Computes an initial set of collapsed node IDs for large or wide datasets.
 * Collapses wide branches (> 20 container children) and anything beyond the
 * visible node budget so multi-megabyte JSON files render instantaneously.
 */
export function computeAutoCollapsedIds(
  data: unknown,
  maxVisibleNodes = 120,
): Set<string> {
  const collapsed = new Set<string>();
  const quickTotal = countContainerNodesBounded(data, maxVisibleNodes + 1);
  if (quickTotal <= maxVisibleNodes) return collapsed;

  interface QueueItem {
    val: unknown;
    path: PathSegment[];
    depth: number;
  }

  const queue: QueueItem[] = [{ val: data, path: [], depth: 0 }];
  let budgetedNodes = 1;

  while (queue.length > 0) {
    const current = queue.shift()!;
    const nodeId = encodeNodeId(current.path);
    const children = getDirectContainerChildren(current.val, current.path);
    if (children.length === 0) continue;

    const isTooWide = current.depth > 0 && children.length > WIDE_BRANCH_AUTO_COLLAPSE_THRESHOLD;
    const isTooDeep = current.depth >= 2;
    const exceedsBudget = budgetedNodes + children.length > maxVisibleNodes;

    if (current.depth > 0 && (isTooWide || isTooDeep || exceedsBudget)) {
      collapsed.add(nodeId);
      continue;
    }

    // Even at root, if root has huge direct children, let graphBuilder truncate
    // rather than queuing thousands of items into BFS.
    const toEnqueue = children.slice(0, DEFAULT_MAX_CHILDREN_PER_NODE);
    for (const child of toEnqueue) {
      if (budgetedNodes >= maxVisibleNodes) {
        collapsed.add(encodeNodeId([...current.path, child.seg]));
        continue;
      }
      budgetedNodes++;
      queue.push({
        val: child.value,
        path: [...current.path, child.seg],
        depth: current.depth + 1,
      });
    }
  }

  return collapsed;
}

function measureNodeDimensions(data: VisNodeData): { width: number; height: number } {
  const headerChars = data.label.length + 10;
  let maxLineChars = headerChars;

  for (const row of data.rows.slice(0, MAX_VISIBLE_ROWS_PER_NODE)) {
    const lineChars = row.key.length + row.displayValue.slice(0, 42).length + 4;
    if (lineChars > maxLineChars) maxLineChars = lineChars;
  }

  if (data.rows.length === 0 && data.rawPrimitive !== undefined) {
    maxLineChars = Math.max(maxLineChars, data.rawPrimitive.slice(0, 42).length + 4);
  }

  const width = Math.min(
    NODE_MAX_WIDTH,
    Math.max(NODE_MIN_WIDTH, Math.round(maxLineChars * 7.6 + 44)),
  );

  const visibleRowCount =
    data.rows.length > 0 ? data.rows.length : data.rawPrimitive !== undefined ? 1 : 1;
  const extraFooter = data.truncatedChildrenCount && data.truncatedChildrenCount > 0 ? 22 : 0;
  const height = HEADER_HEIGHT + visibleRowCount * ROW_HEIGHT + FOOTER_PADDING + extraFooter;

  return { width, height };
}

export function buildGraph(data: unknown, options: BuildGraphOptions): VisGraph {
  const focusPath = options.focusPath ?? [];
  const rootValue = focusPath.length > 0 ? getAtPath(data, focusPath) : data;

  if (rootValue === undefined) {
    return { nodes: [], edges: [], totalNodesInData: 0, autoCollapsedCount: 0 };
  }

  const maxRenderedNodes = options.maxRenderedNodes ?? DEFAULT_MAX_RENDERED_NODES;
  const maxChildrenPerNode = options.maxChildrenPerNode ?? DEFAULT_MAX_CHILDREN_PER_NODE;
  const query = (options.searchQuery ?? '').trim().toLowerCase();
  const rawNodes: { id: string; width: number; height: number; data: VisNodeData }[] = [];
  const rawEdges: LaidOutEdge[] = [];
  let truncatedAny = false;

  function visit(
    value: unknown,
    path: PathSegment[],
    label: string,
    depth: number,
  ): string {
    const id = encodeNodeId(path);
    const isRoot = path.length === 0;
    const isFocusedRoot = focusPath.length > 0 && path.length === focusPath.length;
    const pathString = formatJsonPath(path);

    if (isPrimitive(value)) {
      const pType = getPrimitiveType(value);
      const disp = formatPrimitiveDisplay(value);
      const isMatch =
        (query.length > 0 &&
          (label.toLowerCase().includes(query) || disp.toLowerCase().includes(query))) ||
        Boolean(options.highlightedNodeIds?.has(id));

      const nodeData: VisNodeData = {
        id,
        label,
        kind: pType,
        path,
        pathString,
        rows: [],
        childCount: 0,
        descendantCount: 0,
        collapsed: false,
        hasChildren: false,
        isRoot,
        isFocusedRoot,
        isSearchMatch: isMatch,
        isActiveSearchMatch: options.activeMatchNodeId === id,
        rawPrimitive: disp,
        primitiveType: pType,
        depth,
      };
      const dims = measureNodeDimensions(nodeData);
      rawNodes.push({ id, ...dims, data: nodeData });
      return id;
    }

    const rows: NodePropertyRow[] = [];
    const childBranches: { key: string; seg: PathSegment; value: unknown }[] = [];
    let totalRowCount = 0;

    if (Array.isArray(value)) {
      for (let idx = 0; idx < value.length; idx++) {
        const item = value[idx];
        if (isPrimitive(item)) {
          totalRowCount++;
          if (rows.length < MAX_VISIBLE_ROWS_PER_NODE) {
            const disp = formatPrimitiveDisplay(item);
            rows.push({
              key: `[${idx}]`,
              rawKey: idx,
              value: item,
              displayValue: disp,
              type: getPrimitiveType(item),
              path: [...path, idx],
              isColor: typeof item === 'string' && HEX_COLOR_RE.test(item.trim()),
              isUrl: typeof item === 'string' && URL_RE.test(item.trim()),
            });
          }
        } else {
          childBranches.push({ key: `[${idx}]`, seg: idx, value: item });
        }
      }
    } else if (isPlainObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        if (isPrimitive(v)) {
          totalRowCount++;
          if (rows.length < MAX_VISIBLE_ROWS_PER_NODE) {
            const disp = formatPrimitiveDisplay(v);
            rows.push({
              key: k,
              rawKey: k,
              value: v,
              displayValue: disp,
              type: getPrimitiveType(v),
              path: [...path, k],
              isColor: typeof v === 'string' && HEX_COLOR_RE.test(v.trim()),
              isUrl: typeof v === 'string' && URL_RE.test(v.trim()),
            });
          }
        } else {
          childBranches.push({ key: k, seg: k, value: v });
        }
      }
    }

    const hasChildren = childBranches.length > 0;
    const collapsed = hasChildren && options.collapsedIds.has(id);

    // Fast O(1) direct child count when large, bounded count when small
    const descendantCount =
      childBranches.length > 30
        ? childBranches.length
        : childBranches.reduce(
            (sum, branch) => sum + Math.max(1, countContainerNodesBounded(branch.value, 500)),
            0,
          );

    const rowMatch =
      query.length > 0 &&
      (label.toLowerCase().includes(query) ||
        rows.some(
          (r) =>
            r.key.toLowerCase().includes(query) ||
            r.displayValue.toLowerCase().includes(query),
        ));

    const isMatch = rowMatch || Boolean(options.highlightedNodeIds?.has(id));

    const remainingBudget = Math.max(0, maxRenderedNodes - rawNodes.length - 1);
    const allowedChildren = collapsed
      ? 0
      : Math.min(childBranches.length, maxChildrenPerNode, remainingBudget);
    const truncatedChildrenCount = collapsed
      ? 0
      : Math.max(0, childBranches.length - allowedChildren) +
        Math.max(0, totalRowCount - rows.length);

    if (truncatedChildrenCount > 0) truncatedAny = true;

    const nodeData: VisNodeData = {
      id,
      label,
      kind: Array.isArray(value) ? 'array' : 'object',
      path,
      pathString,
      rows,
      childCount: Array.isArray(value)
        ? value.length
        : isPlainObject(value)
          ? Object.keys(value).length
          : 0,
      descendantCount,
      truncatedChildrenCount,
      collapsed,
      hasChildren,
      isRoot,
      isFocusedRoot,
      isSearchMatch: isMatch,
      isActiveSearchMatch: options.activeMatchNodeId === id,
      depth,
    };

    const dims = measureNodeDimensions(nodeData);
    rawNodes.push({ id, ...dims, data: nodeData });

    if (!collapsed && allowedChildren > 0) {
      for (let i = 0; i < allowedChildren; i++) {
        if (rawNodes.length >= maxRenderedNodes) {
          nodeData.truncatedChildrenCount =
            (nodeData.truncatedChildrenCount ?? 0) + (allowedChildren - i);
          truncatedAny = true;
          break;
        }
        const branch = childBranches[i];
        const childId = visit(
          branch.value,
          [...path, branch.seg],
          branch.key,
          depth + 1,
        );
        rawEdges.push({
          id: `${id}->${childId}`,
          source: id,
          target: childId,
          label: branch.key,
          type: 'smoothstep',
          data: {
            label: branch.key,
            isHighlighted:
              options.activeMatchNodeId === childId ||
              options.highlightedNodeIds?.has(childId),
          },
        });
      }
    }

    return id;
  }

  const rootLabel =
    focusPath.length > 0
      ? String(focusPath[focusPath.length - 1])
      : Array.isArray(rootValue)
        ? 'root []'
        : isPlainObject(rootValue)
          ? 'root {}'
          : 'root';

  visit(rootValue, focusPath, rootLabel, 0);

  // Dagre automatic hierarchical layout
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: options.direction,
    nodesep: 28,
    ranksep: options.direction === 'LR' || options.direction === 'RL' ? 78 : 64,
    marginx: 24,
    marginy: 24,
  });

  for (const n of rawNodes) {
    g.setNode(n.id, { width: n.width, height: n.height });
  }
  for (const e of rawEdges) {
    g.setEdge(e.source, e.target);
  }

  dagre.layout(g);

  const nodes: LaidOutNode[] = rawNodes.map((n) => {
    const pos = g.node(n.id);
    return {
      id: n.id,
      type: 'dataNode',
      position: {
        x: Math.round((pos?.x ?? 0) - n.width / 2),
        y: Math.round((pos?.y ?? 0) - n.height / 2),
      },
      width: n.width,
      height: n.height,
      data: n.data,
    };
  });

  return {
    nodes,
    edges: rawEdges,
    totalNodesInData: countContainerNodesBounded(rootValue, 50000),
    autoCollapsedCount: options.collapsedIds.size + (truncatedAny ? 1 : 0),
  };
}
