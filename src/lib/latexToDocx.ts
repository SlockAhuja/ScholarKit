import katex from 'katex';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { isSimpleInlineMath, latexMathToUnicode, renderLatexToPng } from './mathToPng';

// ---------------------------------------------------------------------------
// Academic & xcolor Palette Resolver (supports Navy, LightAmber, Navy!15, etc.)
// ---------------------------------------------------------------------------

const BASE_COLORS: Record<string, string> = {
  navy: '0F2D59',
  darkblue: '0F2D59',
  teal: '0F766E',
  darkteal: '115E59',
  lightteal: 'F0FDFA',
  lightblue: 'EFF6FF',
  lightamber: 'FEF3C7',
  lightyellow: 'FEF9C3',
  lightgreen: 'ECFDF5',
  lightrose: 'FFF1F2',
  lightred: 'FEE2E2',
  lightindigo: 'EEF2FF',
  lightpurple: 'F5F3FF',
  lightgray: 'F1F5F9',
  lightgrey: 'F1F5F9',
  rowalt: 'F8FAFC',
  altrow: 'F8FAFC',
  headerbg: '0F2D59',
  slate: '334155',
  muted: '64748B',
  indigo: '4F46E5',
  violet: '7C3AED',
  purple: '7C3AED',
  amber: 'D97706',
  gold: 'B45309',
  orange: 'EA580C',
  rose: 'E11D48',
  red: 'DC2626',
  danger: 'DC2626',
  crimson: 'BE123C',
  green: '059669',
  emerald: '059669',
  blue: '1D4ED8',
  cyan: '0891B2',
  black: '0F172A',
  white: 'FFFFFF',
  gray: '64748B',
  grey: '64748B',
  darkgray: '334155',
  darkgrey: '334155',
  yellow: 'CA8A04',
  brown: '78350F',
  magenta: 'C026D3',
  accent: '0F766E',
  primary: '0F2D59',
  secondary: '0F766E',
};

function mixHexWithWhite(hex: string, colorPct: number): string {
  const clean = hex.replace(/^#/, '');
  if (clean.length !== 6) return clean;
  const ratio = Math.max(0, Math.min(1, colorPct / 100));
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mr = Math.round(r * ratio + 255 * (1 - ratio));
  const mg = Math.round(g * ratio + 255 * (1 - ratio));
  const mb = Math.round(b * ratio + 255 * (1 - ratio));
  return [mr, mg, mb].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function resolveColorHex(
  raw: string | undefined,
  customColors: Map<string, string>,
  fallback?: string,
): string | undefined {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Direct hex #RRGGBB
  if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.replace(/^#/, '').toUpperCase();
  }

  // xcolor mix: e.g. Navy!10 or blue!20!white
  if (trimmed.includes('!')) {
    const parts = trimmed.split('!').map((p) => p.trim());
    const baseHex = resolveColorHex(parts[0], customColors, '0F2D59') || '0F2D59';
    const pct = parseFloat(parts[1]);
    if (Number.isFinite(pct)) {
      return mixHexWithWhite(baseHex, pct);
    }
    return baseHex;
  }

  const key = trimmed.toLowerCase();
  return customColors.get(key) || BASE_COLORS[key] || fallback;
}

function extractCustomColors(raw: string): Map<string, string> {
  const map = new Map<string, string>();
  const re = /\\definecolor\s*\{([^}]+)\}\s*\{(HTML|RGB|rgb|gray)\}\s*\{([^}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const name = m[1].trim().toLowerCase();
    const model = m[2];
    const val = m[3].trim();
    if (model === 'HTML' && /^[0-9a-fA-F]{6}$/.test(val)) {
      map.set(name, val.toUpperCase());
    } else if (model === 'RGB') {
      const nums = val.split(',').map((n) => Math.max(0, Math.min(255, Math.round(Number(n.trim())))));
      if (nums.length === 3 && nums.every(Number.isFinite)) {
        map.set(name, nums.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase());
      }
    } else if (model === 'rgb') {
      const nums = val.split(',').map((n) => Math.max(0, Math.min(255, Math.round(Number(n.trim()) * 255))));
      if (nums.length === 3 && nums.every(Number.isFinite)) {
        map.set(name, nums.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase());
      }
    } else if (model === 'gray') {
      const g = Math.max(0, Math.min(255, Math.round(Number(val) * 255)));
      if (Number.isFinite(g)) {
        const h = g.toString(16).padStart(2, '0').toUpperCase();
        map.set(name, `${h}${h}${h}`);
      }
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// AST Types
// ---------------------------------------------------------------------------

export interface LatexMeta {
  title: string;
  author: string;
  date: string;
}

export type AlignmentKey = 'left' | 'center' | 'right';

export interface ParsedTableCell {
  raw: string;
  bgColor?: string;
  textColor?: string;
  colSpan: number;
  alignOverride?: AlignmentKey;
}

export interface ParsedTableRow {
  rowColor?: string;
  cells: ParsedTableCell[];
  isHeaderHint?: boolean;
}

export type LatexBlock =
  | { type: 'title'; meta: LatexMeta }
  | { type: 'heading'; level: 1 | 2 | 3; text: string; numbered: boolean }
  | { type: 'paragraph'; text: string; hanging?: boolean; centered?: boolean }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'caption'; label: string; text: string }
  | {
      type: 'table';
      alignments: AlignmentKey[];
      colWidthsPct: number[];
      rows: ParsedTableRow[];
      caption?: string;
    }
  | {
      type: 'callout';
      title?: string;
      bgColor: string;
      borderColor: string;
      leftAccentOnly?: boolean;
      bodyBlocks: LatexBlock[];
    }
  | {
      type: 'figure';
      caption: string;
      figNumber: number;
      assetHint?: string;
    }
  | {
      type: 'math';
      latex: string;
      label?: string;
      equationNumber?: number;
      inBox?: boolean;
    }
  | { type: 'pagebreak' };

export interface LeakAuditResult {
  isClean: boolean;
  leakedCommands: string[];
  sampleMatches: string[];
}

export interface ParsedLatexDoc {
  meta: LatexMeta;
  customColors: Map<string, string>;
  blocks: LatexBlock[];
  equationCount: number;
  tableCount: number;
  headingCount: number;
  calloutCount: number;
  figureCount: number;
  referenceCount: number;
  leakAudit: LeakAuditResult;
}

// ---------------------------------------------------------------------------
// Low-level Balanced Scanner Helpers
// ---------------------------------------------------------------------------

function stripLatexComments(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '%' && (i === 0 || line[i - 1] !== '\\')) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

function readBalanced(
  src: string,
  startIdx: number,
  openCh: string,
  closeCh: string,
): { content: string; end: number } | null {
  let i = startIdx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (src[i] !== openCh) return null;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') {
      j++;
      continue;
    }
    if (src[j] === openCh) depth++;
    else if (src[j] === closeCh) {
      depth--;
      if (depth === 0) {
        return { content: src.slice(i + 1, j), end: j + 1 };
      }
    }
  }
  return { content: src.slice(i + 1), end: src.length };
}

function readBracedGroup(src: string, startIdx: number): { content: string; end: number } | null {
  return readBalanced(src, startIdx, '{', '}');
}

function readBracketGroup(src: string, startIdx: number): { content: string; end: number } | null {
  let i = startIdx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (src[i] !== '[') return null;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') {
      j++;
      continue;
    }
    if (src[j] === '[') depth++;
    else if (src[j] === ']') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(i + 1, j), end: j + 1 };
      }
    }
  }
  return null;
}

/** Find the matching \end{envName} handling nested \begin{envName}...\end{envName} */
function findMatchingEnvEnd(src: string, startAfterBegin: number, envName: string): number {
  const escaped = envName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenRe = new RegExp(`\\\\(begin|end)\\s*\\{\\s*${escaped}\\s*\\}`, 'g');
  tokenRe.lastIndex = startAfterBegin;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(src)) !== null) {
    if (m[1] === 'begin') depth++;
    else {
      depth--;
      if (depth === 0) return m.index;
    }
  }
  return -1;
}

function extractCommandArg(src: string, cmd: string): string {
  const re = new RegExp(`\\\\${cmd}\\s*\\{`);
  const m = re.exec(src);
  if (!m) return '';
  const grp = readBracedGroup(src, m.index + m[0].length - 1);
  return grp ? grp.content.trim() : '';
}

