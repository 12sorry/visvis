export type DataFormat = 'json' | 'yaml' | 'xml' | 'csv' | 'toml' | 'jsonl';

export type LayoutDirection = 'LR' | 'TB' | 'RL' | 'BT';

export type ViewMode = 'graph' | 'tree' | 'table';

export type ThemeMode = 'light' | 'dark';

export type Locale = 'ru' | 'en';

export type PathSegment = string | number;

export type PrimitiveType = 'string' | 'number' | 'boolean' | 'null';

export type ValueKind = 'object' | 'array' | PrimitiveType;

export interface ParseErrorInfo {
  message: string;
  line?: number;
  column?: number;
}

export interface ParseResult {
  ok: boolean;
  data?: unknown;
  error?: ParseErrorInfo;
}

export interface NodePropertyRow {
  key: string;
  rawKey: string | number;
  value: unknown;
  displayValue: string;
  type: PrimitiveType;
  path: PathSegment[];
  isColor: boolean;
  isUrl: boolean;
}

export interface VisNodeData extends Record<string, unknown> {
  id: string;
  label: string;
  kind: ValueKind;
  path: PathSegment[];
  pathString: string;
  rows: NodePropertyRow[];
  childCount: number;
  descendantCount: number;
  truncatedChildrenCount?: number;
  collapsed: boolean;
  hasChildren: boolean;
  isRoot: boolean;
  isFocusedRoot: boolean;
  isSearchMatch: boolean;
  isActiveSearchMatch: boolean;
  rawPrimitive?: string;
  primitiveType?: PrimitiveType;
  depth: number;
}

export interface VisEdgeData extends Record<string, unknown> {
  label?: string;
  isHighlighted?: boolean;
}

export interface LaidOutNode {
  id: string;
  type: 'dataNode';
  position: { x: number; y: number };
  width: number;
  height: number;
  data: VisNodeData;
}

export interface LaidOutEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type: string;
  animated?: boolean;
  data: VisEdgeData;
}

export interface VisGraph {
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  totalNodesInData: number;
  autoCollapsedCount: number;
}

export interface JsonPathMatch {
  value: unknown;
  path: PathSegment[];
  pathString: string;
  nodeId: string;
}

export type CodegenTarget = 'typescript' | 'jsonschema' | 'go' | 'rust' | 'python';
