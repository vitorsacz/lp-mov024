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

app.post('/api/inscricoes', async (req, res) => {
  const b = req.body || {};
  res.on('finish', () => console.log(`[inscricao] status=${res.statusCode} origem=${b.origem || '-'}`));
  const nome = clean(b.nome);
  const email = clean(b.email)?.toLowerCase();
  const telefone = clean(b.telefone)?.replace(/\D/g, '');
  const igreja = clean(b.igreja);
  const idade = clean(b.idade);
  const cidade = clean(b.cidade);
  const vocacao = clean(b.vocacao);

  if (!nome || !email || !telefone) {
    return res.status(400).json({ ok: false, error: 'Nome, e-mail e telefone são obrigatórios.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, error: 'E-mail inválido.' });
  }
  if (!igreja || !idade || !cidade || !vocacao) {
    return res.status(400).json({ ok: false, error: 'Igreja, idade, cidade e vocação são obrigatórios.' });
  }
  const idadeNum = Number(idade);
  if (Number.isNaN(idadeNum) || idadeNum < 10 || idadeNum > 99) {
    return res.status(400).json({ ok: false, error: 'Idade inválida.' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO inscricoes (nome, email, telefone, igreja, dados)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, created_at`,
      [nome, email, telefone, igreja, b]
    );
    res.status(201).json({ ok: true, ...rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'Este e-mail já está inscrito.' });
    }
    console.error(err);
    res.status(500).json({ ok: false, error: 'Erro ao salvar. Tente novamente.' });
  }
});

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false }); }
});

// ─── Admin ───────────────────────────────────────────────────────────────────

const COOKIE_NAME = 'adm_sess';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function safeCompare(a, b) {
  const len = Math.max(a.length, b.length);
  const ba = Buffer.alloc(len);
  const bb = Buffer.alloc(len);
  Buffer.from(a).copy(ba);
  Buffer.from(b).copy(bb);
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
  const sig = value.slice(dot + 1);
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
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function requireAdmin(req, res, next) {
  const secret = process.env.ADMIN_SECRET || 'dev_secret_change_me';
  const cookies = parseCookies(req.headers.cookie);
  if (!verifyToken(cookies[COOKIE_NAME] || '', secret)) {
    return res.status(401).json({ ok: false, error: 'Não autorizado.' });
  }
  next();
}

function buildWhere(q, igreja, vocacao) {
  const where = [];
  const params = [];
  if (q) {
    params.push(`%${q}%`);
    const n = params.length;
    where.push(`(nome ILIKE $${n} OR email ILIKE $${n} OR telefone ILIKE $${n} OR igreja ILIKE $${n} OR dados->>'cidade' ILIKE $${n})`);
  }
  if (igreja) {
    params.push(`%${igreja}%`);
    where.push(`igreja ILIKE $${params.length}`);
  }
  if (vocacao) {
    params.push(`%${vocacao}%`);
    where.push(`dados->>'vocacao' ILIKE $${params.length}`);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

app.get('/admin', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'admin.html'))
);

app.post('/api/admin/login', (req, res) => {
  const password = String((req.body || {}).password || '');
  const expected = process.env.ADMIN_PASSWORD || 'dev_pass';
  const secret = process.env.ADMIN_SECRET || 'dev_secret_change_me';
  if (!safeCompare(password, expected)) {
    return res.status(401).json({ ok: false, error: 'Senha incorreta.' });
  }
  const payload = `admin:${Date.now() + SESSION_TTL_MS}`;
  const token = signToken(payload, secret);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
  );
  res.json({ ok: true });
});

app.post('/api/admin/logout', (_req, res) => {
  res.setHeader('Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`
  );
  res.json({ ok: true });
});

app.get('/api/admin/inscricoes', requireAdmin, async (req, res) => {
  const { q, igreja, vocacao } = req.query;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const { clause, params } = buildWhere(q, igreja, vocacao);
  const offset = (page - 1) * 50;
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
      pool.query(
        `SELECT COUNT(*)::int AS n FROM inscricoes ${clause}`,
        params
      ),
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
       FROM inscricoes ${clause}
       ORDER BY created_at DESC`,
      params
    );
    const esc = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[;"'\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = ['ID','Data','Nome','Email','Telefone','Igreja','Idade','Cidade','Vocação','Áreas','Consentimento','Origem'];
    const lines = rows.map((r) => [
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

export default app;

if (!process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`LP Movimento 024 em http://localhost:${port}`));
}