function unescapeLatexText(s: string): string {
  const cleaned = s
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\\$/g, '$')
    .replace(/\\_/g, '_')
    .replace(/\\#/g, '#')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}')
    .replace(/\\textasciitilde(\{\})?/g, '~')
    .replace(/\\textbackslash(\{\})?/g, '\\')
    .replace(/\\textregistered(\{\})?/g, '®')
    .replace(/\\copyright(\{\})?/g, '©')
    .replace(/\\textdegree(\{\})?/g, '°')
    .replace(/\\textmu(\{\})?/g, 'μ')
    .replace(/\\texttimes(\{\})?/g, '×')
    .replace(/\\textbullet(\{\})?/g, '•')
    .replace(/\\textendash(\{\})?/g, '–')
    .replace(/\\textemdash(\{\})?/g, '—')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\pm/g, '±')
    .replace(/\\leq|\\le/g, '≤')
    .replace(/\\geq|\\ge/g, '≥')
    .replace(/\\neq|\\ne/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\rightarrow|\\to/g, '→')
    .replace(/\\leftarrow/g, '←')
    .replace(/\\leftrightarrow/g, '↔')
    .replace(/\\ldots|\\dots/g, '…')
    .replace(/~/g, ' ')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\\!/g, '')
    .replace(/\\quad/g, '  ')
    .replace(/\\qquad/g, '    ')
    .replace(/\\ /g, ' ')
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/---/g, '—')
    .replace(/--/g, '–');

  // Normalize italic/bold math Unicode glyphs (e.g. 𝑍 𝑠 ( 𝑥 , 𝑦 ) -> Zs(x, y)) and restore broken ₹ pipe glyph
  return cleaned
    .normalize('NFKC')
    .replace(/\u2212/g, '−')
    .replace(/\u0394|\u2206/g, 'Δ')
    .replace(/\u03B5|\u03F5/g, 'ε')
    .replace(/\u03C3/g, 'σ')
    .replace(/\u03B4/g, 'δ')
    .replace(/\u03BC|\u00B5/g, 'μ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\[\s+/g, '[')
    .replace(/\s+\]/g, ']')
    .replace(/\s+,/g, ',')
    .replace(/([Δδ])\s+([a-zA-Z])\s+([a-zA-Z])(?=\b|[^a-zA-Z])/g, '$1$2$3')
    .replace(/([Δδ])\s+([A-Za-z][A-Za-z0-9]{0,3})(?=\b|[^a-zA-Z0-9])/g, '$1$2')
    .replace(/([σεμλθωφρπαβγ])\s+e\s+p\s+i\b/g, '$1epi')
    .replace(/([σεμλθωφρπαβγ])\s+e\s+f\s+f\b/g, '$1eff')
    .replace(/([σεμλθωφρπαβγ])\s+(epi|eff|ref|min|max|avg|std|in|out|th|tr|0|1|2|r|s|c|g|i|j|k|n|x|y|z)(?=\b|[^a-zA-Z0-9])/g, '$1$2')
    .replace(/\b([A-Za-zΔσε])\s+([a-z0-9])\s*\(/g, '$1$2(')
    .replace(/\b([A-Za-z]{1,3})\s+\(([A-Za-z0-9, Δσε_+\-*/^.=<>≤≥]+)\)/g, '$1($2)')
    .replace(/\b(S)\s+(\d)\s+(\d)\b/g, '$1$2$3')
    .replace(/\b(S)\s+(\d{2})\b/g, '$1$2')
    .replace(/\b(SAR)\s+(\d)\s*g\b/gi, '$1$2g')
    .replace(/(^|[\s(\[{:,;\-–—/~])[|¦│┃ǀ]\s*(?=(?:\d|L\b|Lakhs?\b|Cr\b|Crores?\b))/gi, '$1₹');
}

// Pure layout commands that should disappear completely before/during parsing
const ZERO_ARG_STRIP_CMDS = new Set([
  'noindent', 'centering', 'raggedright', 'raggedleft', 'arraybackslash',
  'small', 'scriptsize', 'footnotesize', 'normalsize', 'large', 'Large', 'LARGE', 'huge', 'Huge',
  'tiny', 'medskip', 'bigskip', 'smallskip', 'hfill', 'vfill', 'begingroup', 'endgroup',
  'relax', 'selectfont', 'bfseries', 'itshape', 'mdseries', 'normalfont', 'rmfamily', 'sffamily',
  'ttfamily', 'slshape', 'scshape', 'hline', 'toprule', 'midrule', 'bottomrule',
  'allowbreak', 'strut', 'bigstrut', 'nonumber', 'notag', 'tableofcontents', 'listoffigures',
  'listoftables', 'frontmatter', 'mainmatter', 'backmatter', 'protect', 'onecolumn', 'twocolumn',
]);

const ONE_ARG_STRIP_CMDS = new Set([
  'thispagestyle', 'pagestyle', 'vspace', 'hspace', 'vspace*', 'hspace*',
  'label', 'arrayrulecolor', 'bibliographystyle', 'bibliography', 'geometry',
  'hypersetup', 'tcbset', 'lstset', 'captionsetup', 'pageref', 'phantom', 'vphantom', 'hphantom',
  'pagenumbering', 'setcounter', 'addtocounter', 'stepcounter', 'numberwithin',
  'enlargethispage', 'raisebox', 'scalebox',
]);

const TWO_ARG_STRIP_CMDS = new Set([
  'setlength', 'addtolength', 'renewcommand', 'newcommand', 'providecommand',
  'DeclareMathOperator', 'fontsize', 'setlist', 'definecolor', 'colorlet',
]);

function precleanLaTeX(src: string): string {
  let out = src;

  // Strip \hangindent=... and \hangafter=...
  out = out.replace(/\\hangindent\s*=?\s*-?[\d.]+(?:pt|em|ex|cm|mm|in|pc)?/g, '');
  out = out.replace(/\\hangafter\s*=?\s*\d+/g, '');
  out = out.replace(/\\parindent\s*=?\s*-?[\d.]+(?:pt|em|ex|cm|mm|in|pc)?/g, '');
  out = out.replace(/\\parskip\s*=?\s*-?[\d.]+(?:pt|em|ex|cm|mm|in|pc)?/g, '');
  out = out.replace(/\\tabcolsep\s*=?\s*[\d.]+(?:pt|em|ex|cm|mm|in|pc)?/g, '');
  out = out.replace(/\\arrayrulewidth\s*=?\s*[\d.]+(?:pt|em|ex|cm|mm|in|pc)?/g, '');
  out = out.replace(/\\baselineskip\s*=?\s*[\d.]+(?:pt|em|ex|cm|mm|in|pc)?/g, '');

  // Strip \renewcommand{\arraystretch}{1.3} and similar balanced 2-arg layout macros
  let result = '';
  let i = 0;
  while (i < out.length) {
    if (out[i] === '\\') {
      const m = /^\\([a-zA-Z]+\*?)/.exec(out.slice(i));
      if (m) {
        const cmd = m[1];
        const after = i + m[0].length;
        if (TWO_ARG_STRIP_CMDS.has(cmd)) {
          let cursor = after;
          const opt1 = readBracketGroup(out, cursor);
          if (opt1) cursor = opt1.end;
          const g1 = readBracedGroup(out, cursor);
          if (g1) {
            cursor = g1.end;
            const opt2 = readBracketGroup(out, cursor);
            if (opt2) cursor = opt2.end;
            const g2 = readBracedGroup(out, cursor);
            if (g2) {
              i = g2.end;
              continue;
            }
            i = cursor;
            continue;
          }
        }
        if (ONE_ARG_STRIP_CMDS.has(cmd)) {
          let cursor = after;
          const opt = readBracketGroup(out, cursor);
          if (opt) cursor = opt.end;
          const g1 = readBracedGroup(out, cursor);
          if (g1) {
            i = g1.end;
            continue;
          }
        }
      }
    }
    result += out[i];
    i++;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Table Spec & Row Parsers (supports tabular, tabularx, longtable, rowcolor, cellcolor, multicolumn)
// ---------------------------------------------------------------------------

function parseTableSpec(spec: string): { alignments: AlignmentKey[]; colWidthsPct: number[] } {
  const alignments: AlignmentKey[] = [];
  const rawWeights: number[] = [];

  let i = 0;
  while (i < spec.length) {
    const ch = spec[i];
    // Skip >{...} and <{...} modifiers (e.g., >{\centering\arraybackslash}X)
    if (ch === '>' || ch === '<' || ch === '@' || ch === '!') {
      const grp = readBracedGroup(spec, i + 1);
      if (grp) {
        if (ch === '>' && /\\centering/.test(grp.content)) {
          // Will apply to following column
          const nextIdx = grp.end;
          const nextCh = spec[nextIdx];
          if (nextCh === 'X' || nextCh === 'p' || nextCh === 'm' || nextCh === 'b') {
            alignments.push('center');
            const wGrp = nextCh === 'X' ? null : readBracedGroup(spec, nextIdx + 1);
            rawWeights.push(wGrp ? extractWidthWeight(wGrp.content) : 1.3);
            i = wGrp ? wGrp.end : nextIdx + 1;
            continue;
          }
        }
        if (ch === '>' && /\\raggedleft/.test(grp.content)) {
          const nextIdx = grp.end;
          const nextCh = spec[nextIdx];
          if (nextCh === 'X' || nextCh === 'p' || nextCh === 'm' || nextCh === 'b') {
            alignments.push('right');
            const wGrp = nextCh === 'X' ? null : readBracedGroup(spec, nextIdx + 1);
            rawWeights.push(wGrp ? extractWidthWeight(wGrp.content) : 1.2);
            i = wGrp ? wGrp.end : nextIdx + 1;
            continue;
          }
        }
        i = grp.end;
        continue;
      }
    }

    if (ch === 'l') {
      alignments.push('left');
      rawWeights.push(1.0);
    } else if (ch === 'c') {
      alignments.push('center');
      rawWeights.push(0.95);
    } else if (ch === 'r') {
      alignments.push('right');
      rawWeights.push(0.95);
    } else if (ch === 'X') {
      alignments.push('left');
      rawWeights.push(1.4);
    } else if (ch === 'p' || ch === 'm' || ch === 'b') {
      alignments.push('left');
      const wGrp = readBracedGroup(spec, i + 1);
      rawWeights.push(wGrp ? extractWidthWeight(wGrp.content) : 1.2);
      if (wGrp) {
        i = wGrp.end;
        continue;
      }
    }
    i++;
  }

  const total = rawWeights.reduce((a, b) => a + b, 0) || 1;
  const colWidthsPct = rawWeights.map((w) => Math.max(8, Math.round((w / total) * 100)));
  return { alignments, colWidthsPct };
}

function extractWidthWeight(raw: string): number {
  const m = /([\d.]+)\s*(cm|mm|in|pt|\\textwidth|\\linewidth|\\columnwidth)?/.exec(raw);
  if (!m) return 1.2;
  const n = parseFloat(m[1]);
  const unit = m[2] || 'cm';
  if (unit === 'cm') return Math.max(0.5, n / 3.5);
  if (unit === 'mm') return Math.max(0.5, n / 35);
  if (unit === 'in') return Math.max(0.5, n / 1.4);
  if (unit.startsWith('\\')) return Math.max(0.5, n * 4.5);
  return 1.2;
}

/** Split by separator token (\\ or &) ignoring matches inside {...} or $...$ */
function splitTopLevel(src: string, sep: 'row' | 'cell'): string[] {
  const out: string[] = [];
  let depth = 0;
  let inMath = false;
  let start = 0;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') {
      if (sep === 'row' && src[i + 1] === '\\' && depth === 0 && !inMath) {
        out.push(src.slice(start, i));
        let next = i + 2;
        // Skip optional spacing [4pt] after \\
        const opt = readBracketGroup(src, next);
        if (opt) next = opt.end;
        start = next;
        i = next - 1;
        continue;
      }
      // Skip escaped char so \& or \{ don't break splitting
      i++;
      continue;
    }
    if (ch === '$' && src[i - 1] !== '\\') {
      inMath = !inMath;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    else if (sep === 'cell' && ch === '&' && depth === 0 && !inMath) {
      out.push(src.slice(start, i));
      start = i + 1;
    }
  }
  out.push(src.slice(start));
  return out;
}

function parseTableRows(rawBody: string, customColors: Map<string, string>): ParsedTableRow[] {
  const cleaned = rawBody
    .replace(/\\(hline|toprule|midrule|bottomrule|endfirsthead|endhead|endfoot|endlastfoot)/g, '')
    .replace(/\\cline\s*\{[^}]*\}/g, '')
    .replace(/\\cmidrule(\([^)]*\))?\s*(\[[^\]]*\])?\s*\{[^}]*\}/g, '')
    .replace(/\\arrayrulecolor\s*\{[^}]*\}/g, '')
    .replace(/\\rowcolors\s*\{[^}]*\}\s*\{[^}]*\}\s*\{[^}]*\}/g, '')
    .replace(/\\arraybackslash/g, '');

  const rawRows = splitTopLevel(cleaned, 'row');
  const rows: ParsedTableRow[] = [];

  for (let rIdx = 0; rIdx < rawRows.length; rIdx++) {
    let rowStr = rawRows[rIdx].trim();
    if (!rowStr) continue;

    // Detect \rowcolor{...}
    let rowColor: string | undefined;
    const rcMatch = /^\\rowcolor\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/.exec(rowStr);
    if (rcMatch) {
      rowColor = resolveColorHex(rcMatch[1], customColors);
      rowStr = rowStr.slice(rcMatch[0].length).trim();
    }
    // Also strip any stray inline \rowcolor inside row
    rowStr = rowStr.replace(/\\rowcolor\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/g, (_, c: string) => {
      if (!rowColor) rowColor = resolveColorHex(c, customColors);
      return '';
    });

    if (!rowStr.trim()) continue;

    const rawCells = splitTopLevel(rowStr, 'cell');
    const cells: ParsedTableCell[] = [];

    for (let rawCell of rawCells) {
      let cell = rawCell.trim();
      let bgColor = rowColor;
      let textColor: string | undefined;
      let colSpan = 1;
      let alignOverride: AlignmentKey | undefined;

      // \multicolumn{n}{align}{content}
      const mcMatch = /^\\multicolumn\s*\{(\d+)\}\s*\{([^}]*)\}\s*\{/.exec(cell);
      if (mcMatch) {
        const grp = readBracedGroup(cell, mcMatch[0].length - 1);
        if (grp) {
          colSpan = Math.max(1, parseInt(mcMatch[1], 10) || 1);
          const spec = mcMatch[2];
          if (spec.includes('c')) alignOverride = 'center';
          else if (spec.includes('r')) alignOverride = 'right';
          else alignOverride = 'left';
          cell = grp.content.trim();
        }
      }

      // \cellcolor{...}
      const ccMatch = /\\cellcolor\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/.exec(cell);
      if (ccMatch) {
        bgColor = resolveColorHex(ccMatch[1], customColors, bgColor);
        cell = cell.replace(ccMatch[0], '').trim();
      }

      // Detect leading \textcolor{white}{...} when row is dark
      const tcMatch = /^\\textcolor\s*\{([^}]+)\}\s*\{/.exec(cell);
      if (tcMatch) {
        const grp = readBracedGroup(cell, tcMatch[0].length - 1);
        if (grp && grp.end >= cell.trimEnd().length) {
          textColor = resolveColorHex(tcMatch[1], customColors);
          cell = grp.content.trim();
        }
      }

      // If cell background is dark Navy/Teal/DarkBlue and no explicit textColor, default to crisp white text
      if (!textColor && bgColor && isDarkHex(bgColor)) {
        textColor = 'FFFFFF';
      }

      cells.push({
        raw: cell.replace(/\\centering|\\raggedright|\\raggedleft|\\arraybackslash/g, '').trim(),
        bgColor,
        textColor,
        colSpan,
        alignOverride,
      });
    }

    if (cells.length > 0 && cells.some((c) => c.raw.length > 0 || c.bgColor)) {
      rows.push({
        rowColor,
        cells,
        isHeaderHint: rIdx === 0 || (Boolean(rowColor) && isDarkHex(rowColor!)),
      });
    }
  }

  return rows;
}

