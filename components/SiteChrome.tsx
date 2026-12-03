"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSessao } from "./AuthGate";
import { supabase } from "@/lib/supabase/client";

/* Cabeçalho e rodapé iguais aos de proteinaludica.com (página /renovacao-da-casa).
   Os endereços são absolutos, para funcionarem também em plantas.proteinaludica.com. */

const SITE = "https://proteinaludica.com";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const LINKS = [
  { href: `${SITE}/catalogo`, label: "Assistentes prontos" },
  { href: `${SITE}/#quem-somos`, label: "Quem somos" },
  { href: `${SITE}/#faq`, label: "Perguntas frequentes" },
];
const CTA = { href: "https://criar.proteinaludica.com", label: "Criar o meu assistente" };

/** O editor da planta e a vista 3D ocupam o ecrã inteiro: ficam sem cabeçalho nem rodapé. */
function emEcraInteiro(path: string) {
  return /\/pisos\/[^/]+(\/3d)?\/?$/.test(path);
}

/** Com sessão, mostra «Sair». Sem sessão, leva ao ecrã de entrada da app. */
function ChipEntrar({ className = "" }: { className?: string }) {
  const sessao = useSessao();
  if (sessao) {
    return (
      <button
        type="button"
        className={`site-chip ${className}`}
        onClick={async () => {
          await supabase().auth.signOut();
          window.location.href = `${BASE}/`;
        }}
      >
        Sair
      </button>
    );
  }
  return (
    <a className={`site-chip ${className}`} href={`${BASE}/`}>
      Entrar
    </a>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const [aberto, setAberto] = useState(false);
  if (emEcraInteiro(path)) return null;
  return (
    <header className="site-header">
      <div className="site-contentor site-barra">
        <a className="site-marca" href={SITE}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="site-marca-logo" src={`${BASE}/logo-marca.png`} alt="" width={44} height={44} />
          Proteína <span>Lúdica</span>
        </a>
        <nav className="site-nav-desktop" aria-label="Navegação principal">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href}>{l.label}</a>
              </li>
            ))}
            <li>
              <a className="site-cta" href={CTA.href}>
                {CTA.label}
              </a>
            </li>
            <li>
              <ChipEntrar />
            </li>
          </ul>
        </nav>
        <div className="site-movel-direita">
          <ChipEntrar />
          <button
            className="site-menu-btn"
            type="button"
            aria-expanded={aberto}
            aria-controls="site-menu-movel"
            aria-label="Menu"
            onClick={() => setAberto((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
      <nav id="site-menu-movel" hidden={!aberto} aria-label="Navegação principal">
        {LINKS.map((l) => (
          <a key={l.href} href={l.href}>
            {l.label}
          </a>
        ))}
        <a className="site-cta" href={CTA.href}>
          {CTA.label}
        </a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const path = usePathname();
  if (emEcraInteiro(path)) return null;
  return (
    <footer className="site-footer">
      <div className="site-contentor">
        <p className="site-aviso">Não substituem aconselhamento profissional de nenhuma área.</p>
        <p className="site-legal">
          © 2026 Proteína Lúdica, Lda. · NIF 514411520 · Região Autónoma da Madeira, Portugal ·{" "}
          <a href={`${SITE}/renovacao-da-casa/privacidade`}>Política de privacidade</a> · <a href={`${SITE}/termos`}>Termos</a>
        </p>
      </div>
    </footer>
  );
}
