CREATE TABLE IF NOT EXISTS inscricoes (
  id          BIGSERIAL PRIMARY KEY,
  nome        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  telefone    TEXT NOT NULL,
  igreja      TEXT,
  dados       JSONB NOT NULL DEFAULT '{}'::jsonb, -- todos os campos enviados pelo formulário
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
