/**
 * Movimento 024 — recebe o formulário "Quero servir" e grava na planilha.
 * Instalação: ver apps-script/LEIA-ME.md
 */
const SHEET_NAME = 'Quero servir';
const HEADERS = ['Data', 'Nome', 'WhatsApp', 'Idade', 'Igreja', 'Cidade/UF',
  'Profissão/vocação', 'Onde quer servir', 'Autorizou contato', 'Origem'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = e.parameter || {};
    if (p.site) return json({ ok: true }); // anti-spam

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.appendRow(HEADERS);
      sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sh.setFrozenRows(1);
    }

    const areas = (e.parameters && e.parameters.areas) ? e.parameters.areas.join(', ') : '';
    sh.appendRow([
      new Date(),
      clean(p.nome), clean(p.whatsapp), clean(p.idade), clean(p.igreja),
      clean(p.cidade), clean(p.vocacao), clean(areas),
      p.consentimento ? 'Sim' : 'Não', clean(p.origem)
    ]);
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Evita que um texto vire fórmula na planilha (ex.: começando com "=").
function clean(v) {
  const s = String(v || '').trim().slice(0, 300);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
