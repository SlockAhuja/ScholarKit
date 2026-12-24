import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  FileType2,
  Quote,
  FileCode2,
  PenTool,
  BarChart3,
  Sigma,
  ArrowLeftRight,
  FileStack,
  Layers,
  Timer,
  BookOpen,
  ArrowUpRight,
  Command,
  Database,
  Ghost,
  Download,
  Trash2,
  Sparkles,
  Network,
  Search,
  Table2,
  Share2,
  GitBranch,
  FileSearch,
  ClipboardCheck,
  X,
} from 'lucide-react';
import HeroScene3D from './components/HeroScene3D';
import Navbar from './components/Navbar';
import CommandPalette from './components/CommandPalette';
import ToolWorkspace from './components/ToolWorkspace';
import GuidePage from './components/GuidePage';
import ToastStack from './components/Toast';
import { INITIAL_VAULT, TOOL_CATEGORIES, TOOLS } from './data/tools';
import {
  applyThemeClass,
  clearVaultStorage,
  downloadTextFile,
  loadSavedMode,
  loadSavedTheme,
  loadVaultFromStorage,
  saveMode,
  saveTheme,
  saveVaultToStorage,
} from './lib/storage';
import {
  DataMode,
  ScholarKitVault,
  ThemeMode,
  ToastMessage,
  ToolCategory,
  ToolId,
} from './types';

const TOOL_ICONS: Record<ToolId, React.ComponentType<{ className?: string }>> = {
  finder: Search,
  matrix: Table2,
  reader: FileSearch,
  latex: FileType2,
  diagram: Network,
  citgraph: Share2,
  prisma: GitBranch,
  readiness: ClipboardCheck,
  citation: Quote,
  bibtex: FileCode2,
  writing: PenTool,
  charts: BarChart3,
  stats: Sigma,
  converter: ArrowLeftRight,
  pdf: FileStack,
  flashcards: Layers,
  focus: Timer,
  papers: BookOpen,
};

