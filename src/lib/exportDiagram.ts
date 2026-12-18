import type {
  LaidOutEdge,
  LaidOutNode,
  LayoutDirection,
  ThemeMode,
} from '../types/data';

export type ExportBgOption = 'theme' | 'light' | 'dark' | 'transparent';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(text: string, maxChars: number): string {
  const oneLine = text.replace(/\s+/g, ' ');
  if (oneLine.length <= maxChars) return oneLine;
  return `${oneLine.slice(0, Math.max(1, maxChars - 1))}…`;
}

function getEdgeAnchors(
  source: LaidOutNode,
  target: LaidOutNode,
  direction: LayoutDirection,
): { sx: number; sy: number; tx: number; ty: number; path: string } {
  let sx = source.position.x + source.width;
  let sy = source.position.y + source.height / 2;
  let tx = target.position.x;
  let ty = target.position.y + target.height / 2;

  if (direction === 'RL') {
    sx = source.position.x;
    tx = target.position.x + target.width;
  } else if (direction === 'TB') {
    sx = source.position.x + source.width / 2;
    sy = source.position.y + source.height;
    tx = target.position.x + target.width / 2;
    ty = target.position.y;
  } else if (direction === 'BT') {
    sx = source.position.x + source.width / 2;
    sy = source.position.y;
    tx = target.position.x + target.width / 2;
    ty = target.position.y + target.height;
  }

  if (direction === 'LR' || direction === 'RL') {
    const cx = (sx + tx) / 2;
    return {
      sx,
      sy,
      tx,
      ty,
      path: `M ${sx} ${sy} C ${cx} ${sy}, ${cx} ${ty}, ${tx} ${ty}`,
    };
  } else {
    const cy = (sy + ty) / 2;
    return {
      sx,
      sy,
      tx,
      ty,
      path: `M ${sx} ${sy} C ${sx} ${cy}, ${tx} ${cy}, ${tx} ${ty}`,
    };
  }
}

