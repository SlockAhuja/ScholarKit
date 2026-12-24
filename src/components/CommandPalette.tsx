import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ArrowRight,
  Database,
  Ghost,
  Download,
  Trash2,
  Sun,
  Moon,
  X,
  BookOpen,
} from 'lucide-react';
import { TOOLS } from '../data/tools';
import { DataMode, ThemeMode, ToolId } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTool: (id: ToolId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  dataMode: DataMode;
  onToggleMode: (mode: DataMode) => void;
  onExportJson: () => void;
  onClearData: () => void;
  onOpenGuide: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  sub: string;
  section: string;
  keywords: string[];
  action: () => void;
}

export default function CommandPalette({
  open,
  onClose,
  onSelectTool,
  theme,
  onToggleTheme,
  dataMode,
  onToggleMode,
  onExportJson,
  onClearData,
  onOpenGuide,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<CommandItem[]>(() => {
    const toolItems: CommandItem[] = TOOLS.map((t) => ({
      id: `tool-${t.id}`,
      label: t.title,
      sub: t.detailLine,
      section: t.category,
      keywords: [...t.keywords, t.category.toLowerCase(), t.shortTitle.toLowerCase()],
      action: () => {
        onSelectTool(t.id);
        onClose();
      },
    }));

    const quickActions: CommandItem[] = [
      {
        id: 'action-guide',
        label: 'How to Use ScholarKit (Guide)',
        sub: '3-step quick start, interactive workflow, cheat sheet & shortcuts',
        section: 'Help',
        keywords: ['guide', 'how to', 'help', 'tutorial', 'onboarding', 'docs', 'faq', 'shortcuts'],
        action: () => {
          onOpenGuide();
          onClose();
        },
      },
      {
        id: 'action-theme',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        sub: 'Toggle ScholarKit appearance',
        section: 'Appearance',
        keywords: ['theme', 'dark', 'light', 'mode', 'sun', 'moon'],
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'action-mode',
        label:
          dataMode === 'vault'
            ? 'Switch to Ephemeral Mode'
            : 'Enable Local Vault (Auto-save)',
        sub:
          dataMode === 'vault'
            ? 'Stop saving to localStorage'
            : 'Persist notes, LaTeX, flashcards & paper tracker locally',
        section: 'Data & Privacy',
        keywords: ['storage', 'vault', 'ephemeral', 'save', 'localstorage', 'privacy'],
        action: () => {
          onToggleMode(dataMode === 'vault' ? 'ephemeral' : 'vault');
          onClose();
        },
      },
      {
        id: 'action-export',
        label: 'Export Workspace as JSON',
        sub: 'Download a backup of your drafts, cards, and reading log',
        section: 'Data & Privacy',
        keywords: ['export', 'backup', 'download', 'json'],
        action: () => {
          onExportJson();
          onClose();
        },
      },
      {
        id: 'action-clear',
        label: 'Clear All Local Data',
        sub: 'Reset workspace to defaults and wipe localStorage',
        section: 'Data & Privacy',
        keywords: ['clear', 'reset', 'delete', 'wipe'],
        action: () => {
          onClearData();
          onClose();
        },
      },
    ];

    return [quickActions[0], ...toolItems, ...quickActions.slice(1)];
  }, [dataMode, onClearData, onClose, onExportJson, onOpenGuide, onSelectTool, onToggleMode, onToggleTheme, theme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sub.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q)),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 dark:bg-black/65 px-4 pt-[11vh] backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl shadow-slate-900/20 dark:shadow-black/60"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-zinc-800 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Jump to any of ${TOOLS.length} tools, open the Guide, or toggle dark mode...`}
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="slim-scroll max-h-[55vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching tools for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const ActionIcon =
                    item.id === 'action-guide'
                      ? BookOpen
                      : item.id === 'action-theme'
                        ? theme === 'dark'
                          ? Sun
                          : Moon
                        : item.id === 'action-mode'
                          ? dataMode === 'vault'
                            ? Ghost
                            : Database
                          : item.id === 'action-export'
                            ? Download
                            : item.id === 'action-clear'
                              ? Trash2
                              : ArrowRight;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.action}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-100'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-800/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold">{item.label}</span>
                          <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
                            {item.section}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.sub}
                        </p>
                      </div>
                      <ActionIcon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-300 dark:text-zinc-600'
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Use ↑ ↓ to navigate · Enter to open</span>
              <span className="font-mono">ESC</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
