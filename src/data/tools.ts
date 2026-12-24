import {
  CitationFields,
  MatrixColumn,
  MatrixRow,
  PaperEntry,
  PrismaState,
  ScholarKitVault,
  ToolCategory,
  ToolMeta,
} from '../types';

export const TOOL_CATEGORIES: ToolCategory[] = [
  'All',
  'Discover',
  'Write & Cite',
  'Convert',
  'Data & Lab',
  'Visuals',
  'Focus',
];

export const TOOLS: ToolMeta[] = [
  {
    id: 'finder',
    title: 'Literature Discovery & Paper Finder (OpenAlex)',
    shortTitle: 'Paper Finder',
    microDesc: 'Live search across 450M+ OpenAlex papers',
    category: 'Discover',
    description:
      'Search 450M+ scholarly works directly via the open, zero-key OpenAlex REST API. Filter by open access, copy BibTeX/IEEE citations, or send papers to Matrix or Graph.',
    accent: 'indigo',
    badge: 'LIVE',
    featured: true,
    keywords: ['openalex', 'search', 'papers', 'literature', 'discovery', 'doi', 'pdf', 'citations', 'scholar'],
    detailLine: '450M+ works · Zero key · OA PDFs',
  },
  {
    id: 'matrix',
    title: 'Literature Comparison Matrix (Elicit-Style)',
    shortTitle: 'Lit Matrix',
    microDesc: 'Compare methods, datasets & gaps side-by-side',
    category: 'Discover',
    description:
      'Editable spreadsheet table to compare papers side-by-side across methods, datasets, metrics, limitations, and gaps with custom columns and CSV / Markdown / Word export.',
    accent: 'teal',
    badge: 'GRID',
    keywords: ['matrix', 'elicit', 'compare', 'table', 'literature review', 'survey', 'csv', 'markdown', 'word'],
    detailLine: 'Custom columns · CSV · MD · .docx',
  },
  {
    id: 'reader',
    title: 'Local Paper Reader & Grounded Q&A',
    shortTitle: 'Paper Reader',
    microDesc: 'Zero-API BM25 Q&A with exact page quotes',
    category: 'Discover',
    description:
      'Upload any .pdf or .tex to index chunks locally in your browser using pure JS BM25 / TF-IDF search. Ask questions and get verbatim highlighted passages with page numbers.',
    accent: 'violet',
    badge: 'BM25',
    keywords: ['notebooklm', 'reader', 'qa', 'search', 'pdf', 'bm25', 'tfidf', 'grounded', 'quotes'],
    detailLine: '100% local · Zero hallucination · Quotes',
  },
  {
    id: 'latex',
    title: 'LaTeX / PDF → Word (.docx) Compiler',
    shortTitle: 'LaTeX → Word',
    microDesc: 'AST compiler · 0 raw tags · native tables',
    category: 'Convert',
    description:
      'Upload .tex or .pdf files or paste LaTeX. Converts headings, callouts, colored tabularx tables, Rupee symbols, hanging references, and MathJax PNG equations into clean .docx.',
    accent: 'rose',
    badge: 'DOCX',
    featured: true,
    keywords: ['latex', 'word', 'docx', 'equation', 'math', 'katex', 'convert', 'paper', 'table', 'tcolorbox', 'pdf'],
    detailLine: '.tex/.pdf · Tables · ₹ Fix · 3× PNG Math',
  },
  {
    id: 'diagram',
    title: 'Source → Mind Map & Block Diagram Studio',
    shortTitle: 'Mind Map',
    microDesc: 'Turn .tex/.pdf into visual workflows',
    category: 'Visuals',
    description:
      'Automatically separate uploaded .tex, .pdf, or pasted notes into interactive radial Mind Maps or pipeline Block Diagrams with drag editing and crisp 2×/4K PNG & SVG export.',
    accent: 'teal',
    badge: 'SVG',
    keywords: ['mind map', 'block diagram', 'flowchart', 'architecture', 'pipeline', 'svg', 'png', 'visualize'],
    detailLine: 'Mind Map · Block Flow · 4K PNG & SVG',
  },
  {
    id: 'citgraph',
    title: 'Smart Citation Graph & Co-Citation Mapper',
    shortTitle: 'Cite Graph',
    microDesc: 'Force/radial network of paper influence',
    category: 'Visuals',
    description:
      'Paste DOIs or pipe papers from OpenAlex to map how papers cite one another, highlighting influential hub nodes with draggable layout and 4K PNG / SVG export.',
    accent: 'indigo',
    badge: 'NET',
    keywords: ['citation graph', 'network', 'co-citation', 'doi', 'openalex', 'connected papers', 'svg', 'png'],
    detailLine: 'Hub centrality · Drag nodes · 4K PNG',
  },
  {
    id: 'prisma',
    title: 'PRISMA 2020 Systematic Review Screener',
    shortTitle: 'PRISMA Flow',
    microDesc: 'Screening counts + SVG/PNG flow diagram',
    category: 'Visuals',
    description:
      'Step-by-step PRISMA 2020 screening tracker (Identified → Screened → Eligible → Included) with custom exclusion reasons and publication-ready SVG / 4K PNG flow diagram export.',
    accent: 'violet',
    badge: 'FLOW',
    keywords: ['prisma', 'systematic review', 'meta-analysis', 'screening', 'flow diagram', 'svg', 'png', 'thesis'],
    detailLine: 'PRISMA 2020 · Math check · SVG/PNG',
  },
  {
    id: 'readiness',
    title: 'Conference & Journal Readiness Checker',
    shortTitle: 'Prep Check',
    microDesc: 'Abstract limits, [1]–[N] & structure score',
    category: 'Write & Cite',
    description:
      'Audit abstracts or full drafts against IEEE / Q1 limits, detect missing Problem/Method/Result/Limitation cues, flag fillers, and verify sequential [1]–[N] citation numbering.',
    accent: 'amber',
    badge: 'AUDIT',
    keywords: ['ieee', 'journal', 'conference', 'submission', 'readiness', 'abstract', 'limit', 'checklist', 'citation'],
    detailLine: 'IEEE/Q1 limits · Structure · [1]–[N]',
  },
  {
    id: 'citation',
    title: 'Citation & BibTeX Generator',
    shortTitle: 'Cite Maker',
    microDesc: 'IEEE, APA, MLA & DOI auto-fill',
    category: 'Write & Cite',
    description:
      'Format references into IEEE, APA, MLA, and BibTeX instantly. Optionally pull metadata from Crossref by DOI with manual fallback.',
    accent: 'indigo',
    badge: 'DOI',
    keywords: ['cite', 'doi', 'ieee', 'apa', 'mla', 'bibtex', 'crossref', 'reference'],
    detailLine: 'IEEE · APA · MLA · BibTeX · DOI',
  },
  {
    id: 'bibtex',
    title: 'BibTeX Cleaner & Deduplicator',
    shortTitle: 'Bib Cleaner',
    microDesc: 'Deduplicate, sort & audit .bib files',
    category: 'Write & Cite',
    description:
      'Drop in messy .bib files to strip duplicate keys or titles, sort entries alphabetically, and flag missing years or venues.',
    accent: 'indigo',
    badge: '.BIB',
    keywords: ['bib', 'dedupe', 'duplicate', 'sort', 'clean', 'latex', 'references'],
    detailLine: 'Deduplicate · Sort · Audit fields',
  },
  {
    id: 'writing',
    title: 'Writing Analyzer & Passive-Voice Checker',
    shortTitle: 'Prose Check',
    microDesc: 'Spot passive voice & wordy fillers',
    category: 'Write & Cite',
    description:
      'Check word count, reading grade, and average sentence length while highlighting passive voice and wordy filler phrases live.',
    accent: 'indigo',
    badge: 'TEXT',
    keywords: ['grammar', 'passive', 'voice', 'filler', 'readability', 'word count', 'prose'],
    detailLine: 'Passive highlights · Filler · Grade',
  },
  {
    id: 'pdf',
    title: 'Local PDF Merger & Splitter',
    shortTitle: 'PDF Merger',
    microDesc: 'Merge, reorder & split offline',
    category: 'Convert',
    description:
      'Combine multiple PDFs, reorder pages, or extract a page range right in your browser using pdf-lib. Nothing leaves your laptop.',
    accent: 'rose',
    badge: 'PDF',
    keywords: ['pdf', 'merge', 'split', 'combine', 'extract', 'reorder', 'document'],
    detailLine: 'Merge · Reorder · Extract · Offline',
  },
  {
    id: 'converter',
    title: 'Unit, dB, Base & LaTeX Helper',
    shortTitle: 'Units & TeX',
    microDesc: 'SI, dB/dBm, hex & Greek symbols',
    category: 'Convert',
    description:
      'Convert SI units, dB/dBm ratios, and Bin/Oct/Dec/Hex values alongside a clickable grid of Greek symbols and math commands.',
    accent: 'teal',
    badge: 'SI/dB',
    keywords: ['unit', 'db', 'dbm', 'binary', 'hex', 'decimal', 'latex', 'greek', 'symbol'],
    detailLine: 'SI units · dB/dBm · Bases · Greek',
  },
  {
    id: 'charts',
    title: 'CSV / Data to Chart Generator',
    shortTitle: 'CSV Charts',
    microDesc: 'Instant Bar, Line & Scatter PNGs',
    category: 'Data & Lab',
    description:
      'Paste comma or tab-separated spreadsheet rows to render Bar, Line, or Scatter plots and export a crisp high-res PNG.',
    accent: 'teal',
    badge: 'PNG',
    keywords: ['csv', 'tsv', 'excel', 'plot', 'graph', 'chart', 'bar', 'line', 'scatter', 'png'],
    detailLine: 'Bar · Line · Scatter · High-res PNG',
  },
  {
    id: 'stats',
    title: 'Lab Stats & Matrix Calculator',
    shortTitle: 'Stats Calc',
    microDesc: 'Mean, SD, IQR, 95% CI & histogram',
    category: 'Data & Lab',
    description:
      'Compute mean, median, mode, variance, std dev, IQR, and 95% confidence interval with a live distribution histogram.',
    accent: 'teal',
    badge: 'CI 95',
    keywords: ['mean', 'median', 'std', 'variance', 'confidence interval', 'iqr', 'statistics', 'histogram'],
    detailLine: 'Mean · SD · 95% CI · Histogram',
  },
  {
    id: 'flashcards',
    title: 'Active Recall Flashcard Studio',
    shortTitle: 'Flash Cards',
    microDesc: '3D flip deck with keyboard nav',
    category: 'Focus',
    description:
      'Paste Question :: Answer notes to launch a 3D flip-card deck with keyboard shortcuts, shuffling, and mastery tracking.',
    accent: 'amber',
    badge: 'DECK',
    keywords: ['study', 'flashcard', 'recall', 'quiz', 'flip', 'notes', 'memorize'],
    detailLine: '3D flip · Arrow keys · Shuffle',
  },
  {
    id: 'focus',
    title: 'Focus Timer & Brown Noise',
    shortTitle: 'Focus Timer',
    microDesc: 'Pomodoro + Web Audio soundscapes',
    category: 'Focus',
    description:
      'Pomodoro ring timer paired with a synthesized Web Audio Brown Noise, Pink Noise, and Soft Rain soundscape. Zero MP3s.',
    accent: 'amber',
    badge: '25:00',
    keywords: ['pomodoro', 'timer', 'brown noise', 'rain', 'focus', 'audio', 'study'],
    detailLine: '25/5 · 50/10 · Web Audio noise',
  },
  {
    id: 'papers',
    title: 'Paper Reading Tracker',
    shortTitle: 'Paper Log',
    microDesc: 'Track status, notes & CSV export',
    category: 'Focus',
    description:
      'Minimal local table to log paper titles, years, reading status, and one-line takeaways with search and CSV export.',
    accent: 'violet',
    badge: 'TABLE',
    keywords: ['literature', 'review', 'reading list', 'tracker', 'table', 'notes', 'cited'],
    detailLine: 'To Read · Skimming · Cited · CSV',
  },
];

