import yaml from 'js-yaml';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import Papa from 'papaparse';
import * as TOML from 'smol-toml';
import type { DataFormat, ParseErrorInfo, ParseResult } from '../types/data';
import { isPlainObject } from './pathUtils';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseAttributeValue: true,
  parseTagValue: true,
  trimValues: true,
});

const xmlBuilder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  format: true,
  indentBy: '  ',
});

function extractLineColFromJsonError(message: string, text: string): ParseErrorInfo {
  const posMatch = message.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    const slice = text.slice(0, pos);
    const lines = slice.split('\n');
    return {
      message,
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return {
      message,
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }
  return { message };
}

export function parseData(text: string, format: DataFormat): ParseResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, error: { message: 'Input is empty' } };
  }

  try {
    switch (format) {
      case 'json': {
        const data = JSON.parse(text);
        return { ok: true, data };
      }
      case 'jsonl': {
        const lines = text
          .split(/\r?\n/)
          .map((line, idx) => ({ line: line.trim(), lineNo: idx + 1 }))
          .filter((item) => item.line.length > 0);
        const items: unknown[] = [];
        for (const item of lines) {
          try {
            items.push(JSON.parse(item.line));
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return {
              ok: false,
              error: {
                message: `Line ${item.lineNo}: ${msg}`,
                line: item.lineNo,
                column: 1,
              },
            };
          }
        }
        return { ok: true, data: items };
      }
      case 'yaml': {
        const data = yaml.load(text);
        if (data === undefined) {
          return { ok: false, error: { message: 'Empty YAML document' } };
        }
        return { ok: true, data };
      }
      case 'xml': {
        const wrapped = xmlParser.parse(text);
        if (!wrapped || (isPlainObject(wrapped) && Object.keys(wrapped).length === 0)) {
          return { ok: false, error: { message: 'Invalid or empty XML document' } };
        }
        return { ok: true, data: wrapped };
      }
      case 'csv': {
        const parsed = Papa.parse<Record<string, unknown>>(text, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
        });
        if (parsed.errors && parsed.errors.length > 0 && parsed.data.length === 0) {
          const first = parsed.errors[0];
          return {
            ok: false,
            error: {
              message: first.message,
              line: typeof first.row === 'number' ? first.row + 1 : undefined,
            },
          };
        }
        return { ok: true, data: parsed.data };
      }
      case 'toml': {
        const data = TOML.parse(text);
        return { ok: true, data };
      }
    }
  } catch (err) {
    if (format === 'json' && err instanceof Error) {
      return { ok: false, error: extractLineColFromJsonError(err.message, text) };
    }
    const yamlErr = err as { mark?: { line?: number; column?: number }; message?: string; line?: number; column?: number };
    const line =
      typeof yamlErr.mark?.line === 'number'
        ? yamlErr.mark.line + 1
        : typeof yamlErr.line === 'number'
          ? yamlErr.line
          : undefined;
    const column =
      typeof yamlErr.mark?.column === 'number'
        ? yamlErr.mark.column + 1
        : typeof yamlErr.column === 'number'
          ? yamlErr.column
          : undefined;
    return {
      ok: false,
      error: {
        message: yamlErr.message || String(err),
        line,
        column,
      },
    };
  }
}

function flattenForCsvRow(
  value: unknown,
  prefix = '',
  out: Record<string, string | number | boolean | null> = {},
): Record<string, string | number | boolean | null> {
  if (value === null || typeof value !== 'object') {
    out[prefix || 'value'] = (value as string | number | boolean | null) ?? null;
    return out;
  }
  if (Array.isArray(value)) {
    out[prefix || 'items'] = JSON.stringify(value);
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      flattenForCsvRow(v, nextKey, out);
    } else if (Array.isArray(v)) {
      out[nextKey] = JSON.stringify(v);
    } else {
      out[nextKey] = (v as string | number | boolean | null) ?? null;
    }
  }
  return out;
}

