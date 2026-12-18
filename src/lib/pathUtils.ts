import type { PathSegment, PrimitiveType } from '../types/data';

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function encodeNodeId(path: PathSegment[]): string {
  if (path.length === 0) return 'root';
  return (
    'root/' +
    path
      .map((seg) =>
        typeof seg === 'number' ? `i:${seg}` : `k:${encodeURIComponent(String(seg))}`,
      )
      .join('/')
  );
}

export function formatJsonPath(path: PathSegment[]): string {
  let out = '$';
  for (const seg of path) {
    if (typeof seg === 'number') {
      out += `[${seg}]`;
    } else if (IDENTIFIER_RE.test(seg)) {
      out += `.${seg}`;
    } else {
      const escaped = seg.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      out += `['${escaped}']`;
    }
  }
  return out;
}

export function formatJsonPointer(path: PathSegment[]): string {
  if (path.length === 0) return '';
  return (
    '/' +
    path
      .map((seg) => String(seg).replace(/~/g, '~0').replace(/\//g, '~1'))
      .join('/')
  );
}

export function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function isPrimitive(val: unknown): val is string | number | boolean | null {
  return (
    val === null ||
    typeof val === 'string' ||
    typeof val === 'number' ||
    typeof val === 'boolean'
  );
}

export function getPrimitiveType(val: unknown): PrimitiveType {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'number') return 'number';
  if (typeof val === 'boolean') return 'boolean';
  return 'string';
}

export function parsePrimitiveInput(raw: string): string | number | boolean | null {
  const trimmed = raw.trim();
  if (trimmed === 'null') return null;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed !== '' && /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  return raw;
}

export function getAtPath(data: unknown, path: PathSegment[]): unknown {
  let current: unknown = data;
  for (const seg of path) {
    if (Array.isArray(current) && typeof seg === 'number') {
      current = current[seg];
    } else if (isPlainObject(current) && typeof seg === 'string') {
      current = current[seg];
    } else {
      return undefined;
    }
  }
  return current;
}

export function setValueAtPath(
  data: unknown,
  path: PathSegment[],
  newValue: unknown,
): unknown {
  if (path.length === 0) return newValue;
  const [head, ...rest] = path;

  if (Array.isArray(data) && typeof head === 'number') {
    const next = [...data];
    if (rest.length === 0) {
      next[head] = newValue;
    } else {
      next[head] = setValueAtPath(next[head], rest, newValue);
    }
    return next;
  }

  if (isPlainObject(data) && typeof head === 'string') {
    const next: Record<string, unknown> = { ...data };
    if (rest.length === 0) {
      next[head] = newValue;
    } else {
      next[head] = setValueAtPath(next[head], rest, newValue);
    }
    return next;
  }

  return data;
}

export function renameKeyAtPath(
  data: unknown,
  parentPath: PathSegment[],
  oldKey: string,
  newKey: string,
): unknown {
  if (!newKey || oldKey === newKey) return data;
  const parent = getAtPath(data, parentPath);
  if (!isPlainObject(parent) || !(oldKey in parent)) return data;

  const rebuilt: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parent)) {
    if (k === oldKey) {
      rebuilt[newKey] = v;
    } else if (k !== newKey) {
      rebuilt[k] = v;
    }
  }
  return setValueAtPath(data, parentPath, rebuilt);
}

export function addEntryAtPath(
  data: unknown,
  parentPath: PathSegment[],
  keyOrUndefined: string | undefined,
  value: unknown,
): unknown {
  const parent = getAtPath(data, parentPath);
  if (Array.isArray(parent)) {
    return setValueAtPath(data, parentPath, [...parent, value]);
  }
  if (isPlainObject(parent)) {
    const candidateKey = (keyOrUndefined ?? '').trim() || `field_${Object.keys(parent).length + 1}`;
    let finalKey = candidateKey;
    let suffix = 1;
    while (finalKey in parent) {
      finalKey = `${candidateKey}_${suffix++}`;
    }
    return setValueAtPath(data, parentPath, {
      ...parent,
      [finalKey]: value,
    });
  }
  return data;
}

export function deleteAtPath(data: unknown, path: PathSegment[]): unknown {
  if (path.length === 0) return data;
  const parentPath = path.slice(0, -1);
  const last = path[path.length - 1];
  const parent = getAtPath(data, parentPath);

  if (Array.isArray(parent) && typeof last === 'number') {
    const next = parent.filter((_, idx) => idx !== last);
    return setValueAtPath(data, parentPath, next);
  }
  if (isPlainObject(parent) && typeof last === 'string') {
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parent)) {
      if (k !== last) next[k] = v;
    }
    return setValueAtPath(data, parentPath, next);
  }
  return data;
}