function isDarkHex(hex: string): boolean {
  const c = hex.replace(/^#/, '');
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum < 135;
}

// ---------------------------------------------------------------------------
// Parse tcolorbox key=value options (colback, colframe, title, leftrule)
// ---------------------------------------------------------------------------

function parseTcolorboxOptions(optStr: string, customColors: Map<string, string>): {
  bgColor: string;
  borderColor: string;
  title?: string;
  leftAccentOnly: boolean;
} {
  let bgColor = 'F8FAFC';
  let borderColor = '0F2D59';
  let title: string | undefined;
  let leftAccentOnly = false;

  const cbMatch = /colback\s*=\s*([^,\]]+)/i.exec(optStr);
  if (cbMatch) bgColor = resolveColorHex(cbMatch[1], customColors, bgColor) || bgColor;

  const cfMatch = /colframe\s*=\s*([^,\]]+)/i.exec(optStr);
  if (cfMatch) borderColor = resolveColorHex(cfMatch[1], customColors, borderColor) || borderColor;

  const titleMatch = /title\s*=\s*(\{[^}]*\}|[^,\]]+)/i.exec(optStr);
  if (titleMatch) {
    title = titleMatch[1].replace(/^\{|\}$/g, '').trim();
  }

  if (/leftrule\s*=|boxrule\s*=\s*0(pt|mm|cm)/i.test(optStr)) {
    leftAccentOnly = true;
  }

  return { bgColor, borderColor, title, leftAccentOnly };
}

function looksLikeEquationOnly(inner: string): boolean {
  const t = inner.trim();
  return (
    /^(?:\$\$[\s\S]*\$\$|\\\[[\s\S]*\\\]|\\begin\{(?:equation|align|gather)\*?\}[\s\S]*\\end\{(?:equation|align|gather)\*?\})$/.test(
      t,
    )
  );
}

// ---------------------------------------------------------------------------
// Core Recursive Document Block Parser
// ---------------------------------------------------------------------------

interface ParseCtx {
  customColors: Map<string, string>;
  meta: LatexMeta;
  equationCount: number;
  tableCount: number;
  headingCount: number;
  calloutCount: number;
  figureCount: number;
  referenceCount: number;
  inReferences: boolean;
}

