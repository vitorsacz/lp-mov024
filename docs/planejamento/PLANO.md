# LP Movimento 024 — Plano aprovado

Versão 1.0 — 27/11/2026. Base: `Movimento_024_Briefing_Mestre.md` + protótipo em `clientes/Movimento 024/site/`.

## Objetivo
LP objetiva, de longa duração, apresentada no Aniversário da IMEL. Em 1 minuto a pessoa entende o que é o Movimento e se afilia.

## Decisões
- **Evento:** Aniversário da IMEL. LP genérica + selo/faixa do evento (removível depois).
- **Acesso:** QR code (mobile first), telão/apresentação (precisa funcionar bem em tela grande), link no Instagram.
- **Conversão (ordem):** 1) formulário "Quero servir" → 2) entrar no canal do WhatsApp → 3) seguir no Instagram.
- **Formulário "Quero servir":** nome, WhatsApp, igreja/cidade, área de interesse, idade, profissão/vocação. Destino: Google Sheets. Após envio → convite pro canal do WhatsApp.
- **Links:** WhatsApp `https://chat.whatsapp.com/HFRFysecb6K9mWWTFN8skA?mode=gi_t` · Instagram `@movimento024`.
- **Manifesto:** reescrever sem a narrativa de pausa ("a organização parou"). Manter formato de revelação no scroll e o fecho "Isso também é Movimento."
- **Prazo:** sem prazo fixo; LP fica no ar por tempo indeterminado.
- **Hospedagem:** domínio próprio (a definir qual).
- **Extras do evento:** nenhum.

## Estrutura (7 blocos, uma página)
1. **Hero** — "ISSO TAMBÉM É MOVIMENTO." + vídeo loop + frase + CTA "Quero servir" + selo Aniversário IMEL + faixa vermelha animada.
2. **Manifesto** (reescrito) — revelação no scroll.
3. **Quem somos** — 2–3 linhas + Atos 4:20 + fotos sobrepostas.
4. **Como o Movimento acontece** — Cultura, Comunidade, Capacitação, Ação.
5. **Momentos** — faixa horizontal de fotos por ano (sem timeline detalhada).
6. **Somos Metodistas Livres** — ponte com a IMEL.
7. **Faça parte + rodapé** — formulário "Quero servir", canal WhatsApp, Instagram, Atos 4:20.

Fora desta LP: Por que nascemos, Valores detalhados, Números, Projetos, timeline completa.

## Visual
Identidade Movimento 024 (não Excellere): preto `#0C0C0C`, vermelho `#ED321C`, off-white `#F3EEE2`; Archivo condensada (títulos) + Inter (corpo). Reaproveitar assets de `clientes/Movimento 024/site/assets/` (logo, stickers, vídeos, fotos).

## Técnico
HTML/CSS/JS estático, página única, leve (4G de evento). prefers-reduced-motion, vídeo mudo com poster, Open Graph, alt text. Formulário via Google Apps Script → Sheets.

## Fluxo
~~Plano~~ → **Copy (próximo)** → aprovação → construção → revisão mobile/desktop/telão → publicação no domínio.

## Pendências
- [ ] Domínio: usuário vai comprar e subir na Vercel
- [ ] Planilha Google + acesso pra configurar o Apps Script
- [x] Áreas de interesse: louvor, mídia, evangelismo, missões, intercessão, ação social, ensino (+ outra)
- [x] Validadas: "desde abril de 2018", "Nascemos ao redor de uma mesa", 4 frentes, frase do hero
