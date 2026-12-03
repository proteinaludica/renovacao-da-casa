import Link from "next/link";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Logótipo da Proteína Lúdica (a folha que se desfaz em píxeis), igual ao do cabeçalho do site. */
export function LogoMark({ size = 40, shadow = false, className = "" }: { size?: number; shadow?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${BASE}/logo-marca.png`}
      alt=""
      width={size}
      height={size}
      className={className}
      style={{ borderRadius: "22%", flex: "none", ...(shadow ? { filter: "drop-shadow(0 12px 22px rgba(0,0,0,.35))" } : {}) }}
    />
  );
}

/** Logo + nome + frase + assinatura, tudo alinhado ao lado do ícone. */
export function Lockup({ size = 84 }: { size?: number }) {
  return (
    <div className="flex items-center gap-4">
      <LogoMark size={size} shadow className="flex-none" />
      <div className="flex min-w-0 flex-col gap-1.5 leading-none">
        <span className="text-[26px] font-extrabold tracking-[-0.03em] sm:text-[40px]" style={{ color: "var(--ink)" }}>
          Renovação da casa
        </span>
        <span className="text-[15px] text-mut sm:text-[16px]">Carregue a planta da casa, indique uma medida real e veja as áreas de cada divisão.</span>
        <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.32em] text-mut/80">Proteína Lúdica</span>
      </div>
    </div>
  );
}

/** Botão do logo nas barras de cima (editor e 3D): volta ao início. */
export function BrandLink() {
  return (
    <Link href="/" aria-label="Renovação da casa, início" className="flex-none rounded-[11px] transition active:scale-95">
      <LogoMark size={40} />
    </Link>
  );
}
