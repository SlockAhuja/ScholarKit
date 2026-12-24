import { useEffect, useMemo, useRef, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  Download,
  RotateCcw,
  Loader2,
  Maximize2,
  RefreshCw,
  FileText,
  X,
} from 'lucide-react';
import { ThemeMode } from '../../types';
import { SAMPLE_CITATION_GRAPH } from '../../data/tools';

interface GraphNode {
  id: string;
  label: string;
  title: string;
  citations: number;
  doi: string;
  cites: string[];
  x: number;
  y: number;
  degree: number;
  radius: number;
  color: string;
}

interface GraphEdge {
  source: string;
  target: string;
}

interface CitationGraphProps {
  input: string;
  theme: ThemeMode;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const NODE_COLORS = ['#0F2D59', '#4F46E5', '#0F766E', '#7C3AED', '#D97706', '#E11D48'];

function parseGraphInput(raw: string): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const nodeMap = new Map<string, GraphNode>();

  lines.forEach((line, idx) => {
    const parts = line.split('|').map((s) => s.trim());
    const id = parts[0] || `Paper ${idx + 1}`;
    const title = parts[1] || id;
    const citations = Math.max(0, parseInt((parts[2] || '100').replace(/[^0-9]/g, ''), 10) || 100);
    const doi = parts[3] || '';
    const citesRaw = (parts[4] || '').replace(/^cites\s*:/i, '').trim();
    const cites = citesRaw
      ? citesRaw
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

    nodeMap.set(id.toLowerCase(), {
      id,
      label: id,
      title,
      citations,
      doi,
      cites,
      x: 0,
      y: 0,
      degree: 0,
      radius: 22,
      color: NODE_COLORS[idx % NODE_COLORS.length],
    });
  });

  // Add missing referenced nodes silently so graph stays connected
  const edges: GraphEdge[] = [];
  for (const node of Array.from(nodeMap.values())) {
    for (const targetName of node.cites) {
      const key = targetName.toLowerCase();
      if (!nodeMap.has(key)) {
        nodeMap.set(key, {
          id: targetName,
          label: targetName,
          title: targetName,
          citations: 50,
          doi: '',
          cites: [],
          x: 0,
          y: 0,
          degree: 0,
          radius: 18,
          color: '#64748B',
        });
      }
      edges.push({ source: node.id, target: nodeMap.get(key)!.id });
    }
  }

  const nodes = Array.from(nodeMap.values());
  const byId = new Map(nodes.map((n) => [n.id, n]));

  edges.forEach((e) => {
    const s = byId.get(e.source);
    const t = byId.get(e.target);
    if (s) s.degree += 1;
    if (t) t.degree += 2; // Incoming citations boost centrality slightly more
  });

  // Sort by influence and run clean radial-force layout
  nodes.sort((a, b) => b.degree * 1000 + b.citations - (a.degree * 1000 + a.citations));

  const maxDeg = Math.max(1, ...nodes.map((n) => n.degree));
  nodes.forEach((n, i) => {
    const normDeg = n.degree / maxDeg;
    n.radius = Math.round(18 + normDeg * 18);
    if (i === 0) {
      n.x = 0;
      n.y = 0;
    } else if (i <= 4) {
      const angle = ((i - 1) / Math.min(4, nodes.length - 1)) * Math.PI * 2 - Math.PI / 4;
      n.x = Math.cos(angle) * 145;
      n.y = Math.sin(angle) * 125;
    } else {
      const rest = nodes.length - 5;
      const angle = ((i - 5) / Math.max(1, rest)) * Math.PI * 2;
      n.x = Math.cos(angle) * 265;
      n.y = Math.sin(angle) * 200;
    }
  });

