import { useMemo, useRef, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  Plus,
  Trash2,
  Download,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Wand2,
} from 'lucide-react';
import { PrismaState, ThemeMode } from '../../types';
import { SAMPLE_PRISMA_STATE } from '../../data/tools';

interface PrismaScreenerProps {
  state: PrismaState;
  theme: ThemeMode;
  onChange: (next: PrismaState) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    if (`${current} ${words[i]}`.length <= maxChars) {
      current = `${current} ${words[i]}`;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export default function PrismaScreener({
  state,
  theme,
  onChange,
  onNotify,
}: PrismaScreenerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const metrics = useMemo(() => {
    const identifiedTotal =
      Math.max(0, state.identifiedDb) + Math.max(0, state.identifiedRegisters);
    const removedBeforeScreen =
      Math.max(0, state.duplicatesRemoved) +
      Math.max(0, state.autoIneligible) +
      Math.max(0, state.otherRemoved);
    const recordsScreened = identifiedTotal - removedBeforeScreen;
    const reportsSought = recordsScreened - Math.max(0, state.screenedExcluded);
    const reportsAssessed = reportsSought - Math.max(0, state.reportsNotRetrieved);
    const reasonsSum = state.exclusionReasons.reduce(
      (acc, r) => acc + Math.max(0, r.count),
      0,
    );
    const impliedIncluded = reportsAssessed - reasonsSum;
    const isBalanced =
      recordsScreened >= 0 &&
      reportsSought >= 0 &&
      reportsAssessed >= 0 &&
      impliedIncluded === Math.max(0, state.includedStudies);

    return {
      identifiedTotal,
      removedBeforeScreen,
      recordsScreened,
      reportsSought,
      reportsAssessed,
      reasonsSum,
      impliedIncluded,
      isBalanced,
    };
  }, [state]);

  const setField = (key: keyof Omit<PrismaState, 'exclusionReasons'>, val: string) => {
    const num = Math.max(0, Math.floor(Number(val) || 0));
    onChange({ ...state, [key]: num });
  };

  const handleUpdateReason = (id: string, patch: { label?: string; count?: number }) => {
    onChange({
      ...state,
      exclusionReasons: state.exclusionReasons.map((r) =>
        r.id === id ? { ...r, ...patch } : r,
      ),
    });
  };

  const handleAddReason = () => {
    onChange({
      ...state,
      exclusionReasons: [
        ...state.exclusionReasons,
        {
          id: `r-${Date.now()}`,
          label: 'Custom exclusion reason',
          count: 0,
        },
      ],
    });
  };

  const handleRemoveReason = (id: string) => {
    onChange({
      ...state,
      exclusionReasons: state.exclusionReasons.filter((r) => r.id !== id),
    });
  };

  const handleAutoBalance = () => {
    const targetIncluded = Math.max(0, metrics.reportsAssessed - metrics.reasonsSum);
    onChange({ ...state, includedStudies: targetIncluded });
    onNotify(`Updated included studies to ${targetIncluded} to balance PRISMA totals.`, 'success');
  };

  // Compute dynamic height for the SVG based on exclusion reason lines
  const reasonLineCount = useMemo(() => {
    if (state.exclusionReasons.length === 0) return 1;
    return state.exclusionReasons.reduce(
      (sum, r) => sum + wrapText(`${r.label} (n = ${r.count})`, 36).length,
      0,
    );
  }, [state.exclusionReasons]);

  const svgWidth = 860;
  const excludeBoxHeight = Math.max(96, 46 + reasonLineCount * 17 + 16);
  const svgHeight = Math.max(660, 405 + excludeBoxHeight + 135);

  const isDark = theme === 'dark';
  const palette = isDark
    ? {
        bg: '#0b0e14',
        title: '#f1f5f9',
        subtitle: '#94a3b8',
        phaseBg: '#1e293b',
        phaseBorder: '#334155',
        phaseText: '#cbd5e1',
        topHeaderBg: '#f59e0b',
        topHeaderText: '#0f172a',
        boxBg: '#111827',
        boxBorder: '#475569',
        boxText: '#e2e8f0',
        boxMuted: '#94a3b8',
        includedBg: '#064e3b',
        includedBorder: '#10b981',
        includedText: '#ecfdf5',
        arrow: '#94a3b8',
      }
    : {
        bg: '#ffffff',
        title: '#0f172a',
        subtitle: '#64748b',
        phaseBg: '#dbeafe',
        phaseBorder: '#93c5fd',
        phaseText: '#1e3a8a',
        topHeaderBg: '#fbbf24',
        topHeaderText: '#0f172a',
        boxBg: '#f8fafc',
        boxBorder: '#334155',
        boxText: '#0f172a',
        boxMuted: '#475569',
        includedBg: '#ecfdf5',
        includedBorder: '#059669',
        includedText: '#064e3b',
        arrow: '#334155',
      };

  const buildStandaloneSvg = (exportLight = true) => {
    const p = exportLight
      ? {
          bg: '#ffffff',
          title: '#0f172a',
          subtitle: '#64748b',
          phaseBg: '#dbeafe',
          phaseBorder: '#93c5fd',
          phaseText: '#1e3a8a',
          topHeaderBg: '#fbbf24',
          topHeaderText: '#0f172a',
          boxBg: '#ffffff',
          boxBorder: '#334155',
          boxText: '#0f172a',
          boxMuted: '#475569',
          includedBg: '#ecfdf5',
          includedBorder: '#059669',
          includedText: '#064e3b',
          arrow: '#334155',
        }
      : palette;

    const reasonTspans: string[] = [];
    let ry = 446;
    if (state.exclusionReasons.length === 0) {
      reasonTspans.push(
        `<text x="518" y="${ry}" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxMuted}">No exclusion reasons listed</text>`,
      );
    } else {
      for (const reason of state.exclusionReasons) {
        const lines = wrapText(`• ${reason.label} (n = ${reason.count})`, 36);
        lines.forEach((line, idx) => {
          reasonTspans.push(
            `<text x="${idx === 0 ? 518 : 528}" y="${ry}" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxText}">${escapeXml(line)}</text>`,
          );
          ry += 17;
        });
      }
    }

    const assessedCenterY = 405 + Math.round(excludeBoxHeight / 2);
    const includedY = 405 + excludeBoxHeight + 48;
    const screeningPhaseHeight = 198 + excludeBoxHeight;
    const includedPhaseHeight = 96;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">
  <defs>
    <marker id="prisma-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="${p.arrow}" />
    </marker>
  </defs>
  <rect width="${svgWidth}" height="${svgHeight}" fill="${p.bg}" />
  <text x="${svgWidth / 2}" y="28" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="${p.title}">PRISMA 2020 Flow Diagram — Systematic Review</text>

  <!-- Top Header Banner -->
  <rect x="86" y="48" width="744" height="32" rx="6" fill="${p.topHeaderBg}" />
  <text x="458" y="69" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.topHeaderText}">Identification of studies via databases and registers</text>

  <!-- Phase 1: Identification -->
  <rect x="26" y="96" width="42" height="122" rx="6" fill="${p.phaseBg}" stroke="${p.phaseBorder}" stroke-width="1.2" />
  <text x="47" y="157" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11.5" font-weight="700" fill="${p.phaseText}" transform="rotate(-90 47 157)">Identification</text>

  <rect x="86" y="96" width="320" height="122" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="102" y="122" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Records identified from:</text>
  <text x="110" y="148" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxText}">Databases (n = ${state.identifiedDb.toLocaleString()})</text>
  <text x="110" y="168" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxText}">Registers (n = ${state.identifiedRegisters.toLocaleString()})</text>
  <text x="102" y="198" font-family="Inter, Arial, sans-serif" font-size="11.5" font-weight="700" fill="${p.boxMuted}">Total identified: n = ${metrics.identifiedTotal.toLocaleString()}</text>

