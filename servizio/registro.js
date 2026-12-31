// Il registro: email, piano, date della chiave. Mai viaggi, posizioni, foto o salute.
// Chi è lo dice Google: la pagina manda il permesso che ha già per Drive, qui si controlla che sia stato dato a Maparasa e si chiede a Google di chi è. All'email scritta dalla pagina non si crede mai.
//   env.DB       base dati D1 (servizio/registro.sql)
//   env.FOUNDER  email del founder: un segreto di Cloudflare, mai nel codice
const PROGETTO = '405477349920-', CASE = ['https://app.maparasa.com', 'https://simonepippolini-eng.github.io'], MESI_ALFA = 2, MESI_FERMO = 24, PIANI = ['alfa', 'base', 'plus', 'pro', 'founder'];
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
const corpo = async (r) => { const t = await r.text(); if (t.length > 60000) throw new No(413, 'troppo'); try { return JSON.parse(t || '{}') || {}; } catch (e) { throw new No(400, 'corpo'); } };
const versione = (v) => /^\d{1,3}(\.\d{1,3}){0,2}$/.test(v || '') ? v : '';
// Quello che vede la persona. La chiave scaduta non cancella niente: dice solo che non vale più
// aperta: finché c'è la prova, tutte le chiavi alfa valgono anche oltre la data. prova: riceve le novità prima degli altri
const riga = (q, aperta, prova) => ({ email: q.email, piano: q.piano, dal: q.alfa_dal, fino: q.alfa_fino, aperta, gruppo: q.piano === 'founder' ? 'founder' : prova ? 'prova' : 'tutti', valida: ['founder', 'pro', 'plus'].includes(q.piano) || (q.piano === 'alfa' && (aperta || q.alfa_fino >= oggi())) });
const alfaAperta = async (env) => ((await env.DB.prepare("SELECT valore FROM impostazioni WHERE chiave = 'alfa_aperta'").first()) || {}).valore === '1';
const segna = (env, cosa, quanti) => env.DB.prepare('INSERT INTO diario (quando, cosa, quanti) VALUES (?, ?, ?)').bind(new Date().toISOString(), cosa, quanti).run();