export const SAMPLE_LATEX_PAPER = `\\documentclass[11pt]{article}
\\definecolor{Navy}{HTML}{0F2D59}
\\definecolor{LightTeal}{HTML}{F0FDFA}
\\definecolor{LightAmber}{HTML}{FEF3C7}
\\definecolor{RowAlt}{HTML}{F8FAFC}
\\title{Wearable Dielectric Biosensor Array for Real-Time Hydration Telemetry}
\\author{Slock Ahuja \\and Elena Morales}
\\date{Research Proposal · March 2026}

\\begin{document}
\\thispagestyle{empty}
\\maketitle

\\begin{tcolorbox}[colback=LightBlue,colframe=Navy,leftrule=4pt,title={Executive Summary}]
\\noindent This project investigates low-SAR wearable dielectric patches operating at 2.45 GHz. Preliminary phantom trials demonstrate stable permittivity tracking ($\\varepsilon_r = 42.1$, $\\tan\\delta = 0.24$, $\\text{SAR}_{1\\text{g}} \\leq 1.6\\,\\text{W/kg}$) across $n \\geq 5$ controlled thermal cycles. Total requested budget is ₹18.5 Lakh across 24 months.
\\end{tcolorbox}

\\anrfsec{1. Objectives and Scientific Motivation}
\\vspace{4pt}
Compact epidermal sensors must separate true hydration shifts from ambient temperature drift without violating RF safety limits.

\\begin{anrfcallout}{LightTeal}{Teal}{Key Hypothesis}
\\textbf{Dual-mode coupling} between the capacitive near-field ring and epidermal conductivity $\\sigma_{\\text{epi}}$ reduces thermal cross-sensitivity by \\textcolor{Teal}{\\textbf{more than 41\\%}} relative to single-resonator baselines.
\\end{anrfcallout}

\\anrfsubsec{1.1 Core Deliverables}
\\begin{itemize}
  \\item \\textbf{Fabrication:} Flexible polyimide antenna patch with silver-nanowire traces.
  \\item \\textbf{Modeling:} Coupled EM-thermal phantom simulation calibrated with VNA sweeps.
  \\item \\textbf{Validation:} Multi-subject trial protocol compliant with IEEE C95.1 guidelines.
\\end{itemize}

\\anrfsec{2. Mathematical Formulation}
The normalized scattering energy functional over bandwidth $[f_1, f_2]$ is written in the shaded box below:
\\begin{tcolorbox}[colback=LightTeal,colframe=Teal]
\\begin{equation}
E(\\lambda) = \\int_{f_1}^{f_2} \\left| \\frac{S_{11}(f) - S_{11}^{\\text{ref}}(f)}{\\sigma_{\\text{epi}}} \\right|^2 df + \\lambda \\sqrt{\\sum_{k=1}^{m} \\alpha_k^2}
\\end{equation}
\\end{tcolorbox}

\\begin{figure}[h]
\\centering
\\includegraphics[width=0.8\\textwidth]{figs/sensor_stackup.pdf}
\\caption{Cross-sectional layer stackup of the dual-mode dielectric patch showing substrate, ground shield, and epidermal phantom interface.}
\\end{figure}

\\anrfsec{3. Work Plan and Budget Matrix}
\\renewcommand{\\arraystretch}{1.3}
\\arrayrulecolor{Navy}
\\begin{tabularx}{\\textwidth}{|l|>{\\centering\\arraybackslash}X|>{\\centering\\arraybackslash}X|r|}
\\hline
\\rowcolor{Navy} \\textcolor{white}{\\textbf{Work Package}} & \\textcolor{white}{\\textbf{RMSE (mV)}} & \\textcolor{white}{\\textbf{SAR$_{1g}$ (W/kg)}} & \\textcolor{white}{\\textbf{Budget}} \\\\
\\hline
WP1: Phantom Fabrication & 18.42 & 1.48 & ₹4.2 Lakh \\\\
\\hline
\\rowcolor{RowAlt} WP2: RF Simulation & 9.15 & 1.32 & ₹6.1 Lakh \\\\
\\hline
WP3: Field Validation & \\textbf{3.84} & \\textbf{0.89} & ₹8.2 Lakh \\\\
\\hline
\\end{tabularx}

\\begin{anrfcallout}{LightAmber}{Amber}{Safety Gate Check}
All prototypes must remain strictly below $\\text{SAR}_{1\\text{g}} \\leq 1.6\\,\\text{W/kg}$ across continuous 30-minute wear tests before advancing to field deployment.
\\end{anrfcallout}

\\anrfsec{4. References}
\\hangindent=1.5em \\hangafter=1 [1] A. Vaswani, N. Shazeer, N. Parmar, et al., \\textit{Attention Is All You Need}, Advances in Neural Information Processing Systems (NeurIPS), pp. 5998--6008, 2017.

\\hangindent=1.5em \\hangafter=1 [2] Y. LeCun, Y. Bengio, and G. Hinton, \\textit{Deep learning}, Nature, vol. 521, no. 7553, pp. 436--444, 2015.

\\hangindent=1.5em \\hangafter=1 [3] IEEE Std C95.1-2019, \\textit{Standard for Safety Levels with Respect to Human Exposure to Electric, Magnetic, and Electromagnetic Fields}, IEEE, 2019.
\\end{document}`;

