// Pure browser-native ESM LaTeX math -> crisp 3x DPI PNG renderer (Canvas 2D)
// Zero CommonJS, zero external dependencies, zero canvas taint, zero bundle bloat!

export interface RenderedMathImage {
  png: Uint8Array;
  widthPt: number;
  heightPt: number;
}

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ',
  n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  n: 'ⁿ', i: 'ⁱ',
};

const SYM_MAP: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ',
  varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·', ast: '∗', circ: '°', degree: '°',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈',
  equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝', ll: '≪', gg: '≫',
  in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  cup: '∪', cap: '∩', emptyset: '∅', varnothing: '∅',
  forall: '∀', exists: '∃', neg: '¬', land: '∧', lor: '∨',
  infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⟺',
  mapsto: '↦', uparrow: '↑', downarrow: '↓',
  ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱',
  angle: '∠', perp: '⊥', parallel: '∥', prime: '′',
  quad: '  ', qquad: '    ',
};

const UPRIGHT_FUNCS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
  'log', 'ln', 'lg', 'exp', 'min', 'max', 'sup', 'inf',
  'det', 'dim', 'ker', 'deg', 'gcd', 'arg', 'Pr', 'Var', 'Cov', 'lim',
]);

const ACCENTS: Record<string, string> = {
  bar: '\u0304',
  overline: '\u0304',
  hat: '\u0302',
  widehat: '\u0302',
  tilde: '\u0303',
  widetilde: '\u0303',
  vec: '\u20D7',
  dot: '\u0307',
  ddot: '\u0308',
};

function canConvertSubSup(str: string, map: Record<string, string>): boolean {
  return [...str].every((ch) => Boolean(map[ch]));
}

export function isSimpleInlineMath(raw: string): boolean {
  return !/\\(frac|dfrac|tfrac|sqrt|sum|int|iint|oint|prod|begin|left|right|binom|matrix|pmatrix|bmatrix|vmatrix)/.test(
    raw,
  );
}

export function latexMathToUnicode(raw: string): string {
  let s = raw.trim();
  s = s.replace(/\\(label|tag)\s*\{[^}]*\}/g, '');
  s = s.replace(/\\displaystyle/g, '');
  s = s.replace(/\\(text|textrm|mathrm|mathbf|mathit|operatorname)\s*\{([^}]*)\}/g, '$2');
  s = s
    .replace(/\\mathbb\s*\{R\}/g, 'ℝ')
    .replace(/\\mathbb\s*\{N\}/g, 'ℕ')
    .replace(/\\mathbb\s*\{Z\}/g, 'ℤ')
    .replace(/\\mathbb\s*\{C\}/g, 'ℂ');
  s = s.replace(/\\bar\s*\{?([a-zA-Z])\}?/g, '$1\u0304');
  s = s.replace(/\\hat\s*\{?([a-zA-Z])\}?/g, '$1\u0302');
  s = s.replace(/\\vec\s*\{?([a-zA-Z])\}?/g, '$1\u20D7');
  s = s.replace(/\\tilde\s*\{?([a-zA-Z])\}?/g, '$1\u0303');
  s = s.replace(/\\([a-zA-Z]+)/g, (_, cmd: string) =>
    UPRIGHT_FUNCS.has(cmd) ? cmd : (SYM_MAP[cmd] ?? ''),
  );
  s = s
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/\\,/g, ' ')
    .replace(/\\;/g, ' ')
    .replace(/\\!/g, '');
  s = s.replace(/_\s*\{([^}]+)\}/g, (_, g: string) =>
    canConvertSubSup(g, SUBSCRIPT_MAP) ? [...g].map((c) => SUBSCRIPT_MAP[c]).join('') : `_${g}`,
  );
  s = s.replace(/_([a-zA-Z0-9])/g, (_, ch: string) => SUBSCRIPT_MAP[ch] ?? `_${ch}`);
  s = s.replace(/\^\s*\{([^}]+)\}/g, (_, g: string) =>
    canConvertSubSup(g, SUPERSCRIPT_MAP) ? [...g].map((c) => SUPERSCRIPT_MAP[c]).join('') : `^${g}`,
  );
  s = s.replace(/\^([a-zA-Z0-9+-])/g, (_, ch: string) => SUPERSCRIPT_MAP[ch] ?? `^${ch}`);
  s = s.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
  return s;
}

