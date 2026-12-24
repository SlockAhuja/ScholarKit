import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import { Copy, RotateCcw } from 'lucide-react';
import { SAMPLE_STATS } from '../../data/tools';
import { ThemeMode } from '../../types';

interface LabStatsCalcProps {
  value: string;
  theme: ThemeMode;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

// Two-tailed 95% Student's t critical values by df
const T_CRIT_95: Record<number, number> = {
  1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571,
  6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
  11: 2.201, 12: 2.179, 13: 2.160, 14: 2.145, 15: 2.131,
  16: 2.120, 17: 2.110, 18: 2.101, 19: 2.093, 20: 2.086,
  25: 2.060, 30: 2.042, 40: 2.021, 60: 2.000, 120: 1.980,
};

function getTCritical95(df: number): number {
  if (df <= 0) return 0;
  if (T_CRIT_95[df]) return T_CRIT_95[df];
  if (df < 25) return 2.07;
  if (df < 40) return 2.03;
  if (df < 60) return 2.01;
  if (df < 120) return 1.99;
  return 1.96;
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export default function LabStatsCalc({ value, theme, onChange, onNotify }: LabStatsCalcProps) {
  const isDark = theme === 'dark';
  const analysis = useMemo(() => {
    const nums = value
      .split(/[\s,;\n\t]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));

    if (nums.length === 0) return null;

    const n = nums.length;
    const sorted = [...nums].sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const median = quantile(sorted, 0.5);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const min = sorted[0];
    const max = sorted[n - 1];
    const range = max - min;

    // Mode(s)
    const freq = new Map<number, number>();
    let maxFreq = 0;
    for (const x of nums) {
      const c = (freq.get(x) || 0) + 1;
      freq.set(x, c);
      if (c > maxFreq) maxFreq = c;
    }
    const modes =
      maxFreq > 1
        ? Array.from(freq.entries())
            .filter(([, c]) => c === maxFreq)
            .map(([val]) => val)
        : [];

    const sqDiffSum = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0);
    const popVar = sqDiffSum / n;
    const popStd = Math.sqrt(popVar);
    const sampleVar = n > 1 ? sqDiffSum / (n - 1) : 0;
    const sampleStd = Math.sqrt(sampleVar);
    const sem = n > 1 ? sampleStd / Math.sqrt(n) : 0;
    const tCrit = getTCritical95(n - 1);
    const margin95 = tCrit * sem;
    const ciLow = mean - margin95;
    const ciHigh = mean + margin95;

    // Build simple histogram bins
    const binCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(n))));
    const binWidth = range > 0 ? range / binCount : 1;
    const bins = Array.from({ length: binCount }, (_, i) => {
      const lo = min + i * binWidth;
      const hi = i === binCount - 1 ? max : lo + binWidth;
      return {
        label: `${lo.toFixed(1)}–${hi.toFixed(1)}`,
        count: 0,
      };
    });
    for (const x of nums) {
      const idx =
        range > 0
          ? Math.min(binCount - 1, Math.floor((x - min) / binWidth))
          : 0;
      bins[idx].count += 1;
    }

    return {
      n,
      sum,
      mean,
      median,
      modes,
      q1,
      q3,
      iqr,
      min,
      max,
      range,
      popVar,
      popStd,
      sampleVar,
      sampleStd,
      sem,
      ciLow,
      ciHigh,
      margin95,
      tCrit,
      bins,
    };
  }, [value]);

  const handleCopySummary = async () => {
    if (!analysis) return;
    const text = [
      `n = ${analysis.n}`,
      `Mean = ${analysis.mean.toFixed(4)}`,
      `Median = ${analysis.median.toFixed(4)}`,
      `Sample SD (s) = ${analysis.sampleStd.toFixed(4)}`,
      `Pop SD (σ) = ${analysis.popStd.toFixed(4)}`,
      `Sample Var (s²) = ${analysis.sampleVar.toFixed(4)}`,
      `Min / Max = ${analysis.min} / ${analysis.max}`,
      `95% CI = [${analysis.ciLow.toFixed(4)}, ${analysis.ciHigh.toFixed(4)}]`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    onNotify('Copied statistics summary.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Numeric Sample <span className="font-normal text-slate-400">(comma, space, tab, or newline separated)</span>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_STATS);
              onNotify('Loaded sample lab measurements.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Sample
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={!analysis}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-40 transition-colors"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Report
          </button>
        </div>
      </div>

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        spellCheck={false}
        placeholder="e.g. 12.4, 13.1, 12.8, 14.5, 13.9..."
        className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
      />

      {!analysis ? (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Paste at least one number to compute summary statistics and the 95% confidence interval.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Metric Table */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: 'Count (n)', val: String(analysis.n) },
                { label: 'Mean (x̄)', val: analysis.mean.toFixed(4) },
                { label: 'Median', val: analysis.median.toFixed(4) },
                { label: 'Sample SD (s)', val: analysis.sampleStd.toFixed(4) },
                { label: 'Pop SD (σ)', val: analysis.popStd.toFixed(4) },
                { label: 'Mode', val: analysis.modes.length ? analysis.modes.join(', ') : 'None' },
                { label: 'Sample Var (s²)', val: analysis.sampleVar.toFixed(4) },
                { label: 'Pop Var (σ²)', val: analysis.popVar.toFixed(4) },
                { label: 'Std Error (SEM)', val: analysis.sem.toFixed(4) },
                { label: 'Min / Max', val: `${analysis.min} / ${analysis.max}` },
                { label: 'Q1 / Q3', val: `${analysis.q1.toFixed(2)} / ${analysis.q3.toFixed(2)}` },
                { label: 'IQR (Q3 − Q1)', val: analysis.iqr.toFixed(4) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/70 px-3.5 py-2.5"
                >
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 truncate">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/60 dark:bg-teal-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-teal-900 dark:text-teal-200">95% Confidence Interval (Student&apos;s t)</p>
                <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-0.5">
                  t = {analysis.tCrit.toFixed(3)} · df = {Math.max(0, analysis.n - 1)} · margin ±{analysis.margin95.toFixed(4)}
                </p>
              </div>
              <p className="font-mono text-sm font-bold tabular-nums text-teal-950 dark:text-teal-100">
                [{analysis.ciLow.toFixed(4)}, {analysis.ciHigh.toFixed(4)}]
              </p>
            </div>
          </div>

          {/* Histogram */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 lg:col-span-5 flex flex-col">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">Distribution Histogram</p>
            <div className="relative h-[240px] w-full flex-1">
              <Bar
                data={{
                  labels: analysis.bins.map((b) => b.label),
                  datasets: [
                    {
                      label: 'Frequency',
                      data: analysis.bins.map((b) => b.count),
                      backgroundColor: isDark ? 'rgba(45, 212, 191, 0.72)' : 'rgba(13, 148, 136, 0.72)',
                      borderColor: isDark ? '#2DD4BF' : '#0D9488',
                      borderWidth: 1,
                      borderRadius: 6,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    x: {
                      grid: { display: false },
                      ticks: { color: isDark ? '#94A3B8' : '#64748B', font: { family: 'JetBrains Mono, monospace', size: 10 } },
                    },
                    y: {
                      beginAtZero: true,
                      ticks: {
                        stepSize: 1,
                        color: isDark ? '#94A3B8' : '#64748B',
                        font: { family: 'JetBrains Mono, monospace', size: 10 },
                      },
                      grid: { color: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.2)' },
                    },
                  },
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
