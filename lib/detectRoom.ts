/**
 * Detecção de uma divisão com um toque («balde de tinta»), sem React nem navegador.
 *
 * Recebe a planta em tons de cinzento (uma grelha reduzida), o ponto tocado e quantos píxeis
 * da grelha correspondem a 1 metro. Devolve o contorno ortogonal da divisão, em píxeis da grelha,
 * pela face interior das paredes desenhadas.
 *
 * Passos:
 * 1. Traços escuros passam a «parede» (limiar de Otsu, com limites).
 * 2. Os traços engrossam ~2 cm, para fechar falhas mínimas do desenho.
 * 3. Enche-se a partir do toque. Se a tinta escapar (toca na borda ou fica enorme),
 *    tenta-se de novo com as aberturas de porta fechadas (fecho morfológico de 35 e 45 cm).
 * 4. Tapam-se os buracos (texto, móveis soltos) e segue-se o contorno exterior.
 * 5. O contorno fica com cantos rectos: degraus mais curtos do que ~12 cm desaparecem.
 */

export type GrayGrid = { w: number; h: number; lum: Uint8Array };
export type GridPt = [number, number];
export type Segment = [GridPt, GridPt];

export type DetectOptions = {
  /** Píxeis da grelha por metro. */
  pxPerM: number;
  /** Traços extra que contam como parede (outras divisões, portas e vãos já marcados), em píxeis da grelha. */
  barriers?: Segment[];
};

export type DetectResult =
  | { ok: true; pts: GridPt[]; closedGap: boolean }
  | { ok: false; reason: "parede" | "aberta" | "pequena" };

const NOISE_M = 0.02; // engrossar os traços (fecha falhas mínimas)
const GAP_STEPS_M = [0, 0.35, 0.45]; // fecho de aberturas até ~70 cm e ~90 cm
const MIN_AREA_M2 = 1;
const MAX_AREA_M2 = 250;
const MAX_FRACTION = 0.5;
const STEP_M = 0.12; // degraus do contorno mais curtos do que isto desaparecem

export function detectRoom(g: GrayGrid, seed: { x: number; y: number }, opts: DetectOptions): DetectResult {
  const { w, h } = g;
  const sx = Math.floor(seed.x);
  const sy = Math.floor(seed.y);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return { ok: false, reason: "parede" };

  const walls = wallMask(g);
  for (const s of opts.barriers ?? []) drawSegment(walls, w, h, s);

  const r0 = Math.max(1, Math.round(NOISE_M * opts.pxPerM));
  const base = dilate(walls, w, h, r0);
  const maxCount = Math.min(MAX_FRACTION * w * h, MAX_AREA_M2 * opts.pxPerM * opts.pxPerM);
  const minCount = MIN_AREA_M2 * opts.pxPerM * opts.pxPerM;

  let blockedEverywhere = true;
  let tooSmall = false;
  for (const gapM of GAP_STEPS_M) {
    const rc = Math.round(gapM * opts.pxPerM);
    const mask = rc > 0 ? erode(dilate(base, w, h, rc), w, h, rc) : base;
    const idx = sy * w + sx;
    if (mask[idx]) continue;
    blockedEverywhere = false;
    const fill = floodFill(mask, w, h, idx, maxCount);
    if (fill.leaked) continue;
    if (fill.count < minCount) {
      tooSmall = true;
      continue;
    }
    const solid = fillHoles(fill.region, w, h, fill.box);
    const outline = traceOutline(solid, w, h, fill.box);
    if (outline.length < 4) continue;
    let pts = removeShortSteps(outline, STEP_M * opts.pxPerM);
    if (pts.length < 4) continue;
    pts = offsetOrthogonal(pts, r0);
    return { ok: true, pts, closedGap: rc > 0 };
  }
  if (blockedEverywhere) return { ok: false, reason: "parede" };
  return { ok: false, reason: tooSmall ? "pequena" : "aberta" };
}

/* ---------- Limiar ---------- */

export function otsu(lum: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < lum.length; i++) hist[lum[i]]++;
  const total = lum.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      thr = t;
    }
  }
  return thr;
}

export function wallMask(g: GrayGrid): Uint8Array {
  const t = Math.min(230, Math.max(90, otsu(g.lum)));
  const m = new Uint8Array(g.w * g.h);
  for (let i = 0; i < m.length; i++) m[i] = g.lum[i] <= t ? 1 : 0;
  return m;
}

