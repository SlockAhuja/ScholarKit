import { Fragment, useMemo, useRef, useState } from 'react';
import {
  Search,
  Upload,
  Loader2,
  RotateCcw,
  FileText,
  Network,
  Table2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { SAMPLE_READER_SOURCE } from '../../data/tools';
import { extractPdfToStructuredSource } from '../../lib/pdfExtract';

interface LocalPaperReaderProps {
  source: string;
  latexSource: string;
  onChangeSource: (next: string) => void;
  onSendToDiagram: (source: string) => void;
  onSendToMatrix: (title: string, takeaway: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface IndexedChunk {
  id: string;
  location: string;
  text: string;
  tokens: string[];
  tf: Map<string, number>;
}

const STOPWORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'a', 'an', 'and', 'or', 'but',
  'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with', 'about', 'against', 'between',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'from', 'up',
  'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'once', 'here',
  'there', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most',
  'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too',
  'very', 'can', 'will', 'just', 'should', 'now', 'what', 'which', 'who', 'whom', 'this',
  'that', 'these', 'those', 'of', 'it', 'its', 'used', 'using', 'does', 'did', 'do',
]);

const QUICK_QUESTIONS = [
  'What are the SAR limits?',
  'What is the budget?',
  'What method is used?',
  'What are the limitations?',
];

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9σδεαβγμρ]+/g) || []).filter(
    (t) => t.length >= 2 && !STOPWORDS.has(t),
  );
}

function indexSource(raw: string): IndexedChunk[] {
  const blocks = raw
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const chunks: IndexedChunk[] = [];
  let currentLoc = 'Section 1';

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    const first = lines[0];
    const isHeader =
      /^Page\s+\d+\b/i.test(first) ||
      /^\\(?:anrf)?(?:sub)*section\*?\{/.test(first) ||
      /^#{1,3}\s+/.test(first);

    let bodyLines = lines;
    if (isHeader) {
      currentLoc = first
        .replace(/^\\(?:anrf)?(?:sub)*section\*?\{([^}]*)\}.*$/, '$1')
        .replace(/^#{1,3}\s+/, '')
        .slice(0, 64);
      bodyLines = lines.slice(1);
    }

    const cleanedText = (bodyLines.length > 0 ? bodyLines.join(' ') : first)
      .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, ' ')
      .replace(/[{}]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleanedText) continue;

    // Split very long blocks into ~90-word overlapping passages for precise quotes
    const words = cleanedText.split(/\s+/);
    if (words.length <= 120) {
      const tokens = tokenize(cleanedText);
      const tf = new Map<string, number>();
      tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
      chunks.push({ id: `c-${chunks.length}`, location: currentLoc, text: cleanedText, tokens, tf });
    } else {
      for (let start = 0; start < words.length; start += 80) {
        const slice = words.slice(start, start + 100).join(' ');
        const tokens = tokenize(slice);
        const tf = new Map<string, number>();
        tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
        chunks.push({ id: `c-${chunks.length}`, location: currentLoc, text: slice, tokens, tf });
        if (start + 100 >= words.length) break;
      }
    }
  }

  return chunks;
}

function searchBm25(chunks: IndexedChunk[], query: string) {
  const qTokens = tokenize(query);
  if (qTokens.length === 0 || chunks.length === 0) return [];

  const N = chunks.length;
  const avgLen = chunks.reduce((sum, c) => sum + c.tokens.length, 0) / Math.max(1, N);
  const k1 = 1.5;
  const b = 0.75;

  const df = new Map<string, number>();
  for (const term of new Set(qTokens)) {
    let count = 0;
    for (const c of chunks) {
      if (c.tf.has(term) || c.text.toLowerCase().includes(term)) count += 1;
    }
    df.set(term, count);
  }

  const normalizedQuery = query.toLowerCase().trim();

  return chunks
    .map((chunk) => {
      let score = 0;
      const lower = chunk.text.toLowerCase();
      for (const term of new Set(qTokens)) {
        const freq = chunk.tf.get(term) || 0;
        if (freq > 0) {
          const docFreq = df.get(term) || 0;
          const idf = Math.log((N - docFreq + 0.5) / (docFreq + 0.5) + 1);
          const denom = freq + k1 * (1 - b + (b * chunk.tokens.length) / Math.max(1, avgLen));
          score += idf * ((freq * (k1 + 1)) / denom);
        } else if (term.length >= 3 && lower.includes(term)) {
          // Mild substring bonus for technical symbols like SAR1g or εr
          score += 0.65;
        }
      }
      if (normalizedQuery.length >= 4 && lower.includes(normalizedQuery)) {
        score += 2.0;
      }
      return { chunk, score, matchedTerms: Array.from(new Set(qTokens)) };
    })
    .filter((item) => item.score > 0.05)
    .sort((a, bItem) => bItem.score - a.score)
    .slice(0, 6);
}

function HighlightedSnippet({ text, terms }: { text: string; terms: string[] }) {
  const validTerms = terms.filter((t) => t.length >= 2).sort((a, b) => b.length - a.length);
  if (validTerms.length === 0) return <>{text}</>;
  const escaped = validTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = validTerms.some((t) => t.toLowerCase() === part.toLowerCase());
        return isMatch ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/90 dark:bg-amber-500/35 px-0.5 text-slate-900 dark:text-amber-100 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        );
      })}
    </>
  );
}

