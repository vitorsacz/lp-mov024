import express from 'express';
import pg from 'pg';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pool = new pg.Pool({
  max: process.env.VERCEL ? 3 : 10,
  connectionString: process.env.DATABASE_URL || 'postgres://mov024:mov024@localhost:5432/mov024',
});

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const clean = (v) => (typeof v === 'string' ? v.trim() : v) || null;

// ─── Camisetas config ─────────────────────────────────────────────────────────
const CAMISETAS = [
  { id: 'atos420',         nome: 'Atos 4:20',          preco: 6024 },
  { id: 'institucional',   nome: 'Institucional',       preco: 6024 },
  { id: 'sempremovimento', nome: 'Sempre em Movimento', preco: 7524 },
];
const TAMANHOS   = ['PP','P','M','G','GG','XGG','2','4','6','8','10','12','14'];
const MODELO_IDS = new Set(CAMISETAS.map(c => c.id));
const TAMANHO_SET = new Set(TAMANHOS);

// ─── Shared validation ────────────────────────────────────────────────────────
function validateInscricao(b) {
  const nome     = clean(b.nome);
  const email    = clean(b.email)?.toLowerCase();
  const telefone = clean(b.telefone)?.replace(/\D/g, '');
  const igreja   = clean(b.igreja);
  const idade    = clean(b.idade);
  const cidade   = clean(b.cidade);
  const vocacao  = clean(b.vocacao);
  if (!nome || !telefone)
    return { error: 'Nome e WhatsApp são obrigatórios.' };
  if (telefone.length < 10)
    return { error: 'WhatsApp inválido.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: 'E-mail inválido.' };
  if (!igreja || !idade || !cidade || !vocacao)
    return { error: 'Igreja, idade, cidade e vocação são obrigatórios.' };
  const idadeNum = Number(idade);
  if (Number.isNaN(idadeNum) || idadeNum < 10 || idadeNum > 99)
    return { error: 'Idade inválida.' };
  return { data: { nome, email, telefone, igreja, idadeNum, cidade, vocacao } };
}

// ─── Public routes ────────────────────────────────────────────────────────────
app.post('/api/inscricoes', async (req, res) => {
  const b = req.body || {};
  res.on('finish', () => console.log(`[inscricao] status=${res.statusCode} origem=${b.origem || '-'}`));
  const result = validateInscricao(b);
  if (result.error) return res.status(400).json({ ok: false, error: result.error });
  const { nome, email, telefone, igreja } = result.data;
  try {
    const { rows } = await pool.query(
      `INSERT INTO inscricoes (nome, email, telefone, igreja, dados)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
      [nome, email, telefone, igreja, b]
    );
    res.status(201).json({ ok: true, ...rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ ok: false, error: 'Este e-mail já está inscrito.' });
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao salvar. Tente novamente.' });
  }
});

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false }); }
});

// ─── Admin auth ───────────────────────────────────────────────────────────────
const COOKIE_NAME    = 'adm_sess';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function safeCompare(a, b) {
  const len = Math.max(a.length, b.length);
  const ba = Buffer.alloc(len); const bb = Buffer.alloc(len);
  Buffer.from(a).copy(ba); Buffer.from(b).copy(bb);
  return crypto.timingSafeEqual(ba, bb) && a.length === b.length;
}

function signToken(payload, secret) {
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyToken(value, secret) {
  const dot = value.lastIndexOf('.');
  if (dot < 0) return false;
  const payload = value.slice(0, dot);
  const sig     = value.slice(dot + 1);
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))) return false;
  } catch { return false; }
  const [role, exp] = payload.split(':');
  return role === 'admin' && Date.now() < Number(exp);
}

function parseCookies(header) {
  const out = {};
  for (const part of (header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function requireAdmin(req, res, next) {
  const secret  = process.env.ADMIN_SECRET || 'dev_secret_change_me';
  const cookies = parseCookies(req.headers.cookie);
  if (!verifyToken(cookies[COOKIE_NAME] || '', secret))
    return res.status(401).json({ ok: false, error: 'Não autorizado.' });
  next();
}

function buildWhere(q, igreja, vocacao) {
  const where = []; const params = [];
  if (q) {
    params.push(`%${q}%`); const n = params.length;
    where.push(`(nome ILIKE $${n} OR email ILIKE $${n} OR telefone ILIKE $${n} OR igreja ILIKE $${n} OR dados->>'cidade' ILIKE $${n})`);
  }
  if (igreja)  { params.push(`%${igreja}%`);  where.push(`igreja ILIKE $${params.length}`); }
  if (vocacao) { params.push(`%${vocacao}%`); where.push(`dados->>'vocacao' ILIKE $${params.length}`); }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

app.get('/admin', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'admin.html'))
);

app.post('/api/admin/login', (req, res) => {
  const password = String((req.body || {}).password || '');
  const expected = process.env.ADMIN_PASSWORD || 'dev_pass';
  const secret   = process.env.ADMIN_SECRET   || 'dev_secret_change_me';
  if (!safeCompare(password, expected))
    return res.status(401).json({ ok: false, error: 'Senha incorreta.' });
  const payload = `admin:${Date.now() + SESSION_TTL_MS}`;
  const token   = signToken(payload, secret);
  const secure  = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
  );
  res.json({ ok: true });
});

app.post('/api/admin/logout', (_req, res) => {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

// ─── Admin inscricoes CRUD ────────────────────────────────────────────────────
app.get('/api/admin/inscricoes/lookup', requireAdmin, async (req, res) => {
  const q = clean(req.query.q);
  if (!q || q.length < 2) return res.json({ rows: [] });
  try {
    const { rows } = await pool.query(
      `SELECT id, nome, telefone, igreja FROM inscricoes
       WHERE nome ILIKE $1 OR telefone ILIKE $1
       ORDER BY nome LIMIT 10`,
      [`%${q}%`]
    );
    res.json({ rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao buscar.' });
  }
});

app.get('/api/admin/inscricoes', requireAdmin, async (req, res) => {
  const { q, igreja, vocacao } = req.query;
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const offset = (page - 1) * 50;
  const { clause, params } = buildWhere(q, igreja, vocacao);
  try {
    const [rowsRes, countRes, statsRes] = await Promise.all([
      pool.query(
        `SELECT id, nome, email, telefone, igreja,
                dados->>'idade' AS idade,
                dados->>'cidade' AS cidade,
                dados->>'vocacao' AS vocacao,
                dados->'areas' AS areas,
                dados->>'consentimento' AS consentimento,
                dados->>'origem' AS origem,
                dados, created_at
         FROM inscricoes ${clause}
         ORDER BY created_at DESC
         LIMIT 50 OFFSET $${params.length + 1}`,
        [...params, offset]
      ),
      pool.query(`SELECT COUNT(*)::int AS n FROM inscricoes ${clause}`, params),
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM inscricoes) AS total,
          (SELECT COUNT(*)::int FROM inscricoes WHERE created_at >= CURRENT_DATE) AS hoje,
          (SELECT COALESCE(json_agg(t), '[]'::json) FROM (
            SELECT igreja, COUNT(*)::int AS count
            FROM inscricoes GROUP BY igreja ORDER BY count DESC LIMIT 5
          ) t) AS top_igrejas
      `),
    ]);
    res.json({
      rows: rowsRes.rows,
      total_filtered: countRes.rows[0].n,
      page,
      pages: Math.ceil(countRes.rows[0].n / 50),
      stats: statsRes.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao consultar.' });
  }
});

app.post('/api/admin/inscricoes', requireAdmin, async (req, res) => {
  const result = validateInscricao(req.body || {});
  if (result.error) return res.status(400).json({ ok: false, error: result.error });
  const { nome, email, telefone, igreja } = result.data;
  const dados = { ...(req.body || {}), origem: 'admin', cadastrado_por: 'admin' };
  try {
    const { rows } = await pool.query(
      `INSERT INTO inscricoes (nome, email, telefone, igreja, dados)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
      [nome, email, telefone, igreja, dados]
    );
    res.status(201).json({ ok: true, ...rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ ok: false, error: 'Este e-mail já está inscrito.' });
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao salvar. Tente novamente.' });
  }
});

app.put('/api/admin/inscricoes/:id', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  const result = validateInscricao(req.body || {});
  if (result.error) return res.status(400).json({ ok: false, error: result.error });
  const { nome, email, telefone, igreja } = result.data;
  try {
    const existing = await pool.query('SELECT dados FROM inscricoes WHERE id=$1', [id]);
    if (!existing.rows.length) return res.status(404).json({ ok: false, error: 'Inscrição não encontrada.' });
    const dados = {
      ...(existing.rows[0].dados || {}),
      ...(req.body || {}),
      editado_por: 'admin',
      editado_em: new Date().toISOString(),
    };
    await pool.query(
      `UPDATE inscricoes SET nome=$1, email=$2, telefone=$3, igreja=$4, dados=$5 WHERE id=$6`,
      [nome, email, telefone, igreja, dados, id]
    );
    res.json({ ok: true });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ ok: false, error: 'Este e-mail já está inscrito por outro cadastro.' });
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao atualizar.' });
  }
});

app.delete('/api/admin/inscricoes/:id', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const { rowCount } = await pool.query('DELETE FROM inscricoes WHERE id=$1', [id]);
    if (!rowCount) return res.status(404).json({ ok: false, error: 'Inscrição não encontrada.' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao excluir.' });
  }
});

app.get('/api/admin/export.csv', requireAdmin, async (req, res) => {
  const { q, igreja, vocacao } = req.query;
  const { clause, params } = buildWhere(q, igreja, vocacao);
  try {
    const { rows } = await pool.query(
      `SELECT id, created_at, nome, email, telefone, igreja,
              dados->>'idade' AS idade,
              dados->>'cidade' AS cidade,
              dados->>'vocacao' AS vocacao,
              dados->'areas' AS areas,
              dados->>'consentimento' AS consentimento,
              dados->>'origem' AS origem
       FROM inscricoes ${clause} ORDER BY created_at DESC`,
      params
    );
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[;"'\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = ['ID','Data','Nome','Email','Telefone','Igreja','Idade','Cidade','Vocação','Áreas','Consentimento','Origem'];
    const lines = rows.map(r => [
      r.id,
      r.created_at ? new Date(r.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '',
      r.nome, r.email, r.telefone, r.igreja, r.idade, r.cidade, r.vocacao,
      Array.isArray(r.areas) ? r.areas.join(', ') : '',
      r.consentimento === 'true' || r.consentimento === true ? 'Sim' : 'Não',
      r.origem,
    ].map(esc).join(';'));
    const csv = '﻿' + headers.join(';') + '\r\n' + lines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inscricoes.csv"');
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao exportar.' });
  }
});

// ─── Admin pedidos (camisetas) ────────────────────────────────────────────────
app.get('/api/admin/camisetas-config', requireAdmin, (_req, res) => {
  res.json({ modelos: CAMISETAS, tamanhos: TAMANHOS });
});

function calcTotal(itens) {
  let total = 0;
  for (const item of itens) {
    const modelo = CAMISETAS.find(c => c.id === item.modelo);
    if (!modelo || !TAMANHO_SET.has(item.tamanho)) return null;
    const qty = parseInt(item.quantidade);
    if (!qty || qty < 1 || qty > 10) return null;
    total += modelo.preco * qty;
  }
  return total;
}

app.get('/api/admin/pedidos', requireAdmin, async (req, res) => {
  const { q, status, modelo } = req.query;
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const offset = (page - 1) * 50;
  const where = []; const params = [];
  if (q) {
    params.push(`%${q}%`); const n = params.length;
    where.push(`(p.nome ILIKE $${n} OR p.telefone ILIKE $${n} OR p.igreja ILIKE $${n})`);
  }
  if (status) { params.push(status);  where.push(`p.status = $${params.length}`); }
  if (modelo) {
    params.push(modelo);
    where.push(`EXISTS (SELECT 1 FROM pedido_itens pi2 WHERE pi2.pedido_id=p.id AND pi2.modelo=$${params.length})`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  try {
    const [rowsRes, countRes, statsRes] = await Promise.all([
      pool.query(
        `SELECT p.id, p.nome, p.telefone, p.igreja, p.inscricao_id,
                p.forma_pagamento, p.status, p.total_centavos, p.observacoes, p.created_at,
                (SELECT json_agg(json_build_object(
                  'modelo',pi.modelo,'tamanho',pi.tamanho,
                  'quantidade',pi.quantidade,'preco_unit_centavos',pi.preco_unit_centavos))
                 FROM pedido_itens pi WHERE pi.pedido_id=p.id) AS itens
         FROM pedidos p ${clause}
         ORDER BY p.created_at DESC
         LIMIT 50 OFFSET $${params.length + 1}`,
        [...params, offset]
      ),
      pool.query(`SELECT COUNT(*)::int AS n FROM pedidos p ${clause}`, params),
      pool.query(`
        SELECT
          COALESCE(SUM(CASE WHEN status IN ('pago','entregue') THEN total_centavos END),0)::int AS arrecadado,
          COALESCE(SUM(CASE WHEN status='pendente' THEN total_centavos END),0)::int AS pendente,
          (SELECT COALESCE(json_agg(t),'[]'::json) FROM (
            SELECT pi.modelo, SUM(pi.quantidade)::int AS qtd
            FROM pedido_itens pi
            JOIN pedidos p2 ON p2.id=pi.pedido_id
            WHERE p2.status != 'cancelado'
            GROUP BY pi.modelo ORDER BY pi.modelo
          ) t) AS por_modelo
        FROM pedidos
      `),
    ]);
    res.json({
      rows:           rowsRes.rows,
      total_filtered: countRes.rows[0].n,
      page,
      pages:  Math.ceil(countRes.rows[0].n / 50),
      stats:  statsRes.rows[0],
      config: { modelos: CAMISETAS, tamanhos: TAMANHOS },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao consultar.' });
  }
});

app.post('/api/admin/pedidos', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const nome            = clean(b.nome);
  const telefone        = clean(b.telefone)?.replace(/\D/g, '');
  const igreja          = clean(b.igreja)  || null;
  const inscricao_id    = b.inscricao_id   ? parseInt(b.inscricao_id) : null;
  const forma_pagamento = clean(b.forma_pagamento) || 'Pix';
  const status          = clean(b.status)  || 'pendente';
  const observacoes     = clean(b.observacoes) || null;
  const itens           = Array.isArray(b.itens) ? b.itens : [];
  if (!nome || !telefone)
    return res.status(400).json({ ok: false, error: 'Nome e telefone são obrigatórios.' });
  if (!['Pix','dinheiro','cartão'].includes(forma_pagamento))
    return res.status(400).json({ ok: false, error: 'Forma de pagamento inválida.' });
  if (!['pendente','pago','entregue','cancelado'].includes(status))
    return res.status(400).json({ ok: false, error: 'Status inválido.' });
  if (!itens.length)
    return res.status(400).json({ ok: false, error: 'Pelo menos um item é obrigatório.' });
  const total = calcTotal(itens);
  if (total === null)
    return res.status(400).json({ ok: false, error: 'Item com modelo, tamanho ou quantidade inválidos.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO pedidos (nome, telefone, igreja, inscricao_id, forma_pagamento, status, observacoes, total_centavos)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, created_at`,
      [nome, telefone, igreja, inscricao_id, forma_pagamento, status, observacoes, total]
    );
    const pedidoId = rows[0].id;
    for (const item of itens) {
      const modelo = CAMISETAS.find(c => c.id === item.modelo);
      await client.query(
        `INSERT INTO pedido_itens (pedido_id, modelo, tamanho, quantidade, preco_unit_centavos)
         VALUES ($1,$2,$3,$4,$5)`,
        [pedidoId, item.modelo, item.tamanho, parseInt(item.quantidade), modelo.preco]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ ok: true, id: pedidoId, created_at: rows[0].created_at, total_centavos: total });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao salvar pedido.' });
  } finally {
    client.release();
  }
});

app.put('/api/admin/pedidos/:id', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  const b = req.body || {};
  const nome            = clean(b.nome);
  const telefone        = clean(b.telefone)?.replace(/\D/g, '');
  const igreja          = clean(b.igreja)  || null;
  const inscricao_id    = b.inscricao_id   ? parseInt(b.inscricao_id) : null;
  const forma_pagamento = clean(b.forma_pagamento) || 'Pix';
  const status          = clean(b.status)  || 'pendente';
  const observacoes     = clean(b.observacoes) || null;
  const itens           = Array.isArray(b.itens) ? b.itens : [];
  if (!nome || !telefone)
    return res.status(400).json({ ok: false, error: 'Nome e telefone são obrigatórios.' });
  if (!['Pix','dinheiro','cartão'].includes(forma_pagamento))
    return res.status(400).json({ ok: false, error: 'Forma de pagamento inválida.' });
  if (!['pendente','pago','entregue','cancelado'].includes(status))
    return res.status(400).json({ ok: false, error: 'Status inválido.' });
  if (!itens.length)
    return res.status(400).json({ ok: false, error: 'Pelo menos um item é obrigatório.' });
  const total = calcTotal(itens);
  if (total === null)
    return res.status(400).json({ ok: false, error: 'Item com modelo, tamanho ou quantidade inválidos.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query(
      `UPDATE pedidos
       SET nome=$1, telefone=$2, igreja=$3, inscricao_id=$4, forma_pagamento=$5,
           status=$6, observacoes=$7, total_centavos=$8, updated_at=now()
       WHERE id=$9`,
      [nome, telefone, igreja, inscricao_id, forma_pagamento, status, observacoes, total, id]
    );
    if (!rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Pedido não encontrado.' });
    }
    await client.query('DELETE FROM pedido_itens WHERE pedido_id=$1', [id]);
    for (const item of itens) {
      const modelo = CAMISETAS.find(c => c.id === item.modelo);
      await client.query(
        `INSERT INTO pedido_itens (pedido_id, modelo, tamanho, quantidade, preco_unit_centavos)
         VALUES ($1,$2,$3,$4,$5)`,
        [id, item.modelo, item.tamanho, parseInt(item.quantidade), modelo.preco]
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true, total_centavos: total });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao atualizar pedido.' });
  } finally {
    client.release();
  }
});

app.patch('/api/admin/pedidos/:id/status', requireAdmin, async (req, res) => {
  const id     = parseInt(req.params.id);
  const status = clean((req.body || {}).status);
  if (!id) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  if (!['pendente','pago','entregue','cancelado'].includes(status))
    return res.status(400).json({ ok: false, error: 'Status inválido.' });
  try {
    const { rowCount } = await pool.query(
      `UPDATE pedidos SET status=$1, updated_at=now() WHERE id=$2`,
      [status, id]
    );
    if (!rowCount) return res.status(404).json({ ok: false, error: 'Pedido não encontrado.' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao atualizar status.' });
  }
});

app.delete('/api/admin/pedidos/:id', requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id);
  if (!id) return res.status(400).json({ ok: false, error: 'ID inválido.' });
  try {
    const { rowCount } = await pool.query('DELETE FROM pedidos WHERE id=$1', [id]);
    if (!rowCount) return res.status(404).json({ ok: false, error: 'Pedido não encontrado.' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao excluir.' });
  }
});

app.get('/api/admin/grade', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT pi.modelo, pi.tamanho, SUM(pi.quantidade)::int AS total
      FROM pedido_itens pi
      JOIN pedidos p ON p.id=pi.pedido_id
      WHERE p.status != 'cancelado'
      GROUP BY pi.modelo, pi.tamanho
    `);
    res.json({ rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao consultar grade.' });
  }
});

app.get('/api/admin/export-pedidos.csv', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT p.id, p.created_at, p.nome, p.telefone, p.igreja,
             p.forma_pagamento, p.status, p.total_centavos, p.observacoes,
             pi.modelo, pi.tamanho, pi.quantidade, pi.preco_unit_centavos
      FROM pedidos p
      JOIN pedido_itens pi ON pi.pedido_id=p.id
      ORDER BY p.created_at DESC, p.id, pi.id
    `);
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[;"'\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const fmtMoney = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    const headers = ['ID Pedido','Data','Nome','Telefone','Igreja','Forma Pgto','Status','Total','Observações','Modelo','Tamanho','Qtd','Preço Unit'];
    const lines = rows.map(r => [
      r.id,
      r.created_at ? new Date(r.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '',
      r.nome, r.telefone, r.igreja || '',
      r.forma_pagamento, r.status, fmtMoney(r.total_centavos), r.observacoes || '',
      r.modelo, r.tamanho, r.quantidade, fmtMoney(r.preco_unit_centavos),
    ].map(esc).join(';'));
    const csv = '﻿' + headers.join(';') + '\r\n' + lines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="pedidos-camisetas.csv"');
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao exportar.' });
  }
});

app.get('/api/admin/export-grade.csv', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT pi.modelo, pi.tamanho, SUM(pi.quantidade)::int AS total
      FROM pedido_itens pi
      JOIN pedidos p ON p.id=pi.pedido_id
      WHERE p.status != 'cancelado'
      GROUP BY pi.modelo, pi.tamanho
    `);
    const grid = {};
    for (const r of rows) {
      if (!grid[r.modelo]) grid[r.modelo] = {};
      grid[r.modelo][r.tamanho] = (grid[r.modelo][r.tamanho] || 0) + r.total;
    }
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[;"'\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = ['Modelo', ...TAMANHOS, 'Total'];
    const lines = CAMISETAS.map(c => {
      const row  = grid[c.id] || {};
      const vals = TAMANHOS.map(t => row[t] || 0);
      return [c.nome, ...vals, vals.reduce((a, b) => a + b, 0)].map(esc).join(';');
    });
    const totals = TAMANHOS.map(t => CAMISETAS.reduce((s, c) => s + ((grid[c.id] || {})[t] || 0), 0));
    lines.push(['Total', ...totals, totals.reduce((a, b) => a + b, 0)].map(esc).join(';'));
    const csv = '﻿' + headers.join(';') + '\r\n' + lines.join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="grade-producao.csv"');
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao exportar.' });
  }
});

export default app;

if (!process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`LP Movimento 024 em http://localhost:${port}`));
}