function parseBodyBlocks(rawBody: string, ctx: ParseCtx): LatexBlock[] {
  const blocks: LatexBlock[] = [];
  let body = precleanLaTeX(rawBody);
  let i = 0;
  let paraBuf = '';

  const flushPara = () => {
    const cleaned = paraBuf
      .replace(/\s+/g, ' ')
      .replace(/\\(noindent|centering|raggedright|raggedleft|arraybackslash|small|scriptsize|footnotesize|normalsize|large|Large|LARGE|huge|Huge|tiny|medskip|bigskip|smallskip|hfill|vfill|relax|begingroup|endgroup)/g, '')
      .trim();
    paraBuf = '';
    if (!cleaned) return;

    // Split by explicit \par tokens
    const subParts = cleaned.split(/\\par\b/).map((s) => s.trim()).filter(Boolean);
    for (const part of subParts) {
      // Detect reference items like [1] Author...
      const isRef = ctx.inReferences && /^\[\d+\]\s+/.test(part);
      if (isRef) ctx.referenceCount++;
      blocks.push({ type: 'paragraph', text: part, hanging: isRef });
    }
  };

  while (i < body.length) {
    // 1. Display math $$ ... $$
    if (body[i] === '$' && body[i + 1] === '$') {
      flushPara();
      const end = body.indexOf('$$', i + 2);
      if (end !== -1) {
        const latex = body.slice(i + 2, end).trim();
        if (latex) {
          ctx.equationCount++;
          blocks.push({ type: 'math', latex });
        }
        i = end + 2;
        continue;
      }
    }

    // 2. Display math \[ ... \]
    if (body[i] === '\\' && body[i + 1] === '[') {
      flushPara();
      const end = body.indexOf('\\]', i + 2);
      if (end !== -1) {
        const latex = body.slice(i + 2, end).trim();
        if (latex) {
          ctx.equationCount++;
          blocks.push({ type: 'math', latex });
        }
        i = end + 2;
        continue;
      }
    }

    // 3. Explicit page breaks (\newpage, \clearpage, \pagebreak)
    const pbMatch = /^\\(newpage|clearpage|cleardoublepage|pagebreak)\b/.exec(body.slice(i));
    if (pbMatch) {
      flushPara();
      blocks.push({ type: 'pagebreak' });
      i += pbMatch[0].length;
      continue;
    }

    // 4. \maketitle
    if (body.startsWith('\\maketitle', i)) {
      flushPara();
      if (ctx.meta.title || ctx.meta.author || ctx.meta.date) {
        blocks.push({ type: 'title', meta: ctx.meta });
      }
      i += '\\maketitle'.length;
      continue;
    }

    // 5. Custom & standard headings: \anrfsec, \anrfsubsec, \section, \subsection, \subsubsection, \chapter
    const headMatch = /^\\(anrfsec|anrfsubsec|chapter|section|subsection|subsubsection)(\*)?\s*\{/.exec(
      body.slice(i),
    );
    if (headMatch) {
      flushPara();
      const cmd = headMatch[1];
      const starred = Boolean(headMatch[2]) || cmd.startsWith('anrf');
      const level: 1 | 2 | 3 =
        cmd === 'subsubsection'
          ? 3
          : cmd === 'subsection' || cmd === 'anrfsubsec'
            ? 2
            : 1;
      const grp = readBracedGroup(body, i + headMatch[0].length - 1);
      if (grp) {
        const titleText = grp.content.trim();
        ctx.headingCount++;
        const plainHead = stripInlineCommandsForPlain(titleText).replace(/^\d+(?:\.\d+)*\.?\s*/, '').trim();
        if (/^(references|bibliography|cited works)$/i.test(plainHead)) {
          ctx.inReferences = true;
        } else if (level === 1) {
          ctx.inReferences = false;
        }
        blocks.push({ type: 'heading', level, text: titleText, numbered: !starred });
        i = grp.end;
        continue;
      }
    }

    // 6. \caption{...} outside figure (e.g. inside table float)
    const capMatch = /^\\caption\s*(?:\[[^\]]*\])?\s*\{/.exec(body.slice(i));
    if (capMatch) {
      flushPara();
      const grp = readBracedGroup(body, i + capMatch[0].length - 1);
      if (grp) {
        blocks.push({ type: 'caption', label: 'Table', text: grp.content.trim() });
        i = grp.end;
        continue;
      }
    }

    // 7. Standalone \includegraphics (outside figure env)
    const imgMatch = /^\\includegraphics\s*(?:\[[^\]]*\])?\s*\{/.exec(body.slice(i));
    if (imgMatch) {
      flushPara();
      const grp = readBracedGroup(body, i + imgMatch[0].length - 1);
      if (grp) {
        ctx.figureCount++;
        blocks.push({
          type: 'figure',
          caption: `Illustration (${grp.content.trim()})`,
          figNumber: ctx.figureCount,
          assetHint: grp.content.trim(),
        });
        i = grp.end;
        continue;
      }
    }

    // 8. \begin{...} environments
    const envMatch = /^\\begin\s*\{([^}]+)\}/.exec(body.slice(i));
    if (envMatch) {
      const envName = envMatch[1].trim();
      const afterBegin = i + envMatch[0].length;
      const endIdx = findMatchingEnvEnd(body, afterBegin, envName);

      if (endIdx !== -1) {
        const endTagMatch = /^\\end\s*\{[^}]+\}/.exec(body.slice(endIdx));
        const endAfter = endIdx + (endTagMatch ? endTagMatch[0].length : `\\end{${envName}}`.length);
        const rawInner = body.slice(afterBegin, endIdx);

        // 8a. tcolorbox
        if (envName === 'tcolorbox') {
          flushPara();
          const opt = readBracketGroup(rawInner, 0);
          const opts = parseTcolorboxOptions(opt ? opt.content : '', ctx.customColors);
          const contentStr = opt ? rawInner.slice(opt.end).trim() : rawInner.trim();

          // Equation-style tcolorbox -> clean boxed equation!
          if (looksLikeEquationOnly(contentStr)) {
            const innerMath = contentStr
              .replace(/^\$\$|\$\$$/g, '')
              .replace(/^\\\[|\\\]$/g, '')
              .replace(/^\\begin\{(?:equation|align|gather)\*?\}/, '')
              .replace(/\\end\{(?:equation|align|gather)\*?\}$/, '')
              .replace(/\\label\s*\{[^}]*\}/g, '')
              .trim();
            ctx.equationCount++;
            blocks.push({
              type: 'math',
              latex: innerMath,
              equationNumber: ctx.equationCount,
              inBox: true,
            });
          } else {
            ctx.calloutCount++;
            const bodyBlocks = parseBodyBlocks(contentStr, ctx);
            blocks.push({
              type: 'callout',
              title: opts.title,
              bgColor: opts.bgColor,
              borderColor: opts.borderColor,
              leftAccentOnly: opts.leftAccentOnly,
              bodyBlocks,
            });
          }
          i = endAfter;
          continue;
        }

        // 8b. anrfcallout{bg}{border}{Title}
        if (envName === 'anrfcallout') {
          flushPara();
          let cursor = 0;
          const gBg = readBracedGroup(rawInner, cursor);
          cursor = gBg ? gBg.end : cursor;
          const gBorder = readBracedGroup(rawInner, cursor);
          cursor = gBorder ? gBorder.end : cursor;
          const gTitle = readBracedGroup(rawInner, cursor);
          cursor = gTitle ? gTitle.end : cursor;

          const bgColor = resolveColorHex(gBg?.content, ctx.customColors, 'F0FDFA') || 'F0FDFA';
          const borderColor = resolveColorHex(gBorder?.content, ctx.customColors, '0F766E') || '0F766E';
          const title = gTitle?.content.trim() || undefined;
          const innerContent = rawInner.slice(cursor).trim();

          ctx.calloutCount++;
          blocks.push({
            type: 'callout',
            title,
            bgColor,
            borderColor,
            leftAccentOnly: true,
            bodyBlocks: parseBodyBlocks(innerContent, ctx),
          });
          i = endAfter;
          continue;
        }

        // 8c. Tables: tabular, tabularx, longtable
        if (envName === 'tabular' || envName === 'tabularx' || envName === 'longtable') {
          flushPara();
          let cursor = 0;
          // Optional placement [t]
          const opt = readBracketGroup(rawInner, cursor);
          if (opt) cursor = opt.end;
          // tabularx has width arg {\textwidth} before column spec
          if (envName === 'tabularx') {
            const wGrp = readBracedGroup(rawInner, cursor);
            if (wGrp) cursor = wGrp.end;
          }
          const specGrp = readBracedGroup(rawInner, cursor);
          const tblBody = specGrp ? rawInner.slice(specGrp.end) : rawInner.slice(cursor);
          const { alignments, colWidthsPct } = parseTableSpec(specGrp ? specGrp.content : '');
          const rows = parseTableRows(tblBody, ctx.customColors);

          if (rows.length > 0) {
            ctx.tableCount++;
            blocks.push({ type: 'table', alignments, colWidthsPct, rows });
          }
          i = endAfter;
          continue;
        }

        // 8d. Figure environment -> clean Figure Placeholder Box
        if (envName === 'figure' || envName === 'figure*') {
          flushPara();
          ctx.figureCount++;
          const capRe = /\\caption\s*(?:\[[^\]]*\])?\s*\{/.exec(rawInner);
          let caption = '';
          if (capRe) {
            const cGrp = readBracedGroup(rawInner, capRe.index + capRe[0].length - 1);
            if (cGrp) caption = cGrp.content.trim();
          }
          const imgRe = /\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^}]+)\}/.exec(rawInner);
          blocks.push({
            type: 'figure',
            caption: caption || `Figure ${ctx.figureCount} placeholder`,
            figNumber: ctx.figureCount,
            assetHint: imgRe?.[1]?.trim(),
          });
          i = endAfter;
          continue;
        }

        // 8e. Itemize / Enumerate lists
        if (envName === 'itemize' || envName === 'enumerate') {
          flushPara();
          const opt = readBracketGroup(rawInner, 0);
          const listBody = opt ? rawInner.slice(opt.end) : rawInner;
          const items = listBody
            .split(/\\item(?:\s*\[[^\]]*\])?/)
            .map((s) => s.replace(/\s+/g, ' ').trim())
            .filter(Boolean);
          if (items.length > 0) {
            blocks.push({ type: 'list', ordered: envName === 'enumerate', items });
          }
          i = endAfter;
          continue;
        }

        // 8f. Equations / align / gather
        if (
          envName === 'equation' ||
          envName === 'equation*' ||
          envName === 'align' ||
          envName === 'align*' ||
          envName === 'gather' ||
          envName === 'gather*'
        ) {
          flushPara();
          const numbered = !envName.endsWith('*');
          ctx.equationCount++;
          const labelMatch = /\\label\s*\{([^}]+)\}/.exec(rawInner);
          const cleanMath = rawInner.replace(/\\label\s*\{[^}]*\}/g, '').trim();
          blocks.push({
            type: 'math',
            latex: cleanMath,
            label: labelMatch?.[1],
            equationNumber: numbered ? ctx.equationCount : undefined,
          });
          i = endAfter;
          continue;
        }

        // 8g. Bibliography environment
        if (envName === 'thebibliography') {
          flushPara();
          ctx.headingCount++;
          ctx.inReferences = true;
          blocks.push({ type: 'heading', level: 1, text: 'References', numbered: false });
          const opt = readBracedGroup(rawInner, 0);
          const bibBody = opt ? rawInner.slice(opt.end) : rawInner;
          const entries = bibBody.split(/\\bibitem(?:\s*\[[^\]]*\])?\s*\{[^}]*\}/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
          entries.forEach((entry, idx) => {
            ctx.referenceCount++;
            blocks.push({ type: 'paragraph', text: `[${idx + 1}] ${entry}`, hanging: true });
          });
          ctx.inReferences = false;
          i = endAfter;
          continue;
        }

        // 8h. Container / float environments (table, center, abstract, minipage, quote, flushleft, flushright)
        if (
          envName === 'table' ||
          envName === 'table*' ||
          envName === 'center' ||
          envName === 'abstract' ||
          envName === 'minipage' ||
          envName === 'quote' ||
          envName === 'flushleft' ||
          envName === 'flushright' ||
          envName === 'adjustbox' ||
          envName === 'multicols'
        ) {
          flushPara();
          let innerStr = rawInner;
          if (envName === 'table' || envName === 'table*') {
            const opt = readBracketGroup(innerStr, 0);
            if (opt) innerStr = innerStr.slice(opt.end);
          } else if (envName === 'minipage') {
            const opt = readBracketGroup(innerStr, 0);
            let cur = opt ? opt.end : 0;
            const wGrp = readBracedGroup(innerStr, cur);
            if (wGrp) cur = wGrp.end;
            innerStr = innerStr.slice(cur);
          } else if (envName === 'multicols') {
            const nGrp = readBracedGroup(innerStr, 0);
            if (nGrp) innerStr = innerStr.slice(nGrp.end);
          }
          if (envName === 'abstract') {
            blocks.push({ type: 'heading', level: 2, text: 'Abstract', numbered: false });
          }
          const nested = parseBodyBlocks(innerStr, ctx);
          blocks.push(...nested);
          i = endAfter;
          continue;
        }

        // 8i. Any unknown custom environment -> unwrap its body cleanly instead of leaking \begin{...}
        flushPara();
        const nested = parseBodyBlocks(rawInner, ctx);
        blocks.push(...nested);
        i = endAfter;
        continue;
      }
    }

    // 9. Strip standalone zero-arg layout commands inline
    if (body[i] === '\\') {
      const m = /^\\([a-zA-Z]+)/.exec(body.slice(i));
      if (m && ZERO_ARG_STRIP_CMDS.has(m[1])) {
        i += m[0].length;
        continue;
      }
    }

    // 10. Blank line ends paragraph
    if (body[i] === '\n' && /^\s*\n/.test(body.slice(i + 1))) {
      flushPara();
      const ws = /^\s+/.exec(body.slice(i));
      i += ws ? ws[0].length : 1;
      continue;
    }

    // 11. Single-newline reference entry detection ([1] Author...)
    if (
      ctx.inReferences &&
      body[i] === '\n' &&
      /^\s*\[\d+\]\s+/.test(body.slice(i + 1))
    ) {
      flushPara();
      i++;
      continue;
    }

    paraBuf += body[i];
    i++;
  }
  flushPara();

  return blocks;
}