export default function LocalPaperReader({
  source,
  latexSource,
  onChangeSource,
  onSendToDiagram,
  onSendToMatrix,
  onNotify,
}: LocalPaperReaderProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('What are the SAR limits?');
  const [uploading, setUploading] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const chunks = useMemo(() => indexSource(source), [source]);
  const results = useMemo(() => searchBm25(chunks, query), [chunks, query]);

  const handleFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop();
    if (!ext || !['pdf', 'tex', 'txt', 'md'].includes(ext)) {
      onNotify('Upload a .pdf, .tex, .md, or .txt file.', 'warning');
      return;
    }
    setUploading(true);
    try {
      if (ext === 'pdf') {
        const extracted = await extractPdfToStructuredSource(file);
        const formatted = extracted.pages
          .map((p) => `Page ${p.page}\n${p.text}`)
          .join('\n\n');
        onChangeSource(formatted || extracted.plainText);
        onNotify(`Indexed ${extracted.pageCount} page(s) locally from ${file.name}.`, 'success');
      } else {
        const text = await file.text();
        onChangeSource(text);
        onNotify(`Indexed ${file.name} locally (${text.length.toLocaleString()} chars).`, 'success');
      }
    } catch {
      onNotify(`Could not extract ${file.name}.`, 'warning');
    } finally {
      setUploading(false);
    }
  };

  const handleCopyQuote = async (id: string, loc: string, text: string) => {
    try {
      await navigator.clipboard.writeText(`"${text}" (${loc})`);
      setCopiedId(id);
      onNotify('Copied verbatim quote with location.', 'success');
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      onNotify('Clipboard access blocked.', 'warning');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/75 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono text-[11px] font-semibold text-violet-700 dark:text-violet-400">
            BM25 Index
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{chunks.length} passages indexed locally</span>
          <span aria-hidden="true">·</span>
          <span>Zero hallucination</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.tex,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 transition-colors"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {uploading ? 'Indexing…' : 'Upload PDF / TeX'}
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeSource(latexSource);
              onNotify('Pulled current document from LaTeX → Word.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700"
          >
            <FileText className="h-3.5 w-3.5" />
            From LaTeX
          </button>

          <button
            type="button"
            onClick={() => onSendToDiagram(source)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300/80 dark:border-teal-700/70 bg-teal-50/90 dark:bg-teal-950/50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100"
          >
            <Network className="h-3.5 w-3.5" />
            Mind Map
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeSource(SAMPLE_READER_SOURCE);
              onNotify('Loaded sample biosensor paper with page citations.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Sample
          </button>
        </div>
      </div>

      {/* Search Bar & Quick Questions */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask a question or search keywords (e.g. SAR limits, budget, RMSE, limitations)..."
            className="w-full rounded-xl border border-slate-300/90 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-0.5">
            Try:
          </span>
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuery(q)}
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-violet-400 hover:text-violet-700 dark:hover:text-violet-300 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Grounded Results */}
      <div className="space-y-2.5">
        {!query.trim() ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Type a question above to retrieve verbatim, highlighted quotes with page numbers.
          </div>
        ) : results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching passages found for &ldquo;{query}&rdquo;. Try broader keywords or upload a fuller paper.
          </div>
        ) : (
          results.map(({ chunk, score, matchedTerms }) => (
            <div
              key={chunk.id}
              className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 p-4 space-y-2.5 transition-colors hover:border-violet-300 dark:hover:border-violet-700/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-violet-200 dark:border-violet-800/70 bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-violet-800 dark:text-violet-300">
                    {chunk.location}
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    BM25 {score.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyQuote(chunk.id, chunk.location, chunk.text)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    {copiedId === chunk.id ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToMatrix(chunk.location, chunk.text.slice(0, 180))}
                    className="inline-flex items-center gap-1 rounded-md border border-teal-200 dark:border-teal-800/70 bg-teal-50/70 dark:bg-teal-950/40 px-2 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100"
                  >
                    <Table2 className="h-3 w-3" />
                    Matrix
                  </button>
                </div>
              </div>

              <p className="text-xs sm:text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
                &ldquo;<HighlightedSnippet text={chunk.text} terms={matchedTerms} />&rdquo;
              </p>
            </div>
          ))
        )}
      </div>

      {/* Collapsible Source Editor */}
      <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSource((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-zinc-800/60 transition-colors"
        >
          <span>Inspect / Edit Indexed Source Text ({source.length.toLocaleString()} chars)</span>
          {showSource ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showSource && (
          <div className="border-t border-slate-200/80 dark:border-zinc-800 p-3">
            <textarea
              value={source}
              onChange={(e) => onChangeSource(e.target.value)}
              rows={9}
              className="slim-scroll w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 focus:border-violet-500 focus:outline-none"
              placeholder="Paste paper sections separated by blank lines (start blocks with 'Page 1 — Title' for page citations)..."
            />
          </div>
        )}
      </div>
    </div>
  );
}