// ---------------------------------------------------------------------------
// Lightweight Recursive Math Box Layout Engine (Canvas 2D)
// ---------------------------------------------------------------------------

interface MathBox {
  width: number;
  ascent: number; // height above baseline
  descent: number; // depth below baseline
  draw: (ctx: CanvasRenderingContext2D, x: number, baselineY: number) => void;
}

function readBraced(src: string, idx: number): { content: string; end: number } | null {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (src[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') {
      j++;
      continue;
    }
    if (src[j] === '{') depth++;
    else if (src[j] === '}') {
      depth--;
      if (depth === 0) return { content: src.slice(i + 1, j), end: j + 1 };
    }
  }
  return { content: src.slice(i + 1), end: src.length };
}

function readBracket(src: string, idx: number): { content: string; end: number } | null {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (src[i] !== '[') return null;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') {
      j++;
      continue;
    }
    if (src[j] === '[') depth++;
    else if (src[j] === ']') {
      depth--;
      if (depth === 0) return { content: src.slice(i + 1, j), end: j + 1 };
    }
  }
  return null;
}

function readAtom(src: string, idx: number): { atom: string; end: number } {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (i >= src.length) return { atom: '', end: i };
  if (src[i] === '{') {
    const g = readBraced(src, i);
    if (g) return { atom: g.content, end: g.end };
  }
  if (src[i] === '\\') {
    const m = /^\\([a-zA-Z]+|.)/.exec(src.slice(i));
    if (m) {
      let end = i + m[0].length;
      if (['text', 'mathrm', 'mathbf', 'mathit', 'mathbb', 'mathcal'].includes(m[1])) {
        const g = readBraced(src, end);
        if (g) return { atom: src.slice(i, g.end), end: g.end };
      }
      return { atom: m[0], end };
    }
  }
  return { atom: src[i], end: i + 1 };
}

function readSubSup(src: string, idx: number): { sub?: string; sup?: string; end: number } {
  let i = idx;
  let sub: string | undefined;
  let sup: string | undefined;
  for (let pass = 0; pass < 2; pass++) {
    let j = i;
    while (j < src.length && /\s/.test(src[j])) j++;
    if (src[j] === '_' && sub === undefined) {
      const a = readAtom(src, j + 1);
      sub = a.atom;
      i = a.end;
    } else if (src[j] === '^' && sup === undefined) {
      const a = readAtom(src, j + 1);
      sup = a.atom;
      i = a.end;
    } else {
      break;
    }
  }
  return { sub, sup, end: i };
}

function findMatchingRight(src: string, start: number): { inner: string; rightDelim: string; end: number } | null {
  let depth = 1;
  let i = start;
  while (i < src.length) {
    if (src.startsWith('\\left', i)) {
      depth++;
      i += 5;
      continue;
    }
    if (src.startsWith('\\right', i)) {
      depth--;
      if (depth === 0) {
        let j = i + 6;
        while (j < src.length && /\s/.test(src[j])) j++;
        let delim = '';
        if (src[j] === '\\') {
          delim = src.slice(j, j + 2);
          j += 2;
        } else {
          delim = src[j] || '';
          j++;
        }
        return { inner: src.slice(start, i), rightDelim: delim, end: j };
      }
      i += 6;
      continue;
    }
    i++;
  }
  return null;
}

const FONT_FAMILY = 'Cambria Math, STIX Two Math, Times New Roman, Georgia, serif';

function textBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  style: 'italic' | 'normal' | 'bold' = 'italic',
  color = '#0F172A',
): MathBox {
  const font = `${style === 'bold' ? 'bold ' : style === 'italic' ? 'italic ' : ''}${size}px ${FONT_FAMILY}`;
  ctx.font = font;
  const width = ctx.measureText(text).width;
  const ascent = size * 0.78;
  const descent = size * 0.24;
  return {
    width,
    ascent,
    descent,
    draw: (c, x, baselineY) => {
      c.font = font;
      c.fillStyle = color;
      c.textBaseline = 'alphabetic';
      c.fillText(text, x, baselineY);
    },
  };
}