export function drawSegment(m: Uint8Array, w: number, h: number, [a, b]: Segment) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n);
    const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx;
        const Y = y + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h) m[Y * w + X] = 1;
      }
  }
}

/* ---------- Morfologia (elemento quadrado, custo linear) ---------- */

export function dilate(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return m.slice();
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const pre = new Int32Array(Math.max(w, h) + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) pre[x + 1] = pre[x] + m[o + x];
    for (let x = 0; x < w; x++) {
      const a = Math.max(0, x - r);
      const b = Math.min(w, x + r + 1);
      tmp[o + x] = pre[b] - pre[a] > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) pre[y + 1] = pre[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, y - r);
      const b = Math.min(h, y + r + 1);
      out[y * w + x] = pre[b] - pre[a] > 0 ? 1 : 0;
    }
  }
  return out;
}

export function erode(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const inv = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) inv[i] = m[i] ? 0 : 1;
  const d = dilate(inv, w, h, r);
  for (let i = 0; i < d.length; i++) d[i] = d[i] ? 0 : 1;
  return d;
}

/* ---------- Enchimento ---------- */

type Box = { x0: number; y0: number; x1: number; y1: number };

function floodFill(mask: Uint8Array, w: number, h: number, start: number, maxCount: number) {
  const region = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  stack[top++] = start;
  region[start] = 1;
  let count = 0;
  const box: Box = { x0: w, y0: h, x1: -1, y1: -1 };
  while (top) {
    const i = stack[--top];
    count++;
    if (count > maxCount) return { leaked: true, region, count, box };
    const x = i % w;
    const y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return { leaked: true, region, count, box };
    if (x < box.x0) box.x0 = x;
    if (x > box.x1) box.x1 = x;
    if (y < box.y0) box.y0 = y;
    if (y > box.y1) box.y1 = y;
    const nb = [i - 1, i + 1, i - w, i + w];
    for (const j of nb) {
      if (!region[j] && !mask[j]) {
        region[j] = 1;
        stack[top++] = j;
      }
    }
  }
  return { leaked: false, region, count, box };
}

/** Tapa os buracos dentro da região (texto, móveis soltos). */
function fillHoles(region: Uint8Array, w: number, h: number, b: Box): Uint8Array {
  const x0 = Math.max(0, b.x0 - 1);
  const y0 = Math.max(0, b.y0 - 1);
  const x1 = Math.min(w - 1, b.x1 + 1);
  const y1 = Math.min(h - 1, b.y1 + 1);
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const i = y * w + x;
    if (!outside[i] && !region[i]) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  for (let x = x0; x <= x1; x++) {
    push(x, y0);
    push(x, y1);
  }
  for (let y = y0; y <= y1; y++) {
    push(x0, y);
    push(x1, y);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > x0) push(x - 1, y);
    if (x < x1) push(x + 1, y);
    if (y > y0) push(x, y - 1);
    if (y < y1) push(x, y + 1);
  }
  const solid = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) solid[y * w + x] = outside[y * w + x] ? 0 : 1;
  return solid;
}

/* ---------- Contorno ---------- */

/** Segue o contorno exterior pelas arestas dos píxeis (cantos na grelha). Região à direita do sentido de marcha. */
export function traceOutline(m: Uint8Array, w: number, h: number, b?: Box): GridPt[] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  let sx = -1;
  let sy = -1;
  const ys = b ? Math.max(0, b.y0 - 1) : 0;
  const ye = b ? Math.min(h - 1, b.y1 + 1) : h - 1;
  outer: for (let y = ys; y <= ye; y++)
    for (let x = 0; x < w; x++)
      if (m[y * w + x]) {
        sx = x;
        sy = y;
        break outer;
      }
  if (sx < 0) return [];

  // direcções: 0 este, 1 sul, 2 oeste, 3 norte (y para baixo)
  const DX = [1, 0, -1, 0];
  const DY = [0, 1, 0, -1];
  const rightPx = (cx: number, cy: number, d: number): [number, number] =>
    d === 0 ? [cx, cy] : d === 1 ? [cx - 1, cy] : d === 2 ? [cx - 1, cy - 1] : [cx, cy - 1];
  const leftPx = (cx: number, cy: number, d: number): [number, number] =>
    d === 0 ? [cx, cy - 1] : d === 1 ? [cx, cy] : d === 2 ? [cx - 1, cy] : [cx - 1, cy - 1];
  const isEdge = (cx: number, cy: number, d: number) => {
    const [rx, ry] = rightPx(cx, cy, d);
    const [lx, ly] = leftPx(cx, cy, d);
    return inside(rx, ry) && !inside(lx, ly);
  };

  const out: GridPt[] = [];
  let cx = sx;
  let cy = sy;
  let d = 0;
  const limit = 4 * (w + 1) * (h + 1);
  for (let steps = 0; steps < limit; steps++) {
    cx += DX[d];
    cy += DY[d];
    // à direita primeiro: mantém o contorno colado à região (vizinhança de 4)
    let nd = -1;
    for (const t of [1, 0, 3, 2]) {
      const c = (d + t) % 4;
      if (isEdge(cx, cy, c)) {
        nd = c;
        break;
      }
    }
    if (nd < 0) return [];
    if (nd !== d) out.push([cx, cy]);
    d = nd;
    if (cx === sx && cy === sy && d === 0) break;
  }
  // o ponto de partida é um canto (vem de norte e segue para este)
  if (!out.length || out[out.length - 1][0] !== sx || out[out.length - 1][1] !== sy) out.push([sx, sy]);
  return dedupe(out);
}