export const SAMPLE_DIAGRAM_SOURCE = `# Wearable Biosensor Telemetry Pipeline

WP1: Measure — Phantom & VNA Sweeps
- Multi-layer hydrogel phantom prep
- S11 return-loss frequency sweep (1-4 GHz)
- Ambient thermal drift baseline logging

WP2: Model — EM-Thermal Simulation
- Finite-element RF field solver
- Epidermal permittivity calibration
- SAR 1g safety envelope mapping

WP3: Learn — Lightweight Signal AI
- Noise-robust feature extraction
- Cross-temperature drift compensation
- Uncertainty-aware hydration estimator

WP4: Design — Flexible Patch Hardware
- Polyimide substrate & silver traces
- Low-power BLE readout front end
- Encapsulation for 24h wearability

WP5: Validate — Lab & Field Trials
- Repeatability across n >= 5 cycles
- IEEE C95.1 SAR compliance audit
- Real-time latency & accuracy benchmark`;

export const SAMPLE_MATRIX_COLUMNS: MatrixColumn[] = [
  { id: 'paper', label: 'Paper / Year', isDefault: true },
  { id: 'method', label: 'Method', isDefault: true },
  { id: 'dataset', label: 'Dataset / Setup', isDefault: true },
  { id: 'metrics', label: 'Key Metrics', isDefault: true },
  { id: 'limits', label: 'Limitations', isDefault: true },
  { id: 'gap', label: 'Gap / Takeaway', isDefault: true },
];

