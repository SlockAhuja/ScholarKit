export interface ExtractedPdfPage {
  page: number;
  text: string;
}

export interface ExtractedPdfResult {
  title: string;
  pageCount: number;
  structuredLatex: string;
  plainText: string;
  pages: ExtractedPdfPage[];
}

interface TextSegment {
  xStart: number;
  xEnd: number;
  str: string;
  h: number;
}

interface PdfCell {
  xStart: number;
  xEnd: number;
  text: string;
}

interface PdfRow {
  page: number;
  pageHeight: number;
  y: number;
  yNorm: number; // 0 = top of page, 1 = bottom of page
  height: number;
  text: string;
  cells: PdfCell[];
}

// ---------------------------------------------------------------------------
// Text Normalization: NFKC Math Glyphs, Broken Rupee Glyph, Tight Math Spacing
// ---------------------------------------------------------------------------

/**
 * Converts italic/bold/script Unicode Mathematical Alphanumeric glyphs (e.g. 𝑍, 𝑠, 𝑥, 𝑦, 𝜎, 𝜀, 𝛥)
 * to clean standard letters and collapses stray inter-glyph spaces inside equations & symbols.
 */
export function normalizeMathUnicode(input: string): string {
  // NFKC converts U+1D400–U+1D7FF (italic/bold/script/sans math glyphs) to standard ASCII & Greek
  let s = input.normalize('NFKC');

  // Fix common standalone math variant glyphs not always collapsed identically
  s = s
    .replace(/\u2212/g, '−')
    .replace(/\u0394|\u2206/g, 'Δ')
    .replace(/\u03B5|\u03F5/g, 'ε')
    .replace(/\u03C3/g, 'σ')
    .replace(/\u03B4/g, 'δ')
    .replace(/\u03BC|\u00B5/g, 'μ');

  // Remove stray spaces inside brackets/parens and before commas/semicolons
  s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  s = s.replace(/\[\s+/g, '[').replace(/\s+\]/g, ']');
  s = s.replace(/\s+,/g, ',');

  // Collapse spaced subscript letters after Greek symbols:
  // "σ e p i" -> "σepi", "σ epi" -> "σepi", "Δ f r" -> "Δfr", "Δ G" -> "ΔG", "ε r" -> "εr", "ε eff" -> "εeff"
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/([Δδ])\s+([a-zA-Z])\s+([a-zA-Z])(?=\b|[^a-zA-Z])/g, '$1$2$3');
    s = s.replace(/([Δδ])\s+([A-Za-z][A-Za-z0-9]{0,3})(?=\b|[^a-zA-Z0-9])/g, '$1$2');
    s = s.replace(/([σεμλθωφρπαβγ])\s+e\s+p\s+i\b/g, '$1epi');
    s = s.replace(/([σεμλθωφρπαβγ])\s+e\s+f\s+f\b/g, '$1eff');
    s = s.replace(/([σεμλθωφρπαβγ])\s+r\s+e\s+f\b/g, '$1ref');
    s = s.replace(
      /([σεμλθωφρπαβγ])\s+(epi|eff|ref|min|max|avg|std|in|out|th|tr|0|1|2|r|s|c|g|i|j|k|n|x|y|z)(?=\b|[^a-zA-Z0-9])/g,
      '$1$2',
    );
  }

  // Tighten single-letter variable pairs before "(" and inside "( ... , ... )":
  // "Z s ( x , y )" -> "Zs(x, y)", "E ( x )" -> "E(x)"
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\b([A-Za-zΔσε])\s+([a-z0-9])\s*\(/g, '$1$2(');
    s = s.replace(/\b([A-Za-z]{1,3})\s+\(([A-Za-z0-9, Δσε_+\-*/^.=<>≤≥]+)\)/g, '$1($2)');
    s = s.replace(/\(([A-Za-z0-9Δσε]+)\s*,\s*([A-Za-z0-9Δσε]+)\)/g, '($1, $2)');
    s = s.replace(
      /\(([A-Za-z0-9Δσε]+)\s*,\s*([A-Za-z0-9Δσε]+)\s*,\s*([A-Za-z0-9Δσε]+)\)/g,
      '($1, $2, $3)',
    );
  }

  // Tighten split subscripted engineering tokens: "S 1 1" -> "S11", "S 11" -> "S11", "SAR 1 g" -> "SAR1g", "SAR 1g" -> "SAR1g"
  s = s.replace(/\b(S)\s+(\d)\s+(\d)\b/g, '$1$2$3');
  s = s.replace(/\b(S)\s+(\d{2})\b/g, '$1$2');
  s = s.replace(/\b(SAR)\s+(\d)\s*g\b/gi, '$1$2g');
  s = s.replace(/\b([ZRfVIE])\s+([0rsg])(?=\s*(?:[=+\-−*/<>≤≥,);:]|\())/g, '$1$2');

  // Preserve clean "tan δ" spacing even if extracted as "tanδ" or "tan  δ"
  s = s.replace(/\btan\s*δ\b/gi, 'tan δ');

  // Ensure nice comma spacing inside coordinate/variable lists without breaking Indian numbers like "1,50,000"
  s = s.replace(/([A-Za-z]),([A-Za-z])/g, '$1, $2');

  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Restores broken PDF font-glyph fallbacks for the Indian Rupee symbol (`₹` extracted as `|` / `¦` / `│`).
 * Applied AFTER column splitting so real column separators are never confused.
 */
