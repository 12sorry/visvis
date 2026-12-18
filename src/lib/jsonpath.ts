import type { JsonPathMatch, PathSegment } from '../types/data';
import { encodeNodeId, formatJsonPath, isPlainObject } from './pathUtils';

interface Candidate {
  value: unknown;
  path: PathSegment[];
}

type Token =
  | { kind: 'root' }
  | { kind: 'recursive' }
  | { kind: 'wildcard' }
  | { kind: 'prop'; key: string }
  | { kind: 'index'; index: number }
  | { kind: 'slice'; start?: number; end?: number }
  | { kind: 'union'; items: (string | number)[] }
  | { kind: 'filter'; expr: string };

function tokenize(query: string): Token[] {
  const q = query.trim();
  if (!q) throw new Error('Empty JSONPath');

  const tokens: Token[] = [];
  let i = 0;

  if (q[i] === '$') {
    tokens.push({ kind: 'root' });
    i++;
  } else {
    tokens.push({ kind: 'root' });
  }

  while (i < q.length) {
    if (q[i] === '.' && q[i + 1] === '.') {
      tokens.push({ kind: 'recursive' });
      i += 2;
      if (q[i] === '*') {
        tokens.push({ kind: 'wildcard' });
        i++;
      } else if (q[i] && q[i] !== '[') {
        const start = i;
        while (i < q.length && q[i] !== '.' && q[i] !== '[') i++;
        const key = q.slice(start, i);
        if (!key) throw new Error(`Expected property name at index ${start}`);
        tokens.push({ kind: 'prop', key });
      }
      continue;
    }

    if (q[i] === '.') {
      i++;
      if (q[i] === '*') {
        tokens.push({ kind: 'wildcard' });
        i++;
      } else {
        const start = i;
        while (i < q.length && q[i] !== '.' && q[i] !== '[') i++;
        const key = q.slice(start, i);
        if (!key) throw new Error(`Expected property name at index ${start}`);
        tokens.push({ kind: 'prop', key });
      }
      continue;
    }

    if (q[i] === '[') {
      i++;
      let depth = 1;
      let inQuote: string | null = null;
      const start = i;
      while (i < q.length && depth > 0) {
        const ch = q[i];
        if (inQuote) {
          if (ch === '\\') {
            i += 2;
            continue;
          }
          if (ch === inQuote) inQuote = null;
        } else {
          if (ch === "'" || ch === '"') inQuote = ch;
          else if (ch === '[') depth++;
          else if (ch === ']') depth--;
        }
        i++;
      }
      if (depth !== 0) throw new Error('Unclosed bracket [');
      const inner = q.slice(start, i - 1).trim();
      if (!inner) throw new Error('Empty bracket expression []');

      if (inner === '*') {
        tokens.push({ kind: 'wildcard' });
      } else if (inner.startsWith('?(') && inner.endsWith(')')) {
        tokens.push({ kind: 'filter', expr: inner.slice(2, -1).trim() });
      } else if (inner.includes(':')) {
        const parts = inner.split(':');
        if (parts.length > 2) throw new Error(`Unsupported slice ${inner}`);
        const s = parts[0].trim() === '' ? undefined : Number(parts[0].trim());
        const e = parts[1].trim() === '' ? undefined : Number(parts[1].trim());
        if ((s !== undefined && Number.isNaN(s)) || (e !== undefined && Number.isNaN(e))) {
          throw new Error(`Invalid slice ${inner}`);
        }
        tokens.push({ kind: 'slice', start: s, end: e });
      } else if (inner.includes(',')) {
        const items = inner.split(',').map((part) => {
          const t = part.trim();
          if (
            (t.startsWith("'") && t.endsWith("'")) ||
            (t.startsWith('"') && t.endsWith('"'))
          ) {
            return t.slice(1, -1);
          }
          const num = Number(t);
          if (!Number.isNaN(num)) return num;
          throw new Error(`Invalid union item ${t}`);
        });
        tokens.push({ kind: 'union', items });
      } else if (
        (inner.startsWith("'") && inner.endsWith("'")) ||
        (inner.startsWith('"') && inner.endsWith('"'))
      ) {
        tokens.push({ kind: 'prop', key: inner.slice(1, -1) });
      } else {
        const idx = Number(inner);
        if (!Number.isInteger(idx)) {
          throw new Error(`Invalid bracket token: ${inner}`);
        }
        tokens.push({ kind: 'index', index: idx });
      }
      continue;
    }

    // Bare leading property without $.
    const start = i;
    while (i < q.length && q[i] !== '.' && q[i] !== '[') i++;
    const key = q.slice(start, i);
    tokens.push({ kind: 'prop', key });
  }

  return tokens;
}

function collectDescendants(value: unknown, path: PathSegment[]): Candidate[] {
  const out: Candidate[] = [{ value, path }];
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      out.push(...collectDescendants(item, [...path, idx]));
    });
  } else if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      out.push(...collectDescendants(v, [...path, k]));
    }
  }
  return out;
}

