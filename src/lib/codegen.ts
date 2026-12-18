import type { CodegenTarget } from '../types/data';
import { isPlainObject } from './pathUtils';

function toPascalCase(name: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase())
    .replace(/[^A-Za-z0-9]/g, '');
  if (!cleaned) return 'Item';
  const head = /^[0-9]/.test(cleaned) ? `N${cleaned}` : cleaned;
  return head.charAt(0).toUpperCase() + head.slice(1);
}

function toSnakeCase(name: string): string {
  return (
    name
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'field'
  );
}

function safeTsKey(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

export function generateCode(
  data: unknown,
  target: CodegenTarget,
  rootName = 'RootData',
): string {
  const cleanRoot = toPascalCase(rootName || 'RootData');

  switch (target) {
    case 'typescript':
      return generateTypeScript(data, cleanRoot);
    case 'jsonschema':
      return JSON.stringify(
        {
          $schema: 'https://json-schema.org/draft/2020-12/schema',
          title: cleanRoot,
          ...buildJsonSchema(data),
        },
        null,
        2,
      );
    case 'go':
      return generateGo(data, cleanRoot);
    case 'rust':
      return generateRust(data, cleanRoot);
    case 'python':
      return generatePython(data, cleanRoot);
  }
}

function generateTypeScript(data: unknown, rootName: string): string {
  const declarations: string[] = [];
  const usedNames = new Set<string>();

  function uniqueName(hint: string): string {
    const base = toPascalCase(hint);
    let candidate = base;
    let i = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base}${i++}`;
    }
    usedNames.add(candidate);
    return candidate;
  }

  function inferType(val: unknown, nameHint: string): string {
    if (val === null) return 'null';
    if (typeof val === 'string') return 'string';
    if (typeof val === 'number') return 'number';
    if (typeof val === 'boolean') return 'boolean';
    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      const elemTypes = Array.from(
        new Set(val.map((item) => inferType(item, `${nameHint}Item`))),
      );
      if (elemTypes.length === 1) return `${elemTypes[0]}[]`;
      return `Array<${elemTypes.join(' | ')}>`;
    }
    if (isPlainObject(val)) {
      const ifaceName = uniqueName(nameHint);
      const entries = Object.entries(val);
      const lines = entries.map(([k, v]) => {
        const optional = v === null || v === undefined ? '?' : '';
        const fieldType = inferType(v, k);
        return `  ${safeTsKey(k)}${optional}: ${fieldType};`;
      });
      declarations.push(`export interface ${ifaceName} {\n${lines.join('\n')}\n}`);
      return ifaceName;
    }
    return 'unknown';
  }

  const rootType = inferType(data, rootName);
  if (!isPlainObject(data)) {
    declarations.push(`export type ${rootName} = ${rootType};`);
  }
  return declarations.reverse().join('\n\n');
}

function buildJsonSchema(data: unknown): Record<string, unknown> {
  if (data === null) return { type: 'null' };
  if (typeof data === 'string') return { type: 'string' };
  if (typeof data === 'number') {
    return { type: Number.isInteger(data) ? 'integer' : 'number' };
  }
  if (typeof data === 'boolean') return { type: 'boolean' };
  if (Array.isArray(data)) {
    if (data.length === 0) return { type: 'array', items: {} };
    return { type: 'array', items: buildJsonSchema(data[0]) };
  }
  if (isPlainObject(data)) {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [k, v] of Object.entries(data)) {
      properties[k] = buildJsonSchema(v);
      if (v !== null && v !== undefined) required.push(k);
    }
    return {
      type: 'object',
      properties,
      ...(required.length > 0 ? { required } : {}),
    };
  }
  return {};
}

function generateGo(data: unknown, rootName: string): string {
  const structs: string[] = [];
  const usedNames = new Set<string>();

  function uniqueName(hint: string): string {
    const base = toPascalCase(hint);
    let candidate = base;
    let i = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base}${i++}`;
    }
    usedNames.add(candidate);
    return candidate;
  }

  function inferGoType(val: unknown, nameHint: string): string {
    if (val === null) return 'any';
    if (typeof val === 'string') return 'string';
    if (typeof val === 'boolean') return 'bool';
    if (typeof val === 'number') return Number.isInteger(val) ? 'int64' : 'float64';
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]any';
      return `[]${inferGoType(val[0], `${nameHint}Item`)}`;
    }
    if (isPlainObject(val)) {
      const structName = uniqueName(nameHint);
      const lines = Object.entries(val).map(([k, v]) => {
        const goField = toPascalCase(k);
        const goType = inferGoType(v, k);
        return `\t${goField} ${goType} \`json:"${k}"\``;
      });
      structs.push(`type ${structName} struct {\n${lines.join('\n')}\n}`);
      return structName;
    }
    return 'any';
  }

  const rootType = inferGoType(data, rootName);
  if (!isPlainObject(data)) {
    structs.push(`type ${rootName} = ${rootType}`);
  }
  return structs.reverse().join('\n\n');
}

