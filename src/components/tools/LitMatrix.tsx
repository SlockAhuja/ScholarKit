import { useMemo, useState } from 'react';
import { saveAs } from 'file-saver';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  Plus,
  Trash2,
  Download,
  RotateCcw,
  Search,
  Columns3,
  FileText,
  Copy,
  Check,
} from 'lucide-react';
import { MatrixColumn, MatrixRow } from '../../types';
import { SAMPLE_MATRIX_COLUMNS, SAMPLE_MATRIX_ROWS } from '../../data/tools';
import { downloadTextFile } from '../../lib/storage';

interface LitMatrixProps {
  columns: MatrixColumn[];
  rows: MatrixRow[];
  onChangeColumns: (cols: MatrixColumn[]) => void;
  onChangeRows: (rows: MatrixRow[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export default function LitMatrix({
  columns,
  rows,
  onChangeColumns,
  onChangeRows,
  onNotify,
}: LitMatrixProps) {
  const [filter, setFilter] = useState('');
  const [newColName, setNewColName] = useState('');
  const [copiedMd, setCopiedMd] = useState(false);

  const filteredRows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      Object.values(r.cells).some((val) => val.toLowerCase().includes(q)),
    );
  }, [rows, filter]);

  const updateCell = (rowId: string, colId: string, value: string) => {
    onChangeRows(
      rows.map((r) =>
        r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: value } } : r,
      ),
    );
  };

  const addRow = () => {
    const id = `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const cells: Record<string, string> = {};
    columns.forEach((c) => {
      cells[c.id] = '';
    });
    onChangeRows([...rows, { id, cells }]);
    onNotify('Added blank comparison row.', 'info');
  };

  const deleteRow = (rowId: string) => {
    onChangeRows(rows.filter((r) => r.id !== rowId));
  };

  const addColumn = () => {
    const label = newColName.trim();
    if (!label) return;
    const id = `c-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`;
    onChangeColumns([...columns, { id, label }]);
    setNewColName('');
    onNotify(`Added column "${label}".`, 'success');
  };

  const deleteColumn = (colId: string) => {
    if (columns.length <= 2) {
      onNotify('Keep at least 2 columns in the matrix.', 'warning');
      return;
    }
    onChangeColumns(columns.filter((c) => c.id !== colId));
  };

  const exportCsv = () => {
    const escapeCsv = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const header = columns.map((c) => escapeCsv(c.label)).join(',');
    const body = rows.map((r) => columns.map((c) => escapeCsv(r.cells[c.id] || '')).join(','));
    downloadTextFile([header, ...body].join('\n'), 'literature-matrix.csv', 'text/csv');
    onNotify('Exported Literature Matrix as CSV.', 'success');
  };

  const buildMarkdown = () => {
    const header = `| ${columns.map((c) => c.label).join(' | ')} |`;
    const sep = `| ${columns.map(() => '---').join(' | ')} |`;
    const body = rows.map(
      (r) => `| ${columns.map((c) => (r.cells[c.id] || '').replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`,
    );
    return [header, sep, ...body].join('\n');
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdown());
      setCopiedMd(true);
      onNotify('Copied Markdown comparison table.', 'success');
      window.setTimeout(() => setCopiedMd(false), 1600);
    } catch {
      onNotify('Clipboard blocked by browser.', 'warning');
    }
  };

  const exportDocxTable = async () => {
    const colW = Math.floor(13600 / Math.max(1, columns.length));
    const headerRow = new TableRow({
      tableHeader: true,
      children: columns.map(
        (c) =>
          new TableCell({
            width: { size: colW, type: WidthType.DXA },
            shading: { fill: '0F2D59', type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 90, bottom: 90, left: 100, right: 100 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 6, color: '0F2D59' },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: '0F2D59' },
              left: { style: BorderStyle.SINGLE, size: 4, color: '1E3A8A' },
              right: { style: BorderStyle.SINGLE, size: 4, color: '1E3A8A' },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                children: [new TextRun({ text: c.label, bold: true, color: 'FFFFFF', size: 19, font: 'Calibri' })],
              }),
            ],
          }),
      ),
    });

    const dataRows = rows.map(
      (r, idx) =>
        new TableRow({
          children: columns.map(
            (c) =>
              new TableCell({
                width: { size: colW, type: WidthType.DXA },
                shading: { fill: idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF', type: ShadingType.CLEAR, color: 'auto' },
                margins: { top: 80, bottom: 80, left: 100, right: 100 },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  left: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                  right: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
                },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: r.cells[c.id] || '', color: '1E293B', size: 18, font: 'Calibri' })],
                  }),
                ],
              }),
          ),
        }),
    );

    const doc = new Document({
      creator: 'ScholarKit (Built by Slock Ahuja)',
      sections: [
        {
          properties: {
            page: {
              size: { orientation: 'landscape' },
              margin: { top: 720, right: 720, bottom: 720, left: 720 },
            },
          },
          children: [
            new Paragraph({
              spacing: { after: 140 },
              children: [new TextRun({ text: 'Literature Comparison Matrix', bold: true, size: 28, color: '0F2D59', font: 'Calibri' })],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [headerRow, ...dataRows],
            }),
          ],
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, 'literature-comparison-matrix.docx');
    onNotify('Exported landscape Word (.docx) table.', 'success');
  };

  return (
    <div className="space-y-3.5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter papers or keywords…"
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 py-1.5 pl-8 pr-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none w-48"
            />
          </div>

          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Paper Row
          </button>

          <div className="flex items-center gap-1">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addColumn();
              }}
              placeholder="Custom column…"
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-200 w-32 focus:border-teal-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={addColumn}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
            >
              <Columns3 className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onChangeColumns(SAMPLE_MATRIX_COLUMNS);
              onChangeRows(SAMPLE_MATRIX_ROWS);
              onNotify('Restored sample Literature Comparison Matrix.', 'info');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Sample
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => void copyMarkdown()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {copiedMd ? <Check className="h-3.5 w-3.5 text-teal-600" /> : <Copy className="h-3.5 w-3.5" />}
            Markdown
          </button>
          <button
            type="button"
            onClick={() => void exportDocxTable()}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
          >
            <FileText className="h-3.5 w-3.5" />
            Word .docx
          </button>
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div className="slim-scroll overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
        <table className="w-full min-w-[780px] border-collapse text-xs">
          <thead>
            <tr className="bg-[#0F2D59] text-white">
              {columns.map((col) => (
                <th
                  key={col.id}
                  className="border-r border-white/15 px-3 py-2.5 text-left font-semibold whitespace-nowrap"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{col.label}</span>
                    {!col.isDefault && (
                      <button
                        type="button"
                        onClick={() => deleteColumn(col.id)}
                        className="text-white/60 hover:text-rose-300"
                        title="Remove column"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="w-10 px-2 py-2.5 text-center" aria-label="Row actions" />
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row, rIdx) => (
              <tr
                key={row.id}
                className={`border-t border-slate-200/80 dark:border-zinc-800 align-top ${
                  rIdx % 2 === 1 ? 'bg-slate-50/70 dark:bg-zinc-900/50' : ''
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.id}
                    className="border-r border-slate-200/70 dark:border-zinc-800 p-1"
                  >
                    <textarea
                      value={row.cells[col.id] || ''}
                      onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                      rows={2}
                      placeholder="—"
                      className="w-full resize-y rounded bg-transparent px-2 py-1 text-[11.5px] leading-snug text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </td>
                ))}
                <td className="p-2 text-center">
                  <button
                    type="button"
                    onClick={() => deleteRow(row.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600"
                    title="Delete row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {filteredRows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-8 text-center text-xs text-slate-400"
                >
                  No papers match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {rows.length} papers × {columns.length} columns. Auto-saves in Local Vault mode and exports cleanly to CSV, Markdown, or a landscape Microsoft Word table.
      </p>
    </div>
  );
}