  <rect x="500" y="96" width="330" height="122" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="516" y="122" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Records removed before screening:</text>
  <text x="524" y="148" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxText}">Duplicate records (n = ${state.duplicatesRemoved.toLocaleString()})</text>
  <text x="524" y="168" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxText}">Marked ineligible by tools (n = ${state.autoIneligible.toLocaleString()})</text>
  <text x="524" y="188" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxText}">Removed for other reasons (n = ${state.otherRemoved.toLocaleString()})</text>

  <line x1="406" y1="157" x2="498" y2="157" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />
  <line x1="246" y1="218" x2="246" y2="250" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />

  <!-- Phase 2: Screening -->
  <rect x="26" y="252" width="42" height="${screeningPhaseHeight}" rx="6" fill="${p.phaseBg}" stroke="${p.phaseBorder}" stroke-width="1.2" />
  <text x="47" y="${252 + screeningPhaseHeight / 2}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11.5" font-weight="700" fill="${p.phaseText}" transform="rotate(-90 47 ${252 + screeningPhaseHeight / 2})">Screening</text>

  <rect x="86" y="252" width="320" height="58" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="246" y="276" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Records screened</text>
  <text x="246" y="295" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxMuted}">(n = ${metrics.recordsScreened.toLocaleString()})</text>

  <rect x="500" y="252" width="330" height="58" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="665" y="276" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Records excluded</text>
  <text x="665" y="295" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxMuted}">(n = ${state.screenedExcluded.toLocaleString()})</text>

  <line x1="406" y1="281" x2="498" y2="281" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />
  <line x1="246" y1="310" x2="246" y2="332" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />

  <rect x="86" y="334" width="320" height="52" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="246" y="356" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Reports sought for retrieval</text>
  <text x="246" y="374" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxMuted}">(n = ${metrics.reportsSought.toLocaleString()})</text>

  <rect x="500" y="334" width="330" height="52" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="665" y="356" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Reports not retrieved</text>
  <text x="665" y="374" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxMuted}">(n = ${state.reportsNotRetrieved.toLocaleString()})</text>

  <line x1="406" y1="360" x2="498" y2="360" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />
  <line x1="246" y1="386" x2="246" y2="403" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />

  <rect x="86" y="405" width="320" height="${excludeBoxHeight}" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="246" y="${assessedCenterY - 8}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Reports assessed for eligibility</text>
  <text x="246" y="${assessedCenterY + 14}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="${p.boxMuted}">(n = ${metrics.reportsAssessed.toLocaleString()})</text>

  <rect x="500" y="405" width="330" height="${excludeBoxHeight}" rx="6" fill="${p.boxBg}" stroke="${p.boxBorder}" stroke-width="1.4" />
  <text x="516" y="427" font-family="Inter, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${p.boxText}">Reports excluded (n = ${metrics.reasonsSum.toLocaleString()}):</text>
  ${reasonTspans.join('\n  ')}

  <line x1="406" y1="${assessedCenterY}" x2="498" y2="${assessedCenterY}" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />
  <line x1="246" y1="${405 + excludeBoxHeight}" x2="246" y2="${includedY - 2}" stroke="${p.arrow}" stroke-width="1.5" marker-end="url(#prisma-arrow)" />

  <!-- Phase 3: Included -->
  <rect x="26" y="${includedY}" width="42" height="${includedPhaseHeight}" rx="6" fill="${p.phaseBg}" stroke="${p.phaseBorder}" stroke-width="1.2" />
  <text x="47" y="${includedY + includedPhaseHeight / 2}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11.5" font-weight="700" fill="${p.phaseText}" transform="rotate(-90 47 ${includedY + includedPhaseHeight / 2})">Included</text>

  <rect x="86" y="${includedY}" width="320" height="${includedPhaseHeight}" rx="6" fill="${p.includedBg}" stroke="${p.includedBorder}" stroke-width="2" />
  <text x="246" y="${includedY + 40}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="${p.includedText}">Studies included in review</text>
  <text x="246" y="${includedY + 66}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="800" fill="${p.includedText}">(n = ${state.includedStudies.toLocaleString()})</text>

  <text x="${svgWidth - 30}" y="${svgHeight - 16}" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="10.5" fill="${p.subtitle}">Generated by ScholarKit · PRISMA 2020 Template</text>