function dedupe(p: GridPt[]): GridPt[] {
  const out: GridPt[] = [];
  for (const q of p) {
    const last = out[out.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  while (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
}

/** Tira pontos repetidos e pontos a meio de segmentos rectos. */
export function cleanOrthogonal(pts: GridPt[]): GridPt[] {
  let p = dedupe(pts);
  let changed = true;
  while (changed && p.length > 4) {
    changed = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i - 1 + p.length) % p.length];
      const b = p[i];
      const c = p[(i + 1) % p.length];
      const same = (a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]) || (b[0] === c[0] && b[1] === c[1]);
      if (same) {
        p = p.filter((_, k) => k !== i);
        changed = true;
        break;
      }
    }
  }
  return p;
}

/**
 * Tira os degraus curtos de um polígono ortogonal. Cada aresta curta desaparece:
 * as duas arestas vizinhas (paralelas entre si) passam a ficar na linha da mais comprida.
 */
export function removeShortSteps(pts: GridPt[], tol: number): GridPt[] {
  let p = cleanOrthogonal(pts.map((q) => [q[0], q[1]] as GridPt));
  for (let guard = 0; guard < 10000 && p.length > 4; guard++) {
    const n = p.length;
    let k = -1;
    let best = tol;
    for (let i = 0; i < n; i++) {
      const a = p[i];
      const b = p[(i + 1) % n];
      const len = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
      if (len < best) {
        best = len;
        k = i;
      }
    }
    if (k < 0) break;
    const iPrev = (k - 1 + n) % n;
    const iA = k;
    const iB = (k + 1) % n;
    const iNext = (k + 2) % n;
    const prev = p[iPrev];
    const a = p[iA];
    const b = p[iB];
    const next = p[iNext];
    const vertical = a[0] === b[0]; // aresta curta vertical → vizinhas horizontais
    const lenPrev = Math.abs(prev[0] - a[0]) + Math.abs(prev[1] - a[1]);
    const lenNext = Math.abs(b[0] - next[0]) + Math.abs(b[1] - next[1]);
    const keepPrev = lenPrev >= lenNext;
    const np = p.map((q) => [q[0], q[1]] as GridPt);
    if (vertical) {
      const y = keepPrev ? a[1] : b[1];
      np[iPrev][1] = y;
      np[iNext][1] = y;
    } else {
      const x = keepPrev ? a[0] : b[0];
      np[iPrev][0] = x;
      np[iNext][0] = x;
    }
    p = cleanOrthogonal(np.filter((_, i) => i !== iA && i !== iB));
  }
  return p;
}

function signedArea(p: GridPt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

/** Afasta um polígono ortogonal r unidades para fora (cada aresta anda r na sua normal). */
export function offsetOrthogonal(p: GridPt[], r: number): GridPt[] {
  if (!r) return p;
  const n = p.length;
  const sgn = signedArea(p) > 0 ? 1 : -1;
  const normals = p.map((a, i) => {
    const b = p[(i + 1) % n];
    const dx = Math.sign(b[0] - a[0]);
    const dy = Math.sign(b[1] - a[1]);
    return [dy * sgn, -dx * sgn] as GridPt;
  });
  return p.map((v, i) => {
    const nPrev = normals[(i - 1 + n) % n];
    const nCur = normals[i];
    return [v[0] + (nPrev[0] + nCur[0]) * r, v[1] + (nPrev[1] + nCur[1]) * r] as GridPt;
  });
}
