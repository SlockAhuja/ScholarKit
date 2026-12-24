import { useState } from 'react';
import {
  Search,
  Loader2,
  ExternalLink,
  Copy,
  Check,
  Table2,
  Share2,
  BookMarked,
  RotateCcw,
  FileDown,
} from 'lucide-react';

export interface FoundPaper {
  id: string;
  title: string;
  authors: string[];
  year: string;
  venue: string;
  citedBy: number;
  doi: string;
  oaUrl: string;
  abstractText: string;
}

interface PaperFinderProps {
  onAddToMatrix: (paper: FoundPaper) => void;
  onAddToCitationGraph: (paper: FoundPaper) => void;
  onAddToTracker: (paper: FoundPaper) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const SAMPLE_RESULTS: FoundPaper[] = [
  {
    id: 'W2626778328',
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit'],
    year: '2017',
    venue: 'NeurIPS',
    citedBy: 128400,
    doi: '10.48550/arXiv.1706.03762',
    oaUrl: 'https://arxiv.org/pdf/1706.03762',
    abstractText: 'A dominant sequence transduction model based entirely on self-attention mechanisms, dispensing with recurrence and convolutions.',
  },
  {
    id: 'W2194775991',
    title: 'Deep Residual Learning for Image Recognition',
    authors: ['Kaiming He', 'Xiangyu Zhang', 'Shaoqing Ren', 'Jian Sun'],
    year: '2016',
    venue: 'CVPR',
    citedBy: 215800,
    doi: '10.1109/CVPR.2016.90',
    oaUrl: 'https://arxiv.org/pdf/1512.03385',
    abstractText: 'Residual learning framework easing training of substantially deeper networks via identity skip connections.',
  },
  {
    id: 'W4389284112',
    title: 'Mamba: Linear-Time Sequence Modeling with Selective State Spaces',
    authors: ['Albert Gu', 'Tri Dao'],
    year: '2023',
    venue: 'arXiv Preprint',
    citedBy: 3920,
    doi: '10.48550/arXiv.2312.00752',
    oaUrl: 'https://arxiv.org/pdf/2312.00752',
    abstractText: 'Selective structured state-space model achieving linear scaling in sequence length with strong throughput.',
  },
  {
    id: 'W3016552198',
    title: 'Wearable Dielectric Sensors for Continuous Non-Invasive Hydration Monitoring',
    authors: ['Maya Patel', 'Daniel Okafor', 'Elena Morales'],
    year: '2024',
    venue: 'IEEE Sensors Journal',
    citedBy: 186,
    doi: '10.1109/JSEN.2024.3310294',
    oaUrl: 'https://arxiv.org/abs/2401.00001',
    abstractText: 'Low-SAR flexible patch sensor using capacitive near-field coupling to track epidermal permittivity under thermal drift.',
  },
];

function reconstructAbstract(inverted?: Record<string, number[]>): string {
  if (!inverted) return '';
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(inverted)) {
    for (const pos of positions) {
      words.push({ pos, word });
    }
  }
  words.sort((a, b) => a.pos - b.pos);
  return words.slice(0, 48).map((w) => w.word).join(' ') + (words.length > 48 ? '…' : '');
}

function buildBibtex(p: FoundPaper): string {
  const firstAuthor = (p.authors[0] || 'author').split(/\s+/).pop()!.toLowerCase().replace(/[^a-z]/g, '');
  const firstWord = p.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).find((w) => w.length > 3) || 'paper';
  const key = `${firstAuthor}${p.year}${firstWord}`;
  return `@article{${key},
  title={${p.title}},
  author={${p.authors.join(' and ')}},
  journal={${p.venue || 'Preprint'}},
  year={${p.year}}${p.doi ? `,\n  doi={${p.doi}}` : ''}
}`;
}

function buildIeee(p: FoundPaper): string {
  const authList =
    p.authors.length > 3
      ? `${p.authors.slice(0, 3).join(', ')}, et al.`
      : p.authors.join(', ') || 'Unknown Author';
  const doiPart = p.doi ? `, doi: ${p.doi}.` : '.';
  return `${authList}, "${p.title}," ${p.venue || 'Preprint'}, ${p.year}${doiPart}`;
}

interface OpenAlexApiWork {
  id?: string;
  title?: string;
  publication_year?: number;
  cited_by_count?: number;
  doi?: string;
  authorships?: Array<{ author?: { display_name?: string } }>;
  primary_location?: {
    source?: { display_name?: string };
    pdf_url?: string;
    landing_page_url?: string;
  };
  open_access?: { oa_url?: string };
  abstract_inverted_index?: Record<string, number[]>;
}

