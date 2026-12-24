import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Shuffle,
  RotateCcw,
  CheckCircle2,
  Edit3,
  Play,
} from 'lucide-react';
import { SAMPLE_FLASHCARDS } from '../../data/tools';

interface FlashcardStudioProps {
  value: string;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface Card {
  id: string;
  question: string;
  answer: string;
}

function parseCards(raw: string): Card[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.includes('::'))
    .map((line, i) => {
      const [q, ...rest] = line.split('::');
      return {
        id: `c-${i}-${q.slice(0, 12)}`,
        question: q.trim(),
        answer: rest.join('::').trim(),
      };
    })
    .filter((c) => c.question && c.answer);
}

export default function FlashcardStudio({ value, onChange, onNotify }: FlashcardStudioProps) {
  const [editing, setEditing] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [order, setOrder] = useState<number[]>([]);
  const [known, setKnown] = useState<Record<string, boolean>>({});

  const baseCards = useMemo(() => parseCards(value), [value]);

  const deck = useMemo(() => {
    if (order.length === baseCards.length && baseCards.length > 0) {
      return order.map((i) => baseCards[i]).filter(Boolean);
    }
    return baseCards;
  }, [baseCards, order]);

  const safeIndex = deck.length > 0 ? Math.min(index, deck.length - 1) : 0;
  const current = deck[safeIndex];
  const knownCount = baseCards.filter((c) => known[c.id]).length;
  const progress = deck.length > 0 ? ((safeIndex + 1) / deck.length) * 100 : 0;

  const goPrev = () => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev - 1 + deck.length) % deck.length);
  };

  const goNext = () => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev + 1) % deck.length);
  };

  const handleShuffle = () => {
    const arr = baseCards.map((_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setOrder(arr);
    setIndex(0);
    setFlipped(false);
    onNotify('Deck shuffled.', 'info');
  };

  useEffect(() => {
    if (editing || deck.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-5">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">{deck.length}</strong> cards
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-teal-700 dark:text-teal-400">{knownCount}</strong> marked known
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_FLASHCARDS);
              setOrder([]);
              setIndex(0);
              setFlipped(false);
              onNotify('Loaded sample research stats deck.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Sample
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            disabled={deck.length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-40 transition-colors"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle
          </button>
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-slate-800 dark:hover:bg-amber-400 transition-colors"
          >
            {editing ? <Play className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
            {editing ? 'Study Deck' : 'Edit Notes'}
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            One card per line using <code className="rounded bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-indigo-700 dark:text-indigo-300">Question :: Answer</code>
          </label>
          <textarea
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setOrder([]);
              setIndex(0);
              setFlipped(false);
            }}
            rows={11}
            className="slim-scroll w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/15"
          />
        </div>
      ) : !current ? (
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No valid flashcards found. Click &ldquo;Edit Notes&rdquo; and use the{' '}
            <code className="font-mono text-indigo-700 dark:text-indigo-300">Question :: Answer</code> format.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Progress bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-amber-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* 3D Flip Card */}
          <div className="perspective-1200 mx-auto max-w-2xl">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="relative h-[280px] w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-2xl"
              aria-label={flipped ? 'Show question' : 'Reveal answer'}
            >
              <div
                className={`preserve-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400 dark:text-zinc-500 tabular-nums">
                    <span>Question · {safeIndex + 1} / {deck.length}</span>
                    <span>Click or press Space to flip</span>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-snug text-center">
                    {current.question}
                  </p>
                  <div className="flex justify-center">
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      {known[current.id] ? 'Marked as known' : 'Active Recall'}
                    </span>
                  </div>
                </div>

                {/* Back */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/40 p-8 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-400">
                    <span>Answer</span>
                    <span>Click or press Space to flip back</span>
                  </div>
                  <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed text-center">
                    {current.answer}
                  </p>
                  <div className="text-center text-xs text-amber-800/80 dark:text-amber-300/80">
                    Use ← / → arrows to step through cards
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Controls */}
          <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setKnown((prev) => ({
                  ...prev,
                  [current.id]: !prev[current.id],
                }))
              }
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                known[current.id]
                  ? 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                  : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {known[current.id] ? 'Known' : 'Mark Known'}
            </button>

            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
