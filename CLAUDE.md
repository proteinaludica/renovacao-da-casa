# CLAUDE.md — proteinaludica/renovacao-da-casa

App «Renovação da casa» (Next.js, na raiz). Pertence à Proteína Lúdica. A versão do Carlo é separada.

## Infra (não inventar nem assumir)
- Vercel: projecto homearch-plantas, ramo de produção main, Root Directory na raiz, funções em dub1.
- Endereço: plantas.proteinaludica.com. DNS no Squarespace (CNAME «plantas»).
- Supabase: projecto «plantas-homearch», eu-west-1. Não escrever a referência nem chaves no repositório (este repositório é público).
- Variáveis na Vercel: NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Nunca escrever valores.
- Não tocar na base de dados do Carlo nem na do «criar».

## Segurança
- A app não tem contas. Quem tiver o endereço e a chave pública vê, altera e apaga tudo.
- A protecção da Vercel fica em «All Deployments» até ordem em contrário.
- Não acrescentar contas nem mudar políticas da base de dados sem pedido.
- Não fazer merge nem apagar projectos, domínios, ramos ou repositórios sem pedido escrito.

## Trabalho
- Verificar o estado real do repositório e da Vercel antes de alterar.
- Um PR por tema.
- Texto público em português: apresentar em bloco de código para validação (AMÁLIA) antes de aplicar.
- Vocabulário público: «assistente digital IA». Proibido: «especialista» (substantivo), «apoio à decisão», «agente IA», «LLM», «plataforma», «secretário digital», «avatar», «você». Exemplos com «Dr. Silva».