export function parseLatexDocument(rawInput: string): ParsedLatexDoc {
  const cleaned = stripLatexComments(rawInput);
  const customColors = extractCustomColors(cleaned);

  const meta: LatexMeta = {
    title: extractCommandArg(cleaned, 'title'),
    author: extractCommandArg(cleaned, 'author').replace(/\\and/g, ', ').replace(/\s+/g, ' ').trim(),
    date: extractCommandArg(cleaned, 'date'),
  };

  let body = cleaned;
  const docStart = cleaned.match(/\\begin\s*\{document\}/);
  const docEnd = cleaned.match(/\\end\s*\{document\}/);
  if (docStart) {
    const startIdx = (docStart.index ?? 0) + docStart[0].length;
    const endIdx = docEnd?.index ?? cleaned.length;
    body = cleaned.slice(startIdx, endIdx);
  } else {
    body = body
      .replace(/\\documentclass(\[[^\]]*\])?\{[^}]*\}/g, '')
      .replace(/\\usepackage(\[[^\]]*\])?\{[^}]*\}/g, '')
      .replace(/\\(title|author|date)\s*\{[^}]*\}/g, '');
  }

  const ctx: ParseCtx = {
    customColors,
    meta,
    equationCount: 0,
    tableCount: 0,
    headingCount: 0,
    calloutCount: 0,
    figureCount: 0,
    referenceCount: 0,
    inReferences: false,
  };

  const blocks = parseBodyBlocks(body, ctx);

  if (!blocks.some((b) => b.type === 'title') && meta.title) {
    blocks.unshift({ type: 'title', meta });
  }

  const doc: ParsedLatexDoc = {
    meta,
    customColors,
    blocks,
    equationCount: ctx.equationCount,
    tableCount: ctx.tableCount,
    headingCount: ctx.headingCount,
    calloutCount: ctx.calloutCount,
    figureCount: ctx.figureCount,
    referenceCount: ctx.referenceCount,
    leakAudit: { isClean: true, leakedCommands: [], sampleMatches: [] },
  };

  doc.leakAudit = auditLatexLeaks(doc);
  return doc;
}

// ---------------------------------------------------------------------------
// Inline Tokenization (Handles nested \textbf, \textit, \textcolor, {\color}, \newline, $...$)
// ---------------------------------------------------------------------------

interface InlineToken {
  kind: 'text' | 'math' | 'linebreak';
  text?: string;
  math?: string;
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  mono?: boolean;
  color?: string;
}

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  mono?: boolean;
  color?: string;
}

function tokenizeInline(
  raw: string,
  customColors: Map<string, string>,
  baseStyle: InlineStyle = {},
): InlineToken[] {
  const tokens: InlineToken[] = [];
  let style: InlineStyle = { ...baseStyle };
  let buf = '';
  let i = 0;

  const flush = () => {
    if (!buf) return;
    tokens.push({
      kind: 'text',
      text: unescapeLatexText(buf),
      ...style,
    });
    buf = '';
  };

  while (i < raw.length) {
    // Inline math $...$
    if (raw[i] === '$' && (i === 0 || raw[i - 1] !== '\\')) {
      const end = raw.indexOf('$', i + 1);
      if (end !== -1) {
        flush();
        const expr = raw.slice(i + 1, end).trim();
        if (expr) tokens.push({ kind: 'math', math: expr, ...style });
        i = end + 1;
        continue;
      }
    }

    // Inline math \(...\)
    if (raw[i] === '\\' && raw[i + 1] === '(') {
      const end = raw.indexOf('\\)', i + 2);
      if (end !== -1) {
        flush();
        const expr = raw.slice(i + 2, end).trim();
        if (expr) tokens.push({ kind: 'math', math: expr, ...style });
        i = end + 2;
        continue;
      }
    }

    // Explicit line break \\ or \newline
    if (raw[i] === '\\' && raw[i + 1] === '\\') {
      flush();
      tokens.push({ kind: 'linebreak' });
      let next = i + 2;
      const opt = readBracketGroup(raw, next);
      if (opt) next = opt.end;
      i = next;
      continue;
    }

    if (raw.startsWith('\\newline', i) && !/[a-zA-Z]/.test(raw[i + 8] || '')) {
      flush();
      tokens.push({ kind: 'linebreak' });
      i += 8;
      continue;
    }

    // Group { \color{...} ... } or { \bfseries ... }
    if (raw[i] === '{') {
      const grp = readBracedGroup(raw, i);
      if (grp) {
        flush();
        const nested = tokenizeInline(grp.content, customColors, style);
        tokens.push(...nested);
        i = grp.end;
        continue;
      }
    }

    // Backslash commands
    if (raw[i] === '\\') {
      // Escaped literal characters
      if ('&%$_#{}'.includes(raw[i + 1] || '')) {
        buf += raw[i] + raw[i + 1];
        i += 2;
        continue;
      }

      const cmdMatch = /^\\([a-zA-Z]+\*?)/.exec(raw.slice(i));
      if (cmdMatch) {
        const cmd = cmdMatch[1];
        const after = i + cmdMatch[0].length;

        // \textcolor{color}{text}
        if (cmd === 'textcolor') {
          const gColor = readBracedGroup(raw, after);
          const gText = gColor ? readBracedGroup(raw, gColor.end) : null;
          if (gColor && gText) {
            flush();
            const hex = resolveColorHex(gColor.content, customColors, style.color);
            tokens.push(
              ...tokenizeInline(gText.content, customColors, { ...style, color: hex }),
            );
            i = gText.end;
            continue;
          }
        }

        // \color{color} (switch color for remainder of group/paragraph)
        if (cmd === 'color') {
          const gColor = readBracedGroup(raw, after);
          if (gColor) {
            flush();
            style = {
              ...style,
              color: resolveColorHex(gColor.content, customColors, style.color),
            };
            i = gColor.end;
            continue;
          }
        }

        // \colorbox{color}{text}
        if (cmd === 'colorbox') {
          const gBg = readBracedGroup(raw, after);
          const gText = gBg ? readBracedGroup(raw, gBg.end) : null;
          if (gBg && gText) {
            flush();
            tokens.push(...tokenizeInline(gText.content, customColors, { ...style, bold: true }));
            i = gText.end;
            continue;
          }
        }

        // \href{url}{text}
        if (cmd === 'href') {
          const gUrl = readBracedGroup(raw, after);
          const gText = gUrl ? readBracedGroup(raw, gUrl.end) : null;
          if (gUrl && gText) {
            flush();
            tokens.push(
              ...tokenizeInline(gText.content, customColors, {
                ...style,
                color: '0F766E',
                underline: true,
              }),
            );
            i = gText.end;
            continue;
          }
        }

        // \url{...}
        if (cmd === 'url') {
          const gUrl = readBracedGroup(raw, after);
          if (gUrl) {
            flush();
            tokens.push({
              kind: 'text',
              text: gUrl.content.trim(),
              color: '0F766E',
              underline: true,
            });
            i = gUrl.end;
            continue;
          }
        }

        // \textbf, \textit, \emph, \texttt, \underline, \textsc, \textsf
        if (
          ['textbf', 'textit', 'emph', 'texttt', 'underline', 'textsc', 'textsf', 'textrm', 'textup'].includes(
            cmd,
          )
        ) {
          const g = readBracedGroup(raw, after);
          if (g) {
            flush();
            tokens.push(
              ...tokenizeInline(g.content, customColors, {
                ...style,
                bold: style.bold || cmd === 'textbf',
                italics: style.italics || cmd === 'textit' || cmd === 'emph',
                underline: style.underline || cmd === 'underline',
                mono: style.mono || cmd === 'texttt',
              }),
            );
            i = g.end;
            continue;
          }
        }

        // \cite / \citep / \citet / \ref / \eqref / \autoref
        if (['cite', 'citep', 'citet', 'ref', 'eqref', 'autoref'].includes(cmd)) {
          const g = readBracedGroup(raw, after);
          if (g) {
            flush();
            const label = g.content.split(',').map((k) => k.trim()).filter(Boolean).join(', ');
            tokens.push({
              kind: 'text',
              text: cmd.startsWith('cite') ? `[${label}]` : cmd === 'eqref' ? `(${label})` : label,
              ...style,
              color: '3730A3',
            });
            i = g.end;
            continue;
          }
        }

        // \footnote{...} -> clean parenthetical note
        if (cmd === 'footnote') {
          const g = readBracedGroup(raw, after);
          if (g) {
            flush();
            tokens.push({ kind: 'text', text: ' (', ...style, color: '64748B' });
            tokens.push(...tokenizeInline(g.content, customColors, { ...style, color: '64748B', italics: true }));
            tokens.push({ kind: 'text', text: ')', ...style, color: '64748B' });
            i = g.end;
            continue;
          }
        }

        // Declaration switches inside text
        if (cmd === 'bfseries') {
          flush();
          style = { ...style, bold: true };
          i = after;
          continue;
        }
        if (cmd === 'itshape' || cmd === 'slshape') {
          flush();
          style = { ...style, italics: true };
          i = after;
          continue;
        }
        if (cmd === 'normalfont' || cmd === 'mdseries') {
          flush();
          style = { ...baseStyle };
          i = after;
          continue;
        }

        // Pure layout commands to ignore cleanly
        if (ZERO_ARG_STRIP_CMDS.has(cmd)) {
          i = after;
          continue;
        }
        if (ONE_ARG_STRIP_CMDS.has(cmd)) {
          let cur = after;
          const opt = readBracketGroup(raw, cur);
          if (opt) cur = opt.end;
          const g = readBracedGroup(raw, cur);
          i = g ? g.end : cur;
          continue;
        }

        // Known text symbols (\cdot, \pm, \leq, \textdegree, etc.)
        const testSym = unescapeLatexText(cmdMatch[0]);
        if (testSym !== cmdMatch[0]) {
          buf += testSym;
          i = after;
          continue;
        }
      }
    }

    buf += raw[i];
    i++;
  }
  flush();
  return tokens;
}

