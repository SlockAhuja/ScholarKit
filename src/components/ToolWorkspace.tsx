import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Database, Ghost } from 'lucide-react';
import { DataMode, ScholarKitVault, ThemeMode, ToolId } from '../types';
import { TOOLS } from '../data/tools';
import LatexToWord from './tools/LatexToWord';
import MindMapStudio from './tools/MindMapStudio';
import CitationGenerator from './tools/CitationGenerator';
import BibtexCleaner from './tools/BibtexCleaner';
import WritingAnalyzer from './tools/WritingAnalyzer';
import CsvToChart from './tools/CsvToChart';
import LabStatsCalc from './tools/LabStatsCalc';
import UnitConverter from './tools/UnitConverter';
import PdfMerger from './tools/PdfMerger';
import FlashcardStudio from './tools/FlashcardStudio';
import FocusTimer from './tools/FocusTimer';
import PaperTracker from './tools/PaperTracker';
import PaperFinder, { FoundPaper } from './tools/PaperFinder';
import LitMatrix from './tools/LitMatrix';
import CitationGraph from './tools/CitationGraph';
import PrismaScreener from './tools/PrismaScreener';
import LocalPaperReader from './tools/LocalPaperReader';
import ReadinessChecker from './tools/ReadinessChecker';

interface ToolWorkspaceProps {
  toolId: ToolId;
  theme: ThemeMode;
  vault: ScholarKitVault;
  dataMode: DataMode;
  onUpdateVault: <K extends keyof ScholarKitVault>(key: K, value: ScholarKitVault[K]) => void;
  onClose: () => void;
  onSelectTool: (id: ToolId) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export default function ToolWorkspace({
  toolId,
  theme,
  vault,
  dataMode,
  onUpdateVault,
  onClose,
  onSelectTool,
  onNotify,
}: ToolWorkspaceProps) {
  const meta = TOOLS.find((t) => t.id === toolId) || TOOLS[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const accentText =
    meta.accent === 'teal'
      ? 'text-teal-700 dark:text-teal-400'
      : meta.accent === 'violet'
        ? 'text-violet-700 dark:text-violet-400'
        : meta.accent === 'amber'
          ? 'text-amber-700 dark:text-amber-400'
          : meta.accent === 'rose'
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-indigo-700 dark:text-indigo-400';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/45 dark:bg-black/75 p-2 sm:p-4 md:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
    >
      <motion.div
        key={toolId}
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.985 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-6xl overflow-hidden rounded-2xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-[#0f1117] shadow-2xl shadow-slate-900/20 dark:shadow-black/70"
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`font-semibold ${accentText}`}>{meta.category}</span>
              <span className="text-slate-300 dark:text-zinc-700">·</span>
              <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {meta.badge}
              </span>
              <span className="text-slate-300 dark:text-zinc-700 hidden sm:inline">·</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                {dataMode === 'vault' ? (
                  <>
                    <Database className="h-3 w-3 text-indigo-500" />
                    Auto-saved locally
                  </>
                ) : (
                  <>
                    <Ghost className="h-3 w-3" />
                    Ephemeral session
                  </>
                )}
              </span>
            </div>
            <h2 className="mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              {meta.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tool"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <span className="hidden sm:inline font-mono text-[10px] text-slate-400">ESC</span>
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Workspace Content */}
        <div className="slim-scroll max-h-[calc(92vh-132px)] overflow-y-auto p-5 sm:p-6">
          {toolId === 'latex' && (
            <LatexToWord
              value={vault.latexInput}
              onChange={(next) => onUpdateVault('latexInput', next)}
              onVisualizeDiagram={(src) => {
                onUpdateVault('diagramSource', src);
                onSelectTool('diagram');
                onNotify('Visualized your document in Mind Map & Block Diagram Studio.', 'success');
              }}
              onSendToReader={(src) => {
                onUpdateVault('readerSource', src);
                onSelectTool('reader');
                onNotify('Indexed your document in Local Paper Reader.', 'success');
              }}
              onSendToReadiness={(src) => {
                const stripped = src
                  .replace(/\\(documentclass|usepackage|definecolor|renewcommand|arrayrulecolor|thispagestyle|maketitle)[^\n]*/g, '')
                  .replace(/\\(begin|end)\{[^}]*\}(\[[^\]]*\])?/g, '')
                  .replace(/\\[a-zA-Z]+\*?/g, ' ')
                  .replace(/[{}]/g, '')
                  .replace(/\s{2,}/g, ' ')
                  .trim();
                onUpdateVault('readinessDraft', stripped);
                onSelectTool('readiness');
                onNotify('Sent text to Readiness Checker for submission audit.', 'success');
              }}
              onNotify={onNotify}
            />
          )}
          {toolId === 'finder' && (
            <PaperFinder
              onAddToMatrix={(paper: FoundPaper) => {
                const authorStr = paper.authors.length > 0 ? paper.authors[0].split(' ').pop() : 'Author';
                const rowId = `m-${Date.now()}`;
                onUpdateVault('matrixRows', [
                  ...vault.matrixRows,
                  {
                    id: rowId,
                    cells: {
                      paper: `${authorStr} et al. (${paper.year}) — ${paper.title}`,
                      method: paper.venue || 'See paper',
                      dataset: paper.doi ? `DOI: ${paper.doi}` : '',
                      metrics: `${paper.citedBy.toLocaleString()} citations`,
                      limits: '',
                      gap: paper.abstractText.slice(0, 140),
                    },
                  },
                ]);
                onSelectTool('matrix');
                onNotify('Added paper to Literature Comparison Matrix.', 'success');
              }}
              onAddToCitationGraph={(paper: FoundPaper) => {
                const lastName = paper.authors[0]?.split(' ').pop() || 'Paper';
                const label = `${lastName} ${paper.year}`;
                const cleanTitle = paper.title.replace(/\|/g, '—');
                const line = `${label} | ${cleanTitle} | ${paper.citedBy} | ${paper.doi} | cites: `;
                onUpdateVault(
                  'citationGraphInput',
                  vault.citationGraphInput.trim()
                    ? `${vault.citationGraphInput.trim()}\n${line}`
                    : line,
                );
                onSelectTool('citgraph');
                onNotify('Added paper node to Smart Citation Graph.', 'success');
              }}
              onAddToTracker={(paper: FoundPaper) => {
                const entry = {
                  id: `p-${Date.now()}`,
                  title: paper.title,
                  authors: paper.authors.slice(0, 3).join(', ') + (paper.authors.length > 3 ? ' et al.' : ''),
                  year: paper.year,
                  venue: paper.venue || 'Preprint',
                  status: 'To Read' as const,
                  takeaway: paper.abstractText.slice(0, 120),
                  url: paper.oaUrl || (paper.doi ? `https://doi.org/${paper.doi}` : ''),
                };
                onUpdateVault('papers', [entry, ...vault.papers]);
                onNotify('Saved paper to your Reading Tracker.', 'success');
              }}
              onNotify={onNotify}
            />
          )}
          {toolId === 'matrix' && (
            <LitMatrix
              columns={vault.matrixColumns}
              rows={vault.matrixRows}
              onChangeColumns={(cols) => onUpdateVault('matrixColumns', cols)}
              onChangeRows={(rows) => onUpdateVault('matrixRows', rows)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'citgraph' && (
            <CitationGraph
              input={vault.citationGraphInput}
              theme={theme}
              onChange={(next) => onUpdateVault('citationGraphInput', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'prisma' && (
            <PrismaScreener
              state={vault.prismaState}
              theme={theme}
              onChange={(next) => onUpdateVault('prismaState', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'reader' && (
            <LocalPaperReader
              source={vault.readerSource}
              latexSource={vault.latexInput}
              onChangeSource={(next) => onUpdateVault('readerSource', next)}
              onSendToDiagram={(src) => {
                onUpdateVault('diagramSource', src);
                onSelectTool('diagram');
                onNotify('Sent source passages to Mind Map Studio.', 'success');
              }}
              onSendToMatrix={(title, takeaway) => {
                onUpdateVault('matrixRows', [
                  ...vault.matrixRows,
                  {
                    id: `m-${Date.now()}`,
                    cells: {
                      paper: title,
                      method: 'Extracted quote',
                      dataset: '',
                      metrics: '',
                      limits: '',
                      gap: takeaway,
                    },
                  },
                ]);
                onSelectTool('matrix');
                onNotify('Added highlighted quote to Literature Matrix.', 'success');
              }}
              onNotify={onNotify}
            />
          )}
          {toolId === 'readiness' && (
            <ReadinessChecker
              value={vault.readinessDraft}
              writingDraft={vault.writingDraft}
              onChange={(next) => onUpdateVault('readinessDraft', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'diagram' && (
            <MindMapStudio
              source={vault.diagramSource}
              latexSource={vault.latexInput}
              theme={theme}
              onSourceChange={(next) => onUpdateVault('diagramSource', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'citation' && (
            <CitationGenerator
              fields={vault.citationFields}
              onChange={(next) => onUpdateVault('citationFields', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'bibtex' && (
            <BibtexCleaner
              value={vault.bibtexInput}
              onChange={(next) => onUpdateVault('bibtexInput', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'writing' && (
            <WritingAnalyzer
              value={vault.writingDraft}
              onChange={(next) => onUpdateVault('writingDraft', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'charts' && (
            <CsvToChart
              value={vault.csvInput}
              theme={theme}
              onChange={(next) => onUpdateVault('csvInput', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'stats' && (
            <LabStatsCalc
              value={vault.statsInput}
              theme={theme}
              onChange={(next) => onUpdateVault('statsInput', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'converter' && <UnitConverter onNotify={onNotify} />}
          {toolId === 'pdf' && <PdfMerger onNotify={onNotify} />}
          {toolId === 'flashcards' && (
            <FlashcardStudio
              value={vault.flashcardText}
              onChange={(next) => onUpdateVault('flashcardText', next)}
              onNotify={onNotify}
            />
          )}
          {toolId === 'focus' && (
            <FocusTimer
              completedSessions={vault.focusSessionsCompleted}
              onCompleteSession={() =>
                onUpdateVault('focusSessionsCompleted', vault.focusSessionsCompleted + 1)
              }
              onNotify={onNotify}
            />
          )}
          {toolId === 'papers' && (
            <PaperTracker
              papers={vault.papers}
              onChange={(next) => onUpdateVault('papers', next)}
              onNotify={onNotify}
            />
          )}
        </div>

        {/* Sleek Footer Tool Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-4 py-2.5">
          {TOOLS.map((t) => {
            const active = t.id === toolId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTool(t.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 dark:bg-indigo-500 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {t.shortTitle}
              </button>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}
