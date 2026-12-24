import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Command,
  Download,
  Ghost,
  Database,
  Search,
  ShieldCheck,
  Sparkles,
  Keyboard,
  HelpCircle,
  Workflow,
  Wrench,
  CheckCircle2,
  X,
} from 'lucide-react';
import { TOOLS } from '../data/tools';
import { DataMode, ToolId } from '../types';

interface GuidePageProps {
  dataMode: DataMode;
  onToggleMode: (mode: DataMode) => void;
  onOpenTool: (id: ToolId) => void;
  onOpenPalette: () => void;
  onExportJson: () => void;
  onBackHome: () => void;
}

interface WorkflowStage {
  id: string;
  label: string;
  sublabel: string;
  summary: string;
  toolIds: ToolId[];
  accent: string;
  activeRing: string;
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'discover',
    label: 'Discover',
    sublabel: 'OpenAlex',
    summary: 'Search 450M+ scholarly works with zero API keys, filter open-access PDFs, and pipe papers straight into your matrix, graph, or reading log.',
    toolIds: ['finder', 'papers'],
    accent: 'text-indigo-600 dark:text-indigo-400',
    activeRing: 'border-indigo-400 bg-indigo-50/90 dark:border-indigo-500/70 dark:bg-indigo-950/50',
  },
  {
    id: 'read',
    label: 'Read',
    sublabel: 'Local Q&A',
    summary: 'Upload any .pdf, .tex, or .txt to ask questions offline with pure JS BM25 ranking and verbatim highlighted quotes with page numbers.',
    toolIds: ['reader'],
    accent: 'text-violet-600 dark:text-violet-400',
    activeRing: 'border-violet-400 bg-violet-50/90 dark:border-violet-500/70 dark:bg-violet-950/50',
  },
  {
    id: 'compare',
    label: 'Compare',
    sublabel: 'Matrix / PRISMA',
    summary: 'Synthesize studies side-by-side in an Elicit-style matrix and track systematic review screening counts with a verified PRISMA 2020 diagram.',
    toolIds: ['matrix', 'prisma'],
    accent: 'text-teal-600 dark:text-teal-400',
    activeRing: 'border-teal-400 bg-teal-50/90 dark:border-teal-500/70 dark:bg-teal-950/50',
  },
  {
    id: 'visualize',
    label: 'Visualize',
    sublabel: 'Mind Map / Graph',
    summary: 'Turn papers or notes into radial Mind Maps, pipeline Block Diagrams, and draggable Citation Graphs — exportable as crisp SVG or 4K PNG.',
    toolIds: ['diagram', 'citgraph'],
    accent: 'text-sky-600 dark:text-sky-400',
    activeRing: 'border-sky-400 bg-sky-50/90 dark:border-sky-500/70 dark:bg-sky-950/50',
  },
  {
    id: 'write',
    label: 'Write & Convert',
    sublabel: 'LaTeX / PDF → Word',
    summary: 'Compile .tex or .pdf into clean Word (.docx) with native tables & equations, clean .bib libraries, format citations, and merge PDFs locally.',
    toolIds: ['latex', 'citation', 'bibtex', 'pdf', 'converter'],
    accent: 'text-rose-600 dark:text-rose-400',
    activeRing: 'border-rose-400 bg-rose-50/90 dark:border-rose-500/70 dark:bg-rose-950/50',
  },
  {
    id: 'check',
    label: 'Check',
    sublabel: 'Readiness & Stats',
    summary: 'Audit IEEE/Q1 abstract limits and [1]–[N] citation order, trim passive voice & fillers, plot CSV graphs, and compute 95% confidence intervals.',
    toolIds: ['readiness', 'writing', 'charts', 'stats'],
    accent: 'text-amber-600 dark:text-amber-400',
    activeRing: 'border-amber-400 bg-amber-50/90 dark:border-amber-500/70 dark:bg-amber-950/50',
  },
  {
    id: 'focus',
    label: 'Focus',
    sublabel: 'Pomodoro + Cards',
    summary: 'Stay locked in with synthesized Web Audio Brown Noise / Rain Pomodoro sessions and 3D active-recall flashcards.',
    toolIds: ['focus', 'flashcards'],
    accent: 'text-emerald-600 dark:text-emerald-400',
    activeRing: 'border-emerald-400 bg-emerald-50/90 dark:border-emerald-500/70 dark:bg-emerald-950/50',
  },
];