function hbox(items: MathBox[], gap = 0): MathBox {
  if (items.length === 0) return { width: 0, ascent: 0, descent: 0, draw: () => {} };
  const width = items.reduce((s, b) => s + b.width, 0) + gap * Math.max(0, items.length - 1);
  const ascent = Math.max(...items.map((b) => b.ascent));
  const descent = Math.max(...items.map((b) => b.descent));
  return {
    width,
    ascent,
    descent,
    draw: (ctx, x, baselineY) => {
      let cx = x;
      for (const b of items) {
        b.draw(ctx, cx, baselineY);
        cx += b.width + gap;
      }
    },
  };
}

function attachScriptsBox(
  ctx: CanvasRenderingContext2D,
  base: MathBox,
  subLatex: string | undefined,
  supLatex: string | undefined,
  size: number,
  color: string,
): MathBox {
  if (subLatex === undefined && supLatex === undefined) return base;
  const scriptSize = Math.max(8, size * 0.68);
  const subBox = subLatex !== undefined ? layoutExpr(ctx, subLatex, scriptSize, color) : null;
  const supBox = supLatex !== undefined ? layoutExpr(ctx, supLatex, scriptSize, color) : null;
  const extraW = Math.max(subBox?.width ?? 0, supBox?.width ?? 0) + 1.5;
  const supShift = Math.max(base.ascent * 0.55, size * 0.42);
  const subShift = Math.max(base.descent * 0.7, size * 0.24);
  const ascent = Math.max(base.ascent, supBox ? supShift + supBox.ascent : 0);
  const descent = Math.max(base.descent, subBox ? subShift + subBox.descent : 0);
  return {
    width: base.width + extraW,
    ascent,
    descent,
    draw: (c, x, baselineY) => {
      base.draw(c, x, baselineY);
      if (supBox) supBox.draw(c, x + base.width + 1, baselineY - supShift);
      if (subBox) subBox.draw(c, x + base.width + 1, baselineY + subShift);
    },
  };
}

function wrapDelims(inner: MathBox, left: string, right: string, color: string): MathBox {
  const totalH = inner.ascent + inner.descent;
  const midY = (inner.ascent - inner.descent) / 2;
  const drawDelim = (c: CanvasRenderingContext2D, d: string, x: number, yCenter: number, h: number) => {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.2, h * 0.045);
    c.lineCap = 'round';
    const top = yCenter - h / 2;
    const bot = yCenter + h / 2;
    if (d === '(') {
      c.beginPath();
      c.moveTo(x + 7, top);
      c.quadraticCurveTo(x, yCenter, x + 7, bot);
      c.stroke();
    } else if (d === ')') {
      c.beginPath();
      c.moveTo(x + 2, top);
      c.quadraticCurveTo(x + 9, yCenter, x + 2, bot);
      c.stroke();
    } else if (d === '[') {
      c.beginPath();
      c.moveTo(x + 7, top);
      c.lineTo(x + 2, top);
      c.lineTo(x + 2, bot);
      c.lineTo(x + 7, bot);
      c.stroke();
    } else if (d === ']') {
      c.beginPath();
      c.moveTo(x + 2, top);
      c.lineTo(x + 7, top);
      c.lineTo(x + 7, bot);
      c.lineTo(x + 2, bot);
      c.stroke();
    } else if (d === '|' || d === '\\|') {
      c.beginPath();
      c.moveTo(x + 4, top);
      c.lineTo(x + 4, bot);
      c.stroke();
    } else if (d === '\\{' || d === '{') {
      c.beginPath();
      c.moveTo(x + 7, top);
      c.quadraticCurveTo(x + 3, top, x + 3, yCenter - 3);
      c.lineTo(x + 1, yCenter);
      c.lineTo(x + 3, yCenter + 3);
      c.quadraticCurveTo(x + 3, bot, x + 7, bot);
      c.stroke();
    } else if (d === '\\}' || d === '}') {
      c.beginPath();
      c.moveTo(x + 1, top);
      c.quadraticCurveTo(x + 5, top, x + 5, yCenter - 3);
      c.lineTo(x + 7, yCenter);
      c.lineTo(x + 5, yCenter + 3);
      c.quadraticCurveTo(x + 5, bot, x + 1, bot);
      c.stroke();
    }
    c.restore();
  };

  const leftW = left && left !== '.' ? 9 : 2;
  const rightW = right && right !== '.' ? 9 : 2;
  return {
    width: leftW + inner.width + rightW,
    ascent: inner.ascent + 3,
    descent: inner.descent + 3,
    draw: (c, x, baselineY) => {
      const yCenter = baselineY - midY;
      if (left && left !== '.') drawDelim(c, left, x, yCenter, totalH + 4);
      inner.draw(c, x + leftW, baselineY);
      if (right && right !== '.') drawDelim(c, right, x + leftW + inner.width, yCenter, totalH + 4);
    },
  };
}