function stripInlineCommandsForPlain(raw: string): string {
  const toks = tokenizeInline(raw, new Map());
  return toks
    .map((t) => {
      if (t.kind === 'linebreak') return ' ';
      if (t.kind === 'math') return latexMathToUnicode(t.math || '');
      return t.text || '';
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// Raw LaTeX Leak Auditor & One-Click Auto-Stripper
// ---------------------------------------------------------------------------

function collectPlainTextFromBlocks(blocks: LatexBlock[], customColors: Map<string, string>): string[] {
  const out: string[] = [];
  for (const b of blocks) {
    if (b.type === 'title') {
      out.push(b.meta.title, b.meta.author, b.meta.date);
    } else if (b.type === 'heading' || b.type === 'caption') {
      out.push(stripInlineCommandsForPlain(b.text));
    } else if (b.type === 'paragraph') {
      out.push(stripInlineCommandsForPlain(b.text));
    } else if (b.type === 'list') {
      b.items.forEach((it) => out.push(stripInlineCommandsForPlain(it)));
    } else if (b.type === 'table') {
      b.rows.forEach((r) =>
        r.cells.forEach((c) => {
          const toks = tokenizeInline(c.raw, customColors);
          out.push(
            toks
              .map((t) => (t.kind === 'math' ? latexMathToUnicode(t.math || '') : t.text || ''))
              .join(' '),
          );
        }),
      );
    } else if (b.type === 'callout') {
      if (b.title) out.push(stripInlineCommandsForPlain(b.title));
      out.push(...collectPlainTextFromBlocks(b.bodyBlocks, customColors));
    } else if (b.type === 'figure') {
      out.push(stripInlineCommandsForPlain(b.caption));
    }
  }
  return out;
}

export function auditLatexLeaks(doc: ParsedLatexDoc): LeakAuditResult {
  const plain = collectPlainTextFromBlocks(doc.blocks, doc.customColors).join('\n');
  const found = new Set<string>();
  const samples: string[] = [];

  const re = /\\[a-zA-Z]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(plain)) !== null) {
    found.add(m[0]);
    if (samples.length < 5) {
      const start = Math.max(0, m.index - 12);
      const end = Math.min(plain.length, m.index + m[0].length + 14);
      samples.push(plain.slice(start, end).replace(/\s+/g, ' ').trim());
    }
  }

  return {
    isClean: found.size === 0,
    leakedCommands: Array.from(found),
    sampleMatches: samples,
  };
}

/** One-click cleaner that strips unknown custom macros while preserving their braced text */
export function stripUnknownLatexTags(rawLatex: string, leakedCommands: string[]): string {
  let out = rawLatex;
  for (const cmd of leakedCommands) {
    const name = cmd.replace(/^\\/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Unwrap \unknown{content} -> content
    out = out.replace(new RegExp(`\\\\${name}\\s*\\{([^}]*)\\}`, 'g'), '$1');
    // Remove standalone \unknown
    out = out.replace(new RegExp(`\\\\${name}\\b`, 'g'), '');
  }
  return out;
}

// ---------------------------------------------------------------------------
// Inline Token -> docx Paragraph Children (with real bold/italic/color/math PNGs)
// ---------------------------------------------------------------------------

async function tokensToDocxChildren(
  tokens: InlineToken[],
  sizeHalfPt: number,
  defaultColor: string,
): Promise<Array<TextRun | ImageRun>> {
  const out: Array<TextRun | ImageRun> = [];

  for (const tok of tokens) {
    if (tok.kind === 'linebreak') {
      out.push(new TextRun({ break: 1 }));
      continue;
    }

    if (tok.kind === 'math' && tok.math) {
      if (isSimpleInlineMath(tok.math)) {
        out.push(
          new TextRun({
            text: latexMathToUnicode(tok.math),
            italics: true,
            size: sizeHalfPt,
            color: tok.color || defaultColor,
            font: 'Cambria Math',
          }),
        );
      } else {
        const rendered = await renderLatexToPng(tok.math, false, 280);
        if (rendered) {
          out.push(
            new ImageRun({
              type: 'png',
              data: rendered.png,
              transformation: {
                width: Math.max(10, Math.round(rendered.widthPt * 0.72)),
                height: Math.max(10, Math.round(rendered.heightPt * 0.72)),
              },
            }),
          );
        } else {
          out.push(
            new TextRun({
              text: latexMathToUnicode(tok.math),
              italics: true,
              size: sizeHalfPt,
              color: tok.color || defaultColor,
              font: 'Cambria Math',
            }),
          );
        }
      }
      continue;
    }

    if (tok.text) {
      out.push(
        new TextRun({
          text: tok.text,
          bold: tok.bold,
          italics: tok.italics,
          underline: tok.underline ? {} : undefined,
          font: tok.mono ? 'Consolas' : 'Calibri',
          size: tok.mono ? Math.max(16, sizeHalfPt - 2) : sizeHalfPt,
          color: tok.color || defaultColor,
        }),
      );
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// AST Blocks -> Native Word Elements
// ---------------------------------------------------------------------------

async function blocksToDocxElements(
  blocks: LatexBlock[],
  customColors: Map<string, string>,
  counters: { h1: number; h2: number; h3: number },
  compact = false,
): Promise<Array<Paragraph | Table>> {
  const out: Array<Paragraph | Table> = [];

  for (const block of blocks) {
    if (block.type === 'pagebreak') {
      out.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    if (block.type === 'title') {
      // Polished Navy top title banner
      const bannerChildren: Paragraph[] = [];
      if (block.meta.title) {
        bannerChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 80 },
            children: await tokensToDocxChildren(
              tokenizeInline(block.meta.title, customColors, { bold: true, color: 'FFFFFF' }),
              32,
              'FFFFFF',
            ),
          }),
        );
      }
      if (block.meta.author) {
        bannerChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: await tokensToDocxChildren(
              tokenizeInline(block.meta.author, customColors, { color: 'E2E8F0' }),
              21,
              'E2E8F0',
            ),
          }),
        );
      }
      if (block.meta.date) {
        bannerChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: await tokensToDocxChildren(
              tokenizeInline(block.meta.date, customColors, { italics: true, color: 'CBD5E1' }),
              19,
              'CBD5E1',
            ),
          }),
        );
      }
      out.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { fill: '0F2D59', type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 200, bottom: 180, left: 260, right: 260 },
                  borders: {
                    top: { style: BorderStyle.NONE, size: 0, color: '0F2D59' },
                    left: { style: BorderStyle.NONE, size: 0, color: '0F2D59' },
                    right: { style: BorderStyle.NONE, size: 0, color: '0F2D59' },
                    bottom: { style: BorderStyle.SINGLE, size: 18, color: '0F766E' },
                  },
                  children: bannerChildren,
                }),
              ],
            }),
          ],
        }),
      );
      out.push(new Paragraph({ spacing: { after: 180 }, children: [] }));
      continue;
    }

    if (block.type === 'heading') {
      let prefix = '';
      const alreadyNumbered = /^\d+(?:\.\d+)*\.?\s+/.test(block.text.trim());
      if (block.numbered && !alreadyNumbered) {
        if (block.level === 1) {
          counters.h1++;
          counters.h2 = 0;
          counters.h3 = 0;
          prefix = `${counters.h1}. `;
        } else if (block.level === 2) {
          counters.h2++;
          counters.h3 = 0;
          prefix = `${counters.h1}.${counters.h2} `;
        } else {
          counters.h3++;
          prefix = `${counters.h1}.${counters.h2}.${counters.h3} `;
        }
      }

      const color = block.level === 1 ? '0F2D59' : block.level === 2 ? '0F766E' : '334155';
      const size = block.level === 1 ? 27 : block.level === 2 ? 23 : 21;
      const headingLevel =
        block.level === 1
          ? HeadingLevel.HEADING_1
          : block.level === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;

      const textToks = tokenizeInline(`${prefix}${block.text}`, customColors, { bold: true, color });
      out.push(
        new Paragraph({
          heading: headingLevel,
          spacing: {
            before: block.level === 1 ? 260 : 180,
            after: block.level === 1 ? 90 : 60,
          },
          border:
            block.level === 1
              ? { bottom: { style: BorderStyle.SINGLE, size: 8, color: '0F2D59', space: 4 } }
              : undefined,
          children: await tokensToDocxChildren(textToks, size, color),
        }),
      );
      continue;
    }

    if (block.type === 'caption') {
      const toks = tokenizeInline(block.text, customColors, { italics: true, color: '475569' });
      out.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 100, after: 80 },
          children: [
            new TextRun({ text: `${block.label}: `, bold: true, italics: true, size: 19, color: '0F2D59', font: 'Calibri' }),
            ...(await tokensToDocxChildren(toks, 19, '475569')),
          ],
        }),
      );
      continue;
    }

    if (block.type === 'paragraph') {
      const toks = tokenizeInline(block.text, customColors);
      out.push(
        new Paragraph({
          alignment: block.centered ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: compact ? 70 : 110, line: 268 },
          indent: block.hanging ? { left: 400, hanging: 400 } : undefined,
          children: await tokensToDocxChildren(toks, compact ? 20 : 21, '1E293B'),
        }),
      );
      continue;
    }

    if (block.type === 'list') {
      for (const item of block.items) {
        const toks = tokenizeInline(item, customColors);
        out.push(
          new Paragraph({
            numbering: {
              reference: block.ordered ? 'numbered-list' : 'bullet-list',
              level: 0,
            },
            spacing: { after: 60, line: 256 },
            children: await tokensToDocxChildren(toks, compact ? 20 : 21, '1E293B'),
          }),
        );
      }
      continue;
    }

    if (block.type === 'callout') {
      const innerElements: Array<Paragraph | Table> = [];
      if (block.title) {
        innerElements.push(
          new Paragraph({
            spacing: { after: 70 },
            children: await tokensToDocxChildren(
              tokenizeInline(block.title, customColors, { bold: true, color: block.borderColor }),
              21,
              block.borderColor,
            ),
          }),
        );
      }
      const bodyEls = await blocksToDocxElements(block.bodyBlocks, customColors, counters, true);
      innerElements.push(...bodyEls);
      if (innerElements.length === 0) {
        innerElements.push(new Paragraph({ children: [] }));
      }

      const subtleBorder = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
      const leftAccent = { style: BorderStyle.SINGLE, size: 22, color: block.borderColor };

      out.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { fill: block.bgColor, type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 120, bottom: 120, left: 190, right: 170 },
                  borders: {
                    top: block.leftAccentOnly ? subtleBorder : { style: BorderStyle.SINGLE, size: 8, color: block.borderColor },
                    bottom: block.leftAccentOnly ? subtleBorder : { style: BorderStyle.SINGLE, size: 8, color: block.borderColor },
                    left: leftAccent,
                    right: block.leftAccentOnly ? subtleBorder : { style: BorderStyle.SINGLE, size: 8, color: block.borderColor },
                  },
                  children: innerElements,
                }),
              ],
            }),
          ],
        }),
      );
      out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
      continue;
    }

    if (block.type === 'figure') {
      const capToks = tokenizeInline(block.caption, customColors, { italics: true, color: '475569' });
      out.push(
        new Table({
          width: { size: 92, type: WidthType.PERCENTAGE },
          alignment: AlignmentType.CENTER,
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 200, bottom: 180, left: 220, right: 220 },
                  borders: {
                    top: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                    bottom: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                    left: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                    right: { style: BorderStyle.DASHED, size: 6, color: '94A3B8' },
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { after: 80 },
                      children: [
                        new TextRun({
                          text: `[ Figure ${block.figNumber} Placeholder${block.assetHint ? ` — ${block.assetHint}` : ''} ]`,
                          bold: true,
                          font: 'Calibri',
                          size: 19,
                          color: '64748B',
                        }),
                      ],
                    }),
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new TextRun({
                          text: `Fig. ${block.figNumber}: `,
                          bold: true,
                          italics: true,
                          size: 19,
                          color: '0F2D59',
                          font: 'Calibri',
                        }),
                        ...(await tokensToDocxChildren(capToks, 19, '475569')),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      );
      out.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
      continue;
    }

    if (block.type === 'table') {
      const colCount = Math.max(
        1,
        ...block.rows.map((r) => r.cells.reduce((sum, c) => sum + c.colSpan, 0)),
      );
      const totalDxa = 9360;
      const pcts =
        block.colWidthsPct.length === colCount
          ? block.colWidthsPct
          : Array.from({ length: colCount }, () => Math.floor(100 / colCount));
      const pctSum = pcts.reduce((a, b) => a + b, 0) || 100;
      const colWidthsDxa = pcts.map((p) => Math.floor((p / pctSum) * totalDxa));

      const tableRows: TableRow[] = [];
      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        const row = block.rows[rIdx];
        const isFirstRow = rIdx === 0;
        const cells: TableCell[] = [];
        let colCursor = 0;

        for (const c of row.cells) {
          const span = Math.min(c.colSpan, colCount - colCursor);
          const spanWidth = colWidthsDxa
            .slice(colCursor, colCursor + span)
            .reduce((a, b) => a + b, 0);
          const alignKey = c.alignOverride || block.alignments[colCursor] || 'left';
          const alignment =
            alignKey === 'center'
              ? AlignmentType.CENTER
              : alignKey === 'right'
                ? AlignmentType.RIGHT
                : AlignmentType.LEFT;

          const defaultFill = isFirstRow ? '0F2D59' : rIdx % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
          const bgFill = c.bgColor || defaultFill;
          const darkBg = isDarkHex(bgFill);
          const textColor = c.textColor || (darkBg ? 'FFFFFF' : '1E293B');

          const toks = tokenizeInline(c.raw, customColors, {
            bold: isFirstRow || Boolean(row.isHeaderHint),
            color: textColor,
          });

          cells.push(
            new TableCell({
              columnSpan: span > 1 ? span : undefined,
              width: { size: Math.max(400, spanWidth), type: WidthType.DXA },
              shading: { fill: bgFill, type: ShadingType.CLEAR, color: 'auto' },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 85, bottom: 85, left: 120, right: 120 },
              borders: {
                top: { style: BorderStyle.SINGLE, size: isFirstRow ? 8 : 4, color: isFirstRow ? '0F2D59' : 'CBD5E1' },
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: rIdx === block.rows.length - 1 ? 8 : 4,
                  color: isFirstRow ? '0F2D59' : 'CBD5E1',
                },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
              },
              children: [
                new Paragraph({
                  alignment,
                  spacing: { after: 0, line: 230 },
                  children: await tokensToDocxChildren(toks, 19, textColor),
                }),
              ],
            }),
          );
          colCursor += span;
        }

        // Pad missing trailing cells so Word table grid stays perfectly aligned
        while (colCursor < colCount) {
          const defaultFill = isFirstRow ? '0F2D59' : rIdx % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
          cells.push(
            new TableCell({
              width: { size: Math.max(400, colWidthsDxa[colCursor] || 1000), type: WidthType.DXA },
              shading: { fill: row.rowColor || defaultFill, type: ShadingType.CLEAR, color: 'auto' },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
              },
              children: [new Paragraph({ children: [] })],
            }),
          );
          colCursor++;
        }

        tableRows.push(new TableRow({ children: cells, tableHeader: isFirstRow }));
      }

      out.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        }),
      );
      out.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
      continue;
    }

    if (block.type === 'math') {
      const rendered = await renderLatexToPng(block.latex, true, 520);
      const mathChild = rendered
        ? new ImageRun({
            type: 'png',
            data: rendered.png,
            transformation: {
              width: Math.round(rendered.widthPt * 0.85),
              height: Math.round(rendered.heightPt * 0.85),
            },
          })
        : new TextRun({
            text: latexMathToUnicode(block.latex),
            italics: true,
            size: 22,
            color: '0F172A',
            font: 'Cambria Math',
          });

      const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
      const boxBorder = { style: BorderStyle.SINGLE, size: 8, color: '0F766E' };
      const boxFill = block.inBox ? 'F0FDFA' : 'FFFFFF';

      out.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: block.equationNumber ? 88 : 100, type: WidthType.PERCENTAGE },
                  shading: { fill: boxFill, type: ShadingType.CLEAR, color: 'auto' },
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: block.inBox ? 130 : 70, bottom: block.inBox ? 130 : 70, left: 160, right: 80 },
                  borders: block.inBox
                    ? { top: boxBorder, bottom: boxBorder, left: boxBorder, right: noBorder }
                    : { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { after: 0 },
                      children: [mathChild],
                    }),
                  ],
                }),
                ...(block.equationNumber
                  ? [
                      new TableCell({
                        width: { size: 12, type: WidthType.PERCENTAGE },
                        shading: { fill: boxFill, type: ShadingType.CLEAR, color: 'auto' },
                        verticalAlign: VerticalAlign.CENTER,
                        margins: { top: 70, bottom: 70, left: 40, right: 120 },
                        borders: block.inBox
                          ? { top: boxBorder, bottom: boxBorder, left: noBorder, right: boxBorder }
                          : { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            spacing: { after: 0 },
                            children: [
                              new TextRun({
                                text: `(${block.equationNumber})`,
                                size: 20,
                                bold: true,
                                font: 'Calibri',
                                color: '475569',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
          ],
        }),
      );
      out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
    }
  }

  return out;
}

export async function generateDocxFromLatex(rawLatex: string): Promise<{
  blob: Blob;
  parsed: ParsedLatexDoc;
}> {
  const parsed = parseLatexDocument(rawLatex);
  const counters = { h1: 0, h2: 0, h3: 0 };
  const children = await blocksToDocxElements(parsed.blocks, parsed.customColors, counters, false);

  const doc = new Document({
    creator: 'ScholarKit (Built by Slock Ahuja)',
    title: parsed.meta.title || 'ScholarKit Document',
    numbering: {
      config: [
        {
          reference: 'bullet-list',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 500, hanging: 240 } } },
            },
          ],
        },
        {
          reference: 'numbered-list',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 500, hanging: 260 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 960, right: 960, bottom: 960, left: 960 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return { blob, parsed };
}

// ---------------------------------------------------------------------------
// Styled Word-Like Live Preview HTML Generator (Matches exported .docx!)
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderInlineHtml(raw: string, customColors: Map<string, string>, baseStyle: InlineStyle = {}): string {
  const tokens = tokenizeInline(raw, customColors, baseStyle);
  return tokens
    .map((tok) => {
      if (tok.kind === 'linebreak') return '<br />';
      if (tok.kind === 'math' && tok.math) {
        try {
          return katex.renderToString(tok.math, { throwOnError: false, displayMode: false });
        } catch {
          return `<span class="italic font-serif">${escapeHtml(latexMathToUnicode(tok.math))}</span>`;
        }
      }
      let txt = escapeHtml(tok.text || '');
      if (!txt) return '';
      const styles: string[] = [];
      if (tok.color) styles.push(`color:#${tok.color}`);
      if (tok.mono) {
        return `<code class="font-mono text-[0.88em] px-1 rounded bg-slate-100 dark:bg-zinc-800" style="${styles.join(';')}">${txt}</code>`;
      }
      if (tok.bold) txt = `<strong>${txt}</strong>`;
      if (tok.italics) txt = `<em>${txt}</em>`;
      if (tok.underline) txt = `<u>${txt}</u>`;
      return styles.length > 0 ? `<span style="${styles.join(';')}">${txt}</span>` : txt;
    })
    .join('');
}

function renderBlocksHtml(
  blocks: LatexBlock[],
  customColors: Map<string, string>,
  counters: { h1: number; h2: number; h3: number },
): string {
  const parts: string[] = [];

  for (const block of blocks) {
    if (block.type === 'pagebreak') {
      parts.push(
        `<div class="my-5 flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-zinc-500">
          <span class="flex-1 border-t border-dashed border-slate-300 dark:border-zinc-700"></span>
          <span>Page Break</span>
          <span class="flex-1 border-t border-dashed border-slate-300 dark:border-zinc-700"></span>
        </div>`,
      );
    } else if (block.type === 'title') {
      parts.push(
        `<header class="rounded-lg bg-[#0F2D59] border-b-4 border-[#0F766E] px-5 py-4 text-center mb-5 shadow-sm">`,
      );
      if (block.meta.title) {
        parts.push(
          `<h1 class="text-lg font-bold tracking-tight text-white leading-snug">${renderInlineHtml(block.meta.title, customColors, { color: 'FFFFFF' })}</h1>`,
        );
      }
      if (block.meta.author) {
        parts.push(
          `<p class="mt-1.5 text-xs text-slate-200">${renderInlineHtml(block.meta.author, customColors, { color: 'E2E8F0' })}</p>`,
        );
      }
      if (block.meta.date) {
        parts.push(
          `<p class="mt-0.5 text-[11px] italic text-slate-300">${renderInlineHtml(block.meta.date, customColors, { color: 'CBD5E1' })}</p>`,
        );
      }
      parts.push(`</header>`);
    } else if (block.type === 'heading') {
      let prefix = '';
      const alreadyNumbered = /^\d+(?:\.\d+)*\.?\s+/.test(block.text.trim());
      if (block.numbered && !alreadyNumbered) {
        if (block.level === 1) {
          counters.h1++; counters.h2 = 0; counters.h3 = 0; prefix = `${counters.h1}. `;
        } else if (block.level === 2) {
          counters.h2++; counters.h3 = 0; prefix = `${counters.h1}.${counters.h2} `;
        } else {
          counters.h3++; prefix = `${counters.h1}.${counters.h2}.${counters.h3} `;
        }
      }
      if (block.level === 1) {
        parts.push(
          `<h2 class="mt-5 mb-2 pb-1 border-b-2 border-[#0F2D59] dark:border-indigo-400 text-[15px] font-bold text-[#0F2D59] dark:text-indigo-300">${renderInlineHtml(prefix + block.text, customColors)}</h2>`,
        );
      } else if (block.level === 2) {
        parts.push(
          `<h3 class="mt-4 mb-1.5 text-[13.5px] font-bold text-[#0F766E] dark:text-teal-400">${renderInlineHtml(prefix + block.text, customColors)}</h3>`,
        );
      } else {
        parts.push(
          `<h4 class="mt-3 mb-1 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">${renderInlineHtml(prefix + block.text, customColors)}</h4>`,
        );
      }
    } else if (block.type === 'caption') {
      parts.push(
        `<p class="mt-3 mb-1.5 text-center text-[11.5px] italic text-slate-600 dark:text-slate-400"><strong class="text-[#0F2D59] dark:text-indigo-300">${escapeHtml(block.label)}:</strong> ${renderInlineHtml(block.text, customColors)}</p>`,
      );
    } else if (block.type === 'paragraph') {
      const hangCls = block.hanging ? 'pl-6 -indent-6 text-[12px]' : 'text-[12.5px]';
      parts.push(
        `<p class="mb-2.5 leading-relaxed text-slate-800 dark:text-slate-200 ${hangCls}">${renderInlineHtml(block.text, customColors)}</p>`,
      );
    } else if (block.type === 'list') {
      const tag = block.ordered ? 'ol' : 'ul';
      const cls = block.ordered ? 'list-decimal' : 'list-disc';
      parts.push(`<${tag} class="${cls} pl-5 mb-3 space-y-1 text-[12.5px] text-slate-800 dark:text-slate-200">`);
      for (const item of block.items) {
        parts.push(`<li class="leading-relaxed">${renderInlineHtml(item, customColors)}</li>`);
      }
      parts.push(`</${tag}>`);
    } else if (block.type === 'callout') {
      parts.push(
        `<div class="my-3 rounded-r-lg border border-slate-200 dark:border-zinc-700 px-4 py-3 text-[12px]" style="background:#${block.bgColor};border-left:5px solid #${block.borderColor};color:#1E293B;">`,
      );
      if (block.title) {
        parts.push(
          `<div class="font-bold mb-1 text-[12.5px]" style="color:#${block.borderColor};">${renderInlineHtml(block.title, customColors, { bold: true, color: block.borderColor })}</div>`,
        );
      }
      // Keep callout body text readable dark ink on light pastel callout boxes
      parts.push(
        `<div class="[&_p]:!text-slate-800 [&_li]:!text-slate-800 [&_p:last-child]:mb-0">${renderBlocksHtml(block.bodyBlocks, customColors, counters)}</div>`,
      );
      parts.push(`</div>`);
    } else if (block.type === 'figure') {
      parts.push(
        `<figure class="my-4 mx-auto max-w-[92%] rounded-lg border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900/60 px-4 py-5 text-center">
          <div class="text-[11px] font-mono font-semibold text-slate-500 dark:text-zinc-400">[ Figure ${block.figNumber} Placeholder${block.assetHint ? ` · ${escapeHtml(block.assetHint)}` : ''} ]</div>
          <figcaption class="mt-2 text-[11.5px] italic text-slate-600 dark:text-slate-300"><strong class="text-[#0F2D59] dark:text-indigo-300">Fig. ${block.figNumber}:</strong> ${renderInlineHtml(block.caption, customColors)}</figcaption>
        </figure>`,
      );
    } else if (block.type === 'table') {
      parts.push(`<div class="my-3 overflow-x-auto"><table class="w-full border-collapse text-[11.5px] rounded overflow-hidden">`);
      block.rows.forEach((row, rIdx) => {
        const isFirst = rIdx === 0;
        parts.push(`<tr>`);
        row.cells.forEach((cell, cIdx) => {
          const alignKey = cell.alignOverride || block.alignments[cIdx] || 'left';
          const bg = cell.bgColor || (isFirst ? '0F2D59' : rIdx % 2 === 0 ? 'F8FAFC' : 'FFFFFF');
          const fg = cell.textColor || (isDarkHex(bg) ? 'FFFFFF' : '1E293B');
          const tag = isFirst ? 'th' : 'td';
          const spanAttr = cell.colSpan > 1 ? ` colspan="${cell.colSpan}"` : '';
          parts.push(
            `<${tag}${spanAttr} class="border border-slate-300/80 px-2.5 py-1.5 ${isFirst ? 'font-bold' : ''}" style="text-align:${alignKey};background:#${bg};color:#${fg};">${renderInlineHtml(cell.raw, customColors, { color: fg, bold: isFirst })}</${tag}>`,
          );
        });
        parts.push(`</tr>`);
      });
      parts.push(`</table></div>`);
    } else if (block.type === 'math') {
      let rendered = '';
      try {
        rendered = katex.renderToString(block.latex, { throwOnError: false, displayMode: true });
      } catch {
        rendered = `<code>${escapeHtml(block.latex)}</code>`;
      }
      const boxCls = block.inBox
        ? 'rounded-lg border border-[#0F766E] bg-[#F0FDFA] text-slate-900 px-4 py-3'
        : 'py-2';
      parts.push(
        `<div class="my-3 flex items-center gap-3 overflow-x-auto ${boxCls}">
          <div class="flex-1 text-center">${rendered}</div>
          ${block.equationNumber ? `<span class="font-mono text-[11px] font-semibold text-slate-500 shrink-0">(${block.equationNumber})</span>` : ''}
        </div>`,
      );
    }
  }

  return parts.join('\n');
}

export function renderLatexDocumentToHtml(parsed: ParsedLatexDoc): string {
  const counters = { h1: 0, h2: 0, h3: 0 };
  return renderBlocksHtml(parsed.blocks, parsed.customColors, counters);
}

export function buildCleanClipboardHtml(parsed: ParsedLatexDoc): string {
  const counters = { h1: 0, h2: 0, h3: 0 };
  return `<div style="font-family:Calibri,Arial,sans-serif;color:#1e293b;line-height:1.5;">${renderBlocksHtml(parsed.blocks, parsed.customColors, counters)}</div>`;
}
