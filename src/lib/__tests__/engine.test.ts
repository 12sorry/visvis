import { describe, expect, it } from 'vitest';
import {
  detectFormat,
  parseData,
  sortKeysDeep,
  stringifyData,
} from '../formats';
import {
  addEntryAtPath,
  deleteAtPath,
  encodeNodeId,
  formatJsonPath,
  formatJsonPointer,
  getAtPath,
  parsePrimitiveInput,
  renameKeyAtPath,
  setValueAtPath,
} from '../pathUtils';
import { buildGraph, computeAutoCollapsedIds } from '../graphBuilder';
import { evaluateJsonPath } from '../jsonpath';
import { generateCode } from '../codegen';
import { generateDiagramSvg } from '../exportDiagram';
import { SAMPLES } from '../samples';

describe('formats parser & serializer', () => {
  it('parses and serializes all 5 sample datasets cleanly', () => {
    for (const sample of SAMPLES) {
      const parsed = parseData(sample.content, sample.format);
      expect(parsed.ok).toBe(true);
      expect(parsed.data).toBeDefined();

      const roundTripped = stringifyData(parsed.data, sample.format);
      expect(roundTripped.length).toBeGreaterThan(0);
      const reparsed = parseData(roundTripped, sample.format);
      expect(reparsed.ok).toBe(true);
    }
  });

  it('parses and serializes JSONL (NDJSON)', () => {
    const jsonl = '{"id":1,"name":"alpha"}\n{"id":2,"name":"beta"}';
    const parsed = parseData(jsonl, 'jsonl');
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toEqual([
      { id: 1, name: 'alpha' },
      { id: 2, name: 'beta' },
    ]);
    const out = stringifyData(parsed.data, 'jsonl');
    expect(out.split('\n')).toHaveLength(2);
  });

  it('reports line/column on invalid JSON and JSONL', () => {
    const badJson = '{\n  "a": 1,\n  "b": \n}';
    const res = parseData(badJson, 'json');
    expect(res.ok).toBe(false);
    expect(res.error?.message).toBeTruthy();

    const badJsonl = '{"a":1}\n{bad}';
    const res2 = parseData(badJsonl, 'jsonl');
    expect(res2.ok).toBe(false);
    expect(res2.error?.line).toBe(2);
  });

  it('detects format from filename and content', () => {
    expect(detectFormat('', 'data.yaml')).toBe('yaml');
    expect(detectFormat('', 'items.csv')).toBe('csv');
    expect(detectFormat('<root><a/></root>')).toBe('xml');
    expect(detectFormat('{"a":1}\n{"a":2}')).toBe('jsonl');
    expect(detectFormat('[server]\nport = 8080')).toBe('toml');
  });

  it('sorts object keys recursively', () => {
    const sorted = sortKeysDeep({ z: 1, a: { d: 2, b: 3 } });
    expect(Object.keys(sorted as Record<string, unknown>)).toEqual(['a', 'z']);
    expect(
      Object.keys((sorted as { a: Record<string, unknown> }).a),
    ).toEqual(['b', 'd']);
  });
});

describe('pathUtils immutable two-way mutations', () => {
  const sample = {
    app: 'VisVis',
    tags: ['graph', 'tree'],
    meta: { port: 3000, 'kebab-key': true },
  };

  it('formats JSONPath and JSON Pointer', () => {
    expect(formatJsonPath(['tags', 1])).toBe('$.tags[1]');
    expect(formatJsonPath(['meta', 'kebab-key'])).toBe("$.meta['kebab-key']");
    expect(formatJsonPointer(['meta', 'a/b~c'])).toBe('/meta/a~1b~0c');
  });

  it('performs set, rename, add, and delete immutably', () => {
    const updated = setValueAtPath(sample, ['meta', 'port'], 8080);
    expect(getAtPath(updated, ['meta', 'port'])).toBe(8080);
    expect(sample.meta.port).toBe(3000);

    const renamed = renameKeyAtPath(updated, ['meta'], 'port', 'listenPort');
    expect(getAtPath(renamed, ['meta', 'listenPort'])).toBe(8080);
    expect(getAtPath(renamed, ['meta', 'port'])).toBeUndefined();

    const addedObj = addEntryAtPath(renamed, ['meta'], 'tls', true);
    expect(getAtPath(addedObj, ['meta', 'tls'])).toBe(true);

    const addedArr = addEntryAtPath(addedObj, ['tags'], undefined, 'table');
    expect(getAtPath(addedArr, ['tags', 2])).toBe('table');

    const deleted = deleteAtPath(addedArr, ['tags', 0]);
    expect(getAtPath(deleted, ['tags'])).toEqual(['tree', 'table']);
  });

  it('parses primitive user input accurately', () => {
    expect(parsePrimitiveInput('42')).toBe(42);
    expect(parsePrimitiveInput('true')).toBe(true);
    expect(parsePrimitiveInput('null')).toBe(null);
    expect(parsePrimitiveInput('"42"')).toBe('42');
    expect(parsePrimitiveInput('hello')).toBe('hello');
  });
});