function layoutMatrix(
  ctx: CanvasRenderingContext2D,
  kind: string,
  body: string,
  size: number,
  color: string,
): MathBox {
  const rows = body
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split('&').map((cell) => layoutExpr(ctx, cell.trim(), size * 0.9, color)));
  if (rows.length === 0) return textBox(ctx, '', size, 'normal', color);
  const colCount = Math.max(...rows.map((r) => r.length));
  const colWidths = Array.from({ length: colCount }, (_, c) =>
    Math.max(12, ...rows.map((r) => r[c]?.width ?? 0)),
  );
  const rowHeights = rows.map((r) =>
    Math.max(size * 1.15, ...r.map((cell) => cell.ascent + cell.descent + 6)),
  );
  const colGap = size * 0.85;
  const rowGap = size * 0.35;
  const innerW = colWidths.reduce((a, b) => a + b, 0) + colGap * Math.max(0, colCount - 1);
  const innerH = rowHeights.reduce((a, b) => a + b, 0) + rowGap * Math.max(0, rows.length - 1);
  const innerBox: MathBox = {
    width: innerW,
    ascent: innerH / 2 + size * 0.22,
    descent: innerH / 2 - size * 0.22,
    draw: (c, x, baselineY) => {
      let curY = baselineY - innerBox.ascent;
      rows.forEach((r, rIdx) => {
        const rh = rowHeights[rIdx];
        const cellBaseY = curY + rh / 2 + size * 0.26;
        let curX = x;
        for (let ci = 0; ci < colCount; ci++) {
          const cell = r[ci];
          const cw = colWidths[ci];
          if (cell) cell.draw(c, curX + (cw - cell.width) / 2, cellBaseY);
          curX += cw + colGap;
        }
        curY += rh + rowGap;
      });
    },
  };
  const l = kind === 'bmatrix' ? '[' : kind === 'vmatrix' ? '|' : kind === 'pmatrix' ? '(' : '';
  const r = kind === 'bmatrix' ? ']' : kind === 'vmatrix' ? '|' : kind === 'pmatrix' ? ')' : '';
  return l ? wrapDelims(innerBox, l, r, color) : innerBox;
}