export function restoreRupeeGlyph(input: string): string {
  return input.replace(
    /(^|[\s(\[{:,;\-–—/~])[|¦│┃ǀ]\s*(?=(?:\d|L\b|Lakhs?\b|Cr\b|Crores?\b))/gi,
    '$1₹',
  );
}

function cleanExtractedText(raw: string): string {
  return restoreRupeeGlyph(normalizeMathUnicode(raw));
}

function isPipeRupeeToken(t: string): boolean {
  return /^[|¦│┃ǀ]$/.test(t.trim());
}

function startsWithRupeeAmount(t: string): boolean {
  return /^(?:\d|L\b|Lakhs?\b|Cr\b|Crores?\b)/i.test(t.trim());
}

function escapeLatexChars(input: string): string {
  return input
    .replace(/\\/g, '')
    .replace(/([%&#_$])/g, '\\$1')
    .replace(/\{/g, '(')
    .replace(/\}/g, ')');
}

function escapeLatexCell(input: string): string {
  return escapeLatexChars(cleanExtractedText(input));
}

// ---------------------------------------------------------------------------
// Header / Footer Detection (Page X of Y & lines repeating across 3+ pages)
// ---------------------------------------------------------------------------

function normalizeRepeatKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bpage\s*\d+(\s*(of|\/)\s*\d+)?\b/g, 'page#of#')
    .replace(/\d+/g, '#')
    .replace(/[^a-z#]/g, '');
}

function normalizeExactCompactKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim();
}

function isPageNumberLine(text: string, yNorm: number): boolean {
  const t = text.trim();
  if (/\bpage\s*\d+\s*(of|\/)\s*\d+\b/i.test(t)) return true;
  if (/^page\s*\d+$/i.test(t)) return true;
  if (yNorm <= 0.15 || yNorm >= 0.85) {
    if (/\bpage\s*\d+\b/i.test(t)) return true;
    if (/^\s*\d{1,3}\s*(of|\/)\s*\d{1,3}\s*$/i.test(t)) return true;
    if (/^[-–—(\[]?\s*\d{1,4}\s*[-–—)\]]?$/.test(t)) return true;
  }
  return false;
}

function filterRepeatedHeadersAndFooters(rows: PdfRow[], pageCount: number): PdfRow[] {
  // Always strip explicit "Page X of Y" or margin-band page numbers
  const nonPageNum = rows.filter((r) => !isPageNumberLine(r.text, r.yNorm));

  if (pageCount < 2) return nonPageNum;

  const pageSetsExact = new Map<string, Set<number>>();
  const pageSetsMargin = new Map<string, Set<number>>();

  for (const r of nonPageNum) {
    const exactKey = normalizeExactCompactKey(r.text);
    if (!pageSetsExact.has(exactKey)) pageSetsExact.set(exactKey, new Set());
    pageSetsExact.get(exactKey)!.add(r.page);

    if (r.yNorm <= 0.15 || r.yNorm >= 0.85) {
      const mKey = normalizeRepeatKey(r.text);
      if (mKey) {
        if (!pageSetsMargin.has(mKey)) pageSetsMargin.set(mKey, new Set());
        pageSetsMargin.get(mKey)!.add(r.page);
      }
    }
  }

  const repeatThreshold = pageCount >= 3 ? 3 : 2;

  return nonPageNum.filter((r) => {
    const exactKey = normalizeExactCompactKey(r.text);
    const inMargin = r.yNorm <= 0.15 || r.yNorm >= 0.85;

    // In top/bottom 15% margins, drop ANY line repeating across 3+ distinct pages (or 2/2 on 2-page PDFs)
    if (inMargin) {
      const mKey = normalizeRepeatKey(r.text);
      if (mKey && (pageSetsMargin.get(mKey)?.size ?? 0) >= repeatThreshold) return false;
      if ((pageSetsExact.get(exactKey)?.size ?? 0) >= repeatThreshold) return false;
    }

    // Anywhere on page, drop identical running lines (len >= 10 or containing separator) repeated across 3+ pages
    if (
      pageCount >= 3 &&
      (exactKey.length >= 10 || /[|·•—–]/.test(r.text)) &&
      (pageSetsExact.get(exactKey)?.size ?? 0) >= 3
    ) {
      return false;
    }

    return true;
  });
}

// ---------------------------------------------------------------------------
// Table Block Clustering (X-coordinate gap column alignment)
// ---------------------------------------------------------------------------

function isLikelyEquationRow(row: PdfRow): boolean {
  if (row.cells.length !== 2) return false;
  const last = row.cells[row.cells.length - 1].text.trim();
  return /^\(\d{1,3}[a-z]?\)$/.test(last);
}

function isTableCandidateRow(row: PdfRow): boolean {
  if (row.cells.length < 2) return false;
  if (isLikelyEquationRow(row)) return false;
  // Ignore simple bullet markers separated from text by a short tab gap
  if (
    row.cells.length === 2 &&
    /^([•●▪◦\-–—*]|\d+[.)]|\[\d+\])$/.test(row.cells[0].text.trim())
  ) {
    return false;
  }
  // Ignore two-cell top/bottom margin running headers if they sneak past
  if ((row.yNorm <= 0.08 || row.yNorm >= 0.92) && row.cells.length === 2) {
    if (/\bpage\s*\d+/i.test(row.text)) return false;
  }
  return true;
}

function buildClusteredTable(
  tableRows: PdfRow[],
  medianHeight: number,
): {
  colCount: number;
  alignedRows: string[][];
} {
  // Use adaptive cluster tolerance so narrow numeric columns stay distinct
  const tol = Math.max(18, Math.min(26, medianHeight * 2.0));

  const anchors: number[] = [];
  for (const row of tableRows) {
    for (const c of row.cells) {
      anchors.push(c.xStart);
    }
  }
  anchors.sort((a, b) => a - b);

  const clusters: number[] = [];
  for (const x of anchors) {
    const existing = clusters.find((cx) => Math.abs(cx - x) <= tol);
    if (existing === undefined) {
      clusters.push(x);
    }
  }
  clusters.sort((a, b) => a - b);

  // Cap at 8 columns using the highest-support anchors
  let finalCols = clusters;
  if (clusters.length > 8) {
    const counts = clusters.map((cx) => ({
      cx,
      count: anchors.filter((x) => Math.abs(x - cx) <= tol).length,
    }));
    counts.sort((a, b) => b.count - a.count);
    finalCols = counts
      .slice(0, 8)
      .map((c) => c.cx)
      .sort((a, b) => a - b);
  }

  const alignedRows: string[][] = tableRows.map((row) => {
    const slots = Array.from({ length: finalCols.length }, () => '');
    for (const cell of row.cells) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let ci = 0; ci < finalCols.length; ci++) {
        const d = Math.abs(cell.xStart - finalCols[ci]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = ci;
        }
      }
      const txt = cleanExtractedText(cell.text);
      slots[bestIdx] = slots[bestIdx] ? `${slots[bestIdx]} ${txt}` : txt;
    }
    return slots;
  });

  // Merge single-line wrapped continuation rows into the preceding row so table cells stay intact
  const mergedRows: string[][] = [];
  for (let r = 0; r < alignedRows.length; r++) {
    const cur = alignedRows[r];
    const nonEmptyCount = cur.filter((c) => c.trim().length > 0).length;
    if (r > 0 && nonEmptyCount === 1 && tableRows[r].cells.length === 1) {
      const target = mergedRows[mergedRows.length - 1];
      for (let c = 0; c < cur.length; c++) {
        if (cur[c].trim()) {
          target[c] = target[c] ? `${target[c]} ${cur[c]}` : cur[c];
        }
      }
    } else {
      mergedRows.push([...cur]);
    }
  }

  // Drop empty columns created by outlier anchors
  const keepColIndices = finalCols
    .map((_, ci) => ci)
    .filter((ci) => mergedRows.some((r) => r[ci].trim().length > 0));

  const compactRows = mergedRows.map((r) => keepColIndices.map((ci) => r[ci]));
  return {
    colCount: Math.max(1, keepColIndices.length),
    alignedRows: compactRows,
  };
}

// ---------------------------------------------------------------------------
// Heading Detection (strict patterns, never matches cover-title wraps)
// ---------------------------------------------------------------------------

function isTrueNumberedSection(text: string): boolean {
  // Matches "1. Introduction", "10. Budget Justification", "WP1: Methodology"
  return (
    /^(?:(?:[1-9]\d?)\.\s+[A-Z]|(?:WP\s*\d+)\s*[:\-–—.])/.test(text.trim()) &&
    text.length <= 105
  );
}

function isTrueNumberedSubsection(text: string): boolean {
  // Matches "2.1 Architecture", "3.2.1 Calibration"
  return (
    /^(?:[1-9]\d?\.\d{1,2}(?:\.\d{1,2})?\.?\s+[A-Z])/.test(text.trim()) &&
    text.length <= 105
  );
}

function isStandardUnnumberedHeading(text: string): boolean {
  return /^(abstract|executive summary|references|bibliography|acknowledgements?|appendix(\s+[a-z0-9]+)?|conclusion|summary)$/i.test(
    text.trim(),
  );
}

// ---------------------------------------------------------------------------
// Main Lazy Client-Side PDF Extractor
// ---------------------------------------------------------------------------

/**
 * Lazily loads pdfjs-dist only when a user uploads a PDF, keeping initial app startup instantaneous.
 * Zero network calls, zero uploads — runs entirely in the browser.
 */
export async function extractPdfToStructuredSource(file: File): Promise<ExtractedPdfResult> {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const rawRows: PdfRow[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const pageHeight = viewport.height || 792;
    const content = await page.getTextContent();

    const rowBuckets: Array<{ y: number; items: TextSegment[] }> = [];

    for (const rawItem of content.items) {
      if (!('str' in rawItem)) continue;
      const str = rawItem.str;
      if (!str || !str.trim()) continue;

      const xStart = rawItem.transform[4] ?? 0;
      const y = rawItem.transform[5] ?? 0;
      const h = Math.max(Math.abs(rawItem.height || 0), Math.abs(rawItem.transform[3] || 0), 8);

      // Trust pdfjs-dist's true glyph run width whenever positive (avoid overestimating narrow columns!)
      const measuredW = rawItem.width && rawItem.width > 0 ? rawItem.width : str.length * h * 0.36;
      const xEnd = xStart + measuredW;

      let bucket = rowBuckets.find((b) => Math.abs(b.y - y) <= Math.max(2.6, h * 0.35));
      if (!bucket) {
        bucket = { y, items: [] };
        rowBuckets.push(bucket);
      }
      bucket.items.push({ xStart, xEnd, str, h });
    }

    rowBuckets.sort((a, b) => b.y - a.y);

    for (const bucket of rowBuckets) {
      bucket.items.sort((a, b) => a.xStart - b.xStart);

      // Build X-gap separated cells
      const rawCells: PdfCell[] = [];
      let curCell: PdfCell | null = null;
      let totalH = 0;

      for (const seg of bucket.items) {
        totalH += seg.h;
        const trimmed = seg.str.trim();
        if (!trimmed) continue;

        if (!curCell) {
          curCell = { xStart: seg.xStart, xEnd: seg.xEnd, text: trimmed };
          continue;
        }

        const gap = seg.xStart - curCell.xEnd;
        const colThreshold = Math.max(8.5, seg.h * 0.95);

        // Always keep broken Rupee fallback glyph attached to the immediately following amount
        const isAttachedRupee =
          isPipeRupeeToken(curCell.text) && startsWithRupeeAmount(trimmed) && gap < seg.h * 2.5;

        if (!isAttachedRupee && gap > colThreshold) {
          rawCells.push(curCell);
          curCell = { xStart: seg.xStart, xEnd: seg.xEnd, text: trimmed };
        } else {
          if (isAttachedRupee) {
            curCell.text = `₹${trimmed}`;
          } else {
            const needsSpace = gap > Math.max(1.0, seg.h * 0.13);
            curCell.text = needsSpace
              ? `${curCell.text} ${trimmed}`
              : `${curCell.text}${trimmed}`;
          }
          curCell.xEnd = Math.max(curCell.xEnd, seg.xEnd);
        }
      }
      if (curCell) rawCells.push(curCell);

      // Post-pass merge if a lone "|" cell landed right next to an amount cell
      const cells: PdfCell[] = [];
      for (let ci = 0; ci < rawCells.length; ci++) {
        const c = rawCells[ci];
        const next = rawCells[ci + 1];
        if (isPipeRupeeToken(c.text) && next && startsWithRupeeAmount(next.text)) {
          cells.push({
            xStart: c.xStart,
            xEnd: next.xEnd,
            text: cleanExtractedText(`₹${next.text}`),
          });
          ci++;
          continue;
        }
        cells.push({
          ...c,
          text: cleanExtractedText(c.text),
        });
      }

      if (cells.length === 0) continue;

      const avgHeight = totalH / Math.max(1, bucket.items.length);
      const joinedText = cleanExtractedText(cells.map((c) => c.text).join(' '));
      if (!joinedText) continue;

      rawRows.push({
        page: pageNum,
        pageHeight,
        y: bucket.y,
        yNorm: Math.max(0, Math.min(1, (pageHeight - bucket.y) / pageHeight)),
        height: avgHeight,
        text: joinedText,
        cells,
      });
    }
  }

  // FIX 1: Strip repeated running headers/footers ("Page X of Y" or lines repeating across 3+ pages)
  const rows = filterRepeatedHeadersAndFooters(rawRows, pdf.numPages);

  // Compute median body font height across remaining rows
  const heights = rows.map((r) => r.height).sort((a, b) => a - b);
  const medianHeight = heights.length > 0 ? heights[Math.floor(heights.length / 2)] : 10;

  // FIX 2: Properly merge multi-line cover title block on page 1 so wrapped lines never become numbered sections!
  const baseTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  const titleIndices = new Set<number>();
  let titleText = '';

  const p1Rows = rows.filter((r) => r.page === 1 && r.yNorm <= 0.42);
  const maxP1Height = p1Rows.length > 0 ? Math.max(...p1Rows.map((r) => r.height)) : medianHeight;
  const titleThreshold =
    maxP1Height >= medianHeight * 1.15
      ? medianHeight * 1.15
      : maxP1Height >= medianHeight * 1.08
        ? maxP1Height * 0.96
        : Infinity;

  const p1LargeStartIdx = rows.findIndex(
    (r) =>
      r.page === 1 &&
      r.yNorm <= 0.42 &&
      r.height >= titleThreshold &&
      !isTrueNumberedSection(r.text) &&
      !isTrueNumberedSubsection(r.text) &&
      !isStandardUnnumberedHeading(r.text),
  );

  if (p1LargeStartIdx !== -1) {
    const startRow = rows[p1LargeStartIdx];
    const titleParts: string[] = [startRow.text];
    titleIndices.add(p1LargeStartIdx);
    let prevRow = startRow;

    for (let k = p1LargeStartIdx + 1; k < rows.length; k++) {
      const cand = rows[k];
      if (cand.page !== 1) break;
      const yGap = prevRow.y - cand.y;
      const sameLargeFont = cand.height >= Math.min(startRow.height * 0.82, titleThreshold);
      const isCloseWrap = yGap > 0 && yGap <= prevRow.height * 2.6;
      if (
        sameLargeFont &&
        isCloseWrap &&
        !isTrueNumberedSection(cand.text) &&
        !isTrueNumberedSubsection(cand.text) &&
        !isStandardUnnumberedHeading(cand.text) &&
        !isTableCandidateRow(cand)
      ) {
        titleParts.push(cand.text);
        titleIndices.add(k);
        prevRow = cand;
      } else {
        break;
      }
    }
    titleText = titleParts.join(' ').replace(/\s+/g, ' ').trim();
  }

  const finalTitle = titleText || baseTitle;

  const latexLines: string[] = [
    `\\title{${escapeLatexChars(finalTitle)}}`,
    `\\date{Extracted from ${escapeLatexChars(file.name)} (${pdf.numPages} page${pdf.numPages === 1 ? '' : 's'})}`,
    '\\begin{document}',
    '\\maketitle',
    '',
  ];

  const plainLines: string[] = [finalTitle, ''];

  let inList = false;
  const closeList = () => {
    if (inList) {
      latexLines.push('\\end{itemize}', '');
      inList = false;
    }
  };

  let lastPage = 1;
  let seenFirstSection = false;
  let i = 0;

  while (i < rows.length) {
    if (titleIndices.has(i)) {
      i++;
      continue;
    }

    const row = rows[i];

    if (row.page > lastPage) {
      closeList();
      latexLines.push('', '\\newpage', '');
      plainLines.push('');
      lastPage = row.page;
    }

    // FIX 3: Detect consecutive multi-column table rows & rebuild as native Word Table!
    if (isTableCandidateRow(row)) {
      let endIdx = i;
      let multiColCount = 1;
      while (endIdx + 1 < rows.length) {
        const next = rows[endIdx + 1];
        if (next.page !== row.page || titleIndices.has(endIdx + 1)) break;
        const rowGap = rows[endIdx].y - next.y;
        if (rowGap > Math.max(46, rows[endIdx].height * 4.5)) break;
        if (isTrueNumberedSection(next.text) || isTrueNumberedSubsection(next.text)) break;

        if (isTableCandidateRow(next)) {
          endIdx++;
          multiColCount++;
          continue;
        }
        // Allow a single wrapped continuation line INSIDE a table when followed immediately by another table row
        const afterNext = rows[endIdx + 2];
        if (
          afterNext &&
          afterNext.page === row.page &&
          isTableCandidateRow(afterNext) &&
          next.y - afterNext.y <= Math.max(36, next.height * 3.5) &&
          next.cells.length === 1 &&
          next.text.length <= 100
        ) {
          endIdx++;
          continue;
        }
        break;
      }

      if (multiColCount >= 2 && endIdx > i) {
        closeList();
        const tableRows = rows.slice(i, endIdx + 1);
        const { colCount, alignedRows } = buildClusteredTable(tableRows, medianHeight);

        if (colCount >= 2 && alignedRows.length >= 2) {
          const spec = `|${Array.from({ length: colCount }, () => 'l').join('|')}|`;
          latexLines.push('', `\\begin{tabular}{${spec}}`, '\\hline');
          alignedRows.forEach((cells, rIdx) => {
            const escaped = cells.map((c) => escapeLatexCell(c));
            if (rIdx === 0) {
              const headerCells = escaped.map((c) =>
                c ? `\\textcolor{white}{\\textbf{${c}}}` : '',
              );
              latexLines.push(`\\rowcolor{Navy} ${headerCells.join(' & ')} \\\\`, '\\hline');
            } else {
              const prefix = rIdx % 2 === 0 ? '\\rowcolor{RowAlt} ' : '';
              latexLines.push(`${prefix}${escaped.join(' & ')} \\\\`, '\\hline');
            }
            plainLines.push(cells.join(' | '));
          });
          latexLines.push('\\end{tabular}', '');
          plainLines.push('');
          i = endIdx + 1;
          continue;
        }
      }
    }

    // FIX 2: Keep original section numbers intact using \section*{...} / \subsection*{...}
    if (isTrueNumberedSubsection(row.text)) {
      closeList();
      seenFirstSection = true;
      latexLines.push('', `\\subsection*{${escapeLatexChars(row.text)}}`, '');
      plainLines.push('', `## ${row.text}`, '');
      i++;
      continue;
    }

    if (isTrueNumberedSection(row.text)) {
      closeList();
      seenFirstSection = true;
      latexLines.push('', `\\section*{${escapeLatexChars(row.text)}}`, '');
      plainLines.push('', `# ${row.text}`, '');
      i++;
      continue;
    }

    if (isStandardUnnumberedHeading(row.text)) {
      closeList();
      seenFirstSection = true;
      latexLines.push('', `\\section*{${escapeLatexChars(row.text)}}`, '');
      plainLines.push('', `# ${row.text}`, '');
      i++;
      continue;
    }

    // Unnumbered large-font heading ONLY after cover block (never swallow page-1 title/metadata wraps)
    const isLargeHeadingAfterCover =
      (row.page > 1 || seenFirstSection || row.yNorm > 0.45) &&
      row.height >= medianHeight * 1.18 &&
      row.text.length >= 4 &&
      row.text.length <= 100 &&
      !/[.!?;]$/.test(row.text) &&
      row.cells.length === 1;

    if (isLargeHeadingAfterCover) {
      closeList();
      latexLines.push('', `\\section*{${escapeLatexChars(row.text)}}`, '');
      plainLines.push('', `# ${row.text}`, '');
      i++;
      continue;
    }

    // Bullet item detection
    const isBullet = /^([•●▪◦\-–—*])\s+/.test(row.text);
    if (isBullet) {
      const cleaned = row.text.replace(/^([•●▪◦\-–—*])\s+/, '').trim();
      if (!inList) {
        latexLines.push('\\begin{itemize}');
        inList = true;
      }
      latexLines.push(`  \\item ${escapeLatexChars(cleaned)}`);
      plainLines.push(`- ${cleaned}`);
      i++;
      continue;
    }

    // Reference entry detection [1] Author ...
    if (/^\[\d+\]\s+/.test(row.text)) {
      closeList();
      latexLines.push('', escapeLatexChars(row.text));
      plainLines.push(row.text);
      i++;
      continue;
    }

    // Regular paragraph line
    closeList();
    latexLines.push(escapeLatexChars(row.text));
    plainLines.push(row.text);
    i++;
  }

  closeList();
  latexLines.push('', '\\end{document}');

  // Group cleaned non-header/footer rows by page number for Local Paper Reader BM25 indexing
  const pageBuckets = new Map<number, string[]>();
  for (const r of rows) {
    if (!pageBuckets.has(r.page)) pageBuckets.set(r.page, []);
    pageBuckets.get(r.page)!.push(r.text);
  }
  const pages = Array.from(pageBuckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([page, texts]) => ({
      page,
      text: texts.join('\n').trim(),
    }));

  return {
    title: finalTitle,
    pageCount: pdf.numPages,
    structuredLatex: latexLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    plainText: plainLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    pages,
  };
}
