import { useMemo, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
} from 'chart.js';
import { Bar, Line, Scatter } from 'react-chartjs-2';
import { Download, RotateCcw } from 'lucide-react';
import { SAMPLE_CSV } from '../../data/tools';
import { ThemeMode } from '../../types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

interface CsvToChartProps {
  value: string;
  theme: ThemeMode;
  onChange: (next: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

type ChartKind = 'bar' | 'line' | 'scatter';

const PALETTE = [
  { border: '#4F46E5', bg: 'rgba(79, 70, 229, 0.72)', fill: 'rgba(79, 70, 229, 0.12)' },
  { border: '#0D9488', bg: 'rgba(13, 148, 136, 0.72)', fill: 'rgba(13, 148, 136, 0.12)' },
  { border: '#7C3AED', bg: 'rgba(124, 58, 237, 0.72)', fill: 'rgba(124, 58, 237, 0.12)' },
  { border: '#D97706', bg: 'rgba(217, 119, 6, 0.72)', fill: 'rgba(217, 119, 6, 0.12)' },
  { border: '#0284C7', bg: 'rgba(2, 132, 199, 0.72)', fill: 'rgba(2, 132, 199, 0.12)' },
];

function parseDelimited(raw: string) {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const first = lines[0];
  const delimiter = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
  const rows = lines.map((line) => line.split(delimiter).map((cell) => cell.trim()));

  const headers = rows[0];
  const body = rows.slice(1);
  if (headers.length < 2) return null;

  const labels = body.map((r, i) => r[0] || `Row ${i + 1}`);
  const series = headers.slice(1).map((name, colIdx) => {
    const color = PALETTE[colIdx % PALETTE.length];
    const data = body.map((r) => {
      const n = Number(r[colIdx + 1]);
      return Number.isFinite(n) ? n : 0;
    });
    const scatterPoints = body.map((r, rowIdx) => {
      const xRaw = Number(r[0]);
      const yRaw = Number(r[colIdx + 1]);
      return {
        x: Number.isFinite(xRaw) ? xRaw : rowIdx + 1,
        y: Number.isFinite(yRaw) ? yRaw : 0,
      };
    });
    return { name: name || `Series ${colIdx + 1}`, data, scatterPoints, color };
  });

  return { headers, labels, series, rowCount: body.length };
}

export default function CsvToChart({ value, theme, onChange, onNotify }: CsvToChartProps) {
  const [chartType, setChartType] = useState<ChartKind>('bar');
  const [title, setTitle] = useState('Sensor Voltage by Trial');
  const [smooth, setSmooth] = useState(true);
  const chartWrapRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseDelimited(value), [value]);
  const isDark = theme === 'dark';

  const commonOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 240 },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            font: { family: 'Plus Jakarta Sans, sans-serif', size: 12 },
            color: isDark ? '#CBD5E1' : '#334155',
          },
        },
        title: {
          display: Boolean(title.trim()),
          text: title.trim(),
          font: { family: 'Plus Jakarta Sans, sans-serif', size: 15, weight: 600 },
          color: isDark ? '#F8FAFC' : '#0F172A',
          padding: { bottom: 16 },
        },
        tooltip: {
          backgroundColor: isDark ? '#18181B' : '#0F172A',
          borderColor: isDark ? '#3F3F46' : 'transparent',
          borderWidth: isDark ? 1 : 0,
          titleFont: { family: 'Plus Jakarta Sans, sans-serif', size: 12 },
          bodyFont: { family: 'JetBrains Mono, monospace', size: 12 },
          padding: 10,
          cornerRadius: 8,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: isDark ? '#94A3B8' : '#475569',
            font: { family: 'JetBrains Mono, monospace', size: 11 },
          },
        },
        y: {
          grid: { color: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.2)' },
          ticks: {
            color: isDark ? '#94A3B8' : '#475569',
            font: { family: 'JetBrains Mono, monospace', size: 11 },
          },
        },
      },
    }),
    [isDark, title],
  );

  const handleDownloadPng = () => {
    const canvas = chartWrapRef.current?.querySelector('canvas');
    if (!canvas) {
      onNotify('No chart ready to export yet.', 'warning');
      return;
    }
    // Composite over white background so exported PNG is crisp for reports/slides
    const out = document.createElement('canvas');
    const scale = 2;
    out.width = canvas.width * scale;
    out.height = canvas.height * scale;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0, out.width, out.height);

    const link = document.createElement('a');
    link.download = `${(title || 'scholarkit-chart').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = out.toDataURL('image/png', 1.0);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify('Exported high-resolution PNG.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-zinc-800 p-0.5">
            {(['bar', 'line', 'scatter'] as ChartKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setChartType(kind)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  chartType === kind
                    ? 'bg-white dark:bg-zinc-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {kind}
              </button>
            ))}
          </div>

          {chartType === 'line' && (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={smooth}
                onChange={(e) => setSmooth(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              Smooth curves
            </label>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(SAMPLE_CSV);
              setTitle('Sensor Voltage by Trial');
              onNotify('Loaded sample lab dataset.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Sample
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!parsed}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download PNG
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Chart Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter figure title..."
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              CSV / TSV Data <span className="font-normal text-slate-400">(first column = X axis)</span>
            </label>
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              rows={11}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          {parsed && (
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Detected {parsed.series.length} series across {parsed.rowCount} rows.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 lg:col-span-8">
          <div ref={chartWrapRef} className="relative h-[340px] w-full">
            {!parsed ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400 text-center px-6">
                Paste at least a header row and one data row (comma, tab, or semicolon separated) to render a chart.
              </div>
            ) : chartType === 'bar' ? (
              <Bar
                data={{
                  labels: parsed.labels,
                  datasets: parsed.series.map((s) => ({
                    label: s.name,
                    data: s.data,
                    backgroundColor: s.color.bg,
                    borderColor: s.color.border,
                    borderWidth: 1,
                    borderRadius: 6,
                  })),
                }}
                options={commonOptions}
              />
            ) : chartType === 'line' ? (
              <Line
                data={{
                  labels: parsed.labels,
                  datasets: parsed.series.map((s) => ({
                    label: s.name,
                    data: s.data,
                    borderColor: s.color.border,
                    backgroundColor: s.color.fill,
                    tension: smooth ? 0.35 : 0,
                    fill: true,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    borderWidth: 2.5,
                  })),
                }}
                options={commonOptions as ChartOptions<'line'>}
              />
            ) : (
              <Scatter
                data={{
                  datasets: parsed.series.map((s) => ({
                    label: s.name,
                    data: s.scatterPoints,
                    backgroundColor: s.color.bg,
                    borderColor: s.color.border,
                    pointRadius: 5.5,
                    pointHoverRadius: 7.5,
                  })),
                }}
                options={{
                  ...(commonOptions as ChartOptions<'scatter'>),
                  scales: {
                    x: {
                      type: 'linear',
                      position: 'bottom',
                      grid: { color: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.2)' },
                      ticks: { color: isDark ? '#94A3B8' : '#475569', font: { family: 'JetBrains Mono, monospace', size: 11 } },
                    },
                    y: {
                      grid: { color: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.2)' },
                      ticks: { color: isDark ? '#94A3B8' : '#475569', font: { family: 'JetBrains Mono, monospace', size: 11 } },
                    },
                  },
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
