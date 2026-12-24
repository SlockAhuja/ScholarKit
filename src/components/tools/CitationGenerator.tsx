import { useMemo, useState } from 'react';
import { Copy, Download, Search, RotateCcw, Check, Loader2 } from 'lucide-react';
import { CitationFields } from '../../types';
import { SAMPLE_CITATION } from '../../data/tools';
import { downloadTextFile } from '../../lib/storage';

interface CitationGeneratorProps {
  fields: CitationFields;
  onChange: (next: CitationFields) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

type FormatKey = 'ieee' | 'apa' | 'mla' | 'bibtex';

function parseAuthors(raw: string): Array<{ first: string; last: string }> {
  const parts = raw
    .split(/\s+and\s+|;/i)
    .map((p) => p.trim())
    .filter(Boolean);

  return parts.map((p) => {
    if (p.includes(',')) {
      const [last, ...rest] = p.split(',');
      return { last: last.trim(), first: rest.join(',').trim() };
    }
    const tokens = p.split(/\s+/);
    if (tokens.length === 1) return { first: '', last: tokens[0] };
    const last = tokens.pop() || '';
    return { first: tokens.join(' '), last };
  });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => `${w[0].toUpperCase()}.`)
    .join(' ');
}

function makeCiteKey(fields: CitationFields): string {
  const authors = parseAuthors(fields.authors);
  const firstLast = (authors[0]?.last || 'ref').toLowerCase().replace(/[^a-z0-9]/g, '');
  const year = fields.year.replace(/[^0-9]/g, '') || 'nd';
  const stopWords = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'for', 'to', 'and', 'with']);
  const firstWord =
    fields.title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .find((w) => w && !stopWords.has(w)) || 'paper';
  return `${firstLast}${year}${firstWord}`;
}