function resolveRelativePath(item: unknown, relPath: string): unknown {
  const cleaned = relPath.trim();
  if (cleaned === '@') return item;
  const sub = cleaned.startsWith('@') ? cleaned.slice(1) : cleaned;
  const segments = sub
    .replace(/\[(['"]?)([^'"\]]+)\1\]/g, '.$2')
    .split('.')
    .filter(Boolean);

  let curr: unknown = item;
  for (const seg of segments) {
    if (Array.isArray(curr)) {
      const idx = Number(seg);
      if (Number.isInteger(idx)) {
        curr = curr[idx];
      } else {
        return undefined;
      }
    } else if (isPlainObject(curr)) {
      curr = curr[seg];
    } else {
      return undefined;
    }
  }
  return curr;
}

function parseFilterLiteral(raw: string): unknown {
  const t = raw.trim();
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (
    (t.startsWith("'") && t.endsWith("'")) ||
    (t.startsWith('"') && t.endsWith('"'))
  ) {
    return t.slice(1, -1);
  }
  const n = Number(t);
  if (!Number.isNaN(n) && t !== '') return n;
  return t;
}

function evaluateFilterClause(item: unknown, clause: string): boolean {
  const c = clause.trim();
  if (c.startsWith('!')) {
    return !evaluateFilterClause(item, c.slice(1));
  }
  const match = c.match(/^(@(?:\.[A-Za-z0-9_$-]+|\[[^\]]+\])*)\s*(===|!==|==|!=|>=|<=|>|<|~=)\s*(.+)$/);
  if (match) {
    const [, lhsExpr, op, rhsRaw] = match;
    const lhs = resolveRelativePath(item, lhsExpr);
    const rhs = parseFilterLiteral(rhsRaw);
    switch (op) {
      case '==':
      case '===':
        return lhs === rhs;
      case '!=':
      case '!==':
        return lhs !== rhs;
      case '>':
        return typeof lhs === 'number' && typeof rhs === 'number' && lhs > rhs;
      case '>=':
        return typeof lhs === 'number' && typeof rhs === 'number' && lhs >= rhs;
      case '<':
        return typeof lhs === 'number' && typeof rhs === 'number' && lhs < rhs;
      case '<=':
        return typeof lhs === 'number' && typeof rhs === 'number' && lhs <= rhs;
      case '~=':
        return String(lhs ?? '').toLowerCase().includes(String(rhs ?? '').toLowerCase());
      default:
        return false;
    }
  }
  if (c.startsWith('@')) {
    const val = resolveRelativePath(item, c);
    return Boolean(val);
  }
  return false;
}

function evaluateFilter(item: unknown, expr: string): boolean {
  const orParts = expr.split('||');
  return orParts.some((orPart) => {
    const andParts = orPart.split('&&');
    return andParts.every((clause) => evaluateFilterClause(item, clause));
  });
}

export function evaluateJsonPath(data: unknown, query: string): JsonPathMatch[] {
  const tokens = tokenize(query);
  let candidates: Candidate[] = [{ value: data, path: [] }];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind === 'root') continue;

    if (token.kind === 'recursive') {
      const next: Candidate[] = [];
      for (const c of candidates) {
        next.push(...collectDescendants(c.value, c.path));
      }
      candidates = next;
      continue;
    }

    const next: Candidate[] = [];
    for (const c of candidates) {
      const val = c.value;
      switch (token.kind) {
        case 'prop': {
          if (isPlainObject(val) && token.key in val) {
            next.push({ value: val[token.key], path: [...c.path, token.key] });
          }
          break;
        }
        case 'index': {
          if (Array.isArray(val)) {
            const idx = token.index < 0 ? val.length + token.index : token.index;
            if (idx >= 0 && idx < val.length) {
              next.push({ value: val[idx], path: [...c.path, idx] });
            }
          }
          break;
        }
        case 'slice': {
          if (Array.isArray(val)) {
            const len = val.length;
            const start =
              token.start === undefined
                ? 0
                : token.start < 0
                  ? Math.max(0, len + token.start)
                  : Math.min(len, token.start);
            const end =
              token.end === undefined
                ? len
                : token.end < 0
                  ? Math.max(0, len + token.end)
                  : Math.min(len, token.end);
            for (let idx = start; idx < end; idx++) {
              next.push({ value: val[idx], path: [...c.path, idx] });
            }
          }
          break;
        }
        case 'wildcard': {
          if (Array.isArray(val)) {
            val.forEach((item, idx) => {
              next.push({ value: item, path: [...c.path, idx] });
            });
          } else if (isPlainObject(val)) {
            for (const [k, v] of Object.entries(val)) {
              next.push({ value: v, path: [...c.path, k] });
            }
          }
          break;
        }
        case 'union': {
          for (const item of token.items) {
            if (typeof item === 'number' && Array.isArray(val)) {
              const idx = item < 0 ? val.length + item : item;
              if (idx >= 0 && idx < val.length) {
                next.push({ value: val[idx], path: [...c.path, idx] });
              }
            } else if (typeof item === 'string' && isPlainObject(val) && item in val) {
              next.push({ value: val[item], path: [...c.path, item] });
            }
          }
          break;
        }
        case 'filter': {
          if (Array.isArray(val)) {
            val.forEach((item, idx) => {
              if (evaluateFilter(item, token.expr)) {
                next.push({ value: item, path: [...c.path, idx] });
              }
            });
          } else if (isPlainObject(val)) {
            for (const [k, v] of Object.entries(val)) {
              if (evaluateFilter(v, token.expr)) {
                next.push({ value: v, path: [...c.path, k] });
              }
            }
          }
          break;
        }
      }
    }
    candidates = next;
  }

  return candidates.map((c) => {
    const isScalar = c.value === null || typeof c.value !== 'object';
    const nodePath = isScalar && c.path.length > 0 ? c.path.slice(0, -1) : c.path;
    return {
      value: c.value,
      path: c.path,
      pathString: formatJsonPath(c.path),
      nodeId: encodeNodeId(nodePath),
    };
  });
}
