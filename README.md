# ScholarKit

**Your Research Swiss Army Knife** — an all-in-one, privacy-first Student & Research Toolkit crafted by [Slock Ahuja](https://slockahuja.github.io/).

![Privacy Badge](https://img.shields.io/badge/Privacy-100%25%20Local%20%C2%B7%20No%20Login%20%C2%B7%20Zero%20API%20Keys-0f766e?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-4f46e5?style=flat-square)

> **Live Demo:** `https://slockahuja.github.io/scholarkit/` *(placeholder — replace once GitHub Pages is enabled)*
>
> **Preview / Screenshots:** Add dashboard, Light/Dark mode, and LaTeX → Word screenshots inside `docs/` and embed them here.

---

## Why ScholarKit?

- **100% Client-Side:** PDFs, `.tex` files, notes, matrices, and charts are processed locally in your browser. Nothing is uploaded to any server.
- **Zero Friction:** No login, no paywalls, and zero API keys required.
- **Two Privacy Modes:** Use **Ephemeral Mode** (clears when you close the tab) or **Local Vault** (auto-saves to your browser's `localStorage` with one-click **Export JSON** backups).
- **Dual Theme & Fast Navigation:** Smooth Light/Dark Mode, `⌘K / Ctrl+K` Command Palette, cross-tool **"Send to Tool"** piping, and an interactive **Guide / How to Use** hub.

---

## Features (18 Browser-Side Tools)

### Discover
- **Paper Finder (OpenAlex Live Search)** — Search 450M+ scholarly works with zero API keys, filter open-access PDFs, copy IEEE/BibTeX citations, and send papers to Matrix, Graph, or Reading Log.
- **Literature Comparison Matrix** — Elicit-style editable spreadsheet for comparing methods, datasets, metrics, limitations, and gaps with custom columns and CSV / Markdown / landscape `.docx` export.
- **Paper Reading Tracker** — Minimal local library to track status (`To Read`, `Skimming`, `Cited`), venue, year, and one-line takeaways with CSV export.

### Read & Write
- **Local Paper Reader & Grounded Q&A** — Upload `.pdf`, `.tex`, or `.txt` to search locally via pure JS BM25 / TF-IDF ranking returning verbatim highlighted quotes with exact page numbers.
- **Conference & Journal Readiness Checker** — Audit IEEE / Q1 abstract word limits, structure cues (Problem, Method, Quantitative Result, Limitation), fillers, and sequential `[1]–[N]` citation ordering.
- **Citation & BibTeX Generator** — Format references in IEEE, APA, MLA, and BibTeX with optional Crossref DOI lookup and offline manual fallback.
- **BibTeX Cleaner & Deduplicator** — Strip duplicate keys/titles, sort alphabetically, and flag missing years or venues.
- **Writing Analyzer (Prose Check)** — Highlight passive voice and wordy fillers with live word count, readability grade, and sentence length stats.

### Convert
- **LaTeX / PDF → Word (`.docx`) Compiler** — Recursive AST compiler supporting `.tex` and `.pdf` uploads, custom environments (`tcolorbox`, `anrfsec`, `anrfcallout`), native bordered Word tables, repaired `₹` symbols, normalized math spacing (`Zs(x, y)`, `σepi`, `Δfr`, `tan δ`), hanging references, leak audit badge, and crisp offline equation rendering.
- **Local PDF Merger & Splitter** — Merge multiple PDFs, reorder files, or extract page ranges offline with `pdf-lib`.
- **Unit, dB, Base & LaTeX Helper** — Convert SI units, dB/dBm ratios, Bin/Oct/Dec/Hex bases, and copy Greek symbols & math commands in one click.

### Visualize
- **Mind Map & Block Diagram Studio** — Parse `.tex`, `.pdf`, or outline notes into interactive radial Mind Maps or LR/TB pipeline Block Diagrams with drag editing and SVG / 4K PNG export.
- **Smart Citation Graph & Co-Citation Mapper** — Interactive radial-force SVG network highlighting hub papers with amber centrality rings, draggable nodes, and SVG / 4K PNG export.
- **PRISMA 2020 Systematic Review Screener** — Track screening counts and custom exclusion reasons with live math balance verification and publication-ready SVG / 4K PNG flow diagrams.

### Data & Lab
- **CSV / Data to Chart Generator** — Turn comma- or tab-separated spreadsheet rows into Bar, Line, or Scatter plots with high-res PNG export.
- **Lab Stats & Matrix Calculator** — Instant mean, median, mode, variance, SD, IQR, 95% confidence interval, and live distribution histogram.

### Focus
- **Active Recall Flashcard Studio** — Paste `Question :: Answer` notes to launch a 3D flip deck with keyboard shortcuts (`Space`, `←`, `→`), shuffle, and mastery tracking.
- **Focus Timer & Brown Noise** — Pomodoro timer paired with synthesized Web Audio Brown Noise, Pink Noise, and Soft Rain (zero MP3 downloads).

---

## Network Notice

16 of the 18 tools work completely offline once loaded. Only optional live lookup features connect directly from your browser to free, public academic APIs:
- **OpenAlex REST API** (`https://api.openalex.org`) for live Paper Finder queries
- **Crossref REST API** (`https://api.crossref.org`) for optional DOI auto-fill

---

## Local Development

```bash
# Install dependencies
npm install

# Start the local dev server (port 3000)
npm run dev

# Build for production (outputs to dist/)
npm run build
```

---

## Deploying to GitHub Pages

1. Push this repository to GitHub with `main` as the default branch.
2. In your repository, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow automatically runs `npm ci`, `npm run build`, and deploys `dist/` on every push to `main`.
4. `vite.config.ts` uses `base: './'` so assets resolve cleanly under both `https://<user>.github.io/scholarkit/` and custom domains.

---

## Creator & License

Built by **[Slock Ahuja](https://slockahuja.github.io/)**.  
*Pro Apps by Slock Ahuja — Coming Soon.*

Released under the **MIT License**.