</svg>`;
  };

  const handleExportSvg = () => {
    const markup = buildStandaloneSvg(true);
    saveAs(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }), 'prisma-2020-flow.svg');
    onNotify('Exported publication-ready PRISMA 2020 SVG.', 'success');
  };

  const handleExport4kPng = async () => {
    setExportingPng(true);
    try {
      const markup = buildStandaloneSvg(true);
      const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const targetWidth = 3840;
        const scale = targetWidth / svgWidth;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(svgWidth * scale);
        canvas.height = Math.round(svgHeight * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((pngBlob) => {
            if (pngBlob) {
              saveAs(pngBlob, 'prisma-2020-flow-4k.png');
              onNotify('Exported crisp 4K PRISMA 2020 PNG.', 'success');
            }
            URL.revokeObjectURL(url);
            setExportingPng(false);
          }, 'image/png');
        } else {
          URL.revokeObjectURL(url);
          setExportingPng(false);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setExportingPng(false);
        onNotify('Could not rasterize PRISMA SVG — try SVG export.', 'warning');
      };
      img.src = url;
    } catch {
      setExportingPng(false);
      onNotify('PNG export failed.', 'warning');
    }
  };

  const previewReasons: Array<{ text: string; y: number; indent: boolean }> = [];
  let ry = 446;
  if (state.exclusionReasons.length === 0) {
    previewReasons.push({ text: 'No exclusion reasons listed', y: ry, indent: false });
  } else {
    for (const reason of state.exclusionReasons) {
      const lines = wrapText(`• ${reason.label} (n = ${reason.count})`, 36);
      lines.forEach((line, idx) => {
        previewReasons.push({ text: line, y: ry, indent: idx > 0 });
        ry += 17;
      });
    }
  }

  const assessedCenterY = 405 + Math.round(excludeBoxHeight / 2);
  const includedY = 405 + excludeBoxHeight + 48;
  const screeningPhaseHeight = 198 + excludeBoxHeight;
  const includedPhaseHeight = 96;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/75 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {metrics.isBalanced ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Math Balanced ({state.includedStudies} included)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              Check balance: {metrics.reportsAssessed} − {metrics.reasonsSum} ={' '}
              {metrics.impliedIncluded} (entered {state.includedStudies})
            </span>
          )}

          {!metrics.isBalanced && metrics.impliedIncluded >= 0 && (
            <button
              type="button"
              onClick={handleAutoBalance}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 transition-colors"
            >
              <Wand2 className="h-3 w-3" />
              Auto-fix Included
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_PRISMA_STATE);
              onNotify('Loaded sample PRISMA 2020 screening counts.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Load Sample
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export SVG
          </button>
          <button
            type="button"
            onClick={handleExport4kPng}
            disabled={exportingPng}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 transition-colors shadow-sm"
          >
            {exportingPng ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            4K PNG
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Editable Screener Inputs */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              1. Identification
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Databases
                <input
                  type="number"
                  min={0}
                  value={state.identifiedDb}
                  onChange={(e) => setField('identifiedDb', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Registers
                <input
                  type="number"
                  min={0}
                  value={state.identifiedRegisters}
                  onChange={(e) => setField('identifiedRegisters', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Duplicates removed
                <input
                  type="number"
                  min={0}
                  value={state.duplicatesRemoved}
                  onChange={(e) => setField('duplicatesRemoved', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Auto-ineligible
                <input
                  type="number"
                  min={0}
                  value={state.autoIneligible}
                  onChange={(e) => setField('autoIneligible', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="col-span-2 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Other reasons removed before screening
                <input
                  type="number"
                  min={0}
                  value={state.otherRemoved}
                  onChange={(e) => setField('otherRemoved', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
              2. Screening & Retrieval
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Screened excluded
                <input
                  type="number"
                  min={0}
                  value={state.screenedExcluded}
                  onChange={(e) => setField('screenedExcluded', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Reports not retrieved
                <input
                  type="number"
                  min={0}
                  value={state.reportsNotRetrieved}
                  onChange={(e) => setField('reportsNotRetrieved', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="pt-1 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Full-text exclusion reasons ({metrics.reasonsSum})
                </span>
                <button
                  type="button"
                  onClick={handleAddReason}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-700 px-2 py-0.5 text-[10.5px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto slim-scroll pr-0.5">
                {state.exclusionReasons.map((reason) => (
                  <div key={reason.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={reason.label}
                      onChange={(e) => handleUpdateReason(reason.id, { label: e.target.value })}
                      className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 py-1 text-[11.5px] text-slate-800 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={reason.count}
                      onChange={(e) =>
                        handleUpdateReason(reason.id, {
                          count: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                      className="w-16 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 py-1 text-[11.5px] font-mono text-slate-800 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveReason(reason.id)}
                      aria-label="Remove exclusion reason"
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5">
            <label className="flex items-center justify-between gap-3 text-xs font-bold text-emerald-900 dark:text-emerald-200">
              <span>3. Final Studies Included</span>
              <input
                type="number"
                min={0}
                value={state.includedStudies}
                onChange={(e) => setField('includedStudies', e.target.value)}
                className="w-24 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-sm font-mono font-bold text-emerald-900 dark:text-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </label>
          </div>
        </div>

        {/* Live Publication SVG Diagram */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Live PRISMA 2020 Flow Diagram</span>
            <span className="font-mono text-[10px] font-normal">
              Export always uses crisp white print background
            </span>
          </div>
          <div className="slim-scroll overflow-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#0b0e14] p-3">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto min-w-[540px]"
            >
              <defs>
                <marker
                  id="prisma-arrow-live"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={palette.arrow} />
                </marker>
              </defs>
              <rect width={svgWidth} height={svgHeight} fill={palette.bg} rx="8" />
              <text
                x={svgWidth / 2}
                y="28"
                textAnchor="middle"
                fontSize="15"
                fontWeight="700"
                fill={palette.title}
              >
                PRISMA 2020 Flow Diagram — Systematic Review
              </text>

              <rect x="86" y="48" width="744" height="32" rx="6" fill={palette.topHeaderBg} />
              <text
                x="458"
                y="69"
                textAnchor="middle"
                fontSize="12.5"
                fontWeight="700"
                fill={palette.topHeaderText}
              >
                Identification of studies via databases and registers
              </text>

              {/* Identification */}
              <rect
                x="26"
                y="96"
                width="42"
                height="122"
                rx="6"
                fill={palette.phaseBg}
                stroke={palette.phaseBorder}
                strokeWidth="1.2"
              />
              <text
                x="47"
                y="157"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={palette.phaseText}
                transform="rotate(-90 47 157)"
              >
                Identification
              </text>

              <rect
                x="86"
                y="96"
                width="320"
                height="122"
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="102" y="122" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Records identified from:
              </text>
              <text x="110" y="148" fontSize="12" fill={palette.boxText}>
                Databases (n = {state.identifiedDb.toLocaleString()})
              </text>
              <text x="110" y="168" fontSize="12" fill={palette.boxText}>
                Registers (n = {state.identifiedRegisters.toLocaleString()})
              </text>
              <text x="102" y="198" fontSize="11.5" fontWeight="700" fill={palette.boxMuted}>
                Total identified: n = {metrics.identifiedTotal.toLocaleString()}
              </text>

              <rect
                x="500"
                y="96"
                width="330"
                height="122"
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="516" y="122" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Records removed before screening:
              </text>
              <text x="524" y="148" fontSize="12" fill={palette.boxText}>
                Duplicate records (n = {state.duplicatesRemoved.toLocaleString()})
              </text>
              <text x="524" y="168" fontSize="12" fill={palette.boxText}>
                Marked ineligible by tools (n = {state.autoIneligible.toLocaleString()})
              </text>
              <text x="524" y="188" fontSize="12" fill={palette.boxText}>
                Removed for other reasons (n = {state.otherRemoved.toLocaleString()})
              </text>

              <line
                x1="406"
                y1="157"
                x2="498"
                y2="157"
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />
              <line
                x1="246"
                y1="218"
                x2="246"
                y2="250"
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />

              {/* Screening */}
              <rect
                x="26"
                y="252"
                width="42"
                height={screeningPhaseHeight}
                rx="6"
                fill={palette.phaseBg}
                stroke={palette.phaseBorder}
                strokeWidth="1.2"
              />
              <text
                x="47"
                y={252 + screeningPhaseHeight / 2}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={palette.phaseText}
                transform={`rotate(-90 47 ${252 + screeningPhaseHeight / 2})`}
              >
                Screening
              </text>

              <rect
                x="86"
                y="252"
                width="320"
                height="58"
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="246" y="276" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Records screened
              </text>
              <text x="246" y="295" textAnchor="middle" fontSize="12" fill={palette.boxMuted}>
                (n = {metrics.recordsScreened.toLocaleString()})
              </text>

              <rect
                x="500"
                y="252"
                width="330"
                height="58"
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="665" y="276" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Records excluded
              </text>
              <text x="665" y="295" textAnchor="middle" fontSize="12" fill={palette.boxMuted}>
                (n = {state.screenedExcluded.toLocaleString()})
              </text>

              <line
                x1="406"
                y1="281"
                x2="498"
                y2="281"
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />
              <line
                x1="246"
                y1="310"
                x2="246"
                y2="332"
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />

              <rect
                x="86"
                y="334"
                width="320"
                height="52"
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="246" y="356" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Reports sought for retrieval
              </text>
              <text x="246" y="374" textAnchor="middle" fontSize="12" fill={palette.boxMuted}>
                (n = {metrics.reportsSought.toLocaleString()})
              </text>

              <rect
                x="500"
                y="334"
                width="330"
                height="52"
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="665" y="356" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Reports not retrieved
              </text>
              <text x="665" y="374" textAnchor="middle" fontSize="12" fill={palette.boxMuted}>
                (n = {state.reportsNotRetrieved.toLocaleString()})
              </text>

              <line
                x1="406"
                y1="360"
                x2="498"
                y2="360"
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />
              <line
                x1="246"
                y1="386"
                x2="246"
                y2="403"
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />

              <rect
                x="86"
                y="405"
                width="320"
                height={excludeBoxHeight}
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text
                x="246"
                y={assessedCenterY - 8}
                textAnchor="middle"
                fontSize="12.5"
                fontWeight="700"
                fill={palette.boxText}
              >
                Reports assessed for eligibility
              </text>
              <text
                x="246"
                y={assessedCenterY + 14}
                textAnchor="middle"
                fontSize="12"
                fill={palette.boxMuted}
              >
                (n = {metrics.reportsAssessed.toLocaleString()})
              </text>

              <rect
                x="500"
                y="405"
                width="330"
                height={excludeBoxHeight}
                rx="6"
                fill={palette.boxBg}
                stroke={palette.boxBorder}
                strokeWidth="1.4"
              />
              <text x="516" y="427" fontSize="12.5" fontWeight="700" fill={palette.boxText}>
                Reports excluded (n = {metrics.reasonsSum.toLocaleString()}):
              </text>
              {previewReasons.map((r, i) => (
                <text
                  key={`${r.y}-${i}`}
                  x={r.indent ? 528 : 518}
                  y={r.y}
                  fontSize="12"
                  fill={palette.boxText}
                >
                  {r.text}
                </text>
              ))}

              <line
                x1="406"
                y1={assessedCenterY}
                x2="498"
                y2={assessedCenterY}
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />
              <line
                x1="246"
                y1={405 + excludeBoxHeight}
                x2="246"
                y2={includedY - 2}
                stroke={palette.arrow}
                strokeWidth="1.5"
                markerEnd="url(#prisma-arrow-live)"
              />

              {/* Included */}
              <rect
                x="26"
                y={includedY}
                width="42"
                height={includedPhaseHeight}
                rx="6"
                fill={palette.phaseBg}
                stroke={palette.phaseBorder}
                strokeWidth="1.2"
              />
              <text
                x="47"
                y={includedY + includedPhaseHeight / 2}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={palette.phaseText}
                transform={`rotate(-90 47 ${includedY + includedPhaseHeight / 2})`}
              >
                Included
              </text>

              <rect
                x="86"
                y={includedY}
                width="320"
                height={includedPhaseHeight}
                rx="6"
                fill={palette.includedBg}
                stroke={palette.includedBorder}
                strokeWidth="2"
              />
              <text
                x="246"
                y={includedY + 40}
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fill={palette.includedText}
              >
                Studies included in review
              </text>
              <text
                x="246"
                y={includedY + 66}
                textAnchor="middle"
                fontSize="15"
                fontWeight="800"
                fill={palette.includedText}
              >
                (n = {state.includedStudies.toLocaleString()})
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
