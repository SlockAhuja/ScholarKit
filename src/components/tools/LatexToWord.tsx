import { useMemo, useRef, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  Download,
  Copy,
  RotateCcw,
  Check,
  Loader2,
  FileText,
  Sparkles,
  Upload,
  ShieldCheck,
  AlertTriangle,
  Wand2,
  Network,
  FileSearch,
  ClipboardCheck,
} from 'lucide-react';
import { SAMPLE_LATEX_PAPER } from '../../data/tools';
import {
  buildCleanClipboardHtml,
  generateDocxFromLatex,
  parseLatexDocument,
  renderLatexDocumentToHtml,
  stripUnknownLatexTags,
} from '../../lib/latexToDocx';
import { extractPdfToStructuredSource } from '../../lib/pdfExtract';

interface LatexToWordProps {
  value: string;
  onChange: (next: string) => void;
  onVisualizeDiagram: (source: string) => void;
  onSendToReader: (source: string) => void;
  onSendToReadiness: (source: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const SNIPPETS = [
  { label: 'Section', code: '\n\\anrfsec{New Section}\n' },
  {
    label: 'Callout',
    code: '\n\\begin{anrfcallout}{LightTeal}{Teal}{Key Takeaway}\nWrite highlighted insight here with \\textbf{bold} text and $\\varepsilon_r = 42$.\n\\end{anrfcallout}\n',
  },
  {
    label: 'tcolorbox',
    code: '\n\\begin{tcolorbox}[colback=LightBlue,colframe=Navy,title={Summary Note}]\nShaded box content with automatic border and padding.\n\\end{tcolorbox}\n',
  },
  {
    label: 'Table',
    code: '\n\\begin{tabularx}{\\textwidth}{|l|>{\\centering\\arraybackslash}X|r|}\n\\hline\n\\rowcolor{Navy} \\textcolor{white}{\\textbf{Metric}} & \\textcolor{white}{\\textbf{Baseline}} & \\textcolor{white}{\\textbf{Proposed}} \\\\\n\\hline\nAccuracy & 91.2\\% & \\textbf{97.8\\%} \\\\\n\\hline\n\\rowcolor{RowAlt} Latency & 12 ms & 2.7 ms \\\\\n\\hline\n\\end{tabularx}\n',
  },
  {
    label: 'Equation',
    code: '\n\\begin{tcolorbox}[colback=LightTeal,colframe=Teal]\n\\begin{equation}\n\\int_{0}^{\\infty} e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}\n\\end{equation}\n\\end{tcolorbox}\n',
  },
  {
    label: 'Figure',
    code: '\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=0.8\\textwidth]{figs/diagram.pdf}\n\\caption{System architecture showing end-to-end processing pipeline.}\n\\end{figure}\n',
  },
];

export default function LatexToWord({
  value,
  onChange,
  onVisualizeDiagram,
  onSendToReader,
  onSendToReadiness,
  onNotify,
}: LatexToWordProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [copiedRich, setCopiedRich] = useState(false);

  const parsed = useMemo(() => parseLatexDocument(value), [value]);
  const previewHtml = useMemo(() => renderLatexDocumentToHtml(parsed), [parsed]);
  const { leakAudit } = parsed;

  const processFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop();
    if (!ext || !['tex', 'pdf', 'txt', 'md'].includes(ext)) {
      onNotify('Upload a .tex, .pdf, or .txt file.', 'warning');
      return;
    }

    setUploading(true);
    try {
      if (ext === 'pdf') {
        const extracted = await extractPdfToStructuredSource(file);
        onChange(extracted.structuredLatex);
        onNotify(
          `Extracted ${extracted.pageCount} page${extracted.pageCount === 1 ? '' : 's'} from ${file.name}.`,
          'success',
        );
      } else {
        const text = await file.text();
        onChange(text);
        onNotify(`Loaded ${file.name} (${text.length.toLocaleString()} chars).`, 'success');
      }
    } catch {
      onNotify(`Could not read ${file.name} — verify it is a valid text-based file.`, 'warning');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleAutoStripLeaks = () => {
    if (leakAudit.leakedCommands.length === 0) return;
    const cleaned = stripUnknownLatexTags(value, leakAudit.leakedCommands);
    onChange(cleaned);
    onNotify(
      `Stripped ${leakAudit.leakedCommands.length} unknown tag${leakAudit.leakedCommands.length === 1 ? '' : 's'}.`,
      'success',
    );
  };

  const handleDownloadDocx = async () => {
    if (!value.trim()) {
      onNotify('Paste LaTeX or upload a .tex / .pdf file first.', 'warning');
      return;
    }
    setExporting(true);
    try {
      const { blob, parsed: docParsed } = await generateDocxFromLatex(value);
      const slug = (docParsed.meta.title || 'scholarkit-document')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      saveAs(blob, `${slug || 'document'}.docx`);
      if (docParsed.leakAudit.isClean) {
        onNotify('Clean .docx exported — 0 raw LaTeX tags leaked!', 'success');
      } else {
        onNotify(
          `Exported .docx (${docParsed.leakAudit.leakedCommands.length} custom tag(s) flagged).`,
          'info',
        );
      }
    } catch {
      onNotify('Could not compile .docx — check for unclosed braces or environments.', 'warning');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyRichText = async () => {
    try {
      const html = buildCleanClipboardHtml(parsed);
      const plain = value
        .replace(/\\(documentclass|usepackage|begin|end)(\[[^\]]*\])?\{[^}]*\}/g, '')
        .trim();

      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' }),
        });
        await navigator.clipboard.write([item]);
      } else {
        await navigator.clipboard.writeText(plain);
      }
      setCopiedRich(true);
      onNotify('Copied styled HTML — paste directly into Word or Google Docs.', 'success');
      window.setTimeout(() => setCopiedRich(false), 1800);
    } catch {
      onNotify('Clipboard access blocked by browser.', 'warning');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Drag-and-Drop File Upload Bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
        }}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-dashed px-4 py-2.5 cursor-pointer transition-colors ${
          dragActive
            ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/30'
            : 'border-slate-300/80 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-900/60 hover:border-rose-400 dark:hover:border-rose-500/70'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".tex,.pdf,.txt,.md"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void processFile(f);
            e.target.value = '';
          }}
        />
        <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin text-rose-600 dark:text-rose-400 shrink-0" />
          ) : (
            <Upload className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">
              {uploading ? 'Extracting document locally…' : 'Drop .tex, .pdf, or .txt here'}
            </strong>{' '}
            <span className="text-slate-500 dark:text-zinc-400">
              or click to browse · 100% browser-side
            </span>
          </span>
        </div>

        <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
          .TEX · .PDF · .TXT
        </span>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-slate-600 dark:text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
            <FileText className="h-3.5 w-3.5" />
            AST Compiler
          </span>
          <span aria-hidden="true">·</span>
          <span>{parsed.headingCount} headings</span>
          <span aria-hidden="true">·</span>
          <span>{parsed.calloutCount} boxes</span>
          <span aria-hidden="true">·</span>
          <span>{parsed.tableCount} tables</span>
          <span aria-hidden="true">·</span>
          <span>{parsed.equationCount} eqs</span>
          {parsed.figureCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{parsed.figureCount} figs</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onVisualizeDiagram(value)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300/80 dark:border-teal-700/70 bg-teal-50/90 dark:bg-teal-950/50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap"
          >
            <Network className="h-3.5 w-3.5" />
            Mind Map
          </button>

          <button
            type="button"
            onClick={() => onSendToReader(value)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300/80 dark:border-violet-700/70 bg-violet-50/90 dark:bg-violet-950/50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-colors whitespace-nowrap"
          >
            <FileSearch className="h-3.5 w-3.5" />
            Reader
          </button>

          <button
            type="button"
            onClick={() => onSendToReadiness(value)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Prep Check
          </button>

          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_LATEX_PAPER);
              onNotify('Loaded sample with callouts, colored tabularx, figure & equations.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Sample
          </button>

          <button
            type="button"
            onClick={handleCopyRichText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap"
          >
            {copiedRich ? (
              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedRich ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            onClick={handleDownloadDocx}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 transition-colors shadow-sm whitespace-nowrap"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {exporting ? 'Compiling…' : 'Download .docx'}
          </button>
        </div>
      </div>

      {/* Leak Sanity Check Banner + Quick Insert Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-0.5">
            <Sparkles className="h-3 w-3" />
            Insert:
          </span>
          {SNIPPETS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => onChange(`${value}${s.code}`)}
              className="rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-0.5 font-mono text-[10.5px] font-medium text-slate-700 dark:text-slate-300 hover:border-rose-300 dark:hover:border-rose-700 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
            >
              + {s.label}
            </button>
          ))}
        </div>

        {/* Raw-Command Leak Check Status */}
        {leakAudit.isClean ? (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/70 bg-emerald-50/90 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            Clean Export · 0 Raw LaTeX Tags Leaked
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/40 px-2.5 py-1 text-[11px] text-amber-900 dark:text-amber-200">
            <span className="inline-flex items-center gap-1 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              {leakAudit.leakedCommands.length} unknown tag{leakAudit.leakedCommands.length === 1 ? '' : 's'}:{' '}
              <code className="font-mono text-[10px]">
                {leakAudit.leakedCommands.slice(0, 4).join(', ')}
                {leakAudit.leakedCommands.length > 4 ? '…' : ''}
              </code>
            </span>
            <button
              type="button"
              onClick={handleAutoStripLeaks}
              className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-amber-700 transition-colors"
            >
              <Wand2 className="h-3 w-3" />
              Auto-Strip Unknown Tags
            </button>
          </div>
        )}
      </div>

      {/* Split-Screen Editor & Word-Like Live Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Raw LaTeX / Extracted Source</span>
            <span className="font-mono text-[10px] font-normal">tcolorbox · tabularx · anrfsec · refs</span>
          </div>
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={20}
            spellCheck={false}
            placeholder="Paste your .tex source or drop a .tex / .pdf file above..."
            className="slim-scroll h-[470px] w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 resize-none"
          />
        </div>

        <div className="flex flex-col">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span>Word-Style Live Preview (KaTeX)</span>
            <span className="font-mono text-[10px] font-normal text-teal-600 dark:text-teal-400">
              Matches exported .docx
            </span>
          </div>
          <div
            className="slim-scroll h-[470px] overflow-y-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 p-5 shadow-inner"
            dangerouslySetInnerHTML={{
              __html:
                previewHtml ||
                '<p class="text-sm text-slate-400">Start typing LaTeX or drop a file above to see the live Word-like preview.</p>',
            }}
          />
        </div>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Display equations compile offline via pure MathJax SVG paths into crisp 3× DPI PNG images inside Word, while simple inline variables render as clean Unicode math runs — zero raw backslashes or broken layouts.
      </p>
    </div>
  );
}
