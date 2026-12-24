import { useEffect, useMemo, useRef, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  Upload,
  Loader2,
  GitFork,
  Workflow,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Download,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  FileCode2,
  FileText,
  X,
  PanelLeft,
} from 'lucide-react';
import { ThemeMode } from '../../types';
import { SAMPLE_DIAGRAM_SOURCE } from '../../data/tools';
import { extractPdfToStructuredSource } from '../../lib/pdfExtract';
import {
  applyAutoLayout,
  BlockDirection,
  buildConnectorPath,
  buildStandaloneSvg,
  DIAGRAM_PALETTE,
  DiagramColorKey,
  DiagramMode,
  DiagramNode,
  exportDiagramPng,
  getDiagramBounds,
  MindMapLayout,
  parseSourceToDiagramNodes,
} from '../../lib/diagramParser';

interface MindMapStudioProps {
  source: string;
  latexSource: string;
  theme: ThemeMode;
  onSourceChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const COLOR_KEYS: DiagramColorKey[] = ['navy', 'indigo', 'teal', 'violet', 'amber', 'rose'];

export default function MindMapStudio({
  source,
  latexSource,
  theme,
  onSourceChange,
  onNotify,
}: MindMapStudioProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const [mode, setMode] = useState<DiagramMode>('mindmap');
  const [mindMapLayout, setMindMapLayout] = useState<MindMapLayout>('radial');
  const [blockDirection, setBlockDirection] = useState<BlockDirection>('LR');

  const [nodes, setNodes] = useState<DiagramNode[]>(() =>
    applyAutoLayout(
      parseSourceToDiagramNodes(source || SAMPLE_DIAGRAM_SOURCE),
      'mindmap',
      'radial',
      'LR',
    ),
  );

  // Sync automatically whenever incoming `source` prop changes externally (e.g. from LaTeX → Word "Visualize" button!)
  const lastParsedSourceRef = useRef<string>(source);
  useEffect(() => {
    if (source !== lastParsedSourceRef.current) {
      lastParsedSourceRef.current = source;
      const parsed = parseSourceToDiagramNodes(source);
      setNodes(applyAutoLayout(parsed, mode, mindMapLayout, blockDirection));
      setSelectedId(null);
      setView({ x: 0, y: 0, zoom: 0.92 });
    }
  }, [source, mode, mindMapLayout, blockDirection]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  // Pan & Zoom state
  const [view, setView] = useState({ x: 0, y: 0, zoom: 0.92 });
  const dragRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | { kind: 'node'; nodeId: string; startX: number; startY: number; origX: number; origY: number }
    | null
  >(null);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || null,
    [nodes, selectedId],
  );

  const visibleNodes = useMemo(() => {
    const map = new Map(nodes.map((n) => [n.id, n]));
    // Hide descendants if any ancestor is hidden
    return nodes.filter((n) => {
      let cur: DiagramNode | undefined = n;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parentId ? map.get(cur.parentId) : undefined;
      }
      return true;
    });
  }, [nodes]);

  const byId = useMemo(() => new Map(visibleNodes.map((n) => [n.id, n])), [visibleNodes]);

  const fitToScreen = (nextNodes: DiagramNode[] = nodes) => {
    const b = getDiagramBounds(nextNodes, 70);
    const canvasW = svgRef.current?.clientWidth || 780;
    const canvasH = svgRef.current?.clientHeight || 500;
    const zoom = Math.max(0.28, Math.min(1.25, Math.min(canvasW / b.width, canvasH / b.height)));
    const centerX = b.minX + b.width / 2;
    const centerY = b.minY + b.height / 2;
    setView({ x: -centerX * zoom, y: -centerY * zoom, zoom });
  };