interface CheatSheetInfo {
  what: string;
  steps: string[];
  tip: string;
}

const TOOL_CHEAT_SHEETS: Record<ToolId, CheatSheetInfo> = {
  finder: {
    what: 'Live scholarly search across 450M+ OpenAlex papers with zero API keys.',
    steps: [
      'Type a topic, author, or method and toggle Open Access Only if you want free PDFs.',
      'Sort by citations or recency, then copy IEEE or BibTeX citations in one click.',
      'Hit Matrix, Graph, or Log to send any paper straight into another ScholarKit tool.',
    ],
    tip: 'If you are offline, click Load Sample to test piping papers into Matrix and Citation Graph.',
  },
  matrix: {
    what: 'Elicit-style spreadsheet for comparing methods, datasets, metrics, and gaps.',
    steps: [
      'Pipe rows from Paper Finder or click + Row to add studies manually.',
      'Add custom columns (e.g., Hardware, FPS, Code Link) to match your literature review.',
      'Filter rows live by keyword as your survey table grows.',
    ],
    tip: 'Export as CSV, Markdown, or a clean landscape Word (.docx) table for your thesis appendix.',
  },
  reader: {
    what: 'Zero-hallucination local Q&A over any PDF or .tex using pure JS BM25 ranking.',
    steps: [
      'Upload a .pdf, .tex, or .txt file — or click From LaTeX to index your active draft.',
      'Ask a question or click one of the quick prompt chips to retrieve exact passages.',
      'Review highlighted matching terms, BM25 score, and exact page/section citations.',
    ],
    tip: 'Click Matrix on any quote to save key evidence straight into your comparison table.',
  },
  latex: {
    what: 'AST compiler that turns .tex and .pdf files into clean, formatted Word (.docx) docs.',
    steps: [
      'Drop a .tex / .pdf file into the upload bar or paste raw LaTeX into the editor.',
      'Check the leak audit badge; click Auto-Strip Unknown Tags if any custom macros appear.',
      'Preview headings, colored tables, callouts, ₹ symbols, and equations side-by-side.',
    ],
    tip: 'Wait for the "Clean Export · 0 Raw LaTeX Tags Leaked" badge before downloading your .docx.',
  },
  diagram: {
    what: 'Transforms notes, .tex, or .pdf outlines into radial Mind Maps or Block Diagrams.',
    steps: [
      'Upload a source file, pull from LaTeX → Word, or edit the indented outline.',
      'Switch between Mind Map (radial/tree) and Block Diagram (LR/TB pipeline) layouts.',
      'Drag nodes freely on the canvas to polish spacing before exporting.',
    ],
    tip: 'Export publication-grade vector SVG or 2×/4K PNG directly for conference posters and slides.',
  },
  citgraph: {
    what: 'Interactive force/radial citation network that highlights influential hub papers.',
    steps: [
      'Pipe papers from OpenAlex Paper Finder or edit the DOI/citation list drawer.',
      'Drag nodes to untangle clusters; amber rings highlight high-centrality hub papers.',
      'Click any node to inspect title, citation count, DOI, and outgoing links.',
    ],
    tip: 'Export crisp 4K PNG or SVG to include a visual literature map in your survey paper.',
  },
  prisma: {
    what: 'PRISMA 2020 systematic review screening tracker with a live flow diagram.',
    steps: [
      'Enter counts for Identified, Duplicates Removed, Screened, and Full-Text Assessed.',
      'Add or edit custom exclusion reasons — the balance banner checks your math live.',
      'Use Auto-fix Included if your subtraction totals ever drift out of sync.',
    ],
    tip: 'Exports always render on a crisp white print background as SVG or 4K PNG.',
  },
  readiness: {
    what: 'Pre-submission auditor for IEEE / Q1 abstracts, structure cues, and [1]–[N] order.',
    steps: [
      'Choose a venue preset (IEEE Conference 250w, IEEE Journal 200w, Nature/Q1 300w, or Full).',
      'Paste your abstract or click Pull from Prose Draft to audit word limits and fillers.',
      'Check the Readiness Score (0–100) and fix any skipped or out-of-order [N] citations.',
    ],
    tip: 'Aim to hit all 4 structure cues: Problem, Method, Quantitative Result, and Limitation.',
  },
  citation: {
    what: 'Instant IEEE, APA, MLA, and BibTeX formatter with optional Crossref DOI lookup.',
    steps: [
      'Paste a DOI and trigger lookup to auto-fill authors, title, venue, and year.',
      'Adjust entry type (article, inproceedings, book, misc) or edit fields manually.',
      'Switch output style tabs and copy formatted references in one click.',
    ],
    tip: 'Manual editing works 100% offline whenever Crossref metadata is missing or rate-limited.',
  },
  bibtex: {
    what: 'Cleans messy .bib files by removing duplicates, sorting keys, and flagging gaps.',
    steps: [
      'Paste your entire .bib file or drop in entries from multiple reference managers.',
      'Review detected duplicate citation keys/titles and missing year/venue warnings.',
      'Download or copy the sanitized, alphabetically sorted .bib output.',
    ],
    tip: 'Run Bib Cleaner right before Overleaf/IEEE submission to eliminate undefined citation warnings.',
  },
  writing: {
    what: 'Live prose analyzer highlighting passive voice, fillers, and readability grade.',
    steps: [
      'Paste an introduction, abstract, or report section into the editor.',
      'Inspect word count, sentence length, and highlighted passive-voice or wordy phrases.',
      'Trim flagged fillers in real time to sharpen academic clarity.',
    ],
    tip: 'Follow up with Prep Check to verify venue word limits and sequential [1]–[N] citations.',
  },
  pdf: {
    what: 'Client-side PDF merger, page reorderer, and range extractor powered by pdf-lib.',
    steps: [
      'Drop two or more PDFs into the queue (nothing ever uploads to a server).',
      'Reorder files or specify a page range to split out only what you need.',
      'Click export to generate and download your combined or split PDF instantly.',
    ],
    tip: 'Great for bundling cover sheets, supplementary tables, and lab appendices offline.',
  },
  converter: {
    what: 'All-in-one SI unit, dB/dBm, Bin/Oct/Dec/Hex base converter and Greek/LaTeX picker.',
    steps: [
      'Pick a mode: SI Units, dB/dBm power ratios, or Number Base conversion.',
      'Type any value to see synchronized conversions update instantaneously.',
      'Click any Greek symbol or math macro to copy the Unicode or LaTeX snippet.',
    ],
    tip: 'Keep it pinned via ⌘K when drafting equations or verifying RF/lab measurements.',
  },
  charts: {
    what: 'Instant CSV / spreadsheet-to-chart builder with Bar, Line, and Scatter plots.',
    steps: [
      'Paste comma- or tab-separated rows directly from Excel or Google Sheets.',
      'Toggle between Bar, Line, and Scatter chart types with Light/Dark styling.',
      'Click Download PNG to save a crisp graph for your lab report or slide deck.',
    ],
    tip: 'First row should contain column headers; first column becomes the X-axis labels.',
  },
  stats: {
    what: 'Descriptive statistics calculator with 95% confidence interval and histogram.',
    steps: [
      'Paste comma-, space-, or newline-separated measurements from your lab sheet.',
      'Read mean, median, mode, variance, SD, IQR, min/max, and 95% CI instantly.',
      'Inspect the live distribution histogram to spot skew or outlier runs.',
    ],
    tip: 'Copy the summary stats directly into the Quantitative Result line of your abstract.',
  },
  flashcards: {
    what: 'Active-recall 3D flip-card deck parsed from simple Question :: Answer notes.',
    steps: [
      'Paste study lines formatted as Question :: Answer (one card per line).',
      'Flip cards with click or Space, step through with ← / →, and shuffle anytime.',
      'Mark cards mastered as you drill for exams or qualifying defenses.',
    ],
    tip: 'Enable Local Vault so your card deck and progress stay saved in this browser.',
  },
  focus: {
    what: 'Pomodoro focus timer paired with synthesized Web Audio Brown Noise, Pink Noise & Rain.',
    steps: [
      'Choose a session preset (25/5, 50/10, or quick break) and hit Start.',
      'Toggle Brown Noise, Pink Noise, or Soft Rain — synthesized live with zero MP3 files.',
      'Track completed focus sessions directly inside your local workspace.',
    ],
    tip: 'Brown noise masks library chatter smoothly while keeping CPU and bandwidth near zero.',
  },
  papers: {
    what: 'Minimal local reading tracker for paper status, one-line takeaways, and CSV export.',
    steps: [
      'Add papers manually or click Log directly from OpenAlex Paper Finder results.',
      'Switch status badges between To Read, Skimming, and Cited as you read.',
      'Search your library by title, venue, or note and export as CSV anytime.',
    ],
    tip: 'Export JSON from the top navbar to back up your reading log across laptops.',
  },
};