describe('graphBuilder & auto-layout', () => {
  const data = parseData(SAMPLES[0].content, 'json').data;

  it('builds laid-out nodes and edges for LR and TB directions', () => {
    const lr = buildGraph(data, {
      direction: 'LR',
      collapsedIds: new Set(),
    });
    expect(lr.nodes.length).toBeGreaterThan(5);
    expect(lr.edges.length).toBe(lr.nodes.length - 1);
    for (const n of lr.nodes) {
      expect(Number.isFinite(n.position.x)).toBe(true);
      expect(Number.isFinite(n.position.y)).toBe(true);
      expect(n.width).toBeGreaterThanOrEqual(220);
    }

    const tb = buildGraph(data, {
      direction: 'TB',
      collapsedIds: new Set(),
    });
    expect(tb.nodes.length).toBe(lr.nodes.length);
  });

  it('respects collapsed node ids and focusPath', () => {
    const servicesId = encodeNodeId(['services']);
    const collapsed = buildGraph(data, {
      direction: 'LR',
      collapsedIds: new Set([servicesId]),
    });
    const full = buildGraph(data, {
      direction: 'LR',
      collapsedIds: new Set(),
    });
    expect(collapsed.nodes.length).toBeLessThan(full.nodes.length);

    const focused = buildGraph(data, {
      direction: 'LR',
      collapsedIds: new Set(),
      focusPath: ['services', 0],
    });
    expect(focused.nodes[0].data.isFocusedRoot).toBe(true);
  });

  it('auto-collapses large structures when exceeding maxVisibleNodes', () => {
    const big = {
      items: Array.from({ length: 80 }, (_, idx) => ({
        id: idx,
        nested: { a: idx, b: { c: idx } },
      })),
    };
    const autoCollapsed = computeAutoCollapsedIds(big, 30);
    expect(autoCollapsed.size).toBeGreaterThan(0);
  });

  it('handles huge wide datasets (5000+ nodes) within render budget and under 250ms', () => {
    const huge: Record<string, unknown> = {
      meta: { name: 'stress-test' },
      groups: Object.fromEntries(
        Array.from({ length: 800 }, (_, i) => [`g_${i}`, { x: i, y: i * 2 }]),
      ),
      nodes: Object.fromEntries(
        Array.from({ length: 3500 }, (_, i) => [
          `n_${i}`,
          { id: i, stats: { hp: i }, links: [i + 1] },
        ]),
      ),
    };
    const t0 = performance.now();
    const autoCollapsed = computeAutoCollapsedIds(huge, 120);
    const graph = buildGraph(huge, {
      direction: 'LR',
      collapsedIds: autoCollapsed,
    });
    const elapsed = performance.now() - t0;

    expect(autoCollapsed.has(encodeNodeId(['groups']))).toBe(true);
    expect(autoCollapsed.has(encodeNodeId(['nodes']))).toBe(true);
    expect(graph.nodes.length).toBeLessThanOrEqual(220);
    expect(elapsed).toBeLessThan(250);

    // Even if user expands `nodes` (3500 children), buildGraph caps rendered nodes safely
    const expanded = buildGraph(huge, {
      direction: 'LR',
      collapsedIds: new Set([encodeNodeId(['groups'])]),
    });
    expect(expanded.nodes.length).toBeLessThanOrEqual(220);
    const nodesCard = expanded.nodes.find((n) => n.id === encodeNodeId(['nodes']));
    expect((nodesCard?.data.truncatedChildrenCount ?? 0)).toBeGreaterThan(3000);
  });
});

describe('JSONPath engine', () => {
  const data = parseData(SAMPLES[0].content, 'json').data;

  it('evaluates dot, bracket, wildcard, recursive descent, and filters', () => {
    const allNames = evaluateJsonPath(data, '$.services[*].name');
    expect(allNames.map((m) => m.value)).toEqual([
      'auth-core',
      'diagram-engine',
      'billing-sync',
    ]);

    const unhealthy = evaluateJsonPath(
      data,
      '$.services[?(@.healthy == false)].name',
    );
    expect(unhealthy.map((m) => m.value)).toEqual(['billing-sync']);

    const recursive = evaluateJsonPath(data, '$..onCall');
    expect(recursive).toHaveLength(3);

    const sliced = evaluateJsonPath(data, '$.services[0:2].replicas');
    expect(sliced.map((m) => m.value)).toEqual([4, 6]);
  });
});

describe('codegen & pure vector SVG export', () => {
  const data = {
    service: 'visvis <core>',
    port: 8080,
    tags: ['a & b'],
  };

  it('generates TypeScript, JSON Schema, Go, Rust, and Python', () => {
    expect(generateCode(data, 'typescript', 'Service')).toContain('export interface Service');
    expect(generateCode(data, 'jsonschema', 'Service')).toContain('"$schema"');
    expect(generateCode(data, 'go', 'Service')).toContain('type Service struct');
    expect(generateCode(data, 'rust', 'Service')).toContain('pub struct Service');
    expect(generateCode(data, 'python', 'Service')).toContain('@dataclass');
  });

  it('generates valid XML-escaped vector SVG from graph nodes', () => {
    const graph = buildGraph(data, {
      direction: 'LR',
      collapsedIds: new Set(),
    });
    const { svg, width, height } = generateDiagramSvg(graph.nodes, graph.edges, {
      theme: 'dark',
      bgOption: 'theme',
      direction: 'LR',
    });
    expect(width).toBeGreaterThan(100);
    expect(height).toBeGreaterThan(100);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain('visvis &lt;core&gt;');
    expect(svg.endsWith('</svg>')).toBe(true);
  });
});