  useEffect(() => {
    const t = window.setTimeout(() => fitToScreen(nodes), 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchLayout = (
    nextMode: DiagramMode,
    nextMm: MindMapLayout = mindMapLayout,
    nextDir: BlockDirection = blockDirection,
  ) => {
    setMode(nextMode);
    setMindMapLayout(nextMm);
    setBlockDirection(nextDir);
    const laid = applyAutoLayout(nodes, nextMode, nextMm, nextDir);
    setNodes(laid);
    window.setTimeout(() => fitToScreen(laid), 20);
  };

  const reparseText = (raw: string, label = 'source') => {
    lastParsedSourceRef.current = raw;
    onSourceChange(raw);
    const parsed = parseSourceToDiagramNodes(raw);
    const laid = applyAutoLayout(parsed, mode, mindMapLayout, blockDirection);
    setNodes(laid);
    setSelectedId(null);
    window.setTimeout(() => fitToScreen(laid), 20);
    onNotify(`Parsed ${laid.length} nodes from ${label}.`, 'success');
  };

  const handleFileUpload = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop();
    if (!ext || !['tex', 'pdf', 'txt', 'md'].includes(ext)) {
      onNotify('Upload a .tex, .pdf, .md, or .txt file.', 'warning');
      return;
    }
    setUploading(true);
    try {
      if (ext === 'pdf') {
        const res = await extractPdfToStructuredSource(file);
        reparseText(res.plainText, file.name);
      } else {
        const txt = await file.text();
        reparseText(txt, file.name);
      }
    } catch {
      onNotify(`Could not extract text from ${file.name}.`, 'warning');
    } finally {
      setUploading(false);
    }
  };

  // Node mutations
  const updateNode = (id: string, patch: Partial<DiagramNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const addChildNode = (parentId: string) => {
    const parent = nodes.find((n) => n.id === parentId);
    if (!parent) return;
    const newId = `n-${Math.random().toString(36).slice(2, 8)}`;
    const nextColor =
      parent.depth === 0
        ? COLOR_KEYS[nodes.filter((n) => n.depth === 1).length % COLOR_KEYS.length]
        : parent.color;
    const newNode: DiagramNode = {
      id: newId,
      parentId,
      title: 'New Block',
      desc: '',
      color: nextColor,
      badge: parent.depth === 0 ? `S${nodes.filter((n) => n.depth === 1).length + 1}` : undefined,
      visible: true,
      x: parent.x + 120,
      y: parent.y + 80,
      width: parent.depth === 0 ? 200 : 178,
      height: 54,
      depth: Math.min(3, parent.depth + 1),
    };
    const laid = applyAutoLayout([...nodes, newNode], mode, mindMapLayout, blockDirection);
    setNodes(laid);
    setSelectedId(newId);
    onNotify('Added new node.', 'info');
  };

  const deleteNode = (id: string) => {
    const target = nodes.find((n) => n.id === id);
    if (!target || target.parentId === null) return;
    const toRemove = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of nodes) {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          changed = true;
        }
      }
    }
    const filtered = nodes.filter((n) => !toRemove.has(n.id));
    setNodes(applyAutoLayout(filtered, mode, mindMapLayout, blockDirection));
    if (selectedId && toRemove.has(selectedId)) setSelectedId(null);
  };

  const moveSibling = (id: string, delta: -1 | 1) => {
    const idx = nodes.findIndex((n) => n.id === id);
    if (idx === -1) return;
    const target = nodes[idx];
    const siblingIndices = nodes
      .map((n, i) => (n.parentId === target.parentId ? i : -1))
      .filter((i) => i !== -1);
    const pos = siblingIndices.indexOf(idx);
    const swapPos = pos + delta;
    if (swapPos < 0 || swapPos >= siblingIndices.length) return;
    const copy = [...nodes];
    const a = siblingIndices[pos];
    const b = siblingIndices[swapPos];
    [copy[a], copy[b]] = [copy[b], copy[a]];
    setNodes(applyAutoLayout(copy, mode, mindMapLayout, blockDirection));
  };

