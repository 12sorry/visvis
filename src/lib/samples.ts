import type { DataFormat } from '../types/data';

export interface SampleDataset {
  id: 'microservices' | 'kubernetes' | 'catalog' | 'metrics' | 'config';
  format: DataFormat;
  content: string;
}

export const SAMPLES: SampleDataset[] = [
  {
    id: 'microservices',
    format: 'json',
    content: `{
  "platform": "VisVis Cloud Mesh",
  "version": "2.4.0",
  "environment": "production",
  "accentColor": "#0d9488",
  "documentation": "https://visvis.dev/docs",
  "gateway": {
    "host": "edge.visvis.internal",
    "port": 8443,
    "tls": true,
    "rateLimitRpm": 12000
  },
  "services": [
    {
      "name": "auth-core",
      "replicas": 4,
      "healthy": true,
      "latencyMs": 12.4,
      "endpoints": ["/oauth/token", "/oauth/jwks"],
      "owner": { "team": "security", "onCall": "alice@visvis.dev" }
    },
    {
      "name": "diagram-engine",
      "replicas": 6,
      "healthy": true,
      "latencyMs": 8.1,
      "endpoints": ["/parse", "/layout", "/svg"],
      "owner": { "team": "graphics", "onCall": "bob@visvis.dev" }
    },
    {
      "name": "billing-sync",
      "replicas": 2,
      "healthy": false,
      "latencyMs": 184.7,
      "endpoints": ["/webhooks/stripe"],
      "owner": { "team": "finops", "onCall": "carol@visvis.dev" }
    }
  ],
  "featureFlags": {
    "twoWayCanvas": true,
    "vectorExport": true,
    "experimentalWorker": null
  }
}`,
  },
  {
    id: 'kubernetes',
    format: 'yaml',
    content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: visvis-renderer
  namespace: production
  labels:
    app: visvis
    tier: frontend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: visvis
  template:
    metadata:
      labels:
        app: visvis
    spec:
      containers:
        - name: web
          image: ghcr.io/visvis/studio:1.4.2
          ports:
            - containerPort: 8080
              protocol: TCP
          resources:
            requests:
              cpu: 250m
              memory: 256Mi
            limits:
              cpu: 1000m
              memory: 512Mi
          env:
            - name: NODE_ENV
              value: production
            - name: TELEMETRY_ENABLED
              value: "false"
`,
  },
  {
    id: 'catalog',
    format: 'xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<catalog currency="USD" updated="2026-12-01">
  <category name="Hardware">
    <product id="hw-101" inStock="true">
      <title>Precision Mechanical Keyboard</title>
      <price>149.99</price>
      <specs>
        <switches>Tactile Silent</switches>
        <layout>75%</layout>
        <wireless>true</wireless>
      </specs>
    </product>
    <product id="hw-102" inStock="false">
      <title>4K Studio Reference Display</title>
      <price>699.00</price>
      <specs>
        <panel>IPS Black</panel>
        <refreshHz>120</refreshHz>
        <wireless>false</wireless>
      </specs>
    </product>
  </category>
</catalog>
`,
  },
  {
    id: 'metrics',
    format: 'csv',
    content: `service,region,rps,p95_ms,error_rate,status
auth-core,eu-central,4210,14.2,0.01,healthy
diagram-engine,us-east,8940,9.8,0.00,healthy
billing-sync,us-west,310,192.5,2.45,degraded
search-index,eu-central,5600,22.1,0.04,healthy
edge-proxy,ap-south,11200,6.4,0.01,healthy`,
  },
  {
    id: 'config',
    format: 'toml',
    content: `[project]
name = "visvis-studio"
license = "MIT"
client_only = true

[editor]
tab_size = 2
theme = "obsidian"
auto_layout = "LR"

[parsers]
max_preview_nodes = 220
formats = ["json", "yaml", "xml", "csv", "toml", "jsonl"]

[export]
default_scale = 2
transparent_bg = false
`,
  },
];
