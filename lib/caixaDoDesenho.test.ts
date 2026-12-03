import { describe, expect, it } from "vitest";
import { caixaDoDesenho } from "./raster";

/** Folha branca com desenhos a preto, para os testes. */
function folha(w: number, h: number) {
  const px = new Array<number>(w * h).fill(255);
  const rect = (x: number, y: number, rw: number, rh: number) => {
    for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) px[j * w + i] = 0;
  };
  /** Contorno de um rectângulo, com espessura `e`. */
  const contorno = (x: number, y: number, rw: number, rh: number, e: number) => {
    rect(x, y, rw, e);
    rect(x, y + rh - e, rw, e);
    rect(x, y, e, rh);
    rect(x + rw - e, y, e, rh);
  };
  return { px, rect, contorno };
}

describe("caixaDoDesenho", () => {
  it("folha em branco: devolve a imagem inteira", () => {
    const { px } = folha(100, 80);
    expect(caixaDoDesenho(px, 100, 80)).toEqual({ x: 0, y: 0, w: 100, h: 80 });
  });

  it("casa ao centro de uma folha com moldura fina: corta à volta da casa", () => {
    const W = 400;
    const H = 300;
    const { px, contorno, rect } = folha(W, H);
    contorno(5, 5, W - 10, H - 10, 1); // moldura da folha
    contorno(150, 100, 100, 100, 4); // paredes exteriores
    rect(150, 148, 100, 4); // parede interior
    rect(198, 100, 4, 100); // parede interior
    const c = caixaDoDesenho(px, W, H);
    expect(c.x).toBeGreaterThanOrEqual(150 - 20);
    expect(c.x).toBeLessThanOrEqual(150);
    expect(c.x + c.w).toBeGreaterThanOrEqual(250);
    expect(c.x + c.w).toBeLessThanOrEqual(250 + 20);
    expect(c.y).toBeLessThanOrEqual(100);
    expect(c.y + c.h).toBeGreaterThanOrEqual(200);
    expect(c.w * c.h).toBeLessThan(0.3 * W * H);
  });

  it("desenho que já enche a folha: devolve a imagem inteira", () => {
    const { px, contorno, rect } = folha(200, 160);
    contorno(4, 4, 192, 152, 4);
    rect(98, 4, 4, 152);
    expect(caixaDoDesenho(px, 200, 160)).toEqual({ x: 0, y: 0, w: 200, h: 160 });
  });

  it("legenda no canto: a casa fica sempre inteira dentro do corte", () => {
    const W = 400;
    const H = 300;
    const { px, contorno, rect } = folha(W, H);
    contorno(5, 5, W - 10, H - 10, 1);
    contorno(120, 60, 120, 140, 4);
    rect(320, 250, 60, 30); // legenda cheia de texto
    const c = caixaDoDesenho(px, W, H);
    expect(c.x).toBeLessThanOrEqual(120);
    expect(c.y).toBeLessThanOrEqual(60);
    expect(c.x + c.w).toBeGreaterThanOrEqual(240);
    expect(c.y + c.h).toBeGreaterThanOrEqual(200);
  });

  it("casa grande com paredes longas: as paredes exteriores ficam dentro do corte", () => {
    const W = 400;
    const H = 300;
    const { px, contorno, rect } = folha(W, H);
    contorno(5, 5, W - 10, H - 10, 1); // moldura da folha
    contorno(60, 30, 230, 240, 4); // paredes exteriores: mais de 70 % da altura
    rect(60, 140, 230, 3);
    rect(170, 30, 3, 120);
    for (let k = 0; k < 6; k++) rect(80 + k * 30, 60, 12, 8); // móveis e texto
    const c = caixaDoDesenho(px, W, H);
    expect(c.x).toBeLessThanOrEqual(60);
    expect(c.y).toBeLessThanOrEqual(30);
    expect(c.x + c.w).toBeGreaterThanOrEqual(290);
    expect(c.y + c.h).toBeGreaterThanOrEqual(270);
  });
});