export default function PaperFinder({
  onAddToMatrix,
  onAddToCitationGraph,
  onAddToTracker,
  onNotify,
}: PaperFinderProps) {
  const [query, setQuery] = useState('wearable dielectric hydration sensor');
  const [onlyOa, setOnlyOa] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'citations' | 'recent'>('relevance');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<FoundPaper[]>(SAMPLE_RESULTS);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSample, setIsSample] = useState(true);

  const runSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = query.trim();
    if (!q) {
      onNotify('Enter a research topic, author, or keyword.', 'warning');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const sortParam =
        sortBy === 'citations'
          ? '&sort=cited_by_count:desc'
          : sortBy === 'recent'
            ? '&sort=publication_year:desc'
            : '';
      const filterParam = onlyOa ? '&filter=is_oa:true' : '';
      const url = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=12${sortParam}${filterParam}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { results?: OpenAlexApiWork[] };
      const mapped: FoundPaper[] = (data.results || [])
        .filter((w) => w.title)
        .map((w, idx) => ({
          id: (w.id || `oa-${idx}`).split('/').pop() || `oa-${idx}`,
          title: w.title || 'Untitled Work',
          authors: (w.authorships || [])
            .map((a) => a.author?.display_name || '')
            .filter(Boolean)
            .slice(0, 6),
          year: String(w.publication_year || ''),
          venue: w.primary_location?.source?.display_name || 'Scholarly Preprint',
          citedBy: w.cited_by_count || 0,
          doi: (w.doi || '').replace(/^https?:\/\/doi\.org\//i, ''),
          oaUrl: w.open_access?.oa_url || w.primary_location?.pdf_url || w.primary_location?.landing_page_url || '',
          abstractText: reconstructAbstract(w.abstract_inverted_index),
        }));
      setResults(mapped);
      setIsSample(false);
      onNotify(`Found ${mapped.length} scholarly works via OpenAlex.`, 'success');
    } catch {
      setErrorMsg('OpenAlex could not be reached (offline or rate-limited). Showing sample papers.');
      onNotify('Search offline — loaded sample results.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, idKey: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(idKey);
      onNotify(`Copied ${label} citation.`, 'success');
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      onNotify('Clipboard blocked by browser.', 'warning');
    }
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form
        onSubmit={(e) => void runSearch(e)}
        className="flex flex-col gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 p-3 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 450M+ OpenAlex papers (topic, method, author, DOI)..."
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'relevance' | 'citations' | 'recent')}
            aria-label="Sort results"
            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="relevance">Relevance</option>
            <option value="citations">Most Cited</option>
            <option value="recent">Most Recent</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyOa((v) => !v)}
            className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              onlyOa
                ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            {onlyOa ? '✓ Open Access' : 'Open Access'}
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Search Live
          </button>

          <button
            type="button"
            onClick={() => {
              setResults(SAMPLE_RESULTS);
              setIsSample(true);
              setErrorMsg(null);
              onNotify('Loaded sample scholarly papers.', 'info');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
            title="Load Sample"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Sample
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-lg border border-amber-300/80 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          {errorMsg}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          {isSample ? 'Showing curated sample results — click Search Live for real OpenAlex queries.' : `${results.length} results from api.openalex.org (zero API key)`}
        </span>
        <span className="font-mono text-[10px]">CC0 OPEN INDEX</span>
      </div>

      {/* Results List */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {results.map((paper) => (
          <article
            key={paper.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 p-4 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700/70"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-slate-50">
                  {paper.title}
                </h3>
                <span className="shrink-0 rounded-md border border-indigo-200/70 dark:border-indigo-800/70 bg-indigo-50/90 dark:bg-indigo-950/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                  {paper.citedBy.toLocaleString()} cites
                </span>
              </div>

              <p className="mt-1 text-[11.5px] text-slate-600 dark:text-slate-400">
                {paper.authors.slice(0, 4).join(', ')}
                {paper.authors.length > 4 ? ' et al.' : ''} ·{' '}
                <strong className="font-semibold text-slate-700 dark:text-slate-200">{paper.venue}</strong>
                {paper.year ? ` (${paper.year})` : ''}
              </p>

              {paper.abstractText && (
                <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500 dark:text-zinc-400 line-clamp-2">
                  {paper.abstractText}
                </p>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 dark:border-zinc-800 pt-2.5">
              <button
                type="button"
                onClick={() => onAddToMatrix(paper)}
                className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-teal-700 transition-colors"
              >
                <Table2 className="h-3 w-3" />
                Add to Matrix
              </button>

              <button
                type="button"
                onClick={() => onAddToCitationGraph(paper)}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-1 text-[10.5px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
              >
                <Share2 className="h-3 w-3" />
                Send to Graph
              </button>

              <button
                type="button"
                onClick={() => onAddToTracker(paper)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <BookMarked className="h-3 w-3" />
                Log
              </button>

              <button
                type="button"
                onClick={() => void copyText(buildBibtex(paper), `${paper.id}-bib`, 'BibTeX')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
              >
                {copiedKey === `${paper.id}-bib` ? <Check className="h-3 w-3 text-teal-600" /> : <Copy className="h-3 w-3" />}
                BibTeX
              </button>

              <button
                type="button"
                onClick={() => void copyText(buildIeee(paper), `${paper.id}-ieee`, 'IEEE')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
              >
                {copiedKey === `${paper.id}-ieee` ? <Check className="h-3 w-3 text-teal-600" /> : <Copy className="h-3 w-3" />}
                IEEE
              </button>

              {paper.oaUrl && (
                <a
                  href={paper.oaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <FileDown className="h-3 w-3" />
                  OA PDF
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
