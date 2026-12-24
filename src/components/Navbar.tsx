import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Download,
  Trash2,
  Database,
  Ghost,
  Layers,
  Sun,
  Moon,
  BookOpen,
} from 'lucide-react';
import { DataMode, ThemeMode } from '../types';

interface NavbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  dataMode: DataMode;
  onToggleMode: (mode: DataMode) => void;
  onOpenPalette: () => void;
  onExportJson: () => void;
  onClearData: () => void;
  onGoHome: () => void;
  isGuideOpen: boolean;
  onOpenGuide: () => void;
}

export default function Navbar({
  theme,
  onToggleTheme,
  dataMode,
  onToggleMode,
  onOpenPalette,
  onExportJson,
  onClearData,
  onGoHome,
  isGuideOpen,
  onOpenGuide,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-zinc-800/80 bg-[#f8fafc]/95 dark:bg-[#09090b]/95 transition-colors">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Brand + Built by Slock Ahuja link */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 dark:bg-indigo-500 text-white shadow-sm">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              ScholarKit
            </span>
          </button>

          <a
            href="https://slockahuja.github.io/"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500/60 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0"
          >
            Built by Slock Ahuja
          </a>
        </div>

        {/* Right: Data Mode + Export + Clear + Theme Toggle + Command Palette */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            role="group"
            aria-label="Data storage mode"
            className="hidden md:flex items-center rounded-lg bg-slate-100 dark:bg-zinc-900 p-0.5 border border-slate-200/80 dark:border-zinc-800"
          >
            <button
              type="button"
              onClick={() => onToggleMode('ephemeral')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                dataMode === 'ephemeral'
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Data clears when you close the tab"
            >
              <Ghost className="h-3 w-3" />
              Ephemeral
            </button>
            <button
              type="button"
              onClick={() => onToggleMode('vault')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                dataMode === 'vault'
                  ? 'bg-white dark:bg-zinc-800 text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Auto-save workspace to localStorage"
            >
              <Database className="h-3 w-3" />
              Vault
            </button>
          </div>

          <button
            type="button"
            onClick={onExportJson}
            aria-label="Export JSON backup"
            title="Export all workspace data as JSON"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={onClearData}
            aria-label="Clear saved data"
            title="Reset workspace and clear saved browser data"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:border-rose-200 dark:hover:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Clear</span>
          </button>

          {/* Animated Sun / Moon Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              {theme === 'dark' ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex"
                >
                  <Sun className="h-4 w-4 text-amber-400" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 90, scale: 0.6, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: -90, scale: 0.6, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex"
                >
                  <Moon className="h-4 w-4 text-indigo-600" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          {/* Guide / How to Use Button */}
          <button
            type="button"
            onClick={() => (isGuideOpen ? onGoHome() : onOpenGuide())}
            aria-label="Open How to Use Guide"
            aria-current={isGuideOpen ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isGuideOpen
                ? 'border-indigo-300 dark:border-indigo-500/70 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-500/60 hover:text-indigo-700 dark:hover:text-indigo-300'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Guide</span>
          </button>

          {/* Command Palette Trigger */}
          <button
            type="button"
            onClick={onOpenPalette}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-500 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="rounded bg-white/15 px-1 py-0.5 font-mono text-[10px] font-medium text-slate-100">
              ⌘K
            </kbd>
          </button>
        </div>
      </div>
    </header>
  );
}
