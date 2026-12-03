"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { signedUrls, thumbPathFor } from "@/lib/storage";
import type { Plan, Project } from "@/lib/types";

type Row = Project & { pisos: number; variantes: number; thumb?: string };

/** «Alterada hoje», «Alterada ontem», «Alterada há 3 dias», ou a data. */
function alterada(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dias = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (dias <= 0) return "Alterada hoje";
  if (dias === 1) return "Alterada ontem";
  if (dias < 7) return `Alterada há ${dias} dias`;
  if (dias < 30) return `Alterada há ${Math.floor(dias / 7)} ${dias < 14 ? "semana" : "semanas"}`;
  return `Alterada a ${d.toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })}`;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Folha clara com grelha de pontos, igual à do editor da planta. */
const FOLHA = "canvas-card relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden";
const FOLHA_ESTILO = { border: 0, borderBottom: "1px solid var(--rule)", borderRadius: 0 } as const;

const PASSOS = [
  "Carregue a planta em imagem ou PDF.",
  "Indique uma medida real, como o comprimento de uma parede.",
  "Desenhe as divisões e veja as áreas.",
];

export function ProjectsList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const sb = supabase();
        const { data: projects, error } = await sb.from("projects").select("*").order("updated_at", { ascending: false });
        if (error) throw error;
        const ids = (projects ?? []).map((p) => p.id);
        let plans: Pick<Plan, "id" | "project_id" | "image_path" | "position">[] = [];
        let vars: { plan_id: string }[] = [];
        if (ids.length) {
          const r = await sb.from("plans").select("id,project_id,image_path,position").in("project_id", ids).order("position");
          if (r.error) throw r.error;
          plans = r.data ?? [];
          if (plans.length) {
            const v = await sb.from("variants").select("plan_id").in("plan_id", plans.map((p) => p.id));
            if (!v.error) vars = v.data ?? [];
          }
        }
        const projectOf: Record<string, string> = {};
        const firstImage: Record<string, string> = {};
        const count: Record<string, number> = {};
        const nVar: Record<string, number> = {};
        for (const pl of plans) {
          projectOf[pl.id] = pl.project_id;
          count[pl.project_id] = (count[pl.project_id] ?? 0) + 1;
          if (pl.image_path && !firstImage[pl.project_id]) firstImage[pl.project_id] = thumbPathFor(pl.image_path);
        }
        for (const v of vars) {
          const p = projectOf[v.plan_id];
          if (p) nVar[p] = (nVar[p] ?? 0) + 1;
        }
        const urls = await signedUrls(Object.values(firstImage)).catch(() => ({}) as Record<string, string>);
        setRows(
          (projects ?? []).map((p) => ({
            ...(p as Project),
            pisos: count[p.id] ?? 0,
            variantes: nVar[p.id] ?? 0,
            thumb: firstImage[p.id] ? urls[firstImage[p.id]] : undefined,
          })),
        );
      } catch (e) {
        console.error("Erro ao carregar as obras:", e);
        setErro("Não foi possível carregar as obras. Tente de novo dentro de momentos.");
      }
    })();
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 pb-12 pt-6 text-[16px] sm:px-6 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-[30px] font-bold leading-tight">As suas obras</h1>
          {rows && rows.length > 0 && <p className="mt-1 text-mut">{plural(rows.length, "obra", "obras")}</p>}
        </div>
        {/* com a lista vazia, o botão está no cartão «Comece pela planta da casa» */}
        {!(rows && rows.length === 0) && (
          <Link href="/projetos/novo" className="btn btn-pri px-6 text-[17px]" style={{ minHeight: 48 }}>
            Nova obra
          </Link>
        )}
      </div>

      <p className="rounded-[12px] border-l-[3px] border-yel-s bg-yel/60 px-4 py-3 text-[15px] leading-snug">
        Versão de ensaio. Qualquer visitante vê, altera e apaga as obras desta lista. Não guarde dados pessoais.
      </p>

      {erro && (
        <p role="alert" className="rounded-[12px] bg-yel px-4 py-3">
          {erro}
        </p>
      )}

      {!rows && !erro && (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-[300px] animate-pulse rounded-[20px] bg-paper/60" />
          ))}
        </ul>
      )}

      {rows && rows.length === 0 && (
        <section className="rounded-[20px] border border-rule bg-paper p-6 sm:p-8" aria-labelledby="comecar">
          <h2 id="comecar" className="text-[24px] font-bold leading-tight">
            Comece pela planta da casa
          </h2>
          <ol className="mt-5 grid gap-4">
            {PASSOS.map((p, i) => (
              <li key={p} className="flex items-start gap-3">
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-blue/15 font-semibold text-blue">{i + 1}</span>
                <span className="pt-1">{p}</span>
              </li>
            ))}
          </ol>
          <Link href="/projetos/novo" className="btn btn-pri mt-6 px-6 text-[17px]" style={{ minHeight: 48 }}>
            Nova obra
          </Link>
        </section>
      )}

      {rows && rows.length > 0 && (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((p) => (
            <li key={p.id} className="min-w-0">
              <Link
                href={`/projetos/${p.id}`}
                className="flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-rule bg-paper transition-colors hover:border-blue/60"
              >
                <div className={FOLHA} style={FOLHA_ESTILO}>
                  {p.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumb} alt={`Planta de ${p.name}`} className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] object-contain mix-blend-multiply" />
                  ) : (
                    <span className="text-[15px] font-semibold" style={{ color: "var(--bg)", opacity: 0.6 }}>
                      Sem planta
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <p className="line-clamp-2 text-[19px] font-bold leading-snug">{p.name}</p>
                  {p.address && <p className="truncate text-[15px] text-mut">{p.address}</p>}
                  <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-2 text-[15px] text-mut">
                    <span>
                      {plural(p.pisos, "piso", "pisos")} e {plural(p.variantes, "versão", "versões")}
                    </span>
                    {alterada(p.updated_at) && <span>{alterada(p.updated_at)}</span>}
                  </div>
                </div>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/projetos/novo"
              className="flex h-full min-h-[140px] flex-col items-center sm:min-h-[240px] justify-center gap-3 rounded-[20px] border-2 border-dashed border-blue/30 p-6 text-center transition-colors hover:border-blue/60"
            >
              <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-blue/15 text-[28px] leading-none text-blue">
                +
              </span>
              <span className="font-semibold">Nova obra</span>
            </Link>
          </li>
        </ul>
      )}
    </main>
  );
}