export const SAMPLE_MATRIX_ROWS: MatrixRow[] = [
  {
    id: 'm-1',
    cells: {
      paper: 'Vaswani et al. (2017) — Attention Is All You Need',
      method: 'Multi-head self-attention Transformer',
      dataset: 'WMT 2014 EN-DE & EN-FR',
      metrics: '28.4 BLEU (EN-DE), 41.8 BLEU (EN-FR)',
      limits: 'Quadratic O(n²) memory over sequence length',
      gap: 'Motivates sparse/linear attention for edge sensors',
    },
  },
  {
    id: 'm-2',
    cells: {
      paper: 'He et al. (2016) — Deep Residual Learning',
      method: 'Skip-connection ResNet CNN (50–152 layers)',
      dataset: 'ImageNet ILSVRC 2015',
      metrics: '3.57% top-5 error',
      limits: 'High parameter footprint on microcontrollers',
      gap: 'Can combine with depthwise conv for wearable nodes',
    },
  },
  {
    id: 'm-3',
    cells: {
      paper: 'Gu & Dao (2023) — Mamba Linear-Time SSM',
      method: 'Selective state-space sequence model',
      dataset: 'Long-range audio, genomics, language',
      metrics: '5× higher throughput than Transformers',
      limits: 'Less mature tooling for tabular multimodal fusion',
      gap: 'Promising backbone for continuous biosignal streams',
    },
  },
];

