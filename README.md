# VisVis — Visual Data Diagram Studio

**VisVis** is a 100% client-side, zero-backend, unlimited open-source web studio for visualizing, editing, querying, and converting structured data into interactive diagrams.

> Live demo: **https://12sorry.github.io/visvis/**

## Key Capabilities

- **Multi-Format Parsing & Conversion**: Native support for **JSON**, **YAML**, **XML**, **CSV**, **TOML**, and **JSONL (NDJSON)** with automatic format detection, syntax validation, line/column error navigation, formatting, minification, and recursive key sorting.
- **Interactive Graph Canvas**:
  - Automatic hierarchical layout (`@dagrejs/dagre` + `@xyflow/react`) with 4 orientations (`LR`, `TB`, `RL`, `BT`).
  - Collapse/expand individual branches with descendant counters (`+N`), plus automatic folding for large datasets.
  - Smooth pan, zoom, Fit View, Center Root, MiniMap, and dot grid toggles.
  - Subtree focus (drill-down into any nested object/array as a temporary root) and clickable breadcrumb trail.
- **Two-Way Live Editing**:
  - Edit keys and primitive values directly on canvas nodes (double-click), in the **Node Inspector** panel, in **Tree View**, **Table View**, or the **CodeMirror 6** code editor — all views stay synchronized in real time with Undo/Redo history.
- **Multiple Views**:
  - **Graph** (node-link diagram)
  - **Tree** (collapsible hierarchy with live search & inline editing)
  - **Table** (sortable, filterable grid for arrays of objects and key-value structures, with one-click CSV export)
- **Search & Developer Tools**:
  - Instant search across keys and values (`Ctrl/Cmd+F`) with `i/N` navigation.
  - Client-side **JSONPath** query engine (`$..*`, wildcards, slices, recursive descent, filter predicates like `[?(@.healthy == true)]`).
  - Client-side **Code & Schema Generator**: TypeScript interfaces, JSON Schema (Draft 2020-12), Go structs, Rust `serde` structs, and Python `@dataclass`.
- **Import & Export**:
  - Drag-and-drop file upload, client-side URL fetch (CORS-enabled endpoints), and 5 built-in sample presets.
  - Pure vector **SVG** export (no DOM tainting), high-DPI **PNG (2x)** and **JPEG** export with theme/light/dark/transparent background options, format conversion export, and serverless URL-hash sharing (`#v1z=...`).
- **Privacy & Localization**:
  - 100% browser-side execution — no backend, no paid APIs, no usage limits.
  - Light & Dark themes, plus instant **RU / EN** UI switching.

## Tech Stack

- **UI & Build**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Diagram & Layout**: `@xyflow/react`, `@dagrejs/dagre`
- **Code Editor**: CodeMirror 6 (`@codemirror/view`, `lang-json`, `lang-yaml`, `lang-xml`)
- **Parsers**: `js-yaml`, `fast-xml-parser`, `papaparse`, `smol-toml`
- **Testing**: Vitest

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Run development server (http://localhost:5173)
npm run dev

# 3. Run typecheck and unit tests
npx tsc --noEmit && npm test

# 4. Build production static bundle (dist/)
npm run build

# 5. Preview production build locally
npm run preview
```

## Deployment (GitHub Pages)

The repository includes `.github/workflows/deploy.yml`, which automatically builds and deploys `dist/` to GitHub Pages on every push to `main`.
