"use client";

import { caixaDoDesenho, fitWithin, pdfRenderScale, THUMB_LONG_SIDE, type Caixa } from "./raster";
import type { PDFDocumentProxy } from "pdfjs-dist";

export type Raster = { blob: Blob; w: number; h: number };

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((m) => {
      m.GlobalWorkerOptions.workerSrc = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/pdf.worker.min.mjs`;
      return m;
    });
  }
  return pdfjsPromise;
}

export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  const lib = await pdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  return lib.getDocument({ data }).promise;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a imagem."))), type, quality);
  });
}

/** Desenha uma página do PDF. `longSide` = píxeis no lado maior (para pré-visualizações). */
export async function renderPdfPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  opts: { longSide?: number; preview?: boolean } = {},
): Promise<Raster> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = opts.preview
    ? (opts.longSide ?? 240) / Math.max(base.width, base.height)
    : pdfRenderScale(base.width, base.height, opts.longSide);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("O browser não deixou desenhar a página.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  const blob = await canvasToBlob(canvas, opts.preview ? "image/jpeg" : "image/png", opts.preview ? 0.8 : undefined);
  const out = { blob, w: canvas.width, h: canvas.height };
  canvas.width = canvas.height = 0;
  page.cleanup();
  return out;
}

export async function imageSize(file: Blob): Promise<{ w: number; h: number }> {
  const bmp = await createImageBitmap(file);
  const size = { w: bmp.width, h: bmp.height };
  bmp.close();
  return size;
}

/** Lado maior da amostra usada para encontrar o desenho dentro da folha. */
const AMOSTRA_LONG_SIDE = 1000;

/** Rectângulo do desenho, em píxeis da imagem original (ver caixaDoDesenho). */
function caixaNaImagem(bmp: ImageBitmap): Caixa {
  const a = fitWithin(bmp.width, bmp.height, AMOSTRA_LONG_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = a.w;
  canvas.height = a.h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0, w: bmp.width, h: bmp.height };
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, a.w, a.h);
  ctx.drawImage(bmp, 0, 0, a.w, a.h);
  const rgba = ctx.getImageData(0, 0, a.w, a.h).data;
  const cinza = new Uint8ClampedArray(a.w * a.h);
  for (let i = 0; i < cinza.length; i++) {
    cinza[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }
  const c = caixaDoDesenho(cinza, a.w, a.h);
  const kx = bmp.width / a.w;
  const ky = bmp.height / a.h;
  return { x: Math.round(c.x * kx), y: Math.round(c.y * ky), w: Math.round(c.w * kx), h: Math.round(c.h * ky) };
}

/** Miniatura JPEG para a lista de obras, cortada à volta do desenho. */
export async function makeThumb(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const c = caixaNaImagem(bmp);
  const { w, h } = fitWithin(c.w, c.h, THUMB_LONG_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("O browser não deixou criar a miniatura.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, c.x, c.y, c.w, c.h, 0, 0, w, h);
  bmp.close();
  return canvasToBlob(canvas, "image/jpeg", 0.82);
}
