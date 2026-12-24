import { Fragment, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RotateCcw,
  FileText,
  ClipboardCheck,
} from 'lucide-react';
import { SAMPLE_READINESS_DRAFT } from '../../data/tools';

interface ReadinessCheckerProps {
  value: string;
  writingDraft: string;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

type PresetId = 'ieee_conf' | 'ieee_journal' | 'q1_nature' | 'full_draft';

const PRESETS: Record<PresetId, { label: string; limit: number | null; note: string }> = {
  ieee_conf: { label: 'IEEE Conference (250w)', limit: 250, note: 'Abstract target ≤ 250 words' },
  ieee_journal: { label: 'IEEE Journal (200w)', limit: 200, note: 'Abstract target ≤ 200 words' },
  q1_nature: { label: 'Nature / Q1 (300w)', limit: 300, note: 'Structured summary ≤ 300 words' },
  full_draft: { label: 'Full Paper Draft', limit: null, note: 'No strict abstract ceiling' },
};

const FILLER_PHRASES = [
  'in order to',
  'due to the fact that',
  'it is important to note',
  'it was observed that',
  'very',
  'actually',
  'basically',
  'really',
  'a lot of',
  'significantly',
  'in the event that',
  'at this point in time',
];

const CUE_RULES = [
  {
    key: 'problem',
    label: 'Problem / Motivation',
    regex: /\b(problem|challenge|difficult|remain[s]?|bottleneck|limited|gap|however|issue|critical|fail[s]?)\b/i,
    hint: 'State the concrete gap or bottleneck in 1 sentence.',
  },
  {
    key: 'method',
    label: 'Proposed Method / Approach',
    regex: /\b(propose[sd]?|present[s]?|develop[s]?|introduce[sd]?|framework|method|model|algorithm|design|patch|architecture|pipeline|evaluate)\b/i,
    hint: 'Name the approach, architecture, or experimental setup.',
  },
  {
    key: 'quant',
    label: 'Quantitative Result',
    regex: /\b\d+(?:\.\d+)?\s*(?:%|ms|s|Hz|GHz|MHz|dB|mV|V|W\/kg|kg|g|°C|x|×|BLEU|RMSE|AUC|F1|MAE)\b|\bn\s*=\s*\d+/i,
    hint: 'Include at least one measurable number (e.g., %, RMSE, n=, latency).',
  },
  {
    key: 'limitation',
    label: 'Scope / Limitation',
    regex: /\b(limit(?:ed|ation)?|restrict(?:ed)?|future work|constraint|further|planned|only|synthetic|indoor|preliminary|remains to)\b/i,
    hint: 'Acknowledge scope boundaries or planned validation.',
  },
];

function extractCitations(text: string) {
  const found: number[] = [];
  const regex = /\[([0-9,\s–-]+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const inner = match[1];
    const parts = inner.split(',').map((p) => p.trim());
    for (const part of parts) {
      const range = part.match(/^(\d+)\s*[–-]\s*(\d+)$/);
      if (range) {
        const start = Number(range[1]);
        const end = Number(range[2]);
        if (end >= start && end - start <= 100) {
          for (let n = start; n <= end; n += 1) found.push(n);
        }
      } else if (/^\d+$/.test(part)) {
        found.push(Number(part));
      }
    }
  }

  const unique = Array.from(new Set(found)).sort((a, b) => a - b);
  const maxRef = unique.length > 0 ? unique[unique.length - 1] : 0;
  const missing: number[] = [];
  for (let i = 1; i <= maxRef; i += 1) {
    if (!unique.includes(i)) missing.push(i);
  }

  // Check first-appearance monotonic ordering
  const seen = new Set<number>();
  let outOfOrder = false;
  let maxSeen = 0;
  for (const n of found) {
    if (!seen.has(n)) {
      if (n < maxSeen) outOfOrder = true;
      if (n > maxSeen) maxSeen = n;
      seen.add(n);
    }
  }

  return { found, unique, maxRef, missing, outOfOrder };
}

function HighlightedDraft({ text }: { text: string }) {
  const escaped = FILLER_PHRASES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) => {
        const isFiller = FILLER_PHRASES.some((p) => p.toLowerCase() === part.toLowerCase());
        return isFiller ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/90 dark:bg-amber-500/35 px-0.5 text-slate-900 dark:text-amber-100"
            title="Wordy filler phrase"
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

export default function ReadinessChecker({
  value,
  writingDraft,
  onChange,
  onNotify,
}: ReadinessCheckerProps) {
  const [preset, setPreset] = useState<PresetId>('ieee_conf');

  const audit = useMemo(() => {
    const trimmed = value.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const sentences = trimmed
      ? trimmed.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean).length
      : 0;
    const activePreset = PRESETS[preset];
    const limitOk =
      activePreset.limit === null ? words >= 10 : words >= 40 && words <= activePreset.limit;
    const limitWarn = activePreset.limit !== null && words > activePreset.limit;

    const cues = CUE_RULES.map((rule) => ({
      ...rule,
      present: rule.regex.test(trimmed),
    }));
    const cueScore = cues.filter((c) => c.present).length;

    const fillerHits: Array<{ phrase: string; count: number }> = [];
    let totalFillers = 0;
    for (const phrase of FILLER_PHRASES) {
      const m = trimmed.match(new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'));
      if (m && m.length > 0) {
        fillerHits.push({ phrase, count: m.length });
        totalFillers += m.length;
      }
    }

    const citations = extractCitations(trimmed);
    const citationClean =
      citations.unique.length > 0 && citations.missing.length === 0 && !citations.outOfOrder;

    // Score 0–100
    let score = 0;
    if (words > 0) {
      // Word count (20 pts)
      if (activePreset.limit === null) score += 20;
      else if (words <= activePreset.limit && words >= 50) score += 20;
      else if (words <= activePreset.limit * 1.1) score += 12;
      else score += 5;

      // Structure cues (40 pts = 10 each)
      score += cueScore * 10;

      // Citation continuity (25 pts)
      if (citations.unique.length === 0) score += 8;
      else if (citations.missing.length === 0 && !citations.outOfOrder) score += 25;
      else if (citations.missing.length <= 1) score += 15;
      else score += 6;

      // Filler cleanliness (15 pts)
      score += Math.max(0, 15 - totalFillers * 4);
    }

    return {
      words,
      sentences,
      activePreset,
      limitOk,
      limitWarn,
      cues,
      cueScore,
      fillerHits,
      totalFillers,
      citations,
      citationClean,
      score: Math.min(100, Math.round(score)),
    };
  }, [value, preset]);

  const scoreTone =
    audit.score >= 80
      ? 'text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/80 dark:bg-emerald-950/40'
      : audit.score >= 55
        ? 'text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700/70 bg-amber-50/80 dark:bg-amber-950/40'
        : 'text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-700/70 bg-rose-50/80 dark:bg-rose-950/40';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/75 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Target Venue:
          </span>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PresetId)}
            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-amber-500 focus:outline-none"
          >
            {Object.entries(PRESETS).map(([id, p]) => (
              <option key={id} value={id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onChange(writingDraft);
              onNotify('Pulled draft from Prose Check.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700"
          >
            <FileText className="h-3.5 w-3.5" />
            Pull from Prose Draft
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_READINESS_DRAFT);
              onNotify('Loaded sample abstract with an intentional missing [3] citation.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Load Sample
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Draft Input + Highlighted Preview */}
        <div className="lg:col-span-7 space-y-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Abstract or Manuscript Section</span>
              <span className="font-mono text-[11px] tabular-nums">
                {audit.words} words
                {audit.activePreset.limit ? ` / ${audit.activePreset.limit} max` : ''} ·{' '}
                {audit.sentences} sentences
              </span>
            </div>
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              rows={9}
              placeholder="Paste your abstract or draft with [1], [2] citations to check submission readiness..."
              className="slim-scroll w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              <span>Filler Word Preview</span>
              <span className="font-mono text-[10.5px]">
                {audit.totalFillers} filler hit{audit.totalFillers === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {value.trim() ? <HighlightedDraft text={value} /> : 'Paste text above to audit.'}
            </p>
          </div>
        </div>

        {/* Readiness Checklist & Score */}
        <div className="lg:col-span-5 space-y-3">
          {/* Score Card */}
          <div className={`flex items-center justify-between rounded-xl border p-4 ${scoreTone}`}>
            <div>
              <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider opacity-80">
                Submission Readiness Score
              </p>
              <p className="mt-0.5 text-xs font-medium opacity-90">{audit.activePreset.note}</p>
            </div>
            <div className="font-mono text-4xl font-extrabold tabular-nums">
              {audit.score}
              <span className="text-base font-semibold opacity-70">/100</span>
            </div>
          </div>

          {/* Word Limit Check */}
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-2">
            <div className="flex items-start gap-2.5 text-xs">
              {audit.limitWarn ? (
                <XCircle className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
              ) : audit.limitOk ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
              )}
              <div>
                <p className="font-bold text-slate-900 dark:text-slate-100">Word Limit</p>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                  {audit.activePreset.limit === null
                    ? `${audit.words} words (full draft mode).`
                    : audit.limitWarn
                      ? `${audit.words - audit.activePreset.limit} words over the ${audit.activePreset.limit}-word cap.`
                      : `${audit.words} of ${audit.activePreset.limit} words used.`}
                </p>
              </div>
            </div>
          </div>

          {/* Structure Cues */}
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Structure Cues ({audit.cueScore}/4)
            </h3>
            {audit.cues.map((cue) => (
              <div key={cue.key} className="flex items-start gap-2 text-xs">
                {cue.present ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {cue.label}
                  </span>
                  {!cue.present && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{cue.hint}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Citation Sequence Audit */}
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-1.5">
            <div className="flex items-start gap-2 text-xs">
              {audit.citationClean ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
              ) : audit.citations.unique.length === 0 ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-bold text-slate-900 dark:text-slate-100">
                  Sequential [1]–[N] Citation Check
                </p>
                {audit.citations.unique.length === 0 ? (
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    No bracketed IEEE citations detected (e.g. [1], [2]).
                  </p>
                ) : (
                  <div className="space-y-0.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                    <p>
                      Found: <span className="font-mono">[{audit.citations.unique.join(', ')}]</span>
                    </p>
                    {audit.citations.missing.length > 0 && (
                      <p className="font-semibold text-rose-600 dark:text-rose-400">
                        Missing number(s):{' '}
                        <span className="font-mono">[{audit.citations.missing.join(', ')}]</span>
                      </p>
                    )}
                    {audit.citations.outOfOrder && (
                      <p className="font-semibold text-amber-700 dark:text-amber-400">
                        First appearances are not strictly ascending.
                      </p>
                    )}
                    {audit.citationClean && (
                      <p className="text-emerald-700 dark:text-emerald-400">
                        Continuous ascending order from [1] to [{audit.citations.maxRef}].
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Filler Summary */}
          {audit.fillerHits.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-[11.5px] text-amber-900 dark:text-amber-200">
              <strong className="font-semibold">Tighten fillers:</strong>{' '}
              {audit.fillerHits.map((f) => `"${f.phrase}" (×${f.count})`).join(', ')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
