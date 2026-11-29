CREATE TABLE IF NOT EXISTS inscricoes (
  id          BIGSERIAL PRIMARY KEY,
  nome        TEXT NOT NULL,
  email       TEXT UNIQUE, -- opcional; quando informado, não pode repetir
  telefone    TEXT NOT NULL,
  igreja      TEXT,
  dados       JSONB NOT NULL DEFAULT '{}'::jsonb, -- todos os campos enviados pelo formulário
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos (
  id               BIGSERIAL PRIMARY KEY,
  nome             TEXT NOT NULL,
  telefone         TEXT NOT NULL,
  igreja           TEXT,
  inscricao_id     BIGINT REFERENCES inscricoes(id) ON DELETE SET NULL,
  forma_pagamento  TEXT NOT NULL DEFAULT 'Pix',
  status           TEXT NOT NULL DEFAULT 'pendente'
                   CHECK (status IN ('pendente','pago','entregue','cancelado')),
  observacoes      TEXT,
  total_centavos   INTEGER NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedido_itens (
  id                   BIGSERIAL PRIMARY KEY,
  pedido_id            BIGINT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  modelo               TEXT NOT NULL,
  tamanho              TEXT NOT NULL,
  quantidade           INTEGER NOT NULL CHECK (quantidade BETWEEN 1 AND 10),
  preco_unit_centavos  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pedidos_status       ON pedidos(status);
CREATE INDEX IF NOT EXISTS idx_pedido_itens_pedido  ON pedido_itens(pedido_id);