function layoutExpr(
  ctx: CanvasRenderingContext2D,
  rawLatex: string,
  size: number,
  color = '#0F172A',
): MathBox {
  const src = rawLatex
    .replace(/\\label\s*\{[^}]*\}/g, '')
    .replace(/\\tag\s*\{[^}]*\}/g, '')
    .replace(/\\displaystyle/g, '')
    .trim();

  const items: MathBox[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Group { ... }
    if (ch === '{') {
      const g = readBraced(src, i);
      if (g) {
        const inner = layoutExpr(ctx, g.content, size, color);
        const sc = readSubSup(src, g.end);
        items.push(attachScriptsBox(ctx, inner, sc.sub, sc.sup, size, color));
        i = sc.end;
        continue;
      }
    }

    if (ch === '\\') {
      // Spacing & escaped characters
      if (src[i + 1] === ',' || src[i + 1] === ';' || src[i + 1] === ' ') {
        items.push({ width: size * 0.22, ascent: 0, descent: 0, draw: () => {} });
        i += 2;
        continue;
      }
      if (src[i + 1] === '!') {
        i += 2;
        continue;
      }
      if ('{}%_&#'.includes(src[i + 1] || '')) {
        items.push(textBox(ctx, src[i + 1], size, 'normal', color));
        i += 2;
        continue;
      }

      const cmdMatch = /^\\([a-zA-Z]+)/.exec(src.slice(i));
      if (!cmdMatch) {
        i++;
        continue;
      }
      const cmd = cmdMatch[1];
      let nextIdx = i + cmdMatch[0].length;

      // \begin{pmatrix|bmatrix|vmatrix|matrix}
      if (cmd === 'begin') {
        const envG = readBraced(src, nextIdx);
        if (envG) {
          const env = envG.content.trim();
          const endTag = `\\end{${env}}`;
          const endPos = src.indexOf(endTag, envG.end);
          if (endPos !== -1) {
            const inner = src.slice(envG.end, endPos);
            if (['pmatrix', 'bmatrix', 'vmatrix', 'matrix'].includes(env)) {
              items.push(layoutMatrix(ctx, env, inner, size, color));
            } else {
              items.push(layoutExpr(ctx, inner.replace(/\\\\/g, ' '), size, color));
            }
            i = endPos + endTag.length;
            continue;
          }
        }
      }

      // \left ... \right
      if (cmd === 'left') {
        while (nextIdx < src.length && /\s/.test(src[nextIdx])) nextIdx++;
        let ld = src[nextIdx] || '(';
        if (ld === '\\') {
          ld = src.slice(nextIdx, nextIdx + 2);
          nextIdx += 2;
        } else {
          nextIdx++;
        }
        const matchR = findMatchingRight(src, nextIdx);
        if (matchR) {
          const inner = layoutExpr(ctx, matchR.inner, size, color);
          const wrapped = wrapDelims(inner, ld, matchR.rightDelim, color);
          const sc = readSubSup(src, matchR.end);
          items.push(attachScriptsBox(ctx, wrapped, sc.sub, sc.sup, size, color));
          i = sc.end;
          continue;
        }
      }

      // \frac / \dfrac / \tfrac
      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const g1 = readBraced(src, nextIdx);
        const g2 = g1 ? readBraced(src, g1.end) : null;
        if (g1 && g2) {
          const subSize = Math.max(9, size * 0.82);
          const num = layoutExpr(ctx, g1.content, subSize, color);
          const den = layoutExpr(ctx, g2.content, subSize, color);
          const pad = 4;
          const w = Math.max(num.width, den.width) + pad * 2;
          const axisOffset = size * 0.27;
          const gap = 3;
          const fracBox: MathBox = {
            width: w + 4,
            ascent: axisOffset + gap + num.ascent + num.descent,
            descent: Math.max(0, gap + den.ascent + den.descent - axisOffset),
            draw: (c, x, baselineY) => {
              const barY = baselineY - axisOffset;
              num.draw(c, x + 2 + (w - num.width) / 2, barY - gap - num.descent);
              c.save();
              c.strokeStyle = color;
              c.lineWidth = Math.max(1.1, size * 0.055);
              c.beginPath();
              c.moveTo(x + 2, barY);
              c.lineTo(x + 2 + w, barY);
              c.stroke();
              c.restore();
              den.draw(c, x + 2 + (w - den.width) / 2, barY + gap + den.ascent);
            },
          };
          const sc = readSubSup(src, g2.end);
          items.push(attachScriptsBox(ctx, fracBox, sc.sub, sc.sup, size, color));
          i = sc.end;
          continue;
        }
      }

      // \sqrt[n]{x}
      if (cmd === 'sqrt') {
        const opt = readBracket(src, nextIdx);
        const g1 = readBraced(src, opt ? opt.end : nextIdx);
        if (g1) {
          const inner = layoutExpr(ctx, g1.content, size * 0.94, color);
          const hookW = size * 0.58;
          const topBarY = inner.ascent + 3;
          const radBox: MathBox = {
            width: hookW + inner.width + 4,
            ascent: topBarY + 2,
            descent: inner.descent + 1,
            draw: (c, x, baselineY) => {
              c.save();
              c.strokeStyle = color;
              c.lineWidth = Math.max(1.2, size * 0.055);
              c.lineJoin = 'round';
              c.beginPath();
              c.moveTo(x + 1, baselineY - inner.ascent * 0.25);
              c.lineTo(x + hookW * 0.35, baselineY + inner.descent);
              c.lineTo(x + hookW * 0.85, baselineY - topBarY);
              c.lineTo(x + hookW + inner.width + 3, baselineY - topBarY);
              c.stroke();
              c.restore();
              inner.draw(c, x + hookW + 1, baselineY);
              if (opt) {
                const deg = layoutExpr(ctx, opt.content, Math.max(7, size * 0.52), color);
                deg.draw(c, x, baselineY - inner.ascent * 0.55);
              }
            },
          };
          const sc = readSubSup(src, g1.end);
          items.push(attachScriptsBox(ctx, radBox, sc.sub, sc.sup, size, color));
          i = sc.end;
          continue;
        }
      }

      // Big operators: \sum, \prod, \int, \iint, \oint
      if (['sum', 'prod', 'int', 'iint', 'oint'].includes(cmd)) {
        const sym =
          cmd === 'sum' ? '∑' : cmd === 'prod' ? '∏' : cmd === 'iint' ? '∬' : cmd === 'oint' ? '∮' : '∫';
        const opSize = size * (cmd === 'int' || cmd === 'iint' || cmd === 'oint' ? 1.75 : 1.48);
        const opBox = textBox(ctx, sym, opSize, 'normal', color);
        const sc = readSubSup(src, nextIdx);
        const limSize = Math.max(8, size * 0.62);
        const subBox = sc.sub !== undefined ? layoutExpr(ctx, sc.sub, limSize, color) : null;
        const supBox = sc.sup !== undefined ? layoutExpr(ctx, sc.sup, limSize, color) : null;

        if (cmd === 'int' || cmd === 'iint' || cmd === 'oint') {
          items.push(attachScriptsBox(ctx, opBox, sc.sub, sc.sup, size, color));
        } else {
          const w = Math.max(opBox.width, subBox?.width ?? 0, supBox?.width ?? 0) + 4;
          const upH = supBox ? opBox.ascent + supBox.ascent + supBox.descent + 1 : opBox.ascent;
          const downH = subBox ? opBox.descent + subBox.ascent + subBox.descent + 1 : opBox.descent;
          items.push({
            width: w,
            ascent: upH,
            descent: downH,
            draw: (c, x, baselineY) => {
              const cx = x + w / 2;
              opBox.draw(c, cx - opBox.width / 2, baselineY + size * 0.14);
              if (supBox) supBox.draw(c, cx - supBox.width / 2, baselineY - opBox.ascent + size * 0.1 - supBox.descent);
              if (subBox) subBox.draw(c, cx - subBox.width / 2, baselineY + opBox.descent + subBox.ascent);
            },
          });
        }
        i = sc.end;
        continue;
      }

      // Text / font style commands
      if (['text', 'textrm', 'mathrm', 'mathbf', 'mathit', 'mathbb', 'mathcal', 'operatorname'].includes(cmd)) {
        const g = readBraced(src, nextIdx);
        if (g) {
          const txt = latexMathToUnicode(g.content);
          const style: 'italic' | 'normal' | 'bold' =
            cmd === 'mathbf' ? 'bold' : cmd === 'mathit' ? 'italic' : 'normal';
          const base = textBox(ctx, txt, size, style, color);
          const sc = readSubSup(src, g.end);
          items.push(attachScriptsBox(ctx, base, sc.sub, sc.sup, size, color));
          i = sc.end;
          continue;
        }
      }

      // Combining accents
      if (ACCENTS[cmd]) {
        const g = readBraced(src, nextIdx);
        if (g) {
          const baseTxt = latexMathToUnicode(g.content) + ACCENTS[cmd];
          const base = textBox(ctx, baseTxt, size, 'italic', color);
          const sc = readSubSup(src, g.end);
          items.push(attachScriptsBox(ctx, base, sc.sub, sc.sup, size, color));
          i = sc.end;
          continue;
        }
      }

      // Upright functions
      if (UPRIGHT_FUNCS.has(cmd)) {
        const base = textBox(ctx, cmd, size, 'normal', color);
        const sc = readSubSup(src, nextIdx);
        items.push(attachScriptsBox(ctx, base, sc.sub, sc.sup, size, color));
        i = sc.end;
        continue;
      }

      // Known symbols
      if (SYM_MAP[cmd]) {
        const sTxt = SYM_MAP[cmd];
        const isBinary = ['±', '∓', '×', '÷', '·', '≤', '≥', '≠', '≈', '≡', '∈', '→', '←', '↔', '⇒', '⇔'].includes(sTxt);
        const pad = isBinary ? size * 0.16 : 0;
        const inner = textBox(ctx, sTxt, size, 'normal', color);
        const base: MathBox = pad
          ? {
              width: inner.width + pad * 2,
              ascent: inner.ascent,
              descent: inner.descent,
              draw: (c, x, by) => inner.draw(c, x + pad, by),
            }
          : inner;
        const sc = readSubSup(src, nextIdx);
        items.push(attachScriptsBox(ctx, base, sc.sub, sc.sup, size, color));
        i = sc.end;
        continue;
      }

      i = nextIdx;
      continue;
    }

    // Standalone _ or ^ attached to preceding box
    if ((ch === '_' || ch === '^') && items.length > 0) {
      const prev = items.pop()!;
      const sc = readSubSup(src, i);
      items.push(attachScriptsBox(ctx, prev, sc.sub, sc.sup, size, color));
      i = sc.end;
      continue;
    }

    // Operators & punctuation with balanced spacing
    if (['+', '-', '=', '<', '>'].includes(ch)) {
      const disp = ch === '-' ? '−' : ch;
      const inner = textBox(ctx, disp, size, 'normal', color);
      const pad = size * 0.18;
      items.push({
        width: inner.width + pad * 2,
        ascent: inner.ascent,
        descent: inner.descent,
        draw: (c, x, by) => inner.draw(c, x + pad, by),
      });
      i++;
      continue;
    }

    const isVar = /[a-zA-Z]/.test(ch);
    const base = textBox(ctx, ch, size, isVar ? 'italic' : 'normal', color);
    const sc = readSubSup(src, i + 1);
    items.push(attachScriptsBox(ctx, base, sc.sub, sc.sup, size, color));
    i = sc.end;
  }

  return hbox(items, 0.5);
}

