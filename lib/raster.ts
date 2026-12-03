/** Regras de resolução das plantas importadas (funções puras, testadas). */

/** Abaixo disto, no lado maior, a planta é considerada de baixa resolução. */
export const LOW_RES_LONG_SIDE = 2000;
/** Os PDFs são rasterizados com pelo menos isto no lado maior. */
export const PDF_MIN_LONG_SIDE = 3000;
/** Limite superior para não rebentar a memória do telemóvel (cerca de 48 MP). */
export const MAX_LONG_SIDE = 8000;
/** Lado maior da miniatura. */
export const THUMB_LONG_SIDE = 480;

export function longSide(w: number, h: number): number {
  return Math.max(w, h);
}

export function isLowRes(w: number, h: number): boolean {
  return longSide(w, h) < LOW_RES_LONG_SIDE;
}

/**
 * Escala a aplicar a uma página de PDF (medida em pontos, escala 1) para que o lado maior
 * fique com `target` píxeis, sem passar de MAX_LONG_SIDE.
 */
export function pdfRenderScale(pageW: number, pageH: number, target = PDF_MIN_LONG_SIDE): number {
  const long = longSide(pageW, pageH);
  if (!(long > 0)) throw new Error("Página sem dimensões");
  const wanted = Math.min(Math.max(target, PDF_MIN_LONG_SIDE), MAX_LONG_SIDE);
  return wanted / long;
}

/** Dimensões de uma versão reduzida, mantendo a proporção; nunca aumenta. */
export function fitWithin(w: number, h: number, maxLong: number): { w: number; h: number } {
  const long = longSide(w, h);
  if (long <= maxLong) return { w, h };
  const k = maxLong / long;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export type FileKind = "png" | "jpg" | "pdf";

export function fileKind(name: string, mime: string): FileKind | null {
  const n = name.toLowerCase();
  if (mime === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (mime === "image/png" || n.endsWith(".png")) return "png";
  if (mime === "image/jpeg" || n.endsWith(".jpg") || n.endsWith(".jpeg")) return "jpg";
  return null;
}

/** Formata metros, área ou dinheiro em português de Portugal. */
export function fmtNumber(v: number, decimals = 2): string {
  return new Intl.NumberFormat("pt-PT", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v);
}

export function fmtEur(v: number): string {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);
}

/** Lê um número escrito à portuguesa ("700 000", "4,96", "700.000,50"). Devolve null se vazio ou inválido. */
export function parsePtNumber(s: string): number | null {
  const t = s.trim().replace(/\s|€/g, "");
  if (!t) return null;
  let norm = t;
  if (t.includes(",")) norm = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) norm = t.replace(/\./g, "");
  const v = Number(norm);
  return Number.isFinite(v) ? v : null;
}

export type Caixa = { x: number; y: number; w: number; h: number };

/**
 * Rectângulo onde está o desenho, para a miniatura não mostrar a folha toda.
 * `cinza` tem um valor de 0 (preto) a 255 (branco) por píxel, linha a linha.
 * Conta como tinta o píxel mais escuro que `limiar`. As linhas e colunas com tinta
 * em mais de `moldura` da folha são tratadas como moldura e ignoradas, salvo se ficarem
 * a menos de `encosto` do desenho (aí são paredes exteriores). Em cada lado,
 * deixa de fora a fracção `corte` da tinta (marcas soltas) e junta uma margem
 * `margem` do lado maior. Se o desenho já ocupa quase tudo, devolve a imagem inteira.
 */
export function caixaDoDesenho(
  cinza: ArrayLike<number>,
  w: number,
  h: number,
  {
    limiar = 200,
    moldura = 0.7,
    corte = 0.02,
    margem = 0.04,
    encosto = 0.06,
  }: { limiar?: number; moldura?: number; corte?: number; margem?: number; encosto?: number } = {},
): Caixa {
  const inteira = { x: 0, y: 0, w, h };
  const tinta = (x: number, y: number) => cinza[y * w + x] < limiar;
  // 1. linhas e colunas de moldura
  const colMoldura = new Array<boolean>(w).fill(false);
  const linMoldura = new Array<boolean>(h).fill(false);
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < h; y++) if (tinta(x, y)) n++;
    colMoldura[x] = n > moldura * h;
  }
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (tinta(x, y)) n++;
    linMoldura[y] = n > moldura * w;
  }
  // 2. tinta do desenho, sem a moldura
  const colunas = new Array<number>(w).fill(0);
  const linhas = new Array<number>(h).fill(0);
  let total = 0;
  for (let y = 0; y < h; y++) {
    if (linMoldura[y]) continue;
    for (let x = 0; x < w; x++) {
      if (colMoldura[x] || !tinta(x, y)) continue;
      colunas[x]++;
      linhas[y]++;
      total++;
    }
  }
  if (total === 0) return inteira;
  const limites = (massa: number[]): [number, number] => {
    const alvo = total * corte;
    let soma = 0;
    let ini = 0;
    while (ini < massa.length - 1 && soma + massa[ini] <= alvo) soma += massa[ini++];
    soma = 0;
    let fim = massa.length - 1;
    while (fim > ini && soma + massa[fim] <= alvo) soma += massa[fim--];
    return [ini, fim];
  };
  let [x0, x1] = limites(colunas);
  let [y0, y1] = limites(linhas);
  // linhas longas encostadas ao desenho são paredes, não moldura: entram no corte
  const perto = encosto * Math.max(w, h);
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (let x = 0; x < w; x++) {
      if (!colMoldura[x]) continue;
      if (x < x0 && x0 - x <= perto) (x0 = x), (mudou = true);
      if (x > x1 && x - x1 <= perto) (x1 = x), (mudou = true);
    }
    for (let y = 0; y < h; y++) {
      if (!linMoldura[y]) continue;
      if (y < y0 && y0 - y <= perto) (y0 = y), (mudou = true);
      if (y > y1 && y - y1 <= perto) (y1 = y), (mudou = true);
    }
  }
  const m = Math.round(margem * Math.max(w, h));
  const ex = Math.max(0, x0 - m);
  const ey = Math.max(0, y0 - m);
  const caixa = { x: ex, y: ey, w: Math.min(w, x1 + 1 + m) - ex, h: Math.min(h, y1 + 1 + m) - ey };
  // corte que pouco ganha: mais vale a folha inteira
  if (caixa.w * caixa.h > 0.85 * w * h) return inteira;
  return caixa;
}
