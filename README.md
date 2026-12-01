# BeautyMatch 💗

O **BeautyMatch** é uma aplicação de beleza personalizada para descobrir produtos, analisar referências visuais de maquiagem e acompanhar preços em um só lugar.

## ✨ Funcionalidades

- **Conta e autenticação:** cadastro e login com Neon Auth.
- **Perfil e preferências:** personalização da experiência.
- **Catálogo de maquiagem:** navegação e busca de produtos.
- **Análise visual:** análise de maquiagem com Gemini.
- **Busca por imagem:** descoberta de produtos semelhantes a partir de uma imagem.
- **Favoritos:** salve e organize produtos de interesse.
- **Monitoramento de preços:** verificações diárias de páginas públicas de produtos.
- **Histórico de preços:** consulte os preços que foram verificados.
- **Alertas de preço:** acompanhe produtos vinculados à sua conta.
- **Orçamento:** ferramentas para planejar suas compras.

## 🧰 Tecnologias

- React
- TypeScript
- Vite
- Neon PostgreSQL
- Neon Auth
- Vercel
- Gemini API

## 🚀 Executar localmente

### Pré-requisitos

- Node.js e npm
- Projeto Neon configurado
- Chaves e variáveis de ambiente necessárias

### Instalação

```bash
npm install
npm run dev
```

### Variáveis de ambiente

Configure no ambiente de desenvolvimento e no painel de deploy:

| Variável | Finalidade |
| --- | --- |
| `VITE_NEON_AUTH_URL` | URL do Neon Auth |
| `DATABASE_URL` | Conexão com o banco Neon |
| `NEON_AUTH_JWKS_URL` | Endpoint JWKS para validação de tokens |
| `CRON_SECRET` | Proteção das rotinas agendadas |
| `GEMINI_API_KEY` | Acesso à análise visual com Gemini |

> **Segurança:** nunca publique chaves secretas no frontend ou diretamente no repositório. Configure-as como variáveis de ambiente na plataforma de deploy.

## 💡 Observações

- A análise visual depende da configuração de `GEMINI_API_KEY`.
- O monitoramento de preços consulta páginas públicas HTTPS. Sites que bloqueiam consultas automatizadas ou não disponibilizam preços estruturados podem não gerar registros.
- Os preços e a disponibilidade podem mudar na loja de origem.

## 🔗 Projeto

[Repositório BeautyMatch](https://github.com/lenas-code/BeautyMatch)

---

Desenvolvido por [lenas-code](https://github.com/lenas-code).
