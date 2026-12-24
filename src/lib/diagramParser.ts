import { ThemeMode } from '../types';

export type DiagramColorKey = 'navy' | 'indigo' | 'teal' | 'violet' | 'amber' | 'rose';
export type DiagramMode = 'mindmap' | 'block';
export type BlockDirection = 'LR' | 'TB';
export type MindMapLayout = 'radial' | 'tree';

export interface DiagramNode {
  id: string;
  parentId: string | null;
  title: string;
  desc: string;
  color: DiagramColorKey;
  badge?: string;
  visible: boolean;
  /** Layout coordinates computed by auto-layout or dragged by user */
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
}

export const DIAGRAM_PALETTE: Record<
  DiagramColorKey,
  {
    label: string;
    hex: string;
    lightBg: string;
    lightBorder: string;
    lightText: string;
    darkBg: string;
    darkBorder: string;
    darkText: string;
  }
> = {
  navy: {
    label: 'Navy',
    hex: '#0F2D59',
    lightBg: '#EFF6FF',
    lightBorder: '#0F2D59',
    lightText: '#0F2D59',
    darkBg: '#10203A',
    darkBorder: '#60A5FA',
    darkText: '#BFDBFE',
  },
  indigo: {
    label: 'Indigo',
    hex: '#4F46E5',
    lightBg: '#EEF2FF',
    lightBorder: '#4F46E5',
    lightText: '#312E81',
    darkBg: '#1E1B4B',
    darkBorder: '#818CF8',
    darkText: '#C7D2FE',
  },
  teal: {
    label: 'Teal',
    hex: '#0F766E',
    lightBg: '#F0FDFA',
    lightBorder: '#0F766E',
    lightText: '#115E59',
    darkBg: '#0D2927',
    darkBorder: '#2DD4BF',
    darkText: '#99F6E4',
  },
  violet: {
    label: 'Violet',
    hex: '#7C3AED',
    lightBg: '#F5F3FF',
    lightBorder: '#7C3AED',
    lightText: '#4C1D95',
    darkBg: '#23173B',
    darkBorder: '#A78BFA',
    darkText: '#DDD6FE',
  },
  amber: {
    label: 'Amber',
    hex: '#D97706',
    lightBg: '#FFFBEB',
    lightBorder: '#D97706',
    lightText: '#78350F',
    darkBg: '#2B1D0B',
    darkBorder: '#FBBF24',
    darkText: '#FDE68A',
  },
  rose: {
    label: 'Rose',
    hex: '#E11D48',
    lightBg: '#FFF1F2',
    lightBorder: '#E11D48',
    lightText: '#881337',
    darkBg: '#2E111B',
    darkBorder: '#FB7185',
    darkText: '#FECDD3',
  },
};

