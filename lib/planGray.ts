"use client";

import type { GrayGrid } from "./detectRoom";

/** Lado maior da grelha usada na detecção (chega para ~1 cm por píxel numa casa normal). */
export const GRAY_LONG_SIDE = 1800;

export type PlanGray = { grid: GrayGrid; f: number };

/**
 * Descarrega a imagem da planta e reduz-a a uma grelha de cinzentos.
 * `f` = píxeis da grelha por píxel da imagem original. O fundo transparente conta como branco.
 */
export async function loadPlanGray(url: string, imageWidth?: number | null): Promise<PlanGray> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`A imagem da planta não abriu (${res.status}).`);
  const bmp = await createImageBitmap(await res.blob());
  const srcW = bmp.width;
  const srcH = bmp.height;
  const k = Math.min(1, GRAY_LONG_SIDE / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * k));
  const h = Math.max(1, Math.round(srcH * k));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("O navegador não deixou ler a imagem.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const px = ctx.getImageData(0, 0, w, h).data;
  const lum = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (px[j] * 299 + px[j + 1] * 587 + px[j + 2] * 114) / 1000;
  // a escala da planta está em píxeis da imagem gravada; se a largura gravada diferir, acerta-se aqui
  const f = w / (imageWidth || srcW);
  return { grid: { w, h, lum }, f };
}
