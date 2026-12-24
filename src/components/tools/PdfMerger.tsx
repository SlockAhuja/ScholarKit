import { useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  Upload,
  ArrowUp,
  ArrowDown,
  Trash2,
  Download,
  ShieldCheck,
  FileText,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { downloadBlobFile } from '../../lib/storage';

interface PdfMergerProps {
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface PdfEntry {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
  pageRange: string;
}

function parsePageRange(input: string, maxPage: number): number[] {
  const clean = input.trim();
  if (!clean) {
    return Array.from({ length: maxPage }, (_, i) => i);
  }
  const indices = new Set<number>();
  for (const part of clean.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes('-')) {
      const [sRaw, eRaw] = token.split('-');
      const start = Math.max(1, parseInt(sRaw, 10));
      const end = Math.min(maxPage, parseInt(eRaw, 10));
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end) {
        for (let p = start; p <= end; p++) indices.add(p - 1);
      }
    } else {
      const p = parseInt(token, 10);
      if (Number.isFinite(p) && p >= 1 && p <= maxPage) {
        indices.add(p - 1);
      }
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PdfMerger({ onNotify }: PdfMergerProps) {
  const [files, setFiles] = useState<PdfEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadFiles = async (fileList: FileList | File[]) => {
    setError(null);
    const added: PdfEntry[] = [];
    for (const file of Array.from(fileList)) {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setError(`Skipped "${file.name}" — only PDF files are supported.`);
        continue;
      }
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        added.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          pageCount: doc.getPageCount(),
          bytes,
          pageRange: '',
        });
      } catch {
        setError(`Could not read "${file.name}". It may be password-protected or corrupted.`);
      }
    }
    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
      onNotify(`Added ${added.length} PDF${added.length > 1 ? 's' : ''} locally.`, 'success');
    }
  };

  const handleLoadSamples = async () => {
    setError(null);
    try {
      const makeSample = async (title: string, lines: string[], filename: string) => {
        const doc = await PDFDocument.create();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);
        lines.forEach((line, idx) => {
          const page = doc.addPage([595, 842]);
          page.drawText(title, {
            x: 56,
            y: 770,
            size: 20,
            font: bold,
            color: rgb(0.06, 0.09, 0.16),
          });
          page.drawText(`Page ${idx + 1} of ${lines.length}`, {
            x: 56,
            y: 742,
            size: 11,
            font,
            color: rgb(0.39, 0.45, 0.55),
          });
          page.drawText(line, {
            x: 56,
            y: 690,
            size: 13,
            font,
            color: rgb(0.15, 0.19, 0.28),
          });
        });
        const bytes = await doc.save();
        return {
          id: `sample-${filename}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: filename,
          size: bytes.byteLength,
          pageCount: doc.getPageCount(),
          bytes,
          pageRange: '',
        };
      };

      const s1 = await makeSample(
        'Lab Report — Part 1: Methods',
        [
          'Sample generated completely inside your browser using pdf-lib.',
          'Apparatus calibration log and sensor baseline checks.',
        ],
        'lab-methods.pdf',
      );
      const s2 = await makeSample(
        'Lab Report — Part 2: Results',
        ['Measured voltage responses across six consecutive trials.'],
        'lab-results.pdf',
      );
      setFiles([s1, s2]);
      onNotify('Generated 2 sample PDFs in-browser.', 'info');
    } catch {
      setError('Failed to generate sample PDFs.');
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const remove = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const updateRange = (id: string, pageRange: string) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, pageRange } : f)));
  };

  const handleMerge = async () => {
    if (files.length === 0) return;
    setMerging(true);
    setError(null);
    try {
      const merged = await PDFDocument.create();
      let totalPages = 0;

      for (const f of files) {
        const src = await PDFDocument.load(f.bytes, { ignoreEncryption: true });
        const indices = parsePageRange(f.pageRange, src.getPageCount());
        if (indices.length === 0) continue;
        const copied = await merged.copyPages(src, indices);
        copied.forEach((p) => merged.addPage(p));
        totalPages += copied.length;
      }

      if (totalPages === 0) {
        setError('No pages matched the specified page ranges.');
        setMerging(false);
        return;
      }

      const outBytes = await merged.save();
      const blob = new Blob([outBytes.slice()], { type: 'application/pdf' });
      const filename =
        files.length === 1 ? `extracted-${files[0].name}` : 'scholarkit-merged.pdf';
      downloadBlobFile(blob, filename);
      onNotify(`Merged ${totalPages} page${totalPages > 1 ? 's' : ''} into ${filename}.`, 'success');
    } catch {
      setError('Failed to merge PDFs. Please ensure none of the files are corrupted.');
    } finally {
      setMerging(false);
    }
  };

  const totalSelectedPages = files.reduce(
    (sum, f) => sum + parsePageRange(f.pageRange, f.pageCount).length,
    0,
  );

  return (
    <div className="space-y-5">
      {/* Privacy reassurance */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
        <span className="inline-flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          Files never leave your laptop — all PDF processing runs locally in WebAssembly/JS.
        </span>
        <button
          type="button"
          onClick={handleLoadSamples}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-zinc-900 px-3 py-1.5 font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Sample PDFs
        </button>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) loadFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/40'
            : 'border-slate-300 dark:border-zinc-700 bg-slate-50/60 dark:bg-zinc-900/60 hover:border-violet-400 dark:hover:border-violet-600 hover:bg-violet-50/30 dark:hover:bg-violet-950/20'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) loadFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300 mb-3">
          <Upload className="h-5 w-5" />
        </span>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Drop PDF files here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Add multiple PDFs to merge them, or one PDF with a page range to split &amp; extract.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* File queue */}
      {files.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{files.length}</strong> file
              {files.length > 1 ? 's' : ''} queued ·{' '}
              <strong className="text-violet-700 dark:text-violet-400">{totalSelectedPages}</strong> total page
              {totalSelectedPages !== 1 ? 's' : ''} selected
            </span>
            <button
              type="button"
              onClick={() => setFiles([])}
              className="font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
            >
              Clear queue
            </button>
          </div>

          <ul className="divide-y divide-slate-200/80 dark:divide-zinc-800 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 overflow-hidden">
            {files.map((file, idx) => (
              <li
                key={file.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{file.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {file.pageCount} page{file.pageCount !== 1 ? 's' : ''} · {formatBytes(file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={file.pageRange}
                    onChange={(e) => updateRange(file.id, e.target.value)}
                    placeholder={`All (1–${file.pageCount})`}
                    title="Optional page range to keep, e.g. 1-2, 4"
                    className="w-32 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:border-violet-500 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move up"
                    className="rounded-lg border border-slate-200 dark:border-zinc-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === files.length - 1}
                    aria-label="Move down"
                    className="rounded-lg border border-slate-200 dark:border-zinc-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(file.id)}
                    aria-label="Remove PDF"
                    className="rounded-lg border border-slate-200 dark:border-zinc-700 p-1.5 text-slate-500 dark:text-slate-400 hover:border-rose-200 dark:hover:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleMerge}
              disabled={merging || totalSelectedPages === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {merging ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {files.length === 1 ? 'Extract & Download PDF' : 'Merge & Download PDF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
