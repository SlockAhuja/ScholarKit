import { useMemo, useState } from 'react';
import { Copy, Download, RotateCcw, AlertTriangle, Check } from 'lucide-react';
import { SAMPLE_BIBTEX } from '../../data/tools';
import { downloadTextFile } from '../../lib/storage';

interface BibtexCleanerProps {
  value: string;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface ParsedEntry {
  type: string;
  key: string;
  raw: string;
  fields: Record<string, string>;
  issues: string[];
}

function parseBibtexEntries(input: string): ParsedEntry[] {
  const entries: ParsedEntry[] = [];
  const regex = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    const startIdx = match.index;
    const type = match[1].toLowerCase();
    const key = match[2].trim();

    let depth = 0;
    let endIdx = input.length;
    let started = false;
    for (let i = startIdx; i < input.length; i++) {
      if (input[i] === '{') {
        depth++;
        started = true;
      } else if (input[i] === '}') {
        depth--;
        if (started && depth === 0) {
          endIdx = i + 1;
          break;
        }
      }
    }

    const raw = input.slice(startIdx, endIdx).trim();
    const body = raw.slice(match[0].length, -1);

    const fields: Record<string, string> = {};
    const fieldRegex = /(\w+)\s*=\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|([^,\n}]+))/g;
    let fm: RegExpExecArray | null;
    while ((fm = fieldRegex.exec(body)) !== null) {
      const fName = fm[1].toLowerCase();
      const fVal = (fm[2] ?? fm[3] ?? fm[4] ?? '').trim();
      fields[fName] = fVal;
    }

    const issues: string[] = [];
    if (!fields.year) issues.push('Missing year');
    if (!fields.author && !fields.editor) issues.push('Missing author');
    if (!fields.journal && !fields.booktitle && !fields.publisher && !fields.howpublished) {
      issues.push('Missing venue');
    }

    entries.push({ type, key, raw, fields, issues });
    regex.lastIndex = endIdx;
  }

  return entries;
}

export default function BibtexCleaner({ value, onChange, onNotify }: BibtexCleanerProps) {
  const [sortBy, setSortBy] = useState<'key' | 'year' | 'title'>('key');
  const [dedupeByTitle, setDedupeByTitle] = useState(true);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    const parsed = parseBibtexEntries(value);
    const seenKeys = new Set<string>();
    const seenTitles = new Set<string>();
    const removed: Array<{ key: string; reason: string }> = [];
    const kept: ParsedEntry[] = [];

    for (const entry of parsed) {
      const normKey = entry.key.toLowerCase();
      const normTitle = (entry.fields.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

      if (seenKeys.has(normKey)) {
        removed.push({ key: entry.key, reason: 'Duplicate key' });
        continue;
      }
      if (dedupeByTitle && normTitle && seenTitles.has(normTitle)) {
        removed.push({ key: entry.key, reason: 'Duplicate title' });
        continue;
      }
      seenKeys.add(normKey);
      if (normTitle) seenTitles.add(normTitle);
      kept.push(entry);
    }

    kept.sort((a, b) => {
      if (sortBy === 'year') {
        return (b.fields.year || '').localeCompare(a.fields.year || '') || a.key.localeCompare(b.key);
      }
      if (sortBy === 'title') {
        return (a.fields.title || '').localeCompare(b.fields.title || '');
      }
      return a.key.localeCompare(b.key);
    });

    const cleanedText = kept
      .map((entry) => {
        const lines = [`@${entry.type}{${entry.key},`];
        Object.entries(entry.fields).forEach(([k, v]) => {
          lines.push(`  ${k}={${v}},`);
        });
        lines.push('}');
        return lines.join('\n');
      })
      .join('\n\n');

    const withIssues = kept.filter((e) => e.issues.length > 0);
    return { parsedCount: parsed.length, kept, removed, withIssues, cleanedText };
  }, [value, sortBy, dedupeByTitle]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.cleanedText);
      setCopied(true);
      onNotify(`Copied ${result.kept.length} cleaned BibTeX entries.`, 'success');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('Clipboard access blocked by browser.', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <span>Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'key' | 'year' | 'title')}
              className="rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="key">Citation Key (A–Z)</option>
              <option value="year">Year (Newest)</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dedupeByTitle}
              onChange={(e) => setDedupeByTitle(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Deduplicate matching titles
          </label>
        </div>

        <button
          type="button"
          onClick={() => {
            onChange(SAMPLE_BIBTEX);
            onNotify('Loaded sample BibTeX library.', 'info');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Try Sample
        </button>
      </div>

      {/* Stats line */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
        <span>
          <strong className="text-slate-900 dark:text-slate-100">{result.parsedCount}</strong> parsed
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-teal-700 dark:text-teal-400">{result.kept.length}</strong> clean entries
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-indigo-700 dark:text-indigo-400">{result.removed.length}</strong> duplicates removed
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-amber-700 dark:text-amber-400">{result.withIssues.length}</strong> missing fields
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="flex flex-col">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
            Messy .bib Input
          </label>
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={13}
            spellCheck={false}
            placeholder="Paste raw @article{...} or @inproceedings{...} entries here"
            className="slim-scroll w-full flex-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
          />
        </div>

        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Cleaned &amp; Sorted Output</label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!result.cleanedText}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-40 transition-colors"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-teal-400" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(result.cleanedText, 'cleaned-references.bib', 'application/x-bibtex');
                  onNotify('Downloaded cleaned-references.bib', 'success');
                }}
                disabled={!result.cleanedText}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-40 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                .bib
              </button>
            </div>
          </div>
          <pre className="slim-scroll w-full flex-1 min-h-[280px] max-h-[380px] overflow-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 p-3.5 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
            {result.cleanedText || 'No valid BibTeX entries detected yet.'}
          </pre>
        </div>
      </div>

      {/* Audit report */}
      {(result.removed.length > 0 || result.withIssues.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-100 dark:border-zinc-800 pt-4">
          {result.removed.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Removed Duplicates</p>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {result.removed.map((r, i) => (
                  <li key={`${r.key}-${i}`} className="flex items-center justify-between gap-2 font-mono">
                    <span className="truncate">{r.key}</span>
                    <span className="font-sans text-indigo-700 dark:text-indigo-400 shrink-0">{r.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.withIssues.length > 0 && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Entries With Missing Fields
              </p>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {result.withIssues.map((e) => (
                  <li key={e.key} className="flex items-center justify-between gap-2 font-mono">
                    <span className="truncate">{e.key}</span>
                    <span className="font-sans text-amber-700 dark:text-amber-400 shrink-0">{e.issues.join(', ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