const SHORTCUTS = [
  { keys: ['⌘K', 'Ctrl+K'], action: 'Open Command Palette (jump to any tool, Guide, or theme)' },
  { keys: ['Esc'], action: 'Close active tool modal or Command Palette' },
  { keys: ['↑', '↓', 'Enter'], action: 'Navigate and launch items inside Command Palette' },
  { keys: ['Space'], action: 'Flip active Flashcard (inside Flash Cards)' },
  { keys: ['←', '→'], action: 'Previous / Next Flashcard (inside Flash Cards)' },
];

const FAQ_ITEMS = [
  {
    q: 'Is ScholarKit really free?',
    a: 'Yes — 100% free with zero accounts, zero paywalls, zero subscriptions, and zero API keys required. Every utility runs straight in your browser using open-source libraries.',
  },
  {
    q: 'Where does my saved data go?',
    a: 'In Ephemeral Mode (default), nothing is written to disk — closing the tab clears everything. When you switch to Local Vault, drafts, matrices, citations, and flashcards auto-save strictly inside your own browser’s localStorage. Nobody else (not even ScholarKit) can see them.',
  },
  {
    q: "Why didn't my custom LaTeX macro convert?",
    a: 'The LaTeX → Word AST compiler covers standard academic macros plus popular grant/paper environments (tcolorbox, anrfsec, anrfcallout, tabularx, figures, equations, hanging refs). If a custom template macro remains, the leak audit banner flags it — click "Auto-Strip Unknown Tags" to strip the wrapper cleanly while keeping your text.',
  },
  {
    q: 'Can I use it offline?',
    a: 'Yes for 16 of the 18 tools once loaded — LaTeX/PDF → Word, Mind Map, Local Paper Reader, PRISMA Flow, Lit Matrix, Citation Graph, PDF Merger, Stats, Charts, Flashcards, and Focus Timer all execute locally with zero network requests. Only live Paper Finder (OpenAlex) and optional DOI auto-fill (Crossref) need internet access.',
  },
];

