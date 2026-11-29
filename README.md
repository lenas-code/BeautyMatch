# BeautyMatch ✨

Aplicação de beleza personalizada com React, Neon PostgreSQL e Neon Auth.

## Stack
- React + TypeScript + Vite
- Neon PostgreSQL e Neon Auth
- Vercel (frontend, APIs e cron diário)

## Recursos
- Cadastro/login por e-mail
- Perfil, preferências, favoritos
- Catálogo de maquiagem com busca
- Análise visual de maquiagem com Gemini (requer GEMINI_API_KEY)
- Busca de produtos semelhantes por imagem
- Monitoramento diário de preços de páginas de produto
- Histórico de preços verificados
- Alertas de preço vinculados à conta
- Planejamento de orçamento

## Configuração
1. Configure `VITE_NEON_AUTH_URL`, `DATABASE_URL`, `NEON_AUTH_JWKS_URL` e `CRON_SECRET`.
2. Para análise visual, configure `GEMINI_API_KEY` (Google AI Studio).
3. `npm install`, `npm run dev`.

Não exponha variáveis secretas no frontend. O monitor de preços tenta ler preços de páginas públicas HTTPS; páginas bloqueadas ou sem preço estruturado não geram registros.
