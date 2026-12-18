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

export interface BuildGraphOptions {
  direction: LayoutDirection;
  collapsedIds: Set<string>;
  searchQuery?: string;
  activeMatchNodeId?: string;
  highlightedNodeIds?: Set<string>;
  focusPath?: PathSegment[];
}

function formatPrimitiveDisplay(val: unknown): string {
  if (val === null) return 'null';
  if (typeof val === 'string') return val;
  return String(val);
}

function countContainerNodes(value: unknown): number {
  if (isPrimitive(value)) return 0;
  let count = 1;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!isPrimitive(item)) count += countContainerNodes(item);
    }
  } else if (isPlainObject(value)) {
    for (const v of Object.values(value)) {
      if (!isPrimitive(v)) count += countContainerNodes(v);
    }
  }
  return count;
}

export function computeAutoCollapsedIds(
  data: unknown,
  maxVisibleNodes = 160,
): Set<string> {
  const collapsed = new Set<string>();
  const total = countContainerNodes(data);
  if (total <= maxVisibleNodes) return collapsed;

  // Breadth-first traversal to keep top levels visible and collapse deeper branches
  interface QueueItem {
    val: unknown;
    path: PathSegment[];
    depth: number;
  }
  const queue: QueueItem[] = [{ val: data, path: [], depth: 0 }];
  let visited = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    visited++;
    const nodeId = encodeNodeId(current.path);

    if (visited > maxVisibleNodes || current.depth >= 3) {
      if (!isPrimitive(current.val) && current.depth > 0) {
        collapsed.add(nodeId);
        continue;
      }
    }

    if (Array.isArray(current.val)) {
      current.val.forEach((item, idx) => {
        if (!isPrimitive(item)) {
          queue.push({ val: item, path: [...current.path, idx], depth: current.depth + 1 });
        }
      });
    } else if (isPlainObject(current.val)) {
      for (const [k, v] of Object.entries(current.val)) {
        if (!isPrimitive(v)) {
          queue.push({ val: v, path: [...current.path, k], depth: current.depth + 1 });
        }
      }
    }
  }

  return collapsed;
}

function measureNodeDimensions(data: VisNodeData): { width: number; height: number } {
  const headerChars = data.label.length + 10;
  let maxLineChars = headerChars;

  for (const row of data.rows.slice(0, 40)) {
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
  const height = HEADER_HEIGHT + visibleRowCount * ROW_HEIGHT + FOOTER_PADDING;

  return { width, height };
}

export function buildGraph(data: unknown, options: BuildGraphOptions): VisGraph {
  const focusPath = options.focusPath ?? [];
  const rootValue = focusPath.length > 0 ? getAtPath(data, focusPath) : data;

  if (rootValue === undefined) {
    return { nodes: [], edges: [], totalNodesInData: 0, autoCollapsedCount: 0 };
  }

  const query = (options.searchQuery ?? '').trim().toLowerCase();
  const rawNodes: { id: string; width: number; height: number; data: VisNodeData }[] = [];
  const rawEdges: LaidOutEdge[] = [];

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

    if (Array.isArray(value)) {
      value.forEach((item, idx) => {
        if (isPrimitive(item)) {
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
        } else {
          childBranches.push({ key: `[${idx}]`, seg: idx, value: item });
        }
      });
    } else if (isPlainObject(value)) {
      for (const [k, v] of Object.entries(value)) {
        if (isPrimitive(v)) {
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
        } else {
          childBranches.push({ key: k, seg: k, value: v });
        }
      }
    }

    const hasChildren = childBranches.length > 0;
    const collapsed = hasChildren && options.collapsedIds.has(id);
    const descendantCount = childBranches.reduce(
      (sum, branch) => sum + Math.max(1, countContainerNodes(branch.value)),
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

    if (!collapsed) {
      for (const branch of childBranches) {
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
    totalNodesInData: countContainerNodes(rootValue),
    autoCollapsedCount: options.collapsedIds.size,
  };
}
