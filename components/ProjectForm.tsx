"use client";

import { useState } from "react";
import type { Project } from "@/lib/types";

export type ProjectInput = Pick<Project, "name" | "address" | "listing_url" | "price_eur" | "notes">;

export function ProjectForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<ProjectInput>;
  submitLabel: string;
  onSubmit: (v: ProjectInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        address: address.trim() || null,
        // o anúncio e o preço vinham do HomeArch: já não se pedem, mas os valores guardados ficam como estão
        listing_url: initial?.listing_url ?? null,
        price_eur: initial?.price_eur ?? null,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setErro(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <div>
        <label className="label" htmlFor="pname">
          Nome da obra *
        </label>
        <input
          id="pname"
          className="field"
          required
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Casa do Dr. Silva"
        />
      </div>
      <div>
        <label className="label" htmlFor="paddr">
          Morada
        </label>
        <input id="paddr" className="field" value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="pnotes">
          Notas
        </label>
        <textarea id="pnotes" className="field min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {erro && <p className="rounded-md bg-yel px-3 py-2 text-[14px]">{erro}</p>}
      <div className="flex gap-2">
        <button className="btn btn-pri" disabled={busy || !name.trim()}>
          {busy ? "A guardar…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