function sanitizeTomlValue(value: unknown): unknown {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value.map((v) => sanitizeTomlValue(v));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined && v !== null) {
        out[k] = sanitizeTomlValue(v);
      }
    }
    return out;
  }
  return value;
}

export function stringifyData(
  data: unknown,
  format: DataFormat,
  options?: { pretty?: boolean },
): string {
  const pretty = options?.pretty ?? true;

  switch (format) {
    case 'json':
      return JSON.stringify(data, null, pretty ? 2 : 0);
    case 'jsonl': {
      const items = Array.isArray(data) ? data : [data];
      return items.map((item) => JSON.stringify(item)).join('\n');
    }
    case 'yaml':
      return yaml.dump(data, {
        indent: 2,
        lineWidth: 100,
        noRefs: true,
        flowLevel: pretty ? -1 : 0,
      });
    case 'xml': {
      const payload = isPlainObject(data) ? data : { root: data };
      const built = xmlBuilder.build(payload);
      return pretty ? built : built.replace(/>\s+</g, '><').trim();
    }
    case 'csv': {
      if (Array.isArray(data)) {
        if (data.length === 0) return '';
        const rows = data.map((row) => flattenForCsvRow(row));
        return Papa.unparse(rows);
      }
      if (isPlainObject(data)) {
        const rows = Object.entries(data).map(([key, value]) => ({
          key,
          value:
            typeof value === 'object' && value !== null
              ? JSON.stringify(value)
              : (value ?? ''),
        }));
        return Papa.unparse(rows);
      }
      return Papa.unparse([{ value: data }]);
    }
    case 'toml': {
      const rootObj = isPlainObject(data) ? data : { data };
      const sanitized = sanitizeTomlValue(rootObj) as Record<string, unknown>;
      return TOML.stringify(sanitized);
    }
  }
}

export function detectFormat(text: string, filename?: string): DataFormat {
  if (filename) {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.json')) return 'json';
    if (lower.endsWith('.jsonl') || lower.endsWith('.ndjson')) return 'jsonl';
    if (lower.endsWith('.yaml') || lower.endsWith('.yml')) return 'yaml';
    if (lower.endsWith('.xml') || lower.endsWith('.svg')) return 'xml';
    if (lower.endsWith('.csv') || lower.endsWith('.tsv')) return 'csv';
    if (lower.endsWith('.toml')) return 'toml';
  }

  const trimmed = text.trim();
  if (!trimmed) return 'json';
  if (trimmed.startsWith('<')) return 'xml';
  if (/^\[[^\]]+\]\s*$/m.test(trimmed) && /^[A-Za-z0-9_.-]+\s*=\s*.+$/m.test(trimmed)) {
    return 'toml';
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const nonEmptyLines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (nonEmptyLines.length > 1 && nonEmptyLines.every((l) => l.startsWith('{') && l.endsWith('}'))) {
      try {
        JSON.parse(trimmed);
        return 'json';
      } catch {
        return 'jsonl';
      }
    }
    return 'json';
  }
  if (/^[A-Za-z0-9_.-]+\s*:\s*/m.test(trimmed) || /^-\s+/m.test(trimmed)) {
    return 'yaml';
  }
  if (trimmed.includes(',') && trimmed.includes('\n')) {
    return 'csv';
  }
  return 'json';
}

export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (isPlainObject(value)) {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortKeysDeep(value[key]);
    }
    return sorted;
  }
  return value;
}

export const FORMAT_META: Record<
  DataFormat,
  { label: string; ext: string; mime: string }
> = {
  json: { label: 'JSON', ext: 'json', mime: 'application/json' },
  yaml: { label: 'YAML', ext: 'yaml', mime: 'application/yaml' },
  xml: { label: 'XML', ext: 'xml', mime: 'application/xml' },
  csv: { label: 'CSV', ext: 'csv', mime: 'text/csv' },
  toml: { label: 'TOML', ext: 'toml', mime: 'application/toml' },
  jsonl: { label: 'JSONL', ext: 'jsonl', mime: 'application/x-ndjson' },
};
