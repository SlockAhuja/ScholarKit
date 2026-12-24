import { useMemo, useState } from 'react';
import { Plus, Trash2, Download, Search, RotateCcw } from 'lucide-react';
import { PaperEntry, PaperStatus } from '../../types';
import { SAMPLE_PAPERS } from '../../data/tools';
import { downloadTextFile } from '../../lib/storage';

interface PaperTrackerProps {
  papers: PaperEntry[];
  onChange: (next: PaperEntry[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const STATUSES: PaperStatus[] = ['To Read', 'Skimming', 'Cited'];

const STATUS_STYLE: Record<PaperStatus, string> = {
  'To Read': 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-300',
  Skimming: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  Cited: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300',
};

export default function PaperTracker({ papers, onChange, onNotify }: PaperTrackerProps) {
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'All' | PaperStatus>('All');
  const [newTitle, setNewTitle] = useState('');
  const [newAuthors, setNewAuthors] = useState('');
  const [newYear, setNewYear] = useState(String(new Date().getFullYear()));
  const [newVenue, setNewVenue] = useState('');
  const [newStatus, setNewStatus] = useState<PaperStatus>('To Read');
  const [newTakeaway, setNewTakeaway] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return papers.filter((p) => {
      if (filterStatus !== 'All' && p.status !== filterStatus) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.authors.toLowerCase().includes(q) ||
        p.venue.toLowerCase().includes(q) ||
        p.takeaway.toLowerCase().includes(q)
      );
    });
  }, [filterStatus, papers, query]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const entry: PaperEntry = {
      id: `p-${Date.now()}`,
      title: newTitle.trim(),
      authors: newAuthors.trim() || 'Unknown',
      year: newYear.trim() || '—',
      venue: newVenue.trim() || '—',
      status: newStatus,
      takeaway: newTakeaway.trim(),
    };
    onChange([entry, ...papers]);
    setNewTitle('');
    setNewAuthors('');
    setNewVenue('');
    setNewTakeaway('');
    onNotify('Added paper to reading tracker.', 'success');
  };

  const updateStatus = (id: string, status: PaperStatus) => {
    onChange(papers.map((p) => (p.id === id ? { ...p, status } : p)));
  };

  const updateTakeaway = (id: string, takeaway: string) => {
    onChange(papers.map((p) => (p.id === id ? { ...p, takeaway } : p)));
  };

  const remove = (id: string) => {
    onChange(papers.filter((p) => p.id !== id));
    onNotify('Removed paper entry.', 'info');
  };

  const handleExportCsv = () => {
    const header = 'Title,Authors,Year,Venue,Status,Takeaway';
    const esc = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = papers.map((p) =>
      [p.title, p.authors, p.year, p.venue, p.status, p.takeaway].map(esc).join(','),
    );
    downloadTextFile([header, ...rows].join('\n'), 'reading-tracker.csv', 'text/csv;charset=utf-8');
    onNotify('Exported reading-tracker.csv', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Add Paper Form */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 p-4 md:grid-cols-12"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Paper title..."
          required
          className="md:col-span-4 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
        />
        <input
          type="text"
          value={newAuthors}
          onChange={(e) => setNewAuthors(e.target.value)}
          placeholder="Authors (e.g. Smith et al.)"
          className="md:col-span-3 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
        />
        <input
          type="text"
          value={newYear}
          onChange={(e) => setNewYear(e.target.value)}
          placeholder="Year"
          className="md:col-span-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
        />
        <input
          type="text"
          value={newVenue}
          onChange={(e) => setNewVenue(e.target.value)}
          placeholder="Venue"
          className="md:col-span-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
        />
        <select
          value={newStatus}
          onChange={(e) => setNewStatus(e.target.value as PaperStatus)}
          className="md:col-span-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <input
          type="text"
          value={newTakeaway}
          onChange={(e) => setNewTakeaway(e.target.value)}
          placeholder="One-line takeaway or key finding..."
          className="md:col-span-10 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
        />
        <button
          type="submit"
          className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-violet-500 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>

      {/* Filter + Export bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search papers..."
              className="w-56 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center rounded-lg bg-slate-100 dark:bg-zinc-900 p-0.5">
            {(['All', ...STATUSES] as Array<'All' | PaperStatus>).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterStatus === st
                    ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_PAPERS);
              onNotify('Restored sample reading list.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Sample
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={papers.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-40 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Paper</th>
              <th className="px-3 py-3 w-20">Year</th>
              <th className="px-3 py-3 w-32">Status</th>
              <th className="px-3 py-3">One-Line Takeaway</th>
              <th className="px-3 py-3 w-12 text-right">
                <span className="sr-only">Delete</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">
                  No matching papers logged yet.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors align-top">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">{p.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {p.authors} · {p.venue}
                    </p>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 pt-3.5">
                    {p.year}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={p.status}
                      onChange={(e) => updateStatus(p.id, e.target.value as PaperStatus)}
                      className={`rounded-md px-2 py-1 text-xs font-semibold focus:outline-none ${STATUS_STYLE[p.status]}`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={p.takeaway}
                      onChange={(e) => updateTakeaway(p.id, e.target.value)}
                      placeholder="Add takeaway..."
                      className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-700 dark:text-slate-300 hover:border-slate-200 dark:hover:border-zinc-700 focus:border-violet-400 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => remove(p.id)}
                      aria-label={`Remove ${p.title}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
