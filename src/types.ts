export type ThemeMode = 'light' | 'dark';

export type ToolCategory =
  | 'All'
  | 'Discover'
  | 'Write & Cite'
  | 'Convert'
  | 'Data & Lab'
  | 'Visuals'
  | 'Focus';

export type ToolId =
  | 'latex'
  | 'diagram'
  | 'finder'
  | 'matrix'
  | 'citgraph'
  | 'prisma'
  | 'reader'
  | 'readiness'
  | 'citation'
  | 'bibtex'
  | 'writing'
  | 'charts'
  | 'stats'
  | 'converter'
  | 'pdf'
  | 'flashcards'
  | 'focus'
  | 'papers';

export type DataMode = 'ephemeral' | 'vault';

export type PaperStatus = 'To Read' | 'Skimming' | 'Cited';

export interface PaperEntry {
  id: string;
  title: string;
  authors: string;
  year: string;
  venue: string;
  status: PaperStatus;
  takeaway: string;
  url?: string;
}

export interface FlashcardItem {
  id: string;
  question: string;
  answer: string;
  mastered?: boolean;
}

export interface CitationFields {
  authors: string;
  title: string;
  venue: string;
  year: string;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
  url: string;
  entryType: 'article' | 'inproceedings' | 'book' | 'misc';
}

export interface MatrixColumn {
  id: string;
  label: string;
  isDefault?: boolean;
}

export interface MatrixRow {
  id: string;
  cells: Record<string, string>;
}

export interface PrismaReason {
  id: string;
  label: string;
  count: number;
}

export interface PrismaState {
  identifiedDb: number;
  identifiedRegisters: number;
  duplicatesRemoved: number;
  autoIneligible: number;
  otherRemoved: number;
  screenedExcluded: number;
  reportsNotRetrieved: number;
  includedStudies: number;
  exclusionReasons: PrismaReason[];
}

export interface ScholarKitVault {
  papers: PaperEntry[];
  flashcardText: string;
  writingDraft: string;
  bibtexInput: string;
  csvInput: string;
  statsInput: string;
  latexInput: string;
  diagramSource: string;
  matrixColumns: MatrixColumn[];
  matrixRows: MatrixRow[];
  citationGraphInput: string;
  prismaState: PrismaState;
  readerSource: string;
  readinessDraft: string;
  citationFields: CitationFields;
  focusSessionsCompleted: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

export interface ToolMeta {
  id: ToolId;
  title: string;
  shortTitle: string;
  microDesc: string;
  category: Exclude<ToolCategory, 'All'>;
  description: string;
  accent: 'indigo' | 'teal' | 'violet' | 'amber' | 'rose';
  badge: string;
  featured?: boolean;
  keywords: string[];
  detailLine: string;
}
