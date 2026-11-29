> **Legado.** Instruções da primeira versão (site estático + Google Sheets). O projeto atual usa Express + Postgres; veja o README da raiz e `docs/README.md`.

# LP Movimento 024 — "Quero servir"

Página única, estática (HTML/CSS/JS, sem build). Tudo que vai pro ar está em `site/`.

## Rodar localmente

```bash
cd site
python3 -m http.server 8024
```

Abrir http://localhost:8024 — no celular (mesma rede Wi-Fi), usar o IP do computador: `http://SEU-IP:8024`.

- **Modo telão:** http://localhost:8024/?telao=1 — esconde a navegação e mostra um QR code apontando pra própria página (com `?src=qr`, pra saber quem veio pelo QR).
- **Sem planilha configurada**, o formulário mostra a tela de sucesso mas **não salva nada** (aviso no console do navegador).

## Ligar o formulário na planilha Google

1. Criar uma planilha no Google Sheets (ex.: "Movimento 024 — Quero servir").
2. Menu **Extensões → Apps Script**. Apagar o conteúdo e colar o arquivo `apps-script/Code.gs`. Salvar.
3. **Implantar → Nova implantação** → tipo **App da Web**.
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. Autorizar e copiar a **URL do app da Web** (termina em `/exec`).
5. Em `site/index.html`, colar a URL no atributo `data-endpoint` do `<form id="form">`.
6. Testar enviando um cadastro: deve aparecer uma linha na aba **Quero servir**.

> Se alterar o `Code.gs` depois, usar **Implantar → Gerenciar implantações → editar → Nova versão** (a URL continua a mesma).

## Publicar na Vercel

1. Criar projeto na Vercel com **Root Directory = `site`** (sem framework, sem build).
2. Em **Settings → Domains**, adicionar o domínio comprado e seguir as instruções de DNS.
3. Gerar o QR code do evento só depois do domínio final estar no ar (use `https://SEU-DOMINIO/?src=qr`).

## Depois do evento

Tudo que fala do aniversário da IMEL tem a classe `evento` em `site/index.html` (selo no hero e a frase no bloco "Somos Metodistas Livres"). É só apagar esses dois elementos.

## Pendências

- Validar as legendas do bloco **Momentos** (estão marcadas no HTML com o comentário "legendas a confirmar").
- Configurar a planilha (acima) e o domínio.
