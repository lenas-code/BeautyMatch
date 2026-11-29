# BeautyMatch ✨

Aplicação de beleza personalizada com React, Neon PostgreSQL e Neon Auth.

## Stack
- React + TypeScript + Vite
- Neon PostgreSQL (dados do catálogo, perfis, favoritos e alertas)
- Neon Auth / Better Auth (email e senha)
- Vercel (frontend e API serverless)

## Recursos
- Conta de usuário por email e senha
- Perfil de beleza e preferências salvas
- Catálogo com busca e filtros de texto
- Favoritos sincronizados por usuário
- Alertas de queda de preço
- Planejamento de orçamento
- Pré-visualização de imagem para busca visual (sem análise por IA ativada)

## Desenvolvimento
1. Instale Node.js e execute `npm install`.
2. Configure `VITE_NEON_AUTH_URL`, `DATABASE_URL` e `NEON_AUTH_JWKS_URL`.
3. `npm run dev` inicia a interface.
4. `npm run build` valida e gera o build.

As variáveis `DATABASE_URL` e `NEON_AUTH_JWKS_URL` são utilizadas somente pelas APIs do servidor. Não exponha a URL do banco com senha no frontend.

## Status do catálogo
O backend está conectado. O catálogo de produtos precisa ser preenchido com uma fonte de dados real que permita uso estável e imagens/valores verificáveis. Não são fabricados produtos, preços ou avaliações.
