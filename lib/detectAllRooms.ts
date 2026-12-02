import {
  dilate,
  drawSegment,
  erode,
  offsetOrthogonal,
  removeShortSteps,
  traceOutline,
  wallMask,
  type GrayGrid,
  type GridPt,
  type Segment,
} from "./detectRoom";

/*
 * Encontrar todas as divisões da planta de uma vez.
 *
 * 1. Paredes: os traços escuros da planta. Experimenta-se também uma versão só com os traços grossos
 *    (tira móveis, cotas, texto e tracejados). Fica esta, salvo se cobrir muito menos área.
 * 2. Portas: as aberturas até ~90 cm fecham-se (fechamento morfológico de 45 cm).
 * 3. Divisões: cada zona branca fechada, que não toque na margem da imagem, com área entre 1 e 250 m².
 * 4. Contorno com cantos rectos, pela face interior das paredes.
 *
 * Corre no navegador. Algoritmo puro, sem React.
 */

export type DetectAllOptions = {
  /** Píxeis da grelha por metro. */
  pxPerM: number;
  /** Traços extra que contam como parede (divisões já desenhadas, portas e vãos marcados), em píxeis da grelha. */
  barriers?: Segment[];
};

export type FoundRoom = { pts: GridPt[]; areaM2: number };

const NOISE_M = 0.02; // engrossar os traços (fecha falhas mínimas)
const THICK_M = 0.07; // traços mais finos do que isto não contam como parede na versão «só paredes grossas»
const DOOR_M = 0.45; // fecha aberturas até ~90 cm
const MIN_AREA_M2 = 1;
const MAX_AREA_M2 = 250;
const MAX_FRACTION = 0.5;
const STEP_M = 0.12; // degraus do contorno mais curtos do que isto desaparecem
const IN_HOUSE = 0.9; // fracção da divisão que tem de ficar dentro do contorno exterior da casa

export function detectAllRooms(g: GrayGrid, opts: DetectAllOptions): FoundRoom[] {
  const { w, h } = g;
  const px = opts.pxPerM;

  const raw = wallMask(g);
  for (const s of opts.barriers ?? []) drawSegment(raw, w, h, s);

  // versão «só paredes grossas»: abertura morfológica (erodir e dilatar) tira os traços finos
  const rt = Math.max(1, Math.round((THICK_M / 2) * px));
  const thick = dilate(erode(raw, w, h, rt), w, h, rt);
  for (const s of opts.barriers ?? []) drawSegment(thick, w, h, s);

  // contorno exterior da casa, medido nas paredes grossas: o que fica fora (jardim, estacionamento) não conta
  const core = dilate(erode(raw, w, h, rt), w, h, rt);
  const house = houseFootprint(core, w, h, Math.max(1, Math.round(DOOR_M * px)));
  const a = roomsFrom(thick, w, h, px, house);
  const b = roomsFrom(raw, w, h, px, house);
  // Fica a versão das paredes grossas (não corta divisões por cotas nem móveis), a menos que cubra
  // muito menos área do que a outra: é o caso das plantas com paredes feitas só de linhas finas.
  const total = (rs: FoundRoom[]) => rs.reduce((s, r) => s + r.areaM2, 0);
  return total(a) >= 0.6 * total(b) ? a : b;
}

function roomsFrom(walls: Uint8Array, w: number, h: number, px: number, house: Uint8Array): FoundRoom[] {
  const r0 = Math.max(1, Math.round(NOISE_M * px));
  const rc = Math.max(1, Math.round(DOOR_M * px));
  const closed = erode(dilate(dilate(walls, w, h, r0), w, h, rc), w, h, rc);

  const minCount = MIN_AREA_M2 * px * px;
  const maxCount = Math.min(MAX_FRACTION * w * h, MAX_AREA_M2 * px * px);

  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const out: FoundRoom[] = [];
  let top = 0;
  const visit = (j: number) => {
    if (!seen[j] && !closed[j]) {
      seen[j] = 1;
      stack[top++] = j;
    }
  };

  for (let start = 0; start < w * h; start++) {
    if (seen[start] || closed[start]) continue;
    // enchimento de uma zona branca, guardando os píxeis e a caixa
    top = 0;
    stack[top++] = start;
    seen[start] = 1;
    const cells: number[] = [];
    let touchesEdge = false;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    while (top) {
      const i = stack[--top];
      cells.push(i);
      const x = i % w;
      const y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesEdge = true;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (y > 0) visit(i - w);
      if (y < h - 1) visit(i + w);
    }
    if (touchesEdge || cells.length < minCount || cells.length > maxCount) continue;
    let inHouse = 0;
    for (const i of cells) inHouse += house[i];
    if (inHouse < IN_HOUSE * cells.length) continue;

    // zona recortada na sua caixa (com 1 píxel de folga), buracos tapados (texto, móveis soltos)
    const bw = x1 - x0 + 3;
    const bh = y1 - y0 + 3;
    const sub = new Uint8Array(bw * bh);
    for (const i of cells) {
      const x = i % w;
      const y = (i - x) / w;
      sub[(y - y0 + 1) * bw + (x - x0 + 1)] = 1;
    }
    const solid = fillHolesLocal(sub, bw, bh);
    const outline = traceOutline(solid, bw, bh);
    if (outline.length < 4) continue;
    let pts = removeShortSteps(outline, STEP_M * px);
    if (pts.length < 4) continue;
    pts = offsetOrthogonal(pts, r0).map(([x, y]) => [x + x0 - 1, y + y0 - 1] as GridPt);
    out.push({ pts, areaM2: cells.length / (px * px) });
  }
  return out;
}

/** Contorno exterior da casa: o maior bloco de paredes grossas ligadas (portas fechadas), com o interior tapado. */
function houseFootprint(walls: Uint8Array, w: number, h: number, rc: number): Uint8Array {
  const joined = dilate(walls, w, h, rc);
  const lab = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  let best = 0;
  let bestSize = 0;
  let next = 0;
  for (let s = 0; s < w * h; s++) {
    if (!joined[s] || lab[s]) continue;
    next++;
    let top = 0;
    let size = 0;
    stack[top++] = s;
    lab[s] = next;
    while (top) {
      const i = stack[--top];
      size++;
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0 && joined[i - 1] && !lab[i - 1]) (lab[i - 1] = next), (stack[top++] = i - 1);
      if (x < w - 1 && joined[i + 1] && !lab[i + 1]) (lab[i + 1] = next), (stack[top++] = i + 1);
      if (y > 0 && joined[i - w] && !lab[i - w]) (lab[i - w] = next), (stack[top++] = i - w);
      if (y < h - 1 && joined[i + w] && !lab[i + w]) (lab[i + w] = next), (stack[top++] = i + w);
    }
    if (size > bestSize) {
      bestSize = size;
      best = next;
    }
  }
  const block = new Uint8Array(w * h);
  for (let i = 0; i < block.length; i++) block[i] = lab[i] === best ? 1 : 0;
  return fillHolesLocal(block, w, h);
}

/** Tapa os buracos de uma região numa grelha pequena: tudo o que não chega à margem pelo exterior. */
function fillHolesLocal(m: Uint8Array, w: number, h: number): Uint8Array {
  const outside = new Uint8Array(w * h);
  const st: number[] = [];
  const push = (i: number) => {
    if (!outside[i] && !m[i]) {
      outside[i] = 1;
      st.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (st.length) {
    const i = st.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < solid.length; i++) solid[i] = outside[i] ? 0 : 1;
  return solid;
}