function generateRust(data: unknown, rootName: string): string {
  const structs: string[] = [
    'use serde::{Deserialize, Serialize};',
  ];
  const body: string[] = [];
  const usedNames = new Set<string>();

  function uniqueName(hint: string): string {
    const base = toPascalCase(hint);
    let candidate = base;
    let i = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base}${i++}`;
    }
    usedNames.add(candidate);
    return candidate;
  }

  function inferRustType(val: unknown, nameHint: string): string {
    if (val === null) return 'Option<serde_json::Value>';
    if (typeof val === 'string') return 'String';
    if (typeof val === 'boolean') return 'bool';
    if (typeof val === 'number') return Number.isInteger(val) ? 'i64' : 'f64';
    if (Array.isArray(val)) {
      if (val.length === 0) return 'Vec<serde_json::Value>';
      return `Vec<${inferRustType(val[0], `${nameHint}Item`)}>`;
    }
    if (isPlainObject(val)) {
      const structName = uniqueName(nameHint);
      const lines = Object.entries(val).map(([k, v]) => {
        const rustField = toSnakeCase(k);
        const renameAttr = rustField !== k ? `    #[serde(rename = "${k}")]\n` : '';
        const rustType = inferRustType(v, k);
        return `${renameAttr}    pub ${rustField}: ${rustType},`;
      });
      body.push(
        `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${structName} {\n${lines.join('\n')}\n}`,
      );
      return structName;
    }
    return 'serde_json::Value';
  }

  const rootType = inferRustType(data, rootName);
  if (!isPlainObject(data)) {
    body.push(`pub type ${rootName} = ${rootType};`);
  }
  return [...structs, ...body.reverse()].join('\n\n');
}

function generatePython(data: unknown, rootName: string): string {
  const header = 'from dataclasses import dataclass\nfrom typing import Any, Optional';
  const classes: string[] = [];
  const usedNames = new Set<string>();

  function uniqueName(hint: string): string {
    const base = toPascalCase(hint);
    let candidate = base;
    let i = 2;
    while (usedNames.has(candidate)) {
      candidate = `${base}${i++}`;
    }
    usedNames.add(candidate);
    return candidate;
  }

  function inferPyType(val: unknown, nameHint: string): string {
    if (val === null) return 'Optional[Any]';
    if (typeof val === 'string') return 'str';
    if (typeof val === 'boolean') return 'bool';
    if (typeof val === 'number') return Number.isInteger(val) ? 'int' : 'float';
    if (Array.isArray(val)) {
      if (val.length === 0) return 'list[Any]';
      return `list[${inferPyType(val[0], `${nameHint}Item`)}]`;
    }
    if (isPlainObject(val)) {
      const clsName = uniqueName(nameHint);
      const entries = Object.entries(val);
      const lines =
        entries.length === 0
          ? ['    pass']
          : entries.map(([k, v]) => `    ${toSnakeCase(k)}: ${inferPyType(v, k)}`);
      classes.push(`@dataclass\nclass ${clsName}:\n${lines.join('\n')}`);
      return clsName;
    }
    return 'Any';
  }

  const rootType = inferPyType(data, rootName);
  if (!isPlainObject(data)) {
    classes.push(`${rootName} = ${rootType}`);
  }
  return [header, ...classes.reverse()].join('\n\n');
}
