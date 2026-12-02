import { describe, expect, it } from "vitest";
import { detectRoom, offsetOrthogonal, removeShortSteps, traceOutline, type GrayGrid, type GridPt } from "./detectRoom";

/** Planta sintética: fundo branco, traços pretos com espessura t. */
function grid(w: number, h: number): GrayGrid {
  return { w, h, lum: new Uint8Array(w * h).fill(255) };
}
function rect(g: GrayGrid, x0: number, y0: number, x1: number, y1: number, v = 0) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g.lum[y * g.w + x] = v;
}
/** Contorno de parede: caixa exterior [x0,x1)×[y0,y1) com espessura t. */
function wallBox(g: GrayGrid, x0: number, y0: number, x1: number, y1: number, t: number) {
  rect(g, x0, y0, x1, y0 + t);
  rect(g, x0, y1 - t, x1, y1);
  rect(g, x0, y0, x0 + t, y1);
  rect(g, x1 - t, y0, x1, y1);
}
function area(p: GridPt[]) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}
function bounds(p: GridPt[]) {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const PX = 50; // 50 px por metro

describe("traceOutline", () => {
  it("segue um rectângulo pelos cantos dos píxeis", () => {
    const w = 10;
    const h = 8;
    const m = new Uint8Array(w * h);
    for (let y = 2; y < 5; y++) for (let x = 3; x < 7; x++) m[y * w + x] = 1;
    const p = traceOutline(m, w, h);
    expect(p).toHaveLength(4);
    expect(bounds(p)).toEqual({ x0: 3, y0: 2, x1: 7, y1: 5 });
    expect(area(p)).toBe(12);
  });

  it("segue um L", () => {
    const w = 10;
    const h = 10;
    const m = new Uint8Array(w * h);
    for (let y = 1; y < 8; y++) for (let x = 1; x < 4; x++) m[y * w + x] = 1;
    for (let y = 5; y < 8; y++) for (let x = 4; x < 9; x++) m[y * w + x] = 1;
    const p = traceOutline(m, w, h);
    expect(p).toHaveLength(6);
    expect(area(p)).toBe(21 + 15);
  });
});

describe("removeShortSteps e offsetOrthogonal", () => {
  it("tira um degrau pequeno e mantém a linha comprida", () => {
    const p: GridPt[] = [
      [0, 0],
      [100, 0],
      [100, 50],
      [102, 50],
      [102, 150],
      [0, 150],
    ];
    const q = removeShortSteps(p, 5);
    expect(q).toHaveLength(4);
    expect(bounds(q).x1).toBe(102);
  });

  it("afasta para fora nos dois sentidos de marcha", () => {
    const cw: GridPt[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    expect(bounds(offsetOrthogonal(cw, 2))).toEqual({ x0: -2, y0: -2, x1: 12, y1: 12 });
    expect(bounds(offsetOrthogonal([...cw].reverse(), 2))).toEqual({ x0: -2, y0: -2, x1: 12, y1: 12 });
  });
});

describe("detectRoom", () => {
  it("encontra uma divisão fechada pela face interior das paredes", () => {
    const g = grid(400, 300);
    wallBox(g, 50, 50, 300, 250, 8); // interior 58..292 × 58..242 → 4,68 × 3,68 m
    rect(g, 150, 140, 170, 150); // texto no meio
    const r = detectRoom(g, { x: 100, y: 100 }, { pxPerM: PX });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pts).toHaveLength(4);
    const b = bounds(r.pts);
    expect(Math.abs(b.x0 - 58)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.x1 - 292)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.y0 - 58)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.y1 - 242)).toBeLessThanOrEqual(1);
    expect(r.closedGap).toBe(false);
  });

  it("fecha sozinha uma porta aberta de 80 cm", () => {
    const g = grid(500, 300);
    wallBox(g, 50, 50, 300, 250, 8);
    rect(g, 292, 120, 300, 160, 255); // abertura de 40 px = 0,80 m na parede direita
    const r = detectRoom(g, { x: 100, y: 100 }, { pxPerM: PX });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.closedGap).toBe(true);
    const b = bounds(r.pts);
    expect(b.x1).toBeLessThanOrEqual(300);
  });

  it("avisa quando a divisão não fecha", () => {
    const g = grid(500, 300);
    wallBox(g, 50, 50, 300, 250, 8);
    rect(g, 292, 70, 300, 230, 255); // abertura de 3,2 m
    expect(detectRoom(g, { x: 100, y: 100 }, { pxPerM: PX })).toEqual({ ok: false, reason: "aberta" });
  });

  it("usa os traços extra (porta marcada) como parede", () => {
    const g = grid(500, 300);
    wallBox(g, 50, 50, 300, 250, 8);
    rect(g, 292, 70, 300, 230, 255);
    const r = detectRoom(g, { x: 100, y: 100 }, {
      pxPerM: PX,
      barriers: [
        [
          [296, 65],
          [296, 235],
        ],
      ],
    });
    expect(r.ok).toBe(true);
  });

  it("detecta uma divisão em L", () => {
    const g = grid(500, 400);
    wallBox(g, 50, 50, 400, 350, 8);
    rect(g, 200, 50, 400, 208); // canto cheio: a divisão fica em L
    const r = detectRoom(g, { x: 100, y: 300 }, { pxPerM: PX });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pts).toHaveLength(6);
  });

  it("diz quando o toque cai numa parede", () => {
    const g = grid(400, 300);
    rect(g, 0, 0, 400, 300);
    expect(detectRoom(g, { x: 100, y: 100 }, { pxPerM: PX })).toEqual({ ok: false, reason: "parede" });
  });
});