  // Light 40-step force relaxation so nodes never overlap
  for (let step = 0; step < 40; step++) {
    for (let a = 0; a < nodes.length; a++) {
      for (let b = a + 1; b < nodes.length; b++) {
        const na = nodes[a];
        const nb = nodes[b];
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minDist = na.radius + nb.radius + 54;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.25;
          const ux = dx / dist;
          const uy = dy / dist;
          if (a !== 0) {
            na.x -= ux * push;
            na.y -= uy * push;
          }
          nb.x += ux * push;
          nb.y += uy * push;
        }
      }
    }
  }

  return { nodes, edges };
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export default function CitationGraph({ input, theme, onChange, onNotify }: CitationGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [graph, setGraph] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] }>(() =>
    parseGraphInput(input || SAMPLE_CITATION_GRAPH),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const dragRef = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number } | null>(null);

  const lastInputRef = useRef(input);
  useEffect(() => {
    if (input !== lastInputRef.current) {
      lastInputRef.current = input;
      setGraph(parseGraphInput(input));
      setSelectedId(null);
    }
  }, [input]);

  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  const selectedNode = selectedId ? byId.get(selectedId) || null : null;
  const topHub = graph.nodes[0];

  const handlePointerDown = (e: React.PointerEvent, node: GraphNode) => {
    e.stopPropagation();
    setSelectedId(node.id);
    dragRef.current = { id: node.id, sx: e.clientX, sy: e.clientY, ox: node.x, oy: node.y };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === drag.id ? { ...n, x: drag.ox + dx, y: drag.oy + dy } : n)),
    }));
  };

  const buildSvgString = (): { svg: string; width: number; height: number } => {
    const pad = 90;
    const minX = Math.min(...graph.nodes.map((n) => n.x - n.radius), -220) - pad;
    const maxX = Math.max(...graph.nodes.map((n) => n.x + n.radius), 220) + pad;
    const minY = Math.min(...graph.nodes.map((n) => n.y - n.radius), -160) - pad;
    const maxY = Math.max(...graph.nodes.map((n) => n.y + n.radius), 160) + pad;
    const width = Math.max(600, Math.ceil(maxX - minX));
    const height = Math.max(420, Math.ceil(maxY - minY));
    const bg = theme === 'dark' ? '#0B0F17' : '#FFFFFF';
    const textCol = theme === 'dark' ? '#F1F5F9' : '#0F172A';
    const edgeCol = theme === 'dark' ? '#475569' : '#94A3B8';

    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif">`,
      `<defs><marker id="carrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="${edgeCol}"/></marker></defs>`,
      `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${bg}" />`,
    ];

    for (const e of graph.edges) {
      const s = byId.get(e.source);
      const t = byId.get(e.target);
      if (!s || !t) continue;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const x1 = s.x + (dx / d) * s.radius;
      const y1 = s.y + (dy / d) * s.radius;
      const x2 = t.x - (dx / d) * (t.radius + 5);
      const y2 = t.y - (dy / d) * (t.radius + 5);
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${edgeCol}" stroke-width="1.8" stroke-opacity="0.72" marker-end="url(#carrow)" />`);
    }

    for (const n of graph.nodes) {
      const isHub = topHub?.id === n.id;
      parts.push(
        `<g transform="translate(${n.x}, ${n.y})">`,
        `<circle r="${n.radius}" fill="${n.color}" fill-opacity="0.92" stroke="${isHub ? '#F59E0B' : bg}" stroke-width="${isHub ? 4 : 2.5}" />`,
        `<text y="4" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFFFFF">${escapeXml(n.label.slice(0, 12))}</text>`,
        `<text y="${n.radius + 14}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${textCol}">${escapeXml(n.title.slice(0, 26))}${n.title.length > 26 ? '…' : ''}</text>`,
        `</g>`,
      );
    }
    parts.push(`</svg>`);
    return { svg: parts.join('\n'), width, height };
  };

  const handleDownloadSvg = () => {
    const { svg } = buildSvgString();
    saveAs(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'citation-network.svg');
    onNotify('Downloaded citation graph SVG.', 'success');
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const { svg, width, height } = buildSvgString();
      const scale = Math.min(4, 3840 / Math.max(width, height, 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve();
        };
        img.onerror = reject;
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      });
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
      if (blob) {
        saveAs(blob, 'citation-network-4k.png');
        onNotify('Exported crisp 4K PNG citation graph.', 'success');
      }
    } catch {
      onNotify('PNG export failed — try SVG download.', 'warning');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
            {graph.nodes.length} nodes · {graph.edges.length} links
          </span>
          {topHub && (
            <>
              <span>·</span>
              <span>
                Hub: <strong className="text-slate-900 dark:text-white">{topHub.label}</strong>
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditorOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5" />
            {editorOpen ? 'Hide Input' : 'Edit Papers / DOIs'}
          </button>
          <button
            type="button"
            onClick={() => {
              setGraph(parseGraphInput(input));
              onNotify('Recomputed radial force layout.', 'info');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-layout
          </button>
          <button
            type="button"
            onClick={() => {
              lastInputRef.current = SAMPLE_CITATION_GRAPH;
              onChange(SAMPLE_CITATION_GRAPH);
              setGraph(parseGraphInput(SAMPLE_CITATION_GRAPH));
              onNotify('Loaded sample deep-learning citation network.', 'info');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Sample
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
          >
            <Download className="h-3.5 w-3.5" />
            SVG
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPng()}
            disabled={exporting}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Maximize2 className="h-3.5 w-3.5" />}
            4K PNG
          </button>
        </div>
      </div>

      {editorOpen && (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Format per line: <code>Short Label | Full Title | Citations | DOI | cites: Label1, Label2</code></span>
            <button
              type="button"
              onClick={() => {
                setGraph(parseGraphInput(input));
                onNotify('Updated citation network.', 'success');
              }}
              className="rounded-md bg-indigo-600 px-2.5 py-1 font-semibold text-white"
            >
              Update Graph
            </button>
          </div>
          <textarea
            value={input}
            onChange={(e) => {
              lastInputRef.current = e.target.value;
              onChange(e.target.value);
            }}
            rows={7}
            spellCheck={false}
            className="slim-scroll w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 p-2.5 font-mono text-[11px] text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      )}

      {/* Interactive Network Canvas */}
      <div className="relative h-[470px] overflow-hidden rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#0B0F17] select-none">
        <svg
          ref={svgRef}
          viewBox="-380 -270 760 540"
          onPointerMove={handlePointerMove}
          onPointerUp={() => (dragRef.current = null)}
          onPointerLeave={() => (dragRef.current = null)}
          onClick={() => setSelectedId(null)}
          className="h-full w-full"
        >
          <defs>
            <marker
              id="cit-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,1 L7,4 L0,7 Z" fill={theme === 'dark' ? '#64748B' : '#94A3B8'} />
            </marker>
          </defs>

          {/* Edges */}
          {graph.edges.map((e, idx) => {
            const s = byId.get(e.source);
            const t = byId.get(e.target);
            if (!s || !t) return null;
            const active = selectedId === s.id || selectedId === t.id;
            const dx = t.x - s.x;
            const dy = t.y - s.y;
            const d = Math.hypot(dx, dy) || 1;
            const x1 = s.x + (dx / d) * s.radius;
            const y1 = s.y + (dy / d) * s.radius;
            const x2 = t.x - (dx / d) * (t.radius + 5);
            const y2 = t.y - (dy / d) * (t.radius + 5);
            return (
              <line
                key={`${e.source}-${e.target}-${idx}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={active ? '#4F46E5' : theme === 'dark' ? '#475569' : '#94A3B8'}
                strokeWidth={active ? 2.6 : 1.5}
                strokeOpacity={selectedId && !active ? 0.25 : 0.72}
                markerEnd="url(#cit-arrow)"
              />
            );
          })}

          {/* Nodes */}
          {graph.nodes.map((n) => {
            const isHub = topHub?.id === n.id;
            const isSel = selectedId === n.id;
            const dimmed =
              selectedId &&
              !isSel &&
              !graph.edges.some(
                (e) =>
                  (e.source === selectedId && e.target === n.id) ||
                  (e.target === selectedId && e.source === n.id),
              );

            return (
              <g
                key={n.id}
                transform={`translate(${n.x}, ${n.y})`}
                onPointerDown={(e) => handlePointerDown(e, n)}
                onClick={(e) => e.stopPropagation()}
                className="cursor-move transition-opacity"
                style={{ opacity: dimmed ? 0.3 : 1 }}
              >
                <circle
                  r={n.radius}
                  fill={n.color}
                  stroke={isSel ? '#2DD4BF' : isHub ? '#F59E0B' : theme === 'dark' ? '#0B0F17' : '#FFFFFF'}
                  strokeWidth={isSel || isHub ? 3.5 : 2}
                />
                <text
                  y={3.5}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#FFFFFF"
                >
                  {n.label.slice(0, 11)}
                </text>
                <text
                  y={n.radius + 13}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={600}
                  fill={theme === 'dark' ? '#CBD5E1' : '#334155'}
                >
                  {n.title.length > 24 ? `${n.title.slice(0, 23)}…` : n.title}
                </text>
              </g>
            );
          })}
        </svg>

        {selectedNode && (
          <div className="absolute right-3 top-3 w-64 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 p-3 shadow-xl space-y-1.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <strong className="text-slate-900 dark:text-white leading-snug">{selectedNode.title}</strong>
              <button type="button" onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
              Citations: <strong>{selectedNode.citations.toLocaleString()}</strong> · Influence score: <strong>{selectedNode.degree}</strong>
            </p>
            {selectedNode.doi && (
              <p className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 break-all">
                DOI: {selectedNode.doi}
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Amber ring highlights the most central hub paper. Drag any node to arrange, click a paper to highlight its citation links, or send results straight from <strong>Paper Finder</strong>.
      </p>
    </div>
  );
}