export const SAMPLE_CITATION_GRAPH = `Vaswani 2017 | Attention Is All You Need | 105000 | 10.48550/arXiv.1706.03762 | cites: He 2016, Bahdanau 2015
He 2016 | Deep Residual Learning | 210000 | 10.1109/CVPR.2016.90 | cites: Simonyan 2015
Bahdanau 2015 | Neural Machine Translation by Jointly Learning to Align | 45000 | 10.48550/arXiv.1409.0473 | cites: Sutskever 2014
Devlin 2019 | BERT Pre-training of Deep Bidirectional Transformers | 95000 | 10.48550/arXiv.1810.04805 | cites: Vaswani 2017, Bahdanau 2015
Dosovitskiy 2021 | An Image is Worth 16x16 Words (ViT) | 52000 | 10.48550/arXiv.2010.11929 | cites: Vaswani 2017, He 2016
Brown 2020 | Language Models are Few-Shot Learners (GPT-3) | 48000 | 10.48550/arXiv.2005.14165 | cites: Vaswani 2017, Devlin 2019
Gu 2023 | Mamba Linear-Time Sequence Modeling | 3800 | 10.48550/arXiv.2312.00752 | cites: Vaswani 2017, Devlin 2019
Simonyan 2015 | Very Deep Convolutional Networks (VGG) | 125000 | 10.48550/arXiv.1409.1556 | cites: 
Sutskever 2014 | Sequence to Sequence Learning | 32000 | 10.48550/arXiv.1409.3215 | cites: `;

