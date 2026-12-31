// Il registro: email, piano, date della chiave. Mai viaggi, posizioni, foto o salute.
// Chi è lo dice Google: la pagina manda il permesso che ha già per Drive, qui si controlla che sia stato dato a Maparasa e si chiede a Google di chi è. All'email scritta dalla pagina non si crede mai.
//   env.DB       base dati D1 (servizio/registro.sql)
//   env.FOUNDER  email del founder: un segreto di Cloudflare, mai nel codice
const PROGETTO = '405477349920-', CASE = ['https://app.maparasa.com', 'https://simonepippolini-eng.github.io'], MESI_ALFA = 2, MESI_FERMO = 24, PIANI = ['alfa', 'base', 'pro', 'founder'];
const oggi = () => new Date().toISOString().slice(0, 10), dataOk = (g) => /^\d{4}-\d\d-\d\d$/.test(g || '') && !isNaN(Date.parse(g));
export const traMesi = (g, n) => { const [a, m, d] = g.split('-').map(Number), u = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate(); return new Date(Date.UTC(a, m - 1 + n, Math.min(d, u))).toISOString().slice(0, 10); };
class No extends Error { constructor(stato, m) { super(m); this.stato = stato; } }

async function chiE(r) {
  const t = (/^Bearer ([\w.~+/=-]{20,4096})$/.exec(r.headers.get('Authorization') || '') || [])[1]; if (!t) throw new No(401, 'accesso');
  const i = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(t)); if (!i.ok) throw new No(401, 'accesso');
  const p = await i.json(); if (!String(p.aud || '').startsWith(PROGETTO)) throw new No(403, 'altra app'); // un permesso dato a un'altra app non vale
  const d = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + t } }); if (!d.ok) throw new No(401, 'accesso');
  const e = String(((await d.json()).user || {}).emailAddress || '').trim().toLowerCase(); if (!e.includes('@')) throw new No(401, 'accesso'); return e;
}
const founder = (env, e) => !!env.FOUNDER && e === String(env.FOUNDER).trim().toLowerCase();
const corpo = async (r) => { const t = await r.text(); if (t.length > 2000) throw new No(413, 'troppo'); try { return JSON.parse(t || '{}') || {}; } catch (e) { throw new No(400, 'corpo'); } };
const versione = (v) => /^\d{1,3}(\.\d{1,3}){0,2}$/.test(v || '') ? v : '';
// Quello che vede la persona. La chiave scaduta non cancella niente: dice solo che non vale più
const riga = (q) => ({ email: q.email, piano: q.piano, dal: q.alfa_dal, fino: q.alfa_fino, valida: q.piano === 'founder' || q.piano === 'pro' || (q.piano === 'alfa' && q.alfa_fino >= oggi()) });

async function fai(r, env, u) {
  const via = r.method + ' ' + u.pathname.slice(5), g = oggi();
  if (via === 'POST apri') { if (!CASE.includes(r.headers.get('Origin'))) throw new No(403, 'origine'); const b = await corpo(r); await env.DB.prepare('INSERT INTO aperture (giorno, versione, tipo, quante) VALUES (?, ?, ?, 1) ON CONFLICT (giorno, versione, tipo) DO UPDATE SET quante = quante + 1').bind(g, versione(b.versione), b.tipo === 'app' ? 'app' : 'web').run(); return { ok: true }; }
  const e = await chiE(r), io = founder(env, e);
  if (via === 'POST io') {
    const b = await corpo(r);
    await env.DB.prepare('INSERT INTO iscritti (email, piano, alfa_dal, alfa_fino, creato, ultimo, versione) VALUES (?1, ?2, ?3, ?4, ?3, ?3, ?5) ON CONFLICT (email) DO UPDATE SET ultimo = ?3, versione = ?5').bind(e, io ? 'founder' : 'alfa', g, traMesi(g, MESI_ALFA), versione(b.versione)).run();
    await env.DB.prepare('DELETE FROM iscritti WHERE ultimo < ?').bind(traMesi(g, -MESI_FERMO)).run(); // lo promette la privacy
    const q = await env.DB.prepare('SELECT * FROM iscritti WHERE email = ?').bind(e).first(); return riga({ ...q, piano: io ? 'founder' : q.piano === 'founder' ? 'base' : q.piano }); // founder lo dice solo il segreto
  }
  if (via === 'DELETE io') { await env.DB.prepare('DELETE FROM iscritti WHERE email = ?').bind(e).run(); return { ok: true }; }
  if (!io) throw new No(403, 'solo founder');
  if (via === 'GET elenco') { const [a, b] = await env.DB.batch([env.DB.prepare('SELECT email, piano, alfa_dal, alfa_fino, creato, ultimo, versione FROM iscritti ORDER BY creato DESC, email LIMIT 5000'), env.DB.prepare('SELECT giorno, versione, tipo, quante FROM aperture ORDER BY giorno DESC LIMIT 1000')]); return { iscritti: a.results, aperture: b.results }; }
  if (via === 'POST cambia') {
    const b = await corpo(r), c = String(b.email || '').trim().toLowerCase(); if (!PIANI.includes(b.piano) || b.piano === 'founder' || !dataOk(b.fino)) throw new No(400, 'dati');
    const x = await env.DB.prepare('UPDATE iscritti SET piano = ?, alfa_fino = ? WHERE email = ?').bind(b.piano, b.fino, c).run(); if (!x.meta.changes) throw new No(404, 'nessuno'); return { ok: true };
  }
  throw new No(404, 'niente');
}
export async function registro(r, env, u) {
  const o = r.headers.get('Origin'), h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (CASE.includes(o)) Object.assign(h, { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '86400' });
  if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (!env.DB) return new Response('{"errore":"spento"}', { status: 503, headers: h });
  try { return new Response(JSON.stringify(await fai(r, env, u)), { headers: h }); } catch (x) { return new Response(JSON.stringify({ errore: x instanceof No ? x.message : 'guasto' }), { status: x instanceof No ? x.stato : 500, headers: h }); }
}
