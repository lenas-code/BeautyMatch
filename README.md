# BeautyMatch ✨

Aplicação web para descobrir produtos de beleza por preferências, organizar listas e acompanhar preços reais.

## Tecnologias
- React + TypeScript + Vite
- Supabase (Auth, Postgres e armazenamento, quando configurado)
- Vercel para hospedagem

## Rodar localmente
1. Instale Node.js.
2. Clone o repositório.
3. Execute `npm install`.
4. Copie `.env.example` para `.env.local` e configure as variáveis Supabase.
5. Execute `npm run dev`.

## Status
O projeto está em fase inicial. A interface base está pronta; integrações de autenticação, catálogo real, reconhecimento de imagem, monitoramento autorizado de preços e alertas precisam ser conectadas.

**Não são exibidos produtos, preços, avaliações ou históricos fictícios.**

## Segurança
Nunca adicione chaves Supabase service-role ao frontend ou ao repositório. Use apenas a chave publicável/anon no client com RLS habilitada.