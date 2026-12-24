import { useMemo, useState } from 'react';
import { RotateCcw, Copy } from 'lucide-react';
import { SAMPLE_WRITING } from '../../data/tools';

interface WritingAnalyzerProps {
  value: string;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const FILLER_PHRASES = [
  'in order to',
  'due to the fact that',
  'at this point in time',
  'for the purpose of',
  'in the event that',
  'a large number of',
  'it is important to note that',
  'very',
  'really',
  'basically',
  'actually',
  'literally',
  'quite',
  'somewhat',
];

const PASSIVE_REGEX =
  /\b(am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?([a-z]{3,}(?:ed|en|wn|pt|lt|nt|ne))\b/gi;

const FILLER_REGEX = new RegExp(
  `\\b(${FILLER_PHRASES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'gi',
);

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return w.length > 0 ? 1 : 0;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return matches ? Math.max(1, matches.length) : 1;
}

interface HighlightSpan {
  start: number;
  end: number;
  kind: 'passive' | 'filler';
}

export default function WritingAnalyzer({ value, onChange, onNotify }: WritingAnalyzerProps) {
  const [showPassive, setShowPassive] = useState(true);
  const [showFiller, setShowFiller] = useState(true);

  const stats = useMemo(() => {
    const trimmed = value.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    const wordCount = words.length;
    const charCount = value.length;
    const sentences = trimmed
      ? trimmed.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean)
      : [];
    const sentenceCount = sentences.length;
    const paragraphs = trimmed
      ? trimmed.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
      : [];
    const avgSentenceLen = sentenceCount > 0 ? wordCount / sentenceCount : 0;
    const readingMins = wordCount / 225;

    let syllables = 0;
    for (const w of words) syllables += countSyllables(w);
    const fkGrade =
      wordCount > 0 && sentenceCount > 0
        ? Math.max(0, 0.39 * (wordCount / sentenceCount) + 11.8 * (syllables / wordCount) - 15.59)
        : 0;

    // Detect highlights
    const spans: HighlightSpan[] = [];
    const passiveMatches: string[] = [];
    const fillerMatches: string[] = [];

    if (trimmed) {
      let m: RegExpExecArray | null;
      const pRe = new RegExp(PASSIVE_REGEX.source, 'gi');
      while ((m = pRe.exec(value)) !== null) {
        passiveMatches.push(m[0]);
        if (showPassive) {
          spans.push({ start: m.index, end: m.index + m[0].length, kind: 'passive' });
        }
      }

      const fRe = new RegExp(FILLER_REGEX.source, 'gi');
      while ((m = fRe.exec(value)) !== null) {
        fillerMatches.push(m[0]);
        if (showFiller) {
          spans.push({ start: m.index, end: m.index + m[0].length, kind: 'filler' });
        }
      }
    }

    spans.sort((a, b) => a.start - b.start);
    // Merge overlapping spans cleanly (prefer passive on exact overlap)
    const nonOverlapping: HighlightSpan[] = [];
    for (const sp of spans) {
      const prev = nonOverlapping[nonOverlapping.length - 1];
      if (!prev || sp.start >= prev.end) {
        nonOverlapping.push(sp);
      }
    }

    return {
      wordCount,
      charCount,
      sentenceCount,
      paragraphCount: paragraphs.length,
      avgSentenceLen,
      readingMins,
      fkGrade,
      passiveMatches,
      fillerMatches,
      spans: nonOverlapping,
    };
  }, [value, showPassive, showFiller]);

  const renderedPreview = useMemo(() => {
    if (!value) {
      return <span className="text-slate-400">Start typing or paste prose above to highlight passive voice and filler phrases.</span>;
    }
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    stats.spans.forEach((sp, i) => {
      if (sp.start > cursor) {
        parts.push(<span key={`t-${i}`}>{value.slice(cursor, sp.start)}</span>);
      }
      parts.push(
        <mark
          key={`m-${i}`}
          title={sp.kind === 'passive' ? 'Possible passive voice' : 'Wordy / filler phrase'}
          className={
            sp.kind === 'passive'
              ? 'rounded bg-indigo-100 dark:bg-indigo-900/60 px-1 py-0.5 text-indigo-900 dark:text-indigo-200 font-medium'
              : 'rounded bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 text-amber-900 dark:text-amber-200 font-medium'
          }
        >
          {value.slice(sp.start, sp.end)}
        </mark>,
      );
      cursor = sp.end;
    });
    if (cursor < value.length) {
      parts.push(<span key="tail">{value.slice(cursor)}</span>);
    }
    return parts;
  }, [stats.spans, value]);

  const readingLabel =
    stats.readingMins < 1
      ? `${Math.max(1, Math.round(stats.readingMins * 60))} sec`
      : `${stats.readingMins.toFixed(1)} min`;

  return (
    <div className="space-y-5">
      {/* Live metrics strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 border-b border-slate-100 dark:border-zinc-800 pb-4">
        {[
          { label: 'Words', val: stats.wordCount.toLocaleString() },
          { label: 'Characters', val: stats.charCount.toLocaleString() },
          { label: 'Sentences', val: String(stats.sentenceCount) },
          { label: 'Avg / Sentence', val: `${stats.avgSentenceLen.toFixed(1)} w` },
          { label: 'Reading Time', val: stats.wordCount ? readingLabel : '0 sec' },
          { label: 'Readability', val: stats.wordCount ? `Grade ${stats.fkGrade.toFixed(1)}` : '—' },
        ].map((item) => (
          <div key={item.label} className="rounded-lg bg-slate-50/80 dark:bg-zinc-900/80 px-3 py-2.5 border border-slate-100 dark:border-zinc-800">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {item.val}
            </p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPassive((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showPassive
                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200'
                : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-400" aria-hidden="true" />
            Passive Voice ({stats.passiveMatches.length})
          </button>
          <button
            type="button"
            onClick={() => setShowFiller((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showFiller
                ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" aria-hidden="true" />
            Filler Phrases ({stats.fillerMatches.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_WRITING);
              onNotify('Loaded sample abstract draft.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Sample
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(value);
              onNotify('Copied draft text.', 'success');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Text
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="flex flex-col">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">Your Draft</label>
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={11}
            placeholder="Paste an abstract, essay paragraph, or lab discussion..."
            className="slim-scroll w-full flex-1 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
          />
        </div>

        <div className="flex flex-col">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
            Live Highlighted Review
          </label>
          <div className="slim-scroll flex-1 min-h-[240px] whitespace-pre-wrap rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {renderedPreview}
          </div>
        </div>
      </div>
    </div>
  );
}