export const SAMPLE_PRISMA_STATE: PrismaState = {
  identifiedDb: 428,
  identifiedRegisters: 34,
  duplicatesRemoved: 112,
  autoIneligible: 28,
  otherRemoved: 12,
  screenedExcluded: 194,
  reportsNotRetrieved: 14,
  includedStudies: 42,
  exclusionReasons: [
    { id: 'r-1', label: 'Wrong outcome / no quantitative metric', count: 29 },
    { id: 'r-2', label: 'Non-peer-reviewed preprint or abstract only', count: 16 },
    { id: 'r-3', label: 'Out-of-scope hardware frequency band', count: 15 },
  ],
};

export const SAMPLE_READER_SOURCE = `Page 1 — Executive Summary
This proposal develops a flexible wearable dielectric biosensor patch operating at 2.45 GHz for continuous non-invasive hydration telemetry. Preliminary hydrogel phantom trials demonstrate relative permittivity tracking of εr = 42.1 and loss tangent tan δ = 0.24 under varying ambient temperature.

Page 2 — Safety & SAR Compliance Limits
All wearable antenna prototypes must strictly satisfy the IEEE C95.1-2019 RF exposure guideline with peak 1-gram averaged Specific Absorption Rate SAR1g ≤ 1.6 W/kg across continuous 30-minute skin contact tests. Thermal elevation at the epidermal interface remained below 0.8 °C throughout five repeated heating cycles (n ≥ 5).

Page 3 — Methodology & Signal Calibration
A dual-mode capacitive near-field ring coupled with epidermal conductivity σepi separates genuine hydration changes from ambient thermal drift. Scattering parameter sweeps S11(f) from 1.0 to 4.0 GHz are calibrated using a finite-element EM-thermal model and a lightweight drift compensation network. Proposed filter RMSE dropped to 3.84 mV compared with 18.42 mV uncalibrated, at 2.7 ms latency.

Page 4 — Budget Breakdown & Timeline
Total requested project budget is ₹18.5 Lakh over 24 months:
- WP1 Phantom Fabrication & VNA Supplies: ₹4.2 Lakh
- WP2 EM-Thermal Simulation & Compute: ₹6.1 Lakh
- WP3 Lab, Field Validation & Safety Audit: ₹8.2 Lakh

Page 5 — Limitations & Future Work
Current trials are limited to synthetic multi-layer skin phantoms and controlled indoor humidity (45–60% RH). Clinical human-subject trials across diverse skin types and sweat salinity levels remain planned for Year 2 after institutional ethics approval.`;