export function generateDiagramSvg(
  nodes: LaidOutNode[],
  edges: LaidOutEdge[],
  options: {
    theme: ThemeMode;
    bgOption?: ExportBgOption;
    direction?: LayoutDirection;
    padding?: number;
  },
): { svg: string; width: number; height: number } {
  const padding = options.padding ?? 36;
  const direction = options.direction ?? 'LR';
  const bgChoice = options.bgOption ?? 'theme';
  const isDarkPalette =
    bgChoice === 'dark' || (bgChoice === 'theme' && options.theme === 'dark');

  if (nodes.length === 0) {
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120" viewBox="0 0 320 120"><rect width="320" height="120" fill="${isDarkPalette ? '#0b0e14' : '#f6f7f9'}"/><text x="160" y="64" text-anchor="middle" font-family="Inter, sans-serif" font-size="14" fill="${isDarkPalette ? '#94a3b8' : '#475569'}">Empty diagram</text></svg>`,
      width: 320,
      height: 120,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + n.width);
    maxY = Math.max(maxY, n.position.y + n.height);
  }

  const width = Math.max(100, Math.round(maxX - minX + padding * 2));
  const height = Math.max(100, Math.round(maxY - minY + padding * 2));
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;

  const palette = isDarkPalette
    ? {
        bg: '#0b0e14',
        cardBg: '#111622',
        cardHeader: '#171d2c',
        border: '#263147',
        edge: '#475569',
        textPrimary: '#f1f5f9',
        textSecondary: '#94a3b8',
        key: '#38bdf8',
        string: '#34d399',
        number: '#fbbf24',
        boolean: '#c084fc',
        nullVal: '#94a3b8',
        objectBadge: '#14b8a6',
        arrayBadge: '#fb923c',
      }
    : {
        bg: '#f6f7f9',
        cardBg: '#ffffff',
        cardHeader: '#f1f5f9',
        border: '#cbd5e1',
        edge: '#94a3b8',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        key: '#0284c7',
        string: '#047857',
        number: '#d97706',
        boolean: '#7c3aed',
        nullVal: '#64748b',
        objectBadge: '#0d9488',
        arrayBadge: '#ea580c',
      };

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  );

  if (bgChoice !== 'transparent') {
    parts.push(`<rect width="${width}" height="${height}" fill="${palette.bg}" />`);
  }

  parts.push(`<g transform="translate(${offsetX}, ${offsetY})">`);

  // Edges
  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (!src || !tgt) continue;
    const { path } = getEdgeAnchors(src, tgt, direction);
    parts.push(
      `<path d="${path}" fill="none" stroke="${palette.edge}" stroke-width="1.6" stroke-linecap="round" />`,
    );
  }

  // Nodes
  for (const node of nodes) {
    const { x, y } = node.position;
    const { width: w, height: h, data } = node;
    const maxChars = Math.max(12, Math.floor((w - 28) / 7));

    parts.push(`<g transform="translate(${x}, ${y})">`);
    parts.push(
      `<rect width="${w}" height="${h}" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2" />`,
    );
    parts.push(
      `<path d="M 0 10 Q 0 0 10 0 L ${w - 10} 0 Q ${w} 0 ${w} 10 L ${w} 36 L 0 36 Z" fill="${palette.cardHeader}" />`,
    );
    parts.push(`<line x1="0" y1="36" x2="${w}" y2="36" stroke="${palette.border}" stroke-width="1" />`);

    const badgeColor =
      data.kind === 'array' ? palette.arrayBadge : palette.objectBadge;
    parts.push(`<circle cx="15" cy="18" r="4" fill="${badgeColor}" />`);
    parts.push(
      `<text x="26" y="22" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="${palette.textPrimary}">${escapeXml(truncateText(data.label, maxChars))}</text>`,
    );

    if (data.rows.length > 0) {
      data.rows.forEach((row, idx) => {
        const ry = 54 + idx * 25;
        const valColor =
          row.type === 'number'
            ? palette.number
            : row.type === 'boolean'
              ? palette.boolean
              : row.type === 'null'
                ? palette.nullVal
                : palette.string;

        const keyText = truncateText(row.key, Math.floor(maxChars * 0.45));
        const valText = truncateText(row.displayValue, Math.floor(maxChars * 0.52));

        parts.push(
          `<text x="12" y="${ry}" font-family="JetBrains Mono, monospace" font-size="11.5" fill="${palette.key}">${escapeXml(keyText)}:</text>`,
        );
        parts.push(
          `<text x="${w - 12}" y="${ry}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="11.5" fill="${valColor}">${escapeXml(valText)}</text>`,
        );
      });
    } else if (data.rawPrimitive !== undefined) {
      parts.push(
        `<text x="12" y="54" font-family="JetBrains Mono, monospace" font-size="11.5" fill="${palette.string}">${escapeXml(truncateText(data.rawPrimitive, maxChars))}</text>`,
      );
    } else {
      const summary =
        data.kind === 'array'
          ? `[${data.childCount}]`
          : `{${data.childCount}}`;
      parts.push(
        `<text x="12" y="54" font-family="JetBrains Mono, monospace" font-size="11.5" fill="${palette.textSecondary}">${escapeXml(summary)}</text>`,
      );
    }

    parts.push('</g>');
  }

  parts.push('</g></svg>');
  return { svg: parts.join(''), width, height };
}

export function downloadTextFile(
  content: string,
  filename: string,
  mime = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportSvgAsRaster(
  svg: string,
  width: number,
  height: number,
  format: 'png' | 'jpeg',
  filename: string,
  scale = 2,
  bgFillForJpeg = '#ffffff',
): Promise<void> {
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load SVG into Image'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (format === 'jpeg') {
      ctx.fillStyle = bgFillForJpeg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to rasterize diagram'))),
        mime,
        0.95,
      );
    });

    const outUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = outUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(outUrl), 1000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