async function fai(r, env, u) {
  const via = r.method + ' ' + u.pathname.slice(5), g = oggi();
  if (via === 'POST apri') { if (!CASE.includes(r.headers.get('Origin'))) throw new No(403, 'origine'); const b = await corpo(r); await env.DB.prepare('INSERT INTO aperture (giorno, versione, tipo, quante) VALUES (?, ?, ?, 1) ON CONFLICT (giorno, versione, tipo) DO UPDATE SET quante = quante + 1').bind(g, versione(b.versione), b.tipo === 'app' ? 'app' : 'web').run(); return { ok: true }; }
  const e = await chiE(r), io = founder(env, e);
  if (via === 'POST io') {
    const b = await corpo(r);
    await env.DB.prepare('INSERT INTO iscritti (email, piano, alfa_dal, alfa_fino, creato, ultimo, versione) VALUES (?1, ?2, ?3, ?4, ?3, ?3, ?5) ON CONFLICT (email) DO UPDATE SET ultimo = ?3, versione = ?5').bind(e, io ? 'founder' : 'alfa', g, traMesi(g, MESI_ALFA), versione(b.versione)).run();
    await env.DB.prepare('DELETE FROM iscritti WHERE ultimo < ?').bind(traMesi(g, -MESI_FERMO)).run(); // lo promette la privacy
    const q = await env.DB.prepare('SELECT * FROM iscritti WHERE email = ?').bind(e).first(); return riga({ ...q, piano: io ? 'founder' : q.piano === 'founder' ? 'base' : q.piano }, await alfaAperta(env), !!(await env.DB.prepare('SELECT email FROM prove WHERE email = ?').bind(e).first())); // founder lo dice solo il segreto
  }
  if (via === 'DELETE io') { await env.DB.prepare('DELETE FROM iscritti WHERE email = ?').bind(e).run(); await env.DB.prepare('DELETE FROM prove WHERE email = ?').bind(e).run(); return { ok: true }; }
  if (!io) throw new No(403, 'solo founder'); const o = r.headers.get('Origin'); if (r.method !== 'GET' && !CASE.includes(o)) throw new No(403, 'origine');
  if (via === 'GET elenco') { const [a, b, p, d] = await env.DB.batch([env.DB.prepare('SELECT email, piano, alfa_dal, alfa_fino, creato, ultimo, versione FROM iscritti ORDER BY creato DESC, email LIMIT 5000'), env.DB.prepare('SELECT giorno, versione, tipo, quante FROM aperture ORDER BY giorno DESC LIMIT 1000'), env.DB.prepare('SELECT email FROM prove'), env.DB.prepare('SELECT quando, cosa, quanti FROM diario ORDER BY quando DESC LIMIT 20')]); return { iscritti: a.results, aperture: b.results, prove: p.results.map((q) => q.email), diario: d.results, aperta: await alfaAperta(env) }; }
  // Un iscritto, tanti scelti a mano, oppure tutti quelli di un piano. Il founder non si tocca mai, e nessuno lo diventa da qui
  if (via === 'POST cambia') {
    const b = await corpo(r), l = [...new Set((Array.isArray(b.email) ? b.email : [b.email]).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean))], conPiano = b.piano !== undefined, conProva = typeof b.prova === 'boolean';
    if ((!conPiano && !conProva) || !l.length || l.length > 500 || (conPiano && (!PIANI.includes(b.piano) || b.piano === 'founder')) || (b.fino !== undefined && !dataOk(b.fino)) || (b.piano === 'alfa' && !dataOk(b.fino))) throw new No(400, 'dati');
    let n = 0; for (let k = 0; k < l.length; k += 50) {
      const p = l.slice(k, k + 50), q = p.map(() => '?').join(','), ci = "email IN (" + q + ") AND piano <> 'founder'";
      if (conPiano) n += (await env.DB.prepare('UPDATE iscritti SET piano = ?, alfa_fino = COALESCE(?, alfa_fino) WHERE ' + ci).bind(b.piano, b.fino || null, ...p).run()).meta.changes;
      if (conProva) { const x = await env.DB.prepare(b.prova ? 'INSERT OR IGNORE INTO prove (email) SELECT email FROM iscritti WHERE ' + ci : 'DELETE FROM prove WHERE email IN (' + q + ')').bind(...p).run(); if (!conPiano) n += x.meta.changes; }
    }
    if (conPiano && !n) throw new No(404, 'nessuno'); await segna(env, [conPiano ? 'piano ' + b.piano : '', conProva ? 'novità ' + (b.prova ? 'sì' : 'no') : ''].filter(Boolean).join(', '), n); return { ok: true, quanti: n };
  }
  if (via === 'POST aperta') { const b = await corpo(r); if (typeof b.si !== 'boolean') throw new No(400, 'dati'); await env.DB.prepare("INSERT INTO impostazioni (chiave, valore) VALUES ('alfa_aperta', ?) ON CONFLICT (chiave) DO UPDATE SET valore = excluded.valore").bind(b.si ? '1' : '0').run(); await segna(env, 'alfa per tutti ' + (b.si ? 'accesa' : 'spenta'), 0); return { ok: true }; }
  throw new No(404, 'niente');
}
export async function registro(r, env, u) {
  const o = r.headers.get('Origin'), h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (CASE.includes(o)) Object.assign(h, { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '86400' });
  if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (!env.DB) return new Response('{"errore":"spento"}', { status: 503, headers: h });
  try { return new Response(JSON.stringify(await fai(r, env, u)), { headers: h }); } catch (x) { return new Response(JSON.stringify({ errore: x instanceof No ? x.message : 'guasto' }), { status: x instanceof No ? x.stato : 500, headers: h }); }
}