export const SAMPLE_READINESS_DRAFT = `Continuous hydration monitoring remains difficult in wearable electronics due to strong ambient temperature drift and strict RF safety limits [1]. In order to address this problem, we propose a dual-mode flexible dielectric biosensor patch operating at 2.45 GHz that couples capacitive near-field sensing with epidermal conductivity tracking [2]. Across n = 12 controlled phantom cycles, our calibrated estimator reduced RMSE from 18.42 mV to 3.84 mV while maintaining peak SAR1g = 0.89 W/kg, well below the 1.6 W/kg IEEE limit [4]. However, validation is currently restricted to synthetic skin phantoms under indoor humidity, and multi-subject field trials are needed in future work [5].`;

export const SAMPLE_CITATION: CitationFields = {
  authors: 'Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob',
  title: 'Attention Is All You Need',
  venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
  year: '2017',
  volume: '30',
  issue: '',
  pages: '5998--6008',
  doi: '10.48550/arXiv.1706.03762',
  url: 'https://arxiv.org/abs/1706.03762',
  entryType: 'inproceedings',
};

export const SAMPLE_BIBTEX = `@inproceedings{vaswani2017attention,
  title={Attention Is All You Need},
  author={Vaswani, Ashish and Shazeer, Noam and Parmar, Niki},
  booktitle={Advances in Neural Information Processing Systems},
  year={2017},
  pages={5998--6008}
}

@article{lecun2015deep,
  title={Deep learning},
  author={LeCun, Yann and Bengio, Yoshua and Hinton, Geoffrey},
  journal={Nature},
  volume={521},
  number={7553},
  pages={436--444},
  year={2015}
}

@inproceedings{vaswani2017dup,
  title={Attention is all you need},
  author={Vaswani, Ashish and Shazeer, Noam},
  booktitle={NeurIPS},
  year={2017}
}

@article{missingyear2024,
  title={Lightweight Sensor Calibration for Field Studies},
  author={Patel, Maya and Okafor, Daniel}
}

@article{brown2020language,
  title={Language Models are Few-Shot Learners},
  author={Brown, Tom and Mann, Benjamin and Ryder, Nick},
  journal={NeurIPS},
  year={2020}
}`;

export const SAMPLE_WRITING = `In order to evaluate the thermal stability of the hydrogel samples, three separate batches were prepared by the research team. It was observed that the viscosity decreased significantly when the temperature was raised above 45 degrees Celsius. Due to the fact that the ambient humidity was very inconsistent during the first afternoon, additional measurements were collected the following morning.

Our results suggest that cross-linking density controls both swelling speed and mechanical recovery. However, further replicates are needed before finalizing the calibration curve for the field prototype.`;