  // Pointer drag / pan / zoom
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: view.x,
      origY: view.y,
    };
    setSelectedId(null);
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: DiagramNode) => {
    e.stopPropagation();
    setSelectedId(node.id);
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.kind === 'pan') {
      setView((v) => ({ ...v, x: drag.origX + dx, y: drag.origY + dy }));
    } else {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === drag.nodeId
            ? { ...n, x: drag.origX + dx / view.zoom, y: drag.origY + dy / view.zoom }
            : n,
        ),
      );
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      setView((v) => ({
        ...v,
        zoom: Math.max(0.25, Math.min(2.4, v.zoom * factor)),
      }));
    }
  };

  // Exports
  const handleDownloadSvg = () => {
    const svgStr = buildStandaloneSvg(visibleNodes, mode, blockDirection, theme);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    saveAs(blob, `scholarkit-${mode}.svg`);
    onNotify('Downloaded editable vector SVG.', 'success');
  };

  const handleDownloadPng = async (scale: 2 | 4) => {
    setExporting(`${scale}x`);
    try {
      const bounds = getDiagramBounds(visibleNodes, 56);
      const svgStr = buildStandaloneSvg(visibleNodes, mode, blockDirection, theme);
      const blob = await exportDiagramPng(svgStr, bounds.width, bounds.height, scale);
      if (blob) {
        saveAs(blob, `scholarkit-${mode}-${scale === 4 ? '4k' : '2x'}.png`);
        onNotify(`Exported crisp ${scale === 4 ? '4K' : '2×'} PNG diagram.`, 'success');
      }
    } catch {
      onNotify('PNG export failed — try SVG download.', 'warning');
    } finally {
      setExporting(null);
    }
  };

  // Block diagram LR stage containers
  const lrStages = useMemo(() => {
    if (mode !== 'block' || blockDirection !== 'LR') return [];
    const l1s = visibleNodes.filter((n) => n.depth === 1).sort((a, b) => a.x - b.x);
    return l1s.map((stage) => {
      const descendants = visibleNodes.filter((c) => {
        if (c.parentId === stage.id) return true;
        const p = c.parentId ? byId.get(c.parentId) : undefined;
        return p?.parentId === stage.id;
      });
      const maxBottom = Math.max(stage.y + stage.height, ...descendants.map((c) => c.y + c.height));
      return { stage, maxBottom };
    });
  }, [mode, blockDirection, visibleNodes, byId]);

  return (
    <div className="space-y-3">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 px-3 py-2">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-zinc-800 p-0.5">
            <button
              type="button"
              onClick={() => switchLayout('mindmap', mindMapLayout, blockDirection)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === 'mindmap'
                  ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <GitFork className="h-3.5 w-3.5" />
              Mind Map
            </button>
            <button
              type="button"
              onClick={() => switchLayout('block', mindMapLayout, blockDirection)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === 'block'
                  ? 'bg-white dark:bg-zinc-700 text-teal-700 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              <Workflow className="h-3.5 w-3.5" />
              Block Diagram
            </button>
          </div>

          {mode === 'mindmap' ? (
            <select
              value={mindMapLayout}
              onChange={(e) => switchLayout('mindmap', e.target.value as MindMapLayout, blockDirection)}
              aria-label="Mind map layout"
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="radial">Radial Split</option>
              <option value="tree">Tree Flow</option>
            </select>
          ) : (
            <select
              value={blockDirection}
              onChange={(e) => switchLayout('block', mindMapLayout, e.target.value as BlockDirection)}
              aria-label="Block diagram direction"
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="LR">Left → Right Pipeline</option>
              <option value="TB">Top → Bottom Lanes</option>
            </select>
          )}

          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
            title="Toggle Source Breakdown Sidebar"
          >
            <PanelLeft className="h-3.5 w-3.5" />
            Outline
          </button>
        </div>

        {/* Upload & Export Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".tex,.pdf,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileUpload(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Upload
          </button>

          <button
            type="button"
            onClick={() => reparseText(latexSource, 'LaTeX Editor')}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800"
            title="Pull current document from LaTeX → Word editor"
          >
            <FileCode2 className="h-3.5 w-3.5 text-rose-500" />
            From LaTeX
          </button>

          <button
            type="button"
            onClick={() => setSourceDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800"
          >
            <FileText className="h-3.5 w-3.5" />
            Source
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60"
          >
            <Download className="h-3.5 w-3.5" />
            SVG
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPng(2)}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-60"
          >
            {exporting === '2x' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            PNG 2×
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPng(4)}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {exporting === '4x' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            4K PNG
          </button>
        </div>
      </div>

      {/* Collapsible Raw Source Editor */}
      {sourceDrawerOpen && (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Paste Markdown, LaTeX, WP1–WP5 workflow, or extracted PDF text
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => reparseText(SAMPLE_DIAGRAM_SOURCE, 'sample pipeline')}
                className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                Load WP1–WP5 Sample
              </button>
              <button
                type="button"
                onClick={() => {
                  reparseText(source, 'editor');
                  setSourceDrawerOpen(false);
                }}
                className="rounded-md bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
              >
                Rebuild Diagram
              </button>
              <button
                type="button"
                onClick={() => setSourceDrawerOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <textarea
            value={source}
            onChange={(e) => onSourceChange(e.target.value)}
            rows={7}
            spellCheck={false}
            className="slim-scroll w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 p-2.5 font-mono text-[11.5px] text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
          />
        </div>
      )}

      {/* Main Split: Source Breakdown Sidebar + Interactive SVG Canvas */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {sidebarOpen && (
          <aside className="lg:col-span-3 flex flex-col rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 overflow-hidden h-[500px]">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 px-3 py-2.5">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Source Breakdown ({visibleNodes.length}/{nodes.length})
              </span>
              <button
                type="button"
                onClick={() => addChildNode('root')}
                className="inline-flex items-center gap-0.5 rounded bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 text-[10.5px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100"
              >
                <Plus className="h-3 w-3" />
                Branch
              </button>
            </div>

            <div className="slim-scroll flex-1 overflow-y-auto p-2 space-y-1">
              {nodes.map((n) => {
                const pal = DIAGRAM_PALETTE[n.color];
                const isSel = selectedId === n.id;
                return (
                  <div
                    key={n.id}
                    onClick={() => setSelectedId(n.id)}
                    style={{ marginLeft: `${Math.min(n.depth, 3) * 10}px` }}
                    className={`group flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] cursor-pointer transition-colors ${
                      isSel
                        ? 'border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-zinc-800/70'
                    } ${!n.visible ? 'opacity-45' : ''}`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: pal.hex }}
                    />
                    <span className="flex-1 truncate font-medium text-slate-800 dark:text-slate-200">
                      {n.title}
                    </span>

                    <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 shrink-0">
                      {n.parentId !== null && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSibling(n.id, -1);
                            }}
                            className="p-0.5 hover:text-indigo-600"
                            title="Move up"
                          >
                            <ChevronUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSibling(n.id, 1);
                            }}
                            className="p-0.5 hover:text-indigo-600"
                            title="Move down"
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </>
                      )}
                      {n.depth < 3 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addChildNode(n.id);
                          }}
                          className="p-0.5 hover:text-teal-600"
                          title="Add child"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      )}
                      {n.parentId !== null && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateNode(n.id, { visible: !n.visible });
                            }}
                            className="p-0.5 hover:text-slate-900 dark:hover:text-white"
                            title={n.visible ? 'Hide node' : 'Show node'}
                          >
                            {n.visible ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteNode(n.id);
                            }}
                            className="p-0.5 hover:text-rose-600"
                            title="Delete node"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* Interactive Canvas */}
        <div
          className={`${
            sidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'
          } relative h-[500px] overflow-hidden rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#0B0F17] select-none`}
        >
          <svg
            ref={svgRef}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onWheel={handleWheel}
            className="h-full w-full cursor-grab active:cursor-grabbing"
          >
            <defs>
              <pattern
                id="studio-dots"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <circle
                  cx="2"
                  cy="2"
                  r="1"
                  fill={theme === 'dark' ? '#1E293B' : '#CBD5E1'}
                />
              </pattern>
              <marker
                id="studio-arrow"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path
                  d="M0,1 L7,4 L0,7 Z"
                  fill={theme === 'dark' ? '#64748B' : '#475569'}
                />
              </marker>
            </defs>

            <rect width="100%" height="100%" fill="url(#studio-dots)" opacity="0.7" />

            <g
              transform={`translate(${(svgRef.current?.clientWidth || 780) / 2 + view.x}, ${(svgRef.current?.clientHeight || 500) / 2 + view.y}) scale(${view.zoom})`}
            >
              {/* Block Diagram LR Stage Containers */}
              {lrStages.map(({ stage, maxBottom }, i) => {
                const pal = DIAGRAM_PALETTE[stage.color];
                const pad = 12;
                const next = lrStages[i + 1]?.stage;
                return (
                  <g key={`stage-${stage.id}`}>
                    <rect
                      x={stage.x - pad}
                      y={stage.y - pad}
                      width={stage.width + pad * 2}
                      height={maxBottom - stage.y + pad * 2}
                      rx={14}
                      fill={theme === 'dark' ? pal.darkBg : pal.lightBg}
                      fillOpacity={0.42}
                      stroke={theme === 'dark' ? pal.darkBorder : pal.lightBorder}
                      strokeOpacity={0.35}
                      strokeDasharray="5 4"
                    />
                    {next && (
                      <line
                        x1={stage.x + stage.width + pad}
                        y1={stage.y + stage.height / 2}
                        x2={next.x - pad - 2}
                        y2={next.y + next.height / 2}
                        stroke={theme === 'dark' ? '#64748B' : '#475569'}
                        strokeWidth={2}
                        markerEnd="url(#studio-arrow)"
                      />
                    )}
                  </g>
                );
              })}

              {/* Connectors */}
              {visibleNodes.map((child) => {
                if (!child.parentId) return null;
                const parent = byId.get(child.parentId);
                if (!parent) return null;
                const pal = DIAGRAM_PALETTE[child.color];
                const stroke = theme === 'dark' ? pal.darkBorder : pal.lightBorder;
                const d = buildConnectorPath(parent, child, mode, blockDirection);
                return (
                  <path
                    key={`edge-${parent.id}-${child.id}`}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={child.depth === 1 ? 2.4 : 1.7}
                    strokeOpacity={0.82}
                    markerEnd={mode === 'block' ? 'url(#studio-arrow)' : undefined}
                  />
                );
              })}

              {/* Draggable Nodes */}
              {visibleNodes.map((node) => {
                const pal = DIAGRAM_PALETTE[node.color];
                const isRoot = node.depth === 0;
                const isSelected = selectedId === node.id;
                const fill = isRoot ? pal.hex : theme === 'dark' ? pal.darkBg : pal.lightBg;
                const stroke = isSelected
                  ? '#4F46E5'
                  : isRoot
                    ? theme === 'dark'
                      ? '#818CF8'
                      : '#0F766E'
                    : theme === 'dark'
                      ? pal.darkBorder
                      : pal.lightBorder;
                const titleColor = isRoot
                  ? '#FFFFFF'
                  : theme === 'dark'
                    ? pal.darkText
                    : pal.lightText;
                const descColor = isRoot
                  ? '#E2E8F0'
                  : theme === 'dark'
                    ? '#94A3B8'
                    : '#475569';
                const titleY = node.badge ? 41 : node.desc ? 25 : node.height / 2 + 4.5;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    className="cursor-move"
                  >
                    <rect
                      width={node.width}
                      height={node.height}
                      rx={isRoot ? 14 : 11}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : isRoot ? 2.5 : 1.6}
                    />
                    {node.badge && (
                      <>
                        <rect
                          x={10}
                          y={9}
                          width={Math.max(28, node.badge.length * 7.2 + 10)}
                          height={16}
                          rx={4}
                          fill={isRoot ? 'rgba(255,255,255,0.2)' : stroke}
                          fillOpacity={isRoot ? 1 : 0.16}
                        />
                        <text
                          x={15}
                          y={20.5}
                          fontFamily="JetBrains Mono, monospace"
                          fontSize={9.5}
                          fontWeight={700}
                          fill={isRoot ? '#FFFFFF' : stroke}
                        >
                          {node.badge}
                        </text>
                      </>
                    )}
                    <text
                      x={12}
                      y={titleY}
                      fontSize={isRoot ? 13 : node.depth === 1 ? 12 : 11}
                      fontWeight={700}
                      fill={titleColor}
                    >
                      {node.title.length > 27 ? `${node.title.slice(0, 26)}…` : node.title}
                    </text>
                    {node.desc && (
                      <text x={12} y={titleY + 15.5} fontSize={9.5} fill={descColor}>
                        {node.desc.length > 32 ? `${node.desc.slice(0, 31)}…` : node.desc}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Bottom-Left Zoom Controls */}
          <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-lg border border-slate-200/80 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/90 p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setView((v) => ({ ...v, zoom: Math.max(0.25, v.zoom * 0.85) }))}
              className="rounded p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[40px] text-center font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
              {Math.round(view.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setView((v) => ({ ...v, zoom: Math.min(2.4, v.zoom * 1.18) }))}
              className="rounded p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="mx-0.5 h-3.5 w-px bg-slate-200 dark:bg-zinc-700" />
            <button
              type="button"
              onClick={() => fitToScreen(nodes)}
              className="rounded p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title="Fit to screen"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const laid = applyAutoLayout(nodes, mode, mindMapLayout, blockDirection);
                setNodes(laid);
                window.setTimeout(() => fitToScreen(laid), 15);
                onNotify('Reset auto-layout.', 'info');
              }}
              className="rounded p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              title="Reset auto-layout"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Floating Inline Node Editor Popover */}
          {selectedNode && (
            <div className="absolute right-3 top-3 w-64 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 p-3 shadow-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Edit Node
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <input
                  type="text"
                  value={selectedNode.title}
                  onChange={(e) => updateNode(selectedNode.id, { title: e.target.value })}
                  placeholder="Node title"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={selectedNode.desc}
                  onChange={(e) => updateNode(selectedNode.id, { desc: e.target.value })}
                  placeholder="1-line description (optional)"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-300 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {COLOR_KEYS.map((ck) => (
                    <button
                      key={ck}
                      type="button"
                      onClick={() => updateNode(selectedNode.id, { color: ck })}
                      title={DIAGRAM_PALETTE[ck].label}
                      className={`h-5 w-5 rounded-full border-2 transition-transform ${
                        selectedNode.color === ck
                          ? 'scale-110 border-slate-900 dark:border-white'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: DIAGRAM_PALETTE[ck].hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-zinc-800">
                {selectedNode.depth < 3 && (
                  <button
                    type="button"
                    onClick={() => addChildNode(selectedNode.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                  >
                    <Plus className="h-3 w-3" />
                    Add Child
                  </button>
                )}
                {selectedNode.parentId !== null && (
                  <button
                    type="button"
                    onClick={() => deleteNode(selectedNode.id)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Drag nodes to reposition, scroll to zoom, drag background to pan, or click any node to edit inline. Vector SVG exports open cleanly in Figma, Canva, and Illustrator.
      </p>
    </div>
  );
}