export default function CitationGenerator({
  fields,
  onChange,
  onNotify,
}: CitationGeneratorProps) {
  const [format, setFormat] = useState<FormatKey>('ieee');
  const [doiInput, setDoiInput] = useState(fields.doi || '');
  const [loadingDoi, setLoadingDoi] = useState(false);
  const [doiError, setDoiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const formatted = useMemo(() => {
    const authors = parseAuthors(fields.authors);
    const title = fields.title.trim() || 'Untitled Work';
    const venue = fields.venue.trim() || 'Venue';
    const year = fields.year.trim() || 'n.d.';
    const vol = fields.volume.trim();
    const issue = fields.issue.trim();
    const pages = fields.pages.trim().replace('--', '-');
    const doi = fields.doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
    const url = fields.url.trim();

    // IEEE
    const ieeeAuthors = authors
      .map((a) => (a.first ? `${initials(a.first)} ${a.last}` : a.last))
      .join(', ');
    const ieeeParts = [
      ieeeAuthors ? `${ieeeAuthors},` : '',
      `"${title},"`,
      `${venue},`,
      vol ? `vol. ${vol},` : '',
      issue ? `no. ${issue},` : '',
      pages ? `pp. ${pages},` : '',
      `${year}.`,
      doi ? `doi: ${doi}.` : url || '',
    ].filter(Boolean);
    const ieee = ieeeParts.join(' ');

    // APA 7th
    const apaAuthors = authors
      .map((a, idx) => {
        const label = a.first ? `${a.last}, ${initials(a.first)}` : a.last;
        if (authors.length > 1 && idx === authors.length - 1) return `& ${label}`;
        return label;
      })
      .join(authors.length === 2 ? ' ' : ', ');
    const apaVolIssue = vol ? ` ${vol}${issue ? `(${issue})` : ''}` : '';
    const apa = `${apaAuthors || 'Author'} (${year}). ${title}. ${venue}${apaVolIssue ? `,${apaVolIssue}` : ''}${pages ? `, ${pages}` : ''}.${doi ? ` https://doi.org/${doi}` : url ? ` ${url}` : ''}`;

    // MLA 9th
    const mlaAuthors =
      authors.length === 0
        ? ''
        : authors.length === 1
          ? `${authors[0].last}${authors[0].first ? `, ${authors[0].first}` : ''}.`
          : authors.length === 2
            ? `${authors[0].last}, ${authors[0].first}, and ${authors[1].first} ${authors[1].last}.`
            : `${authors[0].last}, ${authors[0].first}, et al.`;
    const mla = `${mlaAuthors} "${title}." ${venue}${vol ? `, vol. ${vol}` : ''}${issue ? `, no. ${issue}` : ''}, ${year}${pages ? `, pp. ${pages}` : ''}.${doi ? ` https://doi.org/${doi}.` : url ? ` ${url}.` : ''}`;

    // BibTeX
    const key = makeCiteKey(fields);
    const venueField = fields.entryType === 'inproceedings' ? 'booktitle' : 'journal';
    const bibLines = [
      `@${fields.entryType}{${key},`,
      `  title={${title}},`,
      fields.authors.trim() ? `  author={${fields.authors.trim()}},` : '',
      fields.venue.trim() && fields.entryType !== 'book' && fields.entryType !== 'misc'
        ? `  ${venueField}={${venue}},`
        : '',
      fields.venue.trim() && fields.entryType === 'book' ? `  publisher={${venue}},` : '',
      fields.venue.trim() && fields.entryType === 'misc' ? `  howpublished={${venue}},` : '',
      year !== 'n.d.' ? `  year={${year}},` : '',
      vol ? `  volume={${vol}},` : '',
      issue ? `  number={${issue}},` : '',
      fields.pages.trim() ? `  pages={${fields.pages.trim()}},` : '',
      doi ? `  doi={${doi}},` : '',
      url ? `  url={${url}},` : '',
      `}`,
    ].filter(Boolean);
    const bibtex = bibLines.join('\n');

    return { ieee, apa, mla, bibtex, key };
  }, [fields]);

  const handleLookupDoi = async () => {
    const cleanDoi = doiInput
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
      .replace(/^doi:\s*/i, '');
    if (!cleanDoi) {
      setDoiError('Enter a valid DOI such as 10.1038/nature14539.');
      return;
    }

    setLoadingDoi(true);
    setDoiError(null);
    try {
      const res = await fetch(
        `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) {
        throw new Error(`Crossref returned status ${res.status}`);
      }
      const data = await res.json();
      const msg = data?.message;
      if (!msg) throw new Error('No metadata found for this DOI.');

      const authorStr = Array.isArray(msg.author)
        ? msg.author
            .map((a: { family?: string; given?: string }) =>
              a.family && a.given ? `${a.family}, ${a.given}` : a.family || a.given || '',
            )
            .filter(Boolean)
            .join(' and ')
        : fields.authors;

      const dateParts =
        msg.published?.['date-parts']?.[0] ||
        msg['published-print']?.['date-parts']?.[0] ||
        msg['published-online']?.['date-parts']?.[0] ||
        msg.created?.['date-parts']?.[0];

      const isConf = String(msg.type || '').includes('proceedings');
      const isBook = String(msg.type || '').includes('book');

      onChange({
        authors: authorStr,
        title: Array.isArray(msg.title) ? msg.title[0] || '' : msg.title || '',
        venue: Array.isArray(msg['container-title'])
          ? msg['container-title'][0] || ''
          : msg['container-title'] || msg.publisher || '',
        year: dateParts?.[0] ? String(dateParts[0]) : '',
        volume: msg.volume ? String(msg.volume) : '',
        issue: msg.issue ? String(msg.issue) : '',
        pages: msg.page ? String(msg.page).replace('-', '--') : '',
        doi: msg.DOI || cleanDoi,
        url: msg.URL || `https://doi.org/${cleanDoi}`,
        entryType: isConf ? 'inproceedings' : isBook ? 'book' : 'article',
      });
      onNotify('Metadata loaded from Crossref.', 'success');
    } catch {
      setDoiError('Could not reach Crossref or DOI was not found. You can fill in fields manually below.');
      onNotify('DOI lookup unavailable — enter fields manually.', 'warning');
    } finally {
      setLoadingDoi(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted[format]);
      setCopied(true);
      onNotify(`Copied ${format.toUpperCase()} citation.`, 'success');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('Clipboard access blocked by browser.', 'warning');
    }
  };

  const handleDownloadBib = () => {
    downloadTextFile(formatted.bibtex, `${formatted.key}.bib`, 'application/x-bibtex');
    onNotify(`Downloaded ${formatted.key}.bib`, 'success');
  };

  const updateField = (key: keyof CitationFields, value: string) => {
    onChange({ ...fields, [key]: value });
  };

  return (
    <div className="space-y-6">
      {/* Crossref DOI Lookup bar */}
      <div className="rounded-xl border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <label htmlFor="doi-lookup" className="block text-xs font-semibold text-indigo-900 dark:text-indigo-200 mb-1.5">
              Optional DOI Auto-Fill (Public Crossref API — No Key Needed)
            </label>
            <input
              id="doi-lookup"
              type="text"
              value={doiInput}
              onChange={(e) => setDoiInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLookupDoi()}
              placeholder="e.g. 10.1038/nature14539"
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex items-end gap-2 sm:pt-5">
            <button
              type="button"
              onClick={handleLookupDoi}
              disabled={loadingDoi}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {loadingDoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Fetch DOI
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(SAMPLE_CITATION);
                setDoiInput(SAMPLE_CITATION.doi);
                setDoiError(null);
                onNotify('Loaded sample citation.', 'info');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Try Sample
            </button>
          </div>
        </div>
        {doiError && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">{doiError}</p>}
      </div>

      {/* Form + Preview split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Paper Title
              </label>
              <input
                type="text"
                value={fields.title}
                onChange={(e) => updateField('title', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Authors <span className="font-normal text-slate-400">(separate with &ldquo;and&rdquo; or &ldquo;;&rdquo;)</span>
              </label>
              <input
                type="text"
                value={fields.authors}
                onChange={(e) => updateField('authors', e.target.value)}
                placeholder="Last, First and Last, First"
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Journal / Conference / Publisher
              </label>
              <input
                type="text"
                value={fields.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Entry Type</label>
              <select
                value={fields.entryType}
                onChange={(e) =>
                  updateField('entryType', e.target.value as CitationFields['entryType'])
                }
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              >
                <option value="article">Journal Article</option>
                <option value="inproceedings">Conference Paper</option>
                <option value="book">Book / Monograph</option>
                <option value="misc">Preprint / Web Source</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Year</label>
              <input
                type="text"
                value={fields.year}
                onChange={(e) => updateField('year', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Volume</label>
              <input
                type="text"
                value={fields.volume}
                onChange={(e) => updateField('volume', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Issue</label>
                <input
                  type="text"
                  value={fields.issue}
                  onChange={(e) => updateField('issue', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Pages</label>
                <input
                  type="text"
                  value={fields.pages}
                  onChange={(e) => updateField('pages', e.target.value)}
                  placeholder="10--24"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">URL (optional)</label>
              <input
                type="text"
                value={fields.url}
                onChange={(e) => updateField('url', e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
          </div>
        </div>

        {/* Live Output Panel */}
        <div className="flex flex-col rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-zinc-800 p-0.5">
              {(['ieee', 'apa', 'mla', 'bibtex'] as FormatKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFormat(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase tracking-wide transition-colors ${
                    format === key
                      ? 'bg-white dark:bg-zinc-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {key === 'bibtex' ? 'BibTeX' : key}
                </button>
              ))}
            </div>
          </div>

          <pre className="flex-1 min-h-[200px] whitespace-pre-wrap break-words rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            {formatted[format]}
          </pre>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="h-4 w-4 text-teal-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : `Copy ${format.toUpperCase()}`}
            </button>
            <button
              type="button"
              onClick={handleDownloadBib}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              .bib
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