const BRANCH_COLORS: DiagramColorKey[] = ['navy', 'indigo', 'teal', 'violet', 'amber', 'rose'];

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function cleanTextForNode(raw: string): string {
  return raw
    .replace(/\\(textbf|textit|emph|texttt|underline|textcolor\{[^}]+\}|anrfsec|anrfsubsec|section\*?|subsection\*?|subsubsection\*?)\s*\{([^}]*)\}/g, '$2')
    .replace(/\\cite\{[^}]*\}/g, '')
    .replace(/\\label\{[^}]*\}/g, '')
    .replace(/\\ref\{[^}]*\}/g, '')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\\[a-zA-Z]+(\[[^\]]*\])?/g, '')
    .replace(/[{}`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Automatically parses any .tex, extracted PDF text, Markdown, or structured notes
 * into a clean hierarchical DiagramNode[] list.
 */
export function parseSourceToDiagramNodes(rawInput: string): DiagramNode[] {
  const input = rawInput.trim();
  if (!input) {
    return [
      {
        id: 'root',
        parentId: null,
        title: 'Research Project',
        desc: 'Paste LaTeX, upload PDF, or add nodes',
        color: 'navy',
        badge: 'ROOT',
        visible: true,
        x: 0,
        y: 0,
        width: 220,
        height: 76,
        depth: 0,
      },
    ];
  }

  // Strip comments and preamble if LaTeX
  const noComments = input
    .split(/\r?\n/)
    .map((line) => line.replace(/(^|[^\\])%.*$/, '$1'))
    .join('\n');

  const docTitleMatch = /\\title\s*\{([^}]+)\}/.exec(noComments);
  const bodyMatch = /\\begin\s*\{document\}([\s\S]*?)\\end\s*\{document\}/.exec(noComments);
  const body = bodyMatch ? bodyMatch[1] : noComments;

  const nodes: DiagramNode[] = [];
  const rootTitle = docTitleMatch
    ? cleanTextForNode(docTitleMatch[1])
    : (() => {
        const firstLine = body
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find((l) => l.length >= 4 && !l.startsWith('\\documentclass') && !l.startsWith('\\usepackage') && !l.startsWith('\\definecolor'));
        if (firstLine && /^#+\s*/.test(firstLine)) return truncate(firstLine.replace(/^#+\s*/, ''), 56);
        if (firstLine && !firstLine.startsWith('\\')) return truncate(cleanTextForNode(firstLine), 56);
        return 'Research Architecture';
      })();

  const rootId = 'root';
  nodes.push({
    id: rootId,
    parentId: null,
    title: truncate(rootTitle || 'Research Architecture', 52),
    desc: 'Overview & structured breakdown',
    color: 'navy',
    badge: 'ROOT',
    visible: true,
    x: 0,
    y: 0,
    width: 230,
    height: 76,
    depth: 0,
  });

  let currentL1: DiagramNode | null = null;
  let currentL2: DiagramNode | null = null;
  let l1Count = 0;

  const lines = body.split(/\r?\n/);

  const addL1 = (title: string, badge?: string, desc = '') => {
    const clean = truncate(cleanTextForNode(title), 46);
    if (!clean || /^(maketitle|begin|end|document)$/i.test(clean)) return;
    if (/^(references|bibliography)$/i.test(clean)) {
      // Skip cluttering the diagram with raw citations unless explicitly named
      currentL1 = null;
      currentL2 = null;
      return;
    }
    const color = BRANCH_COLORS[l1Count % BRANCH_COLORS.length];
    l1Count++;
    const node: DiagramNode = {
      id: uid('n1'),
      parentId: rootId,
      title: clean,
      desc: truncate(cleanTextForNode(desc), 64),
      color,
      badge: badge || `S${l1Count}`,
      visible: true,
      x: 0,
      y: 0,
      width: 205,
      height: 68,
      depth: 1,
    };
    nodes.push(node);
    currentL1 = node;
    currentL2 = null;
  };

  const addL2 = (title: string, desc = '') => {
    const clean = truncate(cleanTextForNode(title), 44);
    if (!clean) return;
    if (!currentL1) {
      addL1('Key Points', 'SEC');
    }
    const parent = currentL1!;
    const node: DiagramNode = {
      id: uid('n2'),
      parentId: parent.id,
      title: clean,
      desc: truncate(cleanTextForNode(desc), 58),
      color: parent.color,
      visible: true,
      x: 0,
      y: 0,
      width: 185,
      height: 54,
      depth: 2,
    };
    nodes.push(node);
    currentL2 = node;
  };

  const addL3 = (title: string) => {
    const clean = truncate(cleanTextForNode(title), 42);
    if (!clean) return;
    if (currentL2) {
      nodes.push({
        id: uid('n3'),
        parentId: currentL2.id,
        title: clean,
        desc: '',
        color: currentL2.color,
        visible: true,
        x: 0,
        y: 0,
        width: 170,
        height: 44,
        depth: 3,
      });
    } else {
      addL2(clean);
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // LaTeX \anrfsec / \section / \chapter
    const secM = /^\\(anrfsec|section|chapter)\*?\s*\{([^}]+)\}/.exec(line);
    if (secM) {
      const title = secM[2];
      const wpM = /\b(WP\s*\d+)\b/i.exec(title);
      addL1(title, wpM ? wpM[1].toUpperCase().replace(/\s+/, '') : undefined);
      continue;
    }

    // LaTeX \anrfsubsec / \subsection
    const subM = /^\\(anrfsubsec|subsection|subsubsection)\*?\s*\{([^}]+)\}/.exec(line);
    if (subM) {
      addL2(subM[2]);
      continue;
    }

    // LaTeX anrfcallout title
    const callM = /^\\begin\s*\{anrfcallout\}\s*\{[^}]*\}\s*\{[^}]*\}\s*\{([^}]+)\}/.exec(line);
    if (callM) {
      addL2(callM[1], 'Callout highlight');
      continue;
    }

    // LaTeX \item bullet
    const itemM = /^\\item(?:\s*\[[^\]]*\])?\s*(.+)/.exec(line);
    if (itemM) {
      const itemText = cleanTextForNode(itemM[1]);
      if (itemText.length >= 3) {
        addL3(itemText.split(/[.!?]/)[0] || itemText);
      }
      continue;
    }

    // Skip LaTeX plumbing lines
    if (
      line.startsWith('\\') ||
      line.startsWith('&') ||
      /^(\}|\{|\[|\])+$/.test(line)
    ) {
      continue;
    }

    // Markdown headings
    if (/^#\s+/.test(line)) {
      const txt = line.replace(/^#\s+/, '');
      if (txt.trim().toLowerCase() !== rootTitle.trim().toLowerCase()) {
        addL1(txt);
      }
      continue;
    }
    if (/^##\s+/.test(line)) {
      addL2(line.replace(/^##\s+/, ''));
      continue;
    }
    if (/^###\s+/.test(line)) {
      addL3(line.replace(/^###\s+/, ''));
      continue;
    }

    // Work Package / Objective patterns: WP1: ..., Objective 1: ..., Stage 1: ...
    const wpLine = /^(WP\s*\d+|Objective\s*\d+|Phase\s*\d+|Stage\s*\d+|Step\s*\d+)\s*[:\-–—.]\s*(.+)/i.exec(line);
    if (wpLine) {
      const parts = wpLine[2].split(/\s+[—–-]\s+/);
      addL1(parts[0], wpLine[1].toUpperCase().replace(/\s+/, '').slice(0, 5), parts[1] || '');
      continue;
    }

    // Numbered section headers like "1. Introduction" or "2.1 System Architecture"
    const numSub = /^(\d+\.\d+)\.?\s+(.+)/.exec(line);
    if (numSub && line.length <= 90) {
      addL2(numSub[2]);
      continue;
    }
    const numSec = /^(\d+)\.\s+(.+)/.exec(line);
    if (numSec && line.length <= 90 && !/[.;]$/.test(line)) {
      addL1(numSec[2], `S${numSec[1]}`);
      continue;
    }

    // Arrow pipelines like "Measure -> Model -> Learn -> Design -> Validate"
    if (/\s*(?:->|→)\s*/.test(line) && line.split(/(?:->|→)/).length >= 3 && nodes.length <= 2) {
      const stages = line.split(/(?:->|→)/).map((s) => s.trim()).filter(Boolean);
      stages.forEach((st, idx) => addL1(st, `ST${idx + 1}`));
      continue;
    }

    // Markdown / plain bullets
    const bulM = /^[-*•▪◦]\s+(.+)/.exec(line);
    if (bulM) {
      const clean = bulM[1].trim();
      const colonIdx = clean.indexOf(':');
      if (colonIdx > 2 && colonIdx < 36) {
        if (currentL2) addL3(clean.slice(0, colonIdx));
        else addL2(clean.slice(0, colonIdx), clean.slice(colonIdx + 1).trim());
      } else {
        addL3(clean.split(/[.!?]/)[0] || clean);
      }
      continue;
    }

    // If currentL1 exists and lacks a description, enrich it with first short prose line
    const activeL1 = currentL1 as DiagramNode | null;
    if (activeL1 && !activeL1.desc && !currentL2 && line.length >= 12 && line.length <= 180) {
      activeL1.desc = truncate(cleanTextForNode(line), 64);
    }
  }

  // Fallback if source was pure prose paragraph without headings
  if (nodes.length === 1) {
    const sentences = body
      .split(/(?<=[.!?])\s+/)
      .map((s) => cleanTextForNode(s))
      .filter((s) => s.length >= 10)
      .slice(0, 6);
    sentences.forEach((s, idx) => {
      addL1(truncate(s, 36), `P${idx + 1}`, s.length > 36 ? s.slice(36, 98) : '');
    });
  }

  // Limit runaway child lists so canvas stays readable
  const childCounts = new Map<string, number>();
  const trimmed = nodes.filter((n) => {
    if (!n.parentId) return true;
    const c = (childCounts.get(n.parentId) || 0) + 1;
    childCounts.set(n.parentId, c);
    return c <= 8;
  });

  return applyAutoLayout(trimmed, 'mindmap', 'radial', 'LR');
}

// ---------------------------------------------------------------------------
// Auto-Layout Engines (Mind Map Radial / Tree & Block Diagram LR / TB)
// ---------------------------------------------------------------------------

export function applyAutoLayout(
  inputNodes: DiagramNode[],
  mode: DiagramMode,
  mindMapLayout: MindMapLayout,
  blockDirection: BlockDirection,
): DiagramNode[] {
  const nodes = inputNodes.map((n) => ({ ...n }));
  const visibleMap = new Map<string, DiagramNode>();
  nodes.forEach((n) => {
    if (n.visible) visibleMap.set(n.id, n);
  });

  const childrenOf = (id: string) =>
    nodes.filter((n) => n.parentId === id && n.visible);

  const root = nodes.find((n) => n.parentId === null);
  if (!root) return nodes;

  const l1s = childrenOf(root.id);

  if (mode === 'block') {
    if (blockDirection === 'LR') {
      // Top-down banner root + Horizontal L1 pipeline columns with stacked L2/L3 cards inside!
      const colW = 240;
      const colGap = 48;
      const totalW = Math.max(1, l1s.length) * colW + Math.max(0, l1s.length - 1) * colGap;
      const startX = -totalW / 2;

      root.width = Math.min(Math.max(280, totalW * 0.45), 460);
      root.height = 68;
      root.x = -root.width / 2;
      root.y = -210;

      l1s.forEach((l1, idx) => {
        const cx = startX + idx * (colW + colGap);
        l1.width = colW;
        l1.height = 70;
        l1.x = cx;
        l1.y = -70;

        let curY = l1.y + l1.height + 24;
        const l2s = childrenOf(l1.id);
        l2s.forEach((l2) => {
          l2.width = colW - 18;
          l2.height = l2.desc ? 58 : 46;
          l2.x = cx + 9;
          l2.y = curY;
          curY += l2.height + 12;

          const l3s = childrenOf(l2.id);
          l3s.forEach((l3) => {
            l3.width = colW - 34;
            l3.height = 38;
            l3.x = cx + 22;
            l3.y = curY;
            curY += l3.height + 8;
          });
        });
      });
    } else {
      // Top-to-Bottom stacked architecture lanes
      root.width = 300;
      root.height = 68;
      root.x = -150;
      root.y = -320;

      let curY = -205;
      l1s.forEach((l1) => {
        const l2s = childrenOf(l1.id);
        l1.width = 215;
        l1.height = 68;
        l1.x = -460;
        l1.y = curY;

        if (l2s.length === 0) {
          curY += 96;
        } else {
          const itemW = 195;
          const itemGap = 16;
          let rowMaxH = 74;
          l2s.forEach((l2, j) => {
            const col = j % 3;
            const row = Math.floor(j / 3);
            l2.width = itemW;
            l2.height = l2.desc ? 58 : 46;
            l2.x = -190 + col * (itemW + itemGap);
            l2.y = curY + row * 72;
            rowMaxH = Math.max(rowMaxH, (row + 1) * 72 + 12);
          });
          curY += Math.max(96, rowMaxH + 22);
        }
      });
    }
    return nodes;
  }

  // MIND MAP MODE
  if (mindMapLayout === 'radial') {
    root.width = 228;
    root.height = 76;
    root.x = -root.width / 2;
    root.y = -root.height / 2;

    const count = Math.max(1, l1s.length);
    const leftGroup = l1s.filter((_, i) => i >= Math.ceil(count / 2));
    const rightGroup = l1s.filter((_, i) => i < Math.ceil(count / 2));

    const placeSide = (group: DiagramNode[], side: 1 | -1) => {
      const subHeights = group.map((l1) => {
        const l2s = childrenOf(l1.id);
        const leaves = l2s.reduce((acc, l2) => acc + Math.max(1, childrenOf(l2.id).length), 0);
        return Math.max(108, leaves * 66 + 24);
      });
      const totalH = subHeights.reduce((a, b) => a + b, 0);
      let cursorY = -totalH / 2;

      group.forEach((l1, idx) => {
        const span = subHeights[idx];
        const centerY = cursorY + span / 2;
        l1.width = 200;
        l1.height = l1.desc ? 66 : 54;
        l1.x = side === 1 ? 195 : -195 - l1.width;
        l1.y = centerY - l1.height / 2;

        const l2s = childrenOf(l1.id);
        const l2Total = l2s.length * 60;
        let l2Y = centerY - l2Total / 2;
        l2s.forEach((l2) => {
          l2.width = 178;
          l2.height = l2.desc ? 50 : 40;
          l2.x = side === 1 ? l1.x + l1.width + 62 : l1.x - 62 - l2.width;
          l2.y = l2Y + (60 - l2.height) / 2;

          const l3s = childrenOf(l2.id);
          let l3Y = l2.y - ((l3s.length - 1) * 44) / 2;
          l3s.forEach((l3) => {
            l3.width = 158;
            l3.height = 34;
            l3.x = side === 1 ? l2.x + l2.width + 44 : l2.x - 44 - l3.width;
            l3.y = l3Y;
            l3Y += 44;
          });

          l2Y += 60;
        });

        cursorY += span;
      });
    };

    placeSide(rightGroup, 1);
    placeSide(leftGroup, -1);
  } else {
    // Classic Left-to-Right Tree Mind Map
    const leafCount = (node: DiagramNode): number => {
      const ch = childrenOf(node.id);
      if (ch.length === 0) return 1;
      return ch.reduce((s, c) => s + leafCount(c), 0);
    };

    const totalLeaves = Math.max(1, leafCount(root));
    const slotH = 66;
    const totalH = totalLeaves * slotH;

    const placeNode = (node: DiagramNode, x: number, yStart: number) => {
      const leaves = leafCount(node);
      const span = leaves * slotH;
      node.width = node.depth === 0 ? 220 : node.depth === 1 ? 200 : 180;
      node.height = node.depth === 0 ? 72 : node.desc ? 56 : 44;
      node.x = x;
      node.y = yStart + span / 2 - node.height / 2;

      let cy = yStart;
      childrenOf(node.id).forEach((ch) => {
        const cLeaves = leafCount(ch);
        placeNode(ch, x + node.width + 66, cy);
        cy += cLeaves * slotH;
      });
    };

    placeNode(root, -480, -totalH / 2);
  }

  return nodes;
}

// ---------------------------------------------------------------------------
// Bounds & Crisp Standalone SVG / High-Res PNG Export
// ---------------------------------------------------------------------------

export function getDiagramBounds(nodes: DiagramNode[], pad = 64): {
  minX: number;
  minY: number;
  width: number;
  height: number;
} {
  const visible = nodes.filter((n) => n.visible);
  if (visible.length === 0) return { minX: -200, minY: -120, width: 400, height: 240 };

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of visible) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }

  return {
    minX: minX - pad,
    minY: minY - pad,
    width: Math.max(360, maxX - minX + pad * 2),
    height: Math.max(240, maxY - minY + pad * 2),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildConnectorPath(
  parent: DiagramNode,
  child: DiagramNode,
  mode: DiagramMode,
  direction: BlockDirection,
): string {
  if (mode === 'block') {
    if (direction === 'LR' && child.depth === 1) {
      const sx = parent.x + parent.width / 2;
      const sy = parent.y + parent.height;
      const ex = child.x + child.width / 2;
      const ey = child.y;
      const my = sy + (ey - sy) * 0.5;
      return `M ${sx} ${sy} L ${sx} ${my} L ${ex} ${my} L ${ex} ${ey}`;
    }
    if (direction === 'TB' && child.depth === 1) {
      const sx = parent.x + parent.width / 2;
      const sy = parent.y + parent.height;
      const ex = child.x;
      const ey = child.y + child.height / 2;
      return `M ${sx} ${sy} L ${sx} ${ey} L ${ex} ${ey}`;
    }
    const sx = parent.x + parent.width;
    const sy = parent.y + parent.height / 2;
    const ex = child.x;
    const ey = child.y + child.height / 2;
    if (direction === 'LR') {
      const vx = parent.x + 12;
      const vy = parent.y + parent.height;
      return `M ${vx} ${vy} L ${vx} ${ey} L ${ex} ${ey}`;
    }
    const mx = sx + (ex - sx) * 0.45;
    return `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`;
  }

  // Smooth curved Bezier connector for Mind Map mode
  const pCenter = parent.x + parent.width / 2;
  const cCenter = child.x + child.width / 2;
  const goingRight = cCenter >= pCenter;
  const sx = goingRight ? parent.x + parent.width : parent.x;
  const sy = parent.y + parent.height / 2;
  const ex = goingRight ? child.x : child.x + child.width;
  const ey = child.y + child.height / 2;
  const ctrlOffset = Math.max(40, Math.abs(ex - sx) * 0.48);
  return `M ${sx} ${sy} C ${sx + (goingRight ? ctrlOffset : -ctrlOffset)} ${sy}, ${ex + (goingRight ? -ctrlOffset : ctrlOffset)} ${ey}, ${ex} ${ey}`;
}

export function buildStandaloneSvg(
  nodes: DiagramNode[],
  mode: DiagramMode,
  blockDirection: BlockDirection,
  theme: ThemeMode,
): string {
  const bounds = getDiagramBounds(nodes, 56);
  const bg = theme === 'dark' ? '#0B0F17' : '#FFFFFF';
  const gridDot = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const subTextColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const visible = nodes.filter((n) => n.visible);
  const byId = new Map(visible.map((n) => [n.id, n]));

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" width="${bounds.width}" height="${bounds.height}" font-family="Plus Jakarta Sans, Inter, Arial, sans-serif">`,
    `<defs>`,
    `<pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${gridDot}" /></pattern>`,
    `<marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="${theme === 'dark' ? '#64748B' : '#475569'}" /></marker>`,
    `</defs>`,
    `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="${bg}" />`,
    `<rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="url(#dots)" opacity="0.6" />`,
  ];

  // Block diagram LR stage containers & pipeline arrows between L1s
  if (mode === 'block' && blockDirection === 'LR') {
    const l1s = visible.filter((n) => n.depth === 1).sort((a, b) => a.x - b.x);
    for (let i = 0; i < l1s.length; i++) {
      const stage = l1s[i];
      const pal = DIAGRAM_PALETTE[stage.color];
      const children = visible.filter((c) => {
        if (c.parentId === stage.id) return true;
        const p = c.parentId ? byId.get(c.parentId) : undefined;
        return p?.parentId === stage.id;
      });
      const maxBottom = Math.max(stage.y + stage.height, ...children.map((c) => c.y + c.height));
      const pad = 12;
      lines.push(
        `<rect x="${stage.x - pad}" y="${stage.y - pad}" width="${stage.width + pad * 2}" height="${maxBottom - stage.y + pad * 2}" rx="14" fill="${theme === 'dark' ? pal.darkBg : pal.lightBg}" fill-opacity="0.45" stroke="${theme === 'dark' ? pal.darkBorder : pal.lightBorder}" stroke-opacity="0.35" stroke-dasharray="5 4" />`,
      );
      if (i < l1s.length - 1) {
        const next = l1s[i + 1];
        const ay = stage.y + stage.height / 2;
        lines.push(
          `<line x1="${stage.x + stage.width + pad}" y1="${ay}" x2="${next.x - pad - 2}" y2="${ay}" stroke="${theme === 'dark' ? '#64748B' : '#475569'}" stroke-width="2" marker-end="url(#arrow)" />`,
        );
      }
    }
  }

  // Hierarchy connectors
  for (const child of visible) {
    if (!child.parentId) continue;
    const parent = byId.get(child.parentId);
    if (!parent) continue;
    const pal = DIAGRAM_PALETTE[child.color];
    const stroke = theme === 'dark' ? pal.darkBorder : pal.lightBorder;
    const d = buildConnectorPath(parent, child, mode, blockDirection);
    const arrowAttr = mode === 'block' ? ' marker-end="url(#arrow)"' : '';
    lines.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${child.depth === 1 ? 2.4 : 1.7}" stroke-opacity="0.82"${arrowAttr} />`,
    );
  }

  // Nodes
  for (const node of visible) {
    const pal = DIAGRAM_PALETTE[node.color];
    const isRoot = node.depth === 0;
    const fill = isRoot ? pal.hex : theme === 'dark' ? pal.darkBg : pal.lightBg;
    const stroke = isRoot ? (theme === 'dark' ? '#818CF8' : '#0F766E') : theme === 'dark' ? pal.darkBorder : pal.lightBorder;
    const titleColor = isRoot ? '#FFFFFF' : theme === 'dark' ? pal.darkText : pal.lightText;
    const descColor = isRoot ? '#E2E8F0' : subTextColor;

    lines.push(
      `<g transform="translate(${node.x}, ${node.y})">`,
      `<rect width="${node.width}" height="${node.height}" rx="${isRoot ? 14 : 11}" fill="${fill}" stroke="${stroke}" stroke-width="${isRoot ? 2.5 : 1.6}" />`,
    );
    if (node.badge) {
      lines.push(
        `<rect x="10" y="9" width="${Math.max(28, node.badge.length * 7.2 + 10)}" height="16" rx="4" fill="${isRoot ? 'rgba(255,255,255,0.18)' : stroke}" fill-opacity="${isRoot ? '1' : '0.18'}" />`,
        `<text x="15" y="20.5" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="${isRoot ? '#FFFFFF' : stroke}">${escapeXml(node.badge)}</text>`,
      );
    }
    const titleY = node.badge ? 41 : node.desc ? 25 : node.height / 2 + 4.5;
    lines.push(
      `<text x="12" y="${titleY}" font-size="${isRoot ? 13.5 : node.depth === 1 ? 12.5 : 11.5}" font-weight="700" fill="${titleColor}">${escapeXml(truncate(node.title, isRoot ? 30 : 28))}</text>`,
    );
    if (node.desc) {
      lines.push(
        `<text x="12" y="${titleY + 16}" font-size="10" fill="${descColor}">${escapeXml(truncate(node.desc, 34))}</text>`,
      );
    }
    lines.push(`</g>`);
  }

  lines.push(
    `<text x="${bounds.minX + bounds.width - 18}" y="${bounds.minY + bounds.height - 14}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10" fill="${subTextColor}" opacity="0.65">Generated with ScholarKit</text>`,
    `</svg>`,
  );

  return lines.join('\n');
}

export async function exportDiagramPng(
  svgString: string,
  width: number,
  height: number,
  scale: 2 | 4,
): Promise<Blob | null> {
  const maxDim = 4096;
  const effScale = Math.min(scale, maxDim / Math.max(width, height, 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(width * effScale));
  canvas.height = Math.max(2, Math.round(height * effScale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve();
    };
    img.onerror = (e) => reject(e);
    img.src = url;
  });

  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob((blob) => resolve(blob), 'image/png'),
  );
}