const JUMP_SECTIONS = [
  { id: 'guide-quickstart', label: 'Quick Start' },
  { id: 'guide-workflow', label: 'Workflow' },
  { id: 'guide-cheatsheet', label: 'Tool Guide' },
  { id: 'guide-shortcuts', label: 'Shortcuts & Privacy' },
  { id: 'guide-faq', label: 'FAQ' },
];

export default function GuidePage({
  dataMode,
  onToggleMode,
  onOpenTool,
  onOpenPalette,
  onExportJson,
  onBackHome,
}: GuidePageProps) {
  const [selectedStageId, setSelectedStageId] = useState<string>('discover');
  const [toolSearch, setToolSearch] = useState('');
  const [expandedToolId, setExpandedToolId] = useState<ToolId | null>('latex');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const selectedStage = useMemo(
    () => WORKFLOW_STAGES.find((s) => s.id === selectedStageId) || WORKFLOW_STAGES[0],
    [selectedStageId],
  );

  const filteredTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter((t) => {
      const sheet = TOOL_CHEAT_SHEETS[t.id];
      return (
        t.title.toLowerCase().includes(q) ||
        t.shortTitle.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.microDesc.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q)) ||
        sheet.what.toLowerCase().includes(q) ||
        sheet.tip.toLowerCase().includes(q) ||
        sheet.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [toolSearch]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7 space-y-6"
    >
      {/* Top Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-5 sm:p-7 shadow-[0_8px_32px_-16px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_36px_-16px_rgba(0,0,0,0.65)]">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-400/15 dark:bg-indigo-500/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-16 bottom-0 h-44 w-44 rounded-full bg-teal-400/15 dark:bg-teal-500/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wide text-indigo-700 dark:text-indigo-400">
              <BookOpen className="h-3.5 w-3.5" />
              INTERACTIVE ONBOARDING · 18 LOCAL TOOLS
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              How to Use ScholarKit
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
              Your 2-minute field guide to discovering papers, querying PDFs locally, compiling clean Word docs, mapping citations, and shipping research faster — with zero login and zero API keys.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-zinc-100 hover:border-indigo-400 dark:hover:border-indigo-500/70 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Tools
            </button>
            <button
              type="button"
              onClick={onOpenPalette}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-400 transition-colors"
            >
              <Command className="h-3.5 w-3.5" />
              Jump
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
            </button>
          </div>
        </div>
      </div>

      {/* Sticky Mini-Jump & Quick-Search Bar */}
      <div className="sticky top-[3.75rem] z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/85 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-950/90 px-3 py-2 backdrop-blur-md shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 hidden sm:inline font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Jump:
          </span>
          {JUMP_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className="rounded-lg border border-slate-200/90 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-zinc-300 hover:border-indigo-400 hover:text-indigo-700 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
            >
              {sec.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={toolSearch}
            onChange={(e) => {
              setToolSearch(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && toolSearch.trim()) {
                scrollToSection('guide-cheatsheet');
              }
            }}
            placeholder="Filter tool guides..."
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/90 dark:bg-zinc-900 pl-8 pr-7 py-1 text-[11.5px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {toolSearch && (
            <button
              type="button"
              onClick={() => setToolSearch('')}
              aria-label="Clear quick filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: Quick Start in 3 Steps */}
      <section id="guide-quickstart" className="scroll-mt-32 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            1. Quick Start in 3 Steps
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {/* Step 1 */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-5">
            <div>
              <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                STEP 01
              </span>
              <h3 className="mt-1 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Pick a Storage Mode
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                Choose <strong className="text-slate-900 dark:text-zinc-200">Ephemeral Mode</strong> (do your work, download, close tab — nothing saved) or <strong className="text-slate-900 dark:text-zinc-200">Local Vault</strong> (auto-saves drafts, citations, and matrices directly in your browser’s <code className="font-mono text-[11px]">localStorage</code>).
              </p>
            </div>
            <div className="mt-4 flex items-center gap-1.5 rounded-xl bg-slate-100/90 dark:bg-zinc-950 p-1 border border-slate-200/70 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => onToggleMode('ephemeral')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                  dataMode === 'ephemeral'
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                <Ghost className="h-3.5 w-3.5" />
                Ephemeral
              </button>
              <button
                type="button"
                onClick={() => onToggleMode('vault')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                  dataMode === 'vault'
                    ? 'bg-white dark:bg-zinc-800 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                Local Vault
              </button>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-5">
            <div>
              <span className="font-mono text-[11px] font-bold text-teal-600 dark:text-teal-400">
                STEP 02
              </span>
              <h3 className="mt-1 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Jump In with ⌘K
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                Click any small bento card or press <kbd className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">Ctrl+K</kbd> / <kbd className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 font-mono text-[10px]">⌘K</kbd> to launch any tool instantly. Every tool includes a <strong className="text-slate-900 dark:text-zinc-200">Load Sample</strong> button so you can test before uploading your own files.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPalette}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/80 dark:bg-teal-950/40 py-2 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
            >
              <Command className="h-3.5 w-3.5" />
              Try Command Palette
            </button>
          </div>

          {/* Step 3 */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-5">
            <div>
              <span className="font-mono text-[11px] font-bold text-rose-600 dark:text-rose-400">
                STEP 03
              </span>
              <h3 className="mt-1 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Pipe & Export Cleanly
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                Use <strong className="text-slate-900 dark:text-zinc-200">“Send to Tool”</strong> buttons (e.g., send a paper from <em>Paper Finder</em> → <em>Lit Matrix</em> or <em>Mind Map</em>) and export publication-ready <code className="font-mono text-[11px]">.docx</code>, <code className="font-mono text-[11px]">.bib</code>, <code className="font-mono text-[11px]">.csv</code>, <code className="font-mono text-[11px]">4K PNG</code>, or <code className="font-mono text-[11px]">SVG</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTool('finder')}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/40 py-2 text-xs font-semibold text-rose-800 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
            >
              Start with Paper Finder
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 2: Interactive Research Workflow */}
      <section id="guide-workflow" className="scroll-mt-32 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Workflow className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              2. The Complete Research Workflow
            </h2>
          </div>
          <span className="text-[11.5px] text-slate-500 dark:text-zinc-400">
            Click any stage to inspect its tools
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-4 sm:p-5 space-y-4">
          {/* Horizontal Scrollable Flow Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 slim-scroll">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const active = stage.id === selectedStage.id;
              return (
                <div key={stage.id} className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedStageId(stage.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      active
                        ? `${stage.activeRing} shadow-xs`
                        : 'border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 hover:border-slate-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className={`text-xs font-bold whitespace-nowrap ${active ? stage.accent : 'text-slate-800 dark:text-zinc-200'}`}>
                      {stage.label}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {stage.sublabel}
                    </div>
                  </button>
                  {idx < WORKFLOW_STAGES.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300 dark:text-zinc-600 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Highlighted Stage Panel */}
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedStage.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 p-4 space-y-3"
            >
              <div>
                <div className={`font-mono text-[11px] font-bold uppercase tracking-wider ${selectedStage.accent}`}>
                  {selectedStage.label} · {selectedStage.sublabel}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                  {selectedStage.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {selectedStage.toolIds.map((tid) => {
                  const tool = TOOLS.find((t) => t.id === tid);
                  if (!tool) return null;
                  return (
                    <div
                      key={tid}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {tool.shortTitle}
                          </span>
                          <span className="font-mono text-[9.5px] font-semibold rounded border border-slate-200 dark:border-zinc-700 px-1.5 py-0.5 text-slate-500 dark:text-zinc-400">
                            {tool.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400 leading-snug">
                          {tool.microDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTool(tool.id)}
                        className="inline-flex items-center gap-1 self-start text-[11.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline underline-offset-2"
                      >
                        Open Tool
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* SECTION 3: Searchable Tool-by-Tool Cheat Sheet */}
      <section id="guide-cheatsheet" className="scroll-mt-32 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              3. Tool-by-Tool Cheat Sheet
            </h2>
            <span className="font-mono text-[10px] font-semibold rounded border border-slate-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-1.5 py-0.5 text-slate-500 dark:text-zinc-400">
              {filteredTools.length}/{TOOLS.length}
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={toolSearch}
              onChange={(e) => setToolSearch(e.target.value)}
              placeholder="Filter: Word, PDF, PRISMA, Citation..."
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/90 pl-8 pr-8 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {toolSearch && (
              <button
                type="button"
                onClick={() => setToolSearch('')}
                aria-label="Clear filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
            No tools match &ldquo;{toolSearch}&rdquo;. Try searching for <em>Word</em>, <em>PDF</em>, <em>PRISMA</em>, or <em>Citation</em>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {filteredTools.map((tool) => {
              const sheet = TOOL_CHEAT_SHEETS[tool.id];
              const isOpen = Boolean(toolSearch.trim()) || expandedToolId === tool.id;

              return (
                <div
                  key={tool.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-zinc-700"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedToolId((prev) => (prev === tool.id ? null : tool.id))
                    }
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tool.shortTitle}
                        </span>
                        <span className="font-mono text-[9.5px] font-semibold rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-1.5 py-0.5 text-slate-600 dark:text-zinc-300">
                          {tool.badge}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                          {tool.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400 line-clamp-1">
                        {sheet.what}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-slate-100 dark:border-zinc-800 px-4 py-3.5 space-y-3 text-xs">
                          <div>
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                              How to use it
                            </span>
                            <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-zinc-300">
                              {sheet.steps.map((step, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400 mt-0.5" />
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/35 px-3 py-2 text-[11.5px] text-indigo-900 dark:text-indigo-200">
                            <strong className="font-semibold">Pro tip:</strong> {sheet.tip}
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => onOpenTool(tool.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-500 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-400 transition-colors"
                            >
                              Open {tool.shortTitle}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 4: Keyboard Shortcuts & Privacy Cheat Sheet */}
      <section id="guide-shortcuts" className="scroll-mt-32 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Shortcuts Table */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              4. Keyboard Shortcuts
            </h2>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/90 dark:bg-zinc-950/70 text-[10.5px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <tr>
                  <th className="px-3.5 py-2.5">Shortcut</th>
                  <th className="px-3.5 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {SHORTCUTS.map((s) => (
                  <tr key={s.action} className="bg-white/60 dark:bg-zinc-900/40">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1">
                        {s.keys.map((k) => (
                          <kbd
                            key={k}
                            className="rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-800 dark:text-zinc-200"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-zinc-300">{s.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Privacy & Zero-Key Guarantee Box */}
        <div className="rounded-2xl border border-emerald-200/90 dark:border-emerald-900/70 bg-gradient-to-br from-emerald-50/85 via-white/85 to-teal-50/60 dark:from-emerald-950/35 dark:via-zinc-900/80 dark:to-teal-950/25 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Privacy & Zero-Key Guarantee
              </h2>
            </div>

            <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  <strong className="text-slate-900 dark:text-white">Zero login, zero paywalls, zero API keys.</strong> Open ScholarKit and start researching immediately.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  PDFs, <code className="font-mono text-[11px]">.tex</code> files, and notes are processed <strong className="text-slate-900 dark:text-white">locally in your browser</strong> — they never leave your laptop.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  Only optional live search tools (<strong className="text-slate-900 dark:text-white">Paper Finder via OpenAlex</strong> and <strong className="text-slate-900 dark:text-white">DOI Lookup via Crossref</strong>) connect to free public academic APIs.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  Using <strong className="text-slate-900 dark:text-white">Local Vault</strong>? Hit <strong className="text-slate-900 dark:text-white">Export JSON</strong> occasionally so you can back up or move your workspace to another device.
                </span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-emerald-300 dark:border-emerald-700/80 bg-white/90 dark:bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup Now
          </button>
        </div>
      </section>

      {/* SECTION 5: Mini FAQ */}
      <section id="guide-faq" className="scroll-mt-32 space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            5. Mini FAQ
          </h2>
        </div>

        <div className="space-y-2">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-violet-600 dark:text-violet-400' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="overflow-hidden"
                    >
                      <p className="border-t border-slate-100 dark:border-zinc-800 px-4 py-3 text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-zinc-300">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 px-5 py-4 sm:flex-row">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-indigo-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 dark:hover:bg-indigo-400 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Tools
        </button>

        <span className="text-xs text-slate-500 dark:text-zinc-400">
          <strong className="font-semibold text-slate-700 dark:text-zinc-200">ScholarKit</strong> · Built by{' '}
          <a
            href="https://slockahuja.github.io/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline underline-offset-2"
          >
            Slock Ahuja
          </a>
        </span>
      </div>
    </motion.div>
  );
}
