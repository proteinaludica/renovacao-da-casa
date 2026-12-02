import { describe, expect, it } from "vitest";
import { detectAllRooms } from "./detectAllRooms";
import type { GrayGrid, GridPt } from "./detectRoom";

function grid(w: number, h: number): GrayGrid {
  return { w, h, lum: new Uint8Array(w * h).fill(255) };
}
function rect(g: GrayGrid, x0: number, y0: number, x1: number, y1: number, v = 0) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g.lum[y * g.w + x] = v;
}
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
const byX = (a: { pts: GridPt[] }, b: { pts: GridPt[] }) => Math.min(...a.pts.map((p) => p[0])) - Math.min(...b.pts.map((p) => p[0]));

const PX = 50; // 50 px por metro

/** Casa de 12 × 8 m, paredes de 16 cm, três divisões lado a lado (4 m cada). */
function casa() {
  const g = grid(700, 500);
  const t = 8;
  wallBox(g, 50, 50, 650, 450, t);
  rect(g, 246, 50, 254, 450); // parede interior em x = 250
  rect(g, 446, 50, 454, 450); // parede interior em x = 450
  return g;
}

describe("detectAllRooms", () => {
  it("encontra as três divisões de uma casa simples e ignora o exterior", () => {
    const rooms = detectAllRooms(casa(), { pxPerM: PX }).sort(byX);
    expect(rooms).toHaveLength(3);
    for (const r of rooms) {
      // cada divisão tem cerca de 3,84 × 7,84 m pela face interior
      expect(area(r.pts) / (PX * PX)).toBeGreaterThan(27);
      expect(area(r.pts) / (PX * PX)).toBeLessThan(32);
    }
  });

  it("fecha uma porta de 80 cm entre duas divisões", () => {
    const g = casa();
    rect(g, 246, 200, 254, 240, 255); // porta de 40 px = 80 cm na primeira parede interior
    const rooms = detectAllRooms(g, { pxPerM: PX });
    expect(rooms).toHaveLength(3);
  });

  it("ignora móveis e uma linha de cota fina que atravessa uma divisão", () => {
    const g = casa();
    rect(g, 100, 300, 101, 400); // móvel desenhado a traço fino
    rect(g, 100, 300, 200, 301);
    rect(g, 258, 250, 442, 251); // linha de cota de 1 px que corta a divisão do meio
    const rooms = detectAllRooms(g, { pxPerM: PX }).sort(byX);
    expect(rooms).toHaveLength(3);
    expect(area(rooms[1].pts) / (PX * PX)).toBeGreaterThan(27);
  });

  it("aceita paredes desenhadas só com duas linhas finas", () => {
    const g = grid(700, 500);
    // contorno exterior e duas paredes interiores, cada uma feita de duas linhas de 2 px a 8 px de distância
    const dbl = (x0: number, y0: number, x1: number, y1: number) => {
      wallBox(g, x0, y0, x1, y1, 2);
      wallBox(g, x0 + 8, y0 + 8, x1 - 8, y1 - 8, 2);
    };
    dbl(50, 50, 650, 450);
    for (const x of [246, 446]) {
      rect(g, x, 58, x + 2, 442);
      rect(g, x + 8, 58, x + 10, 442);
    }
    const rooms = detectAllRooms(g, { pxPerM: PX });
    expect(rooms).toHaveLength(3);
  });

  it("conta divisões já desenhadas como parede", () => {
    const g = grid(700, 500);
    wallBox(g, 50, 50, 650, 450, 8); // uma única sala grande
    const barriers: [GridPt, GridPt][] = [
      [
        [350, 58],
        [350, 442],
      ],
    ];
    const rooms = detectAllRooms(g, { pxPerM: PX, barriers });
    expect(rooms).toHaveLength(2);
  });

  it("ignora zonas fechadas fora da casa (canteiro, estacionamento)", () => {
    const g = grid(1000, 500);
    wallBox(g, 50, 50, 650, 450, 8); // casa de 12 × 8 m
    rect(g, 346, 50, 354, 450); // duas divisões
    wallBox(g, 750, 150, 950, 350, 8); // canteiro murado de 4 × 4 m, fora da casa
    const rooms = detectAllRooms(g, { pxPerM: PX });
    expect(rooms).toHaveLength(2);
    for (const r of rooms) expect(Math.max(...r.pts.map((p) => p[0]))).toBeLessThan(700);
  });

  it("não devolve nada numa folha em branco", () => {
    expect(detectAllRooms(grid(300, 200), { pxPerM: PX })).toHaveLength(0);
  });
});