const ACCENT_STYLES = {
  indigo: {
    iconBg:
      'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white dark:group-hover:bg-indigo-500',
    dot: 'bg-indigo-500 dark:bg-indigo-400',
    badge:
      'bg-indigo-50/90 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/25',
    hoverBorder: 'hover:border-indigo-300/90 dark:hover:border-indigo-500/50',
    glow: 'hover:shadow-[0_10px_28px_-10px_rgba(79,70,229,0.28)] dark:hover:shadow-[0_10px_30px_-10px_rgba(129,140,248,0.25)]',
  },
  teal: {
    iconBg:
      'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400 group-hover:bg-teal-600 group-hover:text-white dark:group-hover:bg-teal-500',
    dot: 'bg-teal-500 dark:bg-teal-400',
    badge:
      'bg-teal-50/90 text-teal-700 border-teal-200/70 dark:bg-teal-500/10 dark:text-teal-300 dark:border-teal-500/25',
    hoverBorder: 'hover:border-teal-300/90 dark:hover:border-teal-500/50',
    glow: 'hover:shadow-[0_10px_28px_-10px_rgba(13,148,136,0.28)] dark:hover:shadow-[0_10px_30px_-10px_rgba(45,212,191,0.22)]',
  },
  violet: {
    iconBg:
      'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400 group-hover:bg-violet-600 group-hover:text-white dark:group-hover:bg-violet-500',
    dot: 'bg-violet-500 dark:bg-violet-400',
    badge:
      'bg-violet-50/90 text-violet-700 border-violet-200/70 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/25',
    hoverBorder: 'hover:border-violet-300/90 dark:hover:border-violet-500/50',
    glow: 'hover:shadow-[0_10px_28px_-10px_rgba(124,58,237,0.28)] dark:hover:shadow-[0_10px_30px_-10px_rgba(167,139,250,0.22)]',
  },
  amber: {
    iconBg:
      'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 group-hover:bg-amber-500 group-hover:text-white dark:group-hover:bg-amber-500',
    dot: 'bg-amber-500 dark:bg-amber-400',
    badge:
      'bg-amber-50/90 text-amber-700 border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25',
    hoverBorder: 'hover:border-amber-300/90 dark:hover:border-amber-500/50',
    glow: 'hover:shadow-[0_10px_28px_-10px_rgba(217,119,6,0.28)] dark:hover:shadow-[0_10px_30px_-10px_rgba(251,191,36,0.22)]',
  },
  rose: {
    iconBg:
      'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 group-hover:bg-rose-600 group-hover:text-white dark:group-hover:bg-rose-500',
    dot: 'bg-rose-500 dark:bg-rose-400',
    badge:
      'bg-rose-50/90 text-rose-700 border-rose-200/70 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25',
    hoverBorder: 'hover:border-rose-300/90 dark:hover:border-rose-500/50',
    glow: 'hover:shadow-[0_10px_28px_-10px_rgba(225,29,72,0.28)] dark:hover:shadow-[0_10px_30px_-10px_rgba(251,113,133,0.25)]',
  },
};

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());
  const [dataMode, setDataMode] = useState<DataMode>(() => loadSavedMode());
  const [vault, setVault] = useState<ScholarKitVault>(() => {
    const mode = loadSavedMode();
    if (mode === 'vault') {
      const saved = loadVaultFromStorage();
      if (saved) return { ...INITIAL_VAULT, ...saved };
    }
    return INITIAL_VAULT;
  });

  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [activeView, setActiveView] = useState<'home' | 'guide'>('home');
  const [showGuidePill, setShowGuidePill] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('scholarkit_guide_pill_dismissed') !== '1';
    } catch {
      return true;
    }
  });
  const [category, setCategory] = useState<ToolCategory>('All');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Apply and persist theme class on <html>
  useEffect(() => {
    applyThemeClass(theme);
    saveTheme(theme);
  }, [theme]);

  const notify = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      notify(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} mode.`, 'info');
      return next;
    });
  }, [notify]);

  // Persist to localStorage automatically whenever Local Vault is enabled
  useEffect(() => {
    if (dataMode === 'vault') {
      saveVaultToStorage(vault);
    }
  }, [dataMode, vault]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleMode = useCallback(
    (nextMode: DataMode) => {
      setDataMode(nextMode);
      saveMode(nextMode);
      if (nextMode === 'vault') {
        saveVaultToStorage(vault);
        notify('Local Vault enabled — auto-saving to this browser.', 'success');
      } else {
        clearVaultStorage();
        notify('Ephemeral Mode active — close the tab to forget everything.', 'info');
      }
    },
    [notify, vault],
  );

  const handleUpdateVault = useCallback(
    <K extends keyof ScholarKitVault>(key: K, value: ScholarKitVault[K]) => {
      setVault((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleExportJson = useCallback(() => {
    const payload = {
      app: 'ScholarKit',
      exportedAt: new Date().toISOString(),
      mode: dataMode,
      data: vault,
    };
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      `scholarkit-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json',
    );
    notify('Exported workspace backup as JSON.', 'success');
  }, [dataMode, notify, vault]);

  const handleClearData = useCallback(() => {
    clearVaultStorage();
    setVault(INITIAL_VAULT);
    setDataMode('ephemeral');
    notify('Cleared saved browser data and reset defaults.', 'info');
  }, [notify]);

  const filteredTools = useMemo(() => {
    if (category === 'All') return TOOLS;
    return TOOLS.filter((t) => t.category === category);
  }, [category]);

  const handleOpenGuide = useCallback(() => {
    setActiveTool(null);
    setActiveView('guide');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleGoHome = useCallback(() => {
    setActiveTool(null);
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDismissGuidePill = useCallback(() => {
    setShowGuidePill(false);
    try {
      window.localStorage.setItem('scholarkit_guide_pill_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col mesh-canvas text-slate-900 dark:text-slate-50 transition-colors duration-200 overflow-x-clip">
        <Navbar
          theme={theme}
          onToggleTheme={handleToggleTheme}
          dataMode={dataMode}
          onToggleMode={handleToggleMode}
          onOpenPalette={() => setPaletteOpen(true)}
          onExportJson={handleExportJson}
          onClearData={handleClearData}
          onGoHome={handleGoHome}
          isGuideOpen={activeView === 'guide'}
          onOpenGuide={handleOpenGuide}
        />

        <AnimatePresence mode="wait">
          {activeView === 'guide' ? (
            <GuidePage
              key="guide-view"
              dataMode={dataMode}
              onToggleMode={handleToggleMode}
              onOpenTool={(id) => {
                setActiveView('home');
                setActiveTool(id);
              }}
              onOpenPalette={() => setPaletteOpen(true)}
              onExportJson={handleExportJson}
              onBackHome={handleGoHome}
            />
          ) : (
        <motion.main
          key="home-view"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="flex-1 mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 sm:py-5 flex flex-col gap-4"
        >
          {/* Subtle dismissible Quick Guide pill */}
          {showGuidePill && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/75 dark:bg-indigo-950/35 px-3.5 py-2 text-xs text-indigo-900 dark:text-indigo-200">
              <button
                type="button"
                onClick={handleOpenGuide}
                className="flex items-center gap-2 text-left font-medium hover:underline underline-offset-2"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>
                  First time here? <strong className="font-semibold">View Quick Guide →</strong>
                </span>
              </button>
              <button
                type="button"
                onClick={handleDismissGuidePill}
                aria-label="Dismiss quick guide tip"
                className="rounded-md p-1 text-indigo-500 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50 transition-colors shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {/* SLIM ANIMATED 3D BANNER */}
          <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-zinc-800/90 bg-white/60 dark:bg-zinc-950/60 shadow-[0_6px_28px_-12px_rgba(15,23,42,0.08)] dark:shadow-[0_12px_36px_-14px_rgba(0,0,0,0.65)]">
            <HeroScene3D theme={theme} />

            {/* Subtle readability scrim (no heavy backdrop-blur over WebGL) */}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#f8fafc]/90 via-[#f8fafc]/65 to-transparent dark:from-[#09090b]/90 dark:via-[#09090b]/60 dark:to-transparent"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col gap-4 px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-7">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wide text-indigo-700 dark:text-indigo-400">
                  <Sparkles className="h-3 w-3" />
                  18 LOCAL UTILITIES · ZERO API · NO LOGIN
                </div>
                <h1
                  className="mt-1.5 text-2xl sm:text-3xl lg:text-[2.1rem] font-extrabold tracking-tight leading-[1.12] bg-gradient-to-r from-slate-900 via-indigo-700 to-teal-600 dark:from-white dark:via-indigo-300 dark:to-teal-300 bg-clip-text text-transparent"
                  style={{ textWrap: 'balance' }}
                >
                  Your Research Swiss Army Knife.
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                  Search OpenAlex papers, compare matrices, query PDFs offline, compile .tex/.pdf to Word, map citations & PRISMA flows, and verify readiness — 100% browser-side.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTool('latex')}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-indigo-500 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 dark:hover:bg-indigo-400 transition-colors whitespace-nowrap"
                >
                  <FileType2 className="h-4 w-4" />
                  LaTeX → Word
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool('finder')}
                  className="inline-flex items-center gap-2 rounded-xl border border-indigo-300/90 dark:border-indigo-700/80 bg-indigo-50/95 dark:bg-indigo-950/75 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 transition-colors whitespace-nowrap"
                >
                  <Search className="h-4 w-4" />
                  Paper Finder
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool('diagram')}
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-300/90 dark:border-teal-700/80 bg-teal-50/95 dark:bg-teal-950/75 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/70 transition-colors whitespace-nowrap"
                >
                  <Network className="h-4 w-4" />
                  Mind Map
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300/90 dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-zinc-100 hover:border-indigo-400 dark:hover:border-indigo-500/70 transition-colors whitespace-nowrap"
                >
                  <Command className="h-3.5 w-3.5" />
                  Jump
                  <kbd className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:text-zinc-300">
                    ⌘K
                  </kbd>
                </button>
              </div>
            </div>
          </section>

          {/* MOBILE DATA MODE BAR */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/75 px-3 py-2 md:hidden">
            <div className="flex items-center rounded-lg bg-slate-100 dark:bg-zinc-800 p-0.5">
              <button
                type="button"
                onClick={() => handleToggleMode('ephemeral')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  dataMode === 'ephemeral'
                    ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                <Ghost className="h-3 w-3" />
                Ephemeral
              </button>
              <button
                type="button"
                onClick={() => handleToggleMode('vault')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  dataMode === 'vault'
                    ? 'bg-white dark:bg-zinc-700 text-indigo-700 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                <Database className="h-3 w-3" />
                Vault
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1.5 text-slate-700 dark:text-zinc-300"
                aria-label="Export JSON"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClearData}
                className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1.5 text-slate-600 dark:text-zinc-400"
                aria-label="Clear Data"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* FILTER BAR */}
          <section id="tool-hub" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Workspace Toolkit
                </h2>
                <span className="font-mono text-[10px] font-semibold rounded border border-slate-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-1.5 py-0.5 text-slate-500 dark:text-zinc-400">
                  {filteredTools.length}/{TOOLS.length}
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Filter tools by category"
                className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/60 dark:bg-zinc-900/90 p-1 border border-slate-200/80 dark:border-zinc-800"
              >
                {TOOL_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`relative rounded-lg px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="category-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 35 }}
                          className="absolute inset-0 rounded-lg bg-white dark:bg-zinc-800 shadow-sm border border-slate-200/50 dark:border-zinc-700/80"
                        />
                      )}
                      <span className="relative z-10">{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* COMPACT SMALL-BOX BENTO GRID (18 tools => exact 3x6 balanced grid on xl) */}
            <motion.div
              layout
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3"
            >
              <AnimatePresence mode="popLayout">
                {filteredTools.map((tool, index) => {
                  const Icon = TOOL_ICONS[tool.id];
                  const style = ACCENT_STYLES[tool.accent];
                  const isFeatured = Boolean(tool.featured) && category === 'All';

                  return (
                    <motion.button
                      key={tool.id}
                      layout
                      type="button"
                      onClick={() => setActiveTool(tool.id)}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{
                        duration: 0.22,
                        delay: Math.min(index * 0.015, 0.16),
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      className={`group relative flex flex-col justify-between rounded-xl border border-slate-200/80 dark:border-zinc-800/90 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:focus-visible:ring-indigo-400 ${
                        style.hoverBorder
                      } ${style.glow} hover:bg-white dark:hover:bg-zinc-900 col-span-1 ${
                        isFeatured
                          ? tool.accent === 'indigo'
                            ? 'bg-gradient-to-br from-indigo-50/85 via-white/90 to-sky-50/60 dark:from-indigo-950/35 dark:via-zinc-900/85 dark:to-sky-950/20 border-indigo-200/90 dark:border-indigo-900/60'
                            : 'bg-gradient-to-br from-rose-50/80 via-white/90 to-indigo-50/60 dark:from-rose-950/30 dark:via-zinc-900/85 dark:to-indigo-950/25 border-rose-200/90 dark:border-rose-900/60'
                          : ''
                      }`}
                    >
                      {/* Top row: Icon + Category dot + Mono Badge */}
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${style.iconBg}`}
                        >
                          <Icon className="h-[18px] w-[18px]" />
                        </span>

                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`font-mono text-[10px] font-semibold leading-none rounded border px-1.5 py-1 ${style.badge}`}
                          >
                            {tool.badge}
                          </span>
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${style.dot}`}
                            title={tool.category}
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      {/* Title & Micro Description */}
                      <div className="mt-3.5">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
                            {tool.shortTitle}
                          </h3>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-zinc-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700 dark:group-hover:text-zinc-200" />
                        </div>

                        <p className="mt-1 text-[11.5px] leading-snug text-slate-500 dark:text-zinc-400 line-clamp-1">
                          {tool.microDesc}
                        </p>
                      </div>

                      {/* Quiet bottom category line */}
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 dark:border-zinc-800/80 pt-2 text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                        <span className="truncate">{tool.category}</span>
                        {isFeatured ? (
                          <span
                            className={`font-mono font-semibold shrink-0 ml-2 ${
                              tool.accent === 'indigo'
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            FLAGSHIP
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-zinc-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors shrink-0 ml-2">
                            Open
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          </section>
        </motion.main>
          )}
        </AnimatePresence>

        {/* SLEEK PRODUCTION FOOTER */}
        <footer className="mt-auto border-t border-slate-200/80 dark:border-zinc-800/80 bg-white/60 dark:bg-zinc-950/60">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 py-3.5 text-center text-[11.5px] text-slate-500 dark:text-zinc-400 sm:flex-row sm:px-6 sm:text-left">
            <span>
              <strong className="font-semibold text-slate-700 dark:text-zinc-200">
                ScholarKit
              </strong>{' '}
              · Built by{' '}
              <a
                href="https://slockahuja.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline underline-offset-2"
              >
                Slock Ahuja
              </a>{' '}
              · 100% Client-Side · Zero API · Privacy First
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 dark:border-zinc-800 bg-slate-50/90 dark:bg-zinc-900/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:text-zinc-400 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500/80" aria-hidden="true" />
              Pro Apps by Slock Ahuja — Coming Soon
            </span>
          </div>
        </footer>

        {/* TOOL WORKSPACE MODAL */}
        <AnimatePresence>
          {activeTool && (
            <ToolWorkspace
              key={activeTool}
              toolId={activeTool}
              theme={theme}
              vault={vault}
              dataMode={dataMode}
              onUpdateVault={handleUpdateVault}
              onClose={() => setActiveTool(null)}
              onSelectTool={(id) => setActiveTool(id)}
              onNotify={notify}
            />
          )}
        </AnimatePresence>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onSelectTool={(id) => {
            setActiveView('home');
            setActiveTool(id);
          }}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          dataMode={dataMode}
          onToggleMode={handleToggleMode}
          onExportJson={handleExportJson}
          onClearData={handleClearData}
          onOpenGuide={handleOpenGuide}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
