# CLAUDE.md — proteinaludica/renovacao-da-casa

App «Renovação da casa» (Next.js, na raiz). Pertence à Proteína Lúdica. A versão do Carlo é separada.

## Infra (não inventar nem assumir)
- Vercel: projecto homearch-plantas, ramo de produção main, Root Directory na raiz, funções em dub1.
- Endereço público: proteinaludica.com/renovacao-da-casa/app (o site principal reencaminha para plantas.proteinaludica.com/renovacao-da-casa/app). DNS no Squarespace (CNAME «plantas»).
- Supabase: projecto «plantas-homearch», eu-west-1. Não escrever a referência nem chaves no repositório (este repositório é público).
- Variáveis na Vercel: NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Nunca escrever valores.
- Não tocar na base de dados do Carlo nem na do «criar».

## Segurança
- A app tem contas (Supabase Auth): entrada por ligação enviada por email, sem palavra-passe. Sem sessão, a app mostra só o ecrã «Entrar».
- Versão de ensaio: só os emails da tabela allowed_emails podem criar conta. Os emails acrescentam-se no Supabase, nunca neste repositório.
- Cada conta vê e altera só o que é seu (regras *_owner_all; os orçamentos seguem o dono do projecto). As imagens ficam em <conta>/<projecto>/<piso>/ no contentor «plantas».
- A protecção da Vercel está desligada: ligá-la parte o endereço proteinaludica.com/renovacao-da-casa/app.
- Não mudar políticas da base de dados nem a lista de emails sem pedido.
- Não fazer merge nem apagar projectos, domínios, ramos ou repositórios sem pedido escrito.

## Trabalho
- Verificar o estado real do repositório e da Vercel antes de alterar.
- Um PR por tema.
- Texto público em português: apresentar em bloco de código para validação (AMÁLIA) antes de aplicar.
- Vocabulário público: «assistente digital IA». Proibido: «especialista» (substantivo), «apoio à decisão», «agente IA», «LLM», «plataforma», «secretário digital», «avatar», «você». Exemplos com «Dr. Silva».