export const SAMPLE_CSV = `Trial,Control (mV),Treated (mV),Baseline (mV)
T1,12.4,18.9,10.2
T2,14.1,22.5,10.6
T3,13.8,24.1,10.4
T4,15.2,26.8,10.8
T5,14.9,28.4,11.0
T6,16.1,30.2,11.1`;

export const SAMPLE_STATS = `12.4, 13.1, 12.8, 14.5, 13.9, 13.1, 15.2, 14.0, 12.9, 13.6, 14.3, 13.8, 15.0, 13.1, 14.2, 13.7`;

export const SAMPLE_FLASHCARDS = `What is the Central Limit Theorem? :: As sample size grows (typically n ≥ 30), the sampling distribution of the sample mean approaches a normal distribution regardless of the population shape.
What does a p-value measure? :: The probability of observing data at least as extreme as the sample result, assuming the null hypothesis is true.
Difference between Type I and Type II error? :: Type I (false positive, α) rejects a true null hypothesis; Type II (false negative, β) fails to reject a false null hypothesis.
What is Beer-Lambert Law? :: Absorbance A = ε · l · c, relating light absorption linearly to molar absorptivity (ε), path length (l), and concentration (c).
When do you use a paired vs. unpaired t-test? :: Paired compares two measurements from the same subjects/samples; unpaired compares two independent groups.
What is the Shannon-Nyquist sampling theorem? :: A continuous signal must be sampled at strictly more than twice its highest frequency component (f_s > 2 f_max) to avoid aliasing.`;

export const SAMPLE_PAPERS: PaperEntry[] = [
  {
    id: 'p-1',
    title: 'Attention Is All You Need',
    authors: 'Vaswani et al.',
    year: '2017',
    venue: 'NeurIPS',
    status: 'Cited',
    takeaway: 'Self-attention replaces recurrence, enabling parallel sequence modeling at scale.',
    url: 'https://arxiv.org/abs/1706.03762',
  },
  {
    id: 'p-2',
    title: 'Deep Residual Learning for Image Recognition',
    authors: 'He et al.',
    year: '2016',
    venue: 'CVPR',
    status: 'Cited',
    takeaway: 'Skip connections solve vanishing gradients and let very deep CNNs converge cleanly.',
    url: 'https://arxiv.org/abs/1512.03385',
  },
  {
    id: 'p-3',
    title: 'The Elements of Statistical Learning (Ch. 7)',
    authors: 'Hastie, Tibshirani, Friedman',
    year: '2009',
    venue: 'Springer',
    status: 'Skimming',
    takeaway: 'Clear breakdown of bias-variance tradeoff and k-fold cross-validation.',
    url: '',
  },
  {
    id: 'p-4',
    title: 'Reproducibility Crisis in Empirical Machine Learning',
    authors: 'Pineau et al.',
    year: '2021',
    venue: 'JMLR',
    status: 'To Read',
    takeaway: 'Checklist guidelines for reporting variance, seeds, and compute budgets.',
    url: '',
  },
];

export const INITIAL_VAULT: ScholarKitVault = {
  papers: SAMPLE_PAPERS,
  flashcardText: SAMPLE_FLASHCARDS,
  writingDraft: SAMPLE_WRITING,
  bibtexInput: SAMPLE_BIBTEX,
  csvInput: SAMPLE_CSV,
  statsInput: SAMPLE_STATS,
  latexInput: SAMPLE_LATEX_PAPER,
  diagramSource: SAMPLE_DIAGRAM_SOURCE,
  matrixColumns: SAMPLE_MATRIX_COLUMNS,
  matrixRows: SAMPLE_MATRIX_ROWS,
  citationGraphInput: SAMPLE_CITATION_GRAPH,
  prismaState: SAMPLE_PRISMA_STATE,
  readerSource: SAMPLE_READER_SOURCE,
  readinessDraft: SAMPLE_READINESS_DRAFT,
  citationFields: SAMPLE_CITATION,
  focusSessionsCompleted: 0,
};