const pngCache = new Map<string, Promise<RenderedMathImage | null>>();

/**
 * Renders any LaTeX equation into a crisp 3x DPI PNG Uint8Array using pure browser Canvas 2D.
 * Zero CommonJS, zero external assets, instant execution.
 */
export function renderLatexToPng(
  rawLatex: string,
  display = true,
  maxWidthPx = 560,
): Promise<RenderedMathImage | null> {
  const key = `${display ? 'D' : 'I'}::${maxWidthPx}::${rawLatex.trim()}`;
  const cached = pngCache.get(key);
  if (cached) return cached;

  const task = (async (): Promise<RenderedMathImage | null> => {
    try {
      const probe = document.createElement('canvas');
      const pctx = probe.getContext('2d');
      if (!pctx) return null;

      const fontSize = display ? 20 : 15;
      const lines = rawLatex
        .split(/\\\\/)
        .map((l) => l.replace(/&/g, ' ').trim())
        .filter(Boolean);
      const boxes = (lines.length > 0 ? lines : [rawLatex.trim()]).map((ln) =>
        layoutExpr(pctx, ln, fontSize, '#0F172A'),
      );

      const lineGap = display ? 12 : 4;
      const rawW = Math.max(18, ...boxes.map((b) => b.width));
      const rawH =
        boxes.reduce((s, b) => s + b.ascent + b.descent, 0) +
        lineGap * Math.max(0, boxes.length - 1);

      const pad = display ? 10 : 3;
      const clamp = rawW + pad * 2 > maxWidthPx ? (maxWidthPx - pad * 2) / rawW : 1;
      const outW = Math.max(16, Math.ceil((rawW + pad * 2) * clamp));
      const outH = Math.max(14, Math.ceil((rawH + pad * 2) * clamp));

      const dpi = 3;
      const canvas = document.createElement('canvas');
      canvas.width = outW * dpi;
      canvas.height = outH * dpi;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      if (display) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.scale(dpi * clamp, dpi * clamp);
      let y = pad;
      for (const b of boxes) {
        const x = pad + (rawW - b.width) / 2;
        b.draw(ctx, x, y + b.ascent);
        y += b.ascent + b.descent + lineGap;
      }

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) return null;

      const buf = await blob.arrayBuffer();
      return {
        png: new Uint8Array(buf),
        widthPt: outW,
        heightPt: outH,
      };
    } catch {
      return null;
    }
  })();

  pngCache.set(key, task);
  return task;
}
