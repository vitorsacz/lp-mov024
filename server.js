import express from 'express';
import pg from 'pg';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export default app;

if (!process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`LP Movimento 024 em http://localhost:${port}`));
}
