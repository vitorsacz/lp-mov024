# LP Movimento 024

Landing page + formulário de inscrição do Movimento 024 (Igreja Metodista Livre), salvando em Postgres.

## Campos do formulário

| Campo | Obrigatório | Observação |
|---|---|---|
| `nome` | ✓ | |
| `email` | ✓ | único no banco |
| `telefone` | ✓ | exibido como "WhatsApp" na UI |
| `igreja` | ✓ | |
| `idade` | ✓ | 10–99 |
| `cidade` | ✓ | |
| `vocacao` | ✓ | |
| `areas` | ✓ | array de checkboxes (mínimo 1) |
| `consentimento` | ✓ | bool — autoriza contato via WhatsApp |
| `origem` | — | preenchido automaticamente via `?src=` ou `?utm_source=` |

## Rodar local (Docker)

```bash
docker compose up -d --build
```

- App: http://localhost:3024
- Postgres: `localhost:5432` (usuário/senha/banco: `mov024`)

Ver inscrições:

```bash
docker compose exec db psql -U mov024 -c "select id, nome, email, telefone, igreja, created_at from inscricoes order by id desc;"
```

## Rodar sem Docker no app

```bash
docker compose up -d db
cp .env.example .env
npm install && npm run dev
```
