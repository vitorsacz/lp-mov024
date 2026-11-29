# Documentação — LP Movimento 024

Material de planejamento da landing page "Quero servir" do Movimento 024. A página foi criada como site estático com Google Sheets e depois migrada para este repositório (Express + Postgres).

## Índice

| Pasta | Conteúdo |
|---|---|
| [`briefing/`](briefing/) | **Briefing mestre** (v0.1, 27/11/2026): arquitetura completa proposta para a "casa digital" do Movimento (13 seções), questões em aberto e checklist de materiais. O `.html` é a versão visual com as capturas do protótipo; abra direto no navegador. |
| [`planejamento/PLANO.md`](planejamento/PLANO.md) | **Plano aprovado** da LP (v1.0): objetivo, decisões, os 7 blocos da página, identidade visual e pendências. |
| [`planejamento/COPY.md`](planejamento/COPY.md) | **Textos aprovados** de cada bloco: hero, manifesto (versão final e alternativas), quem somos, 4 frentes, momentos, raízes, formulário e rodapé. |
| [`evento/`](evento/) | Arte do evento de lançamento: **Culto de celebração dos 90 anos da Igreja Metodista Livre no Brasil**, sábado, 28/11/2026, às 15h, na Rua Eponina, 390, Vila Carrão, São Paulo/SP. |
| [`legado/`](legado/) | Versão original (site estático + Google Apps Script gravando no Sheets). Fica só como referência: **não está mais em uso**. |

## O que mudou em relação ao plano original

| Plano original | Hoje |
|---|---|
| Formulário grava no Google Sheets via Apps Script | Grava no Postgres (Neon em produção, Docker no local) via `POST /api/inscricoes` |
| Sem e-mail no formulário | E-mail adicionado como campo **opcional** |
| Sem área administrativa | `/admin` com login, busca, filtros, export CSV, cadastro/edição manual e pedidos de camisetas |
| Vercel com Root Directory `site/` | Vercel com Express na raiz; estáticos em `public/` |
| Domínio próprio | Ainda em `lp-mov024.vercel.app`, domínio a definir |

## Itens do plano que continuam pendentes

- [ ] **Domínio próprio**: comprar, apontar na Vercel e depois gerar o QR code final (`https://DOMINIO/?src=qr`).
- [ ] **Legendas do bloco "Momentos"**: vieram do protótipo e ainda estão marcadas como `[CONFIRMAR]` no COPY.
- [ ] **Remover o selo do aniversário da IMEL** depois do evento: são os dois elementos com a classe `evento` em `public/index.html` (o selo do hero e a frase em "Somos Metodistas Livres").
- [ ] Seções do briefing mestre que ficaram **fora desta LP** e podem virar uma próxima versão: Por que nascemos, Por que 024, Valores, Números, Projetos e a timeline completa.

## Recursos úteis da página

- **Modo telão:** `/?telao=1` esconde a navegação e mostra um QR code da própria página (com `?src=qr`).
- **Origem do cadastro:** `?src=` ou `?utm_source=` na URL é salvo no campo `origem` de cada inscrição (ex.: `?src=instagram`).
