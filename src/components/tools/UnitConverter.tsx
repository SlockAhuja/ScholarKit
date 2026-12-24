import { useMemo, useState } from 'react';
import { Copy, Search } from 'lucide-react';

interface UnitConverterProps {
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

type TabKey = 'units' | 'db' | 'base' | 'latex';

const UNIT_GROUPS = {
  Length: {
    base: 'm',
    units: {
      nm: 1e-9,
      'µm': 1e-6,
      mm: 1e-3,
      cm: 1e-2,
      m: 1,
      km: 1e3,
      in: 0.0254,
      ft: 0.3048,
    },
  },
  Mass: {
    base: 'kg',
    units: {
      'µg': 1e-9,
      mg: 1e-6,
      g: 1e-3,
      kg: 1,
      oz: 0.0283495,
      lb: 0.453592,
    },
  },
  Pressure: {
    base: 'Pa',
    units: {
      Pa: 1,
      kPa: 1e3,
      MPa: 1e6,
      bar: 1e5,
      atm: 101325,
      mmHg: 133.322,
      psi: 6894.76,
    },
  },
  Energy: {
    base: 'J',
    units: {
      J: 1,
      kJ: 1e3,
      cal: 4.184,
      kcal: 4184,
      eV: 1.602176634e-19,
      Wh: 3600,
      kWh: 3.6e6,
    },
  },
  Frequency: {
    base: 'Hz',
    units: {
      Hz: 1,
      kHz: 1e3,
      MHz: 1e6,
      GHz: 1e9,
    },
  },
} as const;

type UnitCategory = keyof typeof UNIT_GROUPS;

const LATEX_SYMBOLS = [
  { sym: 'α', cmd: '\\alpha', name: 'alpha' },
  { sym: 'β', cmd: '\\beta', name: 'beta' },
  { sym: 'γ', cmd: '\\gamma', name: 'gamma' },
  { sym: 'δ', cmd: '\\delta', name: 'delta' },
  { sym: 'Δ', cmd: '\\Delta', name: 'Delta change' },
  { sym: 'ε', cmd: '\\varepsilon', name: 'epsilon' },
  { sym: 'θ', cmd: '\\theta', name: 'theta angle' },
  { sym: 'λ', cmd: '\\lambda', name: 'lambda wavelength' },
  { sym: 'μ', cmd: '\\mu', name: 'mu mean micro' },
  { sym: 'π', cmd: '\\pi', name: 'pi' },
  { sym: 'ρ', cmd: '\\rho', name: 'rho density' },
  { sym: 'σ', cmd: '\\sigma', name: 'sigma std dev' },
  { sym: 'Σ', cmd: '\\sum_{i=1}^{n}', name: 'sum sigma' },
  { sym: 'τ', cmd: '\\tau', name: 'tau torque time' },
  { sym: 'φ', cmd: '\\phi', name: 'phi phase' },
  { sym: 'ω', cmd: '\\omega', name: 'omega angular freq' },
  { sym: 'Ω', cmd: '\\Omega', name: 'Ohm Omega' },
  { sym: '±', cmd: '\\pm', name: 'plus minus' },
  { sym: '≈', cmd: '\\approx', name: 'approx' },
  { sym: '≠', cmd: '\\neq', name: 'not equal' },
  { sym: '≤', cmd: '\\leq', name: 'less equal' },
  { sym: '≥', cmd: '\\geq', name: 'greater equal' },
  { sym: '∝', cmd: '\\propto', name: 'proportional' },
  { sym: '∞', cmd: '\\infty', name: 'infinity' },
  { sym: '∂', cmd: '\\partial', name: 'partial derivative' },
  { sym: '∇', cmd: '\\nabla', name: 'nabla gradient' },
  { sym: '∫', cmd: '\\int_{a}^{b}', name: 'integral' },
  { sym: '√', cmd: '\\sqrt{x}', name: 'square root' },
  { sym: '→', cmd: '\\rightarrow', name: 'arrow right' },
  { sym: '∈', cmd: '\\in', name: 'element of' },
  { sym: '∀', cmd: '\\forall', name: 'for all' },
  { sym: 'x̄', cmd: '\\bar{x}', name: 'x bar mean' },
  { sym: 'a/b', cmd: '\\frac{a}{b}', name: 'fraction' },
  { sym: '‖x‖', cmd: '\\|x\\|_2', name: 'norm' },
  { sym: '𝔼', cmd: '\\mathbb{E}[X]', name: 'expectation' },
  { sym: 'ℝ', cmd: '\\mathbb{R}', name: 'reals' },
];

export default function UnitConverter({ onNotify }: UnitConverterProps) {
  const [tab, setTab] = useState<TabKey>('units');

  // SI Units state
  const [unitCat, setUnitCat] = useState<UnitCategory>('Length');
  const [amount, setAmount] = useState('1.5');
  const [fromUnit, setFromUnit] = useState<string>('km');
  const [toUnit, setToUnit] = useState<string>('m');

  // Temperature quick helper
  const [celsius, setCelsius] = useState('25');

  // dB state
  const [dbValue, setDbValue] = useState('20');
  const [dbmValue, setDbmValue] = useState('30');

  // Base state
  const [decInput, setDecInput] = useState('255');

  // LaTeX filter
  const [latexQuery, setLatexQuery] = useState('');

  const unitList = Object.keys(UNIT_GROUPS[unitCat].units);

  const convertedUnit = useMemo(() => {
    const val = Number(amount);
    if (!Number.isFinite(val)) return '—';
    const map = UNIT_GROUPS[unitCat].units as Record<string, number>;
    const fFactor = map[fromUnit] ?? map[unitList[0]];
    const tFactor = map[toUnit] ?? map[unitList[1] || unitList[0]];
    const result = (val * fFactor) / tFactor;
    if (result === 0) return '0';
    if (Math.abs(result) >= 1e6 || Math.abs(result) < 1e-4) return result.toExponential(4);
    return Number(result.toPrecision(7)).toString();
  }, [amount, fromUnit, toUnit, unitCat, unitList]);

  const tempStats = useMemo(() => {
    const c = Number(celsius);
    if (!Number.isFinite(c)) return { f: '—', k: '—' };
    return {
      f: ((c * 9) / 5 + 32).toFixed(2),
      k: (c + 273.15).toFixed(2),
    };
  }, [celsius]);

  const dbStats = useMemo(() => {
    const db = Number(dbValue);
    const dbm = Number(dbmValue);
    return {
      powerRatio: Number.isFinite(db) ? Math.pow(10, db / 10).toPrecision(5) : '—',
      ampRatio: Number.isFinite(db) ? Math.pow(10, db / 20).toPrecision(5) : '—',
      mw: Number.isFinite(dbm) ? Math.pow(10, dbm / 10).toPrecision(5) : '—',
      watts: Number.isFinite(dbm) ? (Math.pow(10, dbm / 10) / 1000).toPrecision(5) : '—',
    };
  }, [dbValue, dbmValue]);

  const baseStats = useMemo(() => {
    const n = parseInt(decInput, 10);
    if (!Number.isFinite(n) || n < 0) return { bin: '—', oct: '—', dec: '—', hex: '—' };
    return {
      bin: n.toString(2),
      oct: n.toString(8),
      dec: n.toString(10),
      hex: n.toString(16).toUpperCase(),
    };
  }, [decInput]);

  const handleBaseEdit = (raw: string, radix: number) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      setDecInput('');
      return;
    }
    const parsed = parseInt(cleaned, radix);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setDecInput(String(parsed));
    }
  };

  const filteredLatex = useMemo(() => {
    const q = latexQuery.trim().toLowerCase();
    if (!q) return LATEX_SYMBOLS;
    return LATEX_SYMBOLS.filter(
      (s) => s.name.toLowerCase().includes(q) || s.cmd.toLowerCase().includes(q) || s.sym.includes(q),
    );
  }, [latexQuery]);

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotify(`Copied ${label}`, 'success');
    } catch {
      onNotify('Clipboard blocked by browser.', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      {/* Segmented tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-zinc-900 p-1 w-fit border border-slate-200/70 dark:border-zinc-800">
        {[
          { key: 'units', label: 'SI & Temp Units' },
          { key: 'db', label: 'dB / dBm' },
          { key: 'base', label: 'Bin / Oct / Dec / Hex' },
          { key: 'latex', label: 'LaTeX Quick Copy' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as TabKey)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === item.key
                ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'units' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(UNIT_GROUPS) as UnitCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setUnitCat(cat);
                  const keys = Object.keys(UNIT_GROUPS[cat].units);
                  setFromUnit(keys[0]);
                  setToUnit(keys[Math.min(2, keys.length - 1)]);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  unitCat === cat
                    ? 'border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-end rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 p-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Value</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">From</label>
                <select
                  value={unitList.includes(fromUnit) ? fromUnit : unitList[0]}
                  onChange={(e) => setFromUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                >
                  {unitList.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">To</label>
                <select
                  value={unitList.includes(toUnit) ? toUnit : unitList[0]}
                  onChange={(e) => setToUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                >
                  {unitList.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => copyText(convertedUnit, `${convertedUnit} ${toUnit}`)}
              className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-white dark:bg-zinc-950 px-3.5 py-2 text-left hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-colors"
            >
              <div>
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Result ({toUnit})</span>
                <span className="font-mono text-base font-bold tabular-nums text-teal-800 dark:text-teal-300">
                  {convertedUnit}
                </span>
              </div>
              <Copy className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />
            </button>
          </div>

          {/* Temperature strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 dark:border-zinc-800 pt-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Celsius (°C)</label>
              <input
                type="number"
                value={celsius}
                onChange={(e) => setCelsius(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 px-3.5 py-2">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">Fahrenheit (°F)</span>
              <span className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {tempStats.f} °F
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 px-3.5 py-2">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">Kelvin (K)</span>
              <span className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {tempStats.k} K
              </span>
            </div>
          </div>
        </div>
      )}

      {tab === 'db' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/70 p-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gain / Attenuation (dB)
              </label>
              <input
                type="number"
                value={dbValue}
                onChange={(e) => setDbValue(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800 p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Power Ratio (10^(dB/10))</p>
                <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {dbStats.powerRatio}×
                </p>
              </div>
              <div className="rounded-lg bg-white dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800 p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Voltage Ratio (10^(dB/20))</p>
                <p className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {dbStats.ampRatio}×
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/70 p-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Absolute Power (dBm)
              </label>
              <input
                type="number"
                value={dbmValue}
                onChange={(e) => setDbmValue(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800 p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Milliwatts (mW)</p>
                <p className="font-mono text-base font-bold tabular-nums text-teal-800 dark:text-teal-300 mt-0.5">
                  {dbStats.mw} mW
                </p>
              </div>
              <div className="rounded-lg bg-white dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800 p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Watts (W)</p>
                <p className="font-mono text-base font-bold tabular-nums text-teal-800 dark:text-teal-300 mt-0.5">
                  {dbStats.watts} W
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'base' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            { label: 'Decimal (Base 10)', val: baseStats.dec, radix: 10, prefix: '' },
            { label: 'Hexadecimal (Base 16)', val: baseStats.hex, radix: 16, prefix: '0x' },
            { label: 'Binary (Base 2)', val: baseStats.bin, radix: 2, prefix: '0b' },
            { label: 'Octal (Base 8)', val: baseStats.oct, radix: 8, prefix: '0o' },
          ].map((b) => (
            <div key={b.label} className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/70 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{b.label}</label>
                <button
                  type="button"
                  onClick={() => copyText(`${b.prefix}${b.val}`, b.label)}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Copy
                </button>
              </div>
              <input
                type="text"
                value={b.val === '—' ? '' : b.val}
                onChange={(e) => handleBaseEdit(e.target.value, b.radix)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          ))}
        </div>
      )}

      {tab === 'latex' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={latexQuery}
              onChange={(e) => setLatexQuery(e.target.value)}
              placeholder="Filter symbols (e.g. sigma, integral, mean)..."
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {filteredLatex.map((item) => (
              <button
                key={item.cmd}
                type="button"
                onClick={() => copyText(item.cmd, item.cmd)}
                className="group flex flex-col items-center justify-center rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 px-2.5 py-3 text-center hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors"
              >
                <span className="text-2xl font-medium text-slate-900 dark:text-slate-100 leading-none">{item.sym}</span>
                <span className="mt-2 truncate w-full font-mono text-[11px] text-slate-500 dark:text-slate-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                  {item.cmd}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
