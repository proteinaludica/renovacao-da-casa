"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";

type Estado = { sessao: Session | null; pronto: boolean };
const SessaoCtx = createContext<Estado>({ sessao: null, pronto: false });

/** Sessão actual (null sem sessão). */
export function useSessao(): Session | null {
  return useContext(SessaoCtx).sessao;
}

/** Guarda o conteúdo da app: sem sessão, mostra o ecrã de entrada por email. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { sessao, pronto } = useContext(SessaoCtx);
  if (!pronto) return <main className="flex-1" />;
  return sessao ? <>{children}</> : <EcraEntrada />;
}

/** Lê a sessão uma vez e partilha-a com o cabeçalho e com a guarda. */
export function SessaoProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setPronto(true);
    });
    const { data } = sb.auth.onAuthStateChange((_evento, s) => {
      setSessao(s);
      setPronto(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessaoCtx.Provider value={{ sessao, pronto }}>{children}</SessaoCtx.Provider>;
}

function EcraEntrada() {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"livre" | "a-enviar" | "enviado">("livre");
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEstado("a-enviar");
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const { error } = await supabase().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}${base}/` },
    });
    if (error) {
      setEstado("livre");
      setErro("Não foi possível enviar a ligação. Confirme o email ou tente mais tarde.");
      return;
    }
    setEstado("enviado");
  }

  return (
    <main className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold mb-2">Entrar</h1>
        {estado === "enviado" ? (
          <p>
            Foi enviada uma ligação para <strong>{email}</strong>. Abra o email neste dispositivo e toque na ligação
            para entrar.
          </p>
        ) : (
          <form onSubmit={enviar} className="flex flex-col gap-3">
            <p>Escreva o email. Recebe uma ligação para entrar, sem palavra-passe.</p>
            <p className="text-sm opacity-75">Durante a versão de ensaio, só entram os emails autorizados.</p>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.pt"
              className="border rounded px-3 py-2"
            />
            <button type="submit" className="site-chip" disabled={estado === "a-enviar"}>
              {estado === "a-enviar" ? "A enviar…" : "Enviar ligação"}
            </button>
            {erro && <p className="text-sm text-red-700">{erro}</p>}
          </form>
        )}
      </div>
    </main>
  );
}
