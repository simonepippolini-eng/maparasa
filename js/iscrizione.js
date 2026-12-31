// L'iscrizione: chi entra con Google sta nel registro di Maparasa con email, piano e date della chiave. Nient'altro: i viaggi restano nel suo Drive.
// Il server è servizio/registro.js. Senza rete vale quello che si sapeva l'ultima volta.
import { REGISTRO } from './config.js';
import { leggiLS, scriviLS, oggi, avvisa } from './base.js';
import { cfg } from './dati.js';
import { collegato, permessoOra } from './drive.js';
import { versioneMia } from './aggiornamenti.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, foglioAperto } from './fogli.js';

const LS = 'gev.iscrizione', DETTA = 'gev.iscrizione-detta';
let io = leggiLS(LS, null), incorso = null;
const mia = () => String((cfg && cfg.email) || '').toLowerCase(), versione = () => (versioneMia() || {}).v || '';
export const iscrizione = () => (io && collegato() && io.email === mia() ? io : null);
// Entrato, ma il registro non ha ancora risposto
export const inAttesa = () => !!incorso && !iscrizione();
export const founder = () => (iscrizione() || {}).piano === 'founder';
export async function chiama(metodo, via, corpo) {
  const r = await fetch(REGISTRO + via, { method: metodo, cache: 'no-store', headers: { Authorization: 'Bearer ' + await permessoOra(), ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  if (!r.ok) throw new Error('registro ' + r.status); return r.json();
}
// Chi entra adesso lo legge sotto il pulsante di Google. A chi era già entrato si dice prima di scrivere qualcosa
export const iscrizioneDetta = () => scriviLS(DETTA, 1);
function dillo() {
  if (foglioAperto()) return;
  apriFoglio({ nome: 'iscrizione', titolo: 'Adesso hai un\'iscrizione', vivo: false, corpo: (c, f) => metti(c, [h('p.testo', 'Chi entra con Google ha la chiave alfa: tutto aperto e gratis per due mesi. Per ricordarla conservo la tua email, il piano, le date della chiave, l\'ultimo giorno di uso e la versione dell\'app.'),
    h('p.testo', { style: 'margin-top:12px' }, 'I viaggi restano sul dispositivo e nel tuo Drive: io non li vedo. L\'iscrizione si cancella dal profilo.', ' ', h('a', { href: 'privacy.html' }, 'Privacy')), h('div.righe-bottoni', bottone('.primario', null, 'Ho capito', () => { iscrizioneDetta(); chiudiFoglio(f); registrati(); }))]) });
}
// Una volta al giorno
export function registrati() {
  if (!REGISTRO || !collegato() || !navigator.onLine || incorso) return incorso;
  if (!leggiLS(DETTA, 0)) { dillo(); return null; }
  if (iscrizione() && io.visto === oggi() && io.versione === versione()) return null;
  incorso = chiama('POST', 'io', { versione: versione() }).then((q) => { io = { ...q, visto: oggi(), versione: versione() }; scriviLS(LS, io); avvisa('piani'); }).catch(() => { /* si riprova alla prossima apertura */ }).finally(() => { incorso = null; });
  return incorso;
}
export async function cancellaIscrizione() { await chiama('DELETE', 'io'); io = null; scriviLS(LS, null); scriviLS(DETTA, null); }
// Quanti dispositivi al giorno: un numero, senza dire chi è
export function conta() {
  if (!REGISTRO || !navigator.onLine || leggiLS('gev.contata', '') === oggi()) return;
  fetch(REGISTRO + 'apri', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versione: versione(), tipo: /; wv\)/.test(navigator.userAgent) || window.__gevApp ? 'app' : 'web' }) }).then((r) => { if (r.ok) scriviLS('gev.contata', oggi()); }).catch(() => {});
}
