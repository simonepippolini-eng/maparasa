// Le chiavi e i piani. Adesso è tutto aperto a tutti: chi entra riceve la chiave alfa, che resta scritta nei suoi dati e nel suo Drive.
// Quando qualcosa entrerà in un piano lo dirà app/piani.json, che si legge dalla rete a ogni apertura: si cambia senza una versione nuova. Un punto solo, puo(), decide cosa è aperto.
//   scaglioni: [{ id, dal: '2027-03-01', funzioni: ['3d'], alfa: true }]   alfa: chi ha la chiave alfa continua ad averla aperta
//   avvisi:    [{ id, dal, al, it: { t, d }, en: { t, d }, link }]         si mostrano una volta sola, in quei giorni
import { LINGUA } from './lingua.js';
import { leggiLS, scriviLS, oggi, dataOk, dataLunga, avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, foglioAperto, mettiGuardia } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, haDati, cfg } from './dati.js';
import { tx } from './lingua.js';
import { configurato } from './drive.js';
import { iscrizione, inAttesa, registrati, conta } from './iscrizione.js';

const LS = 'gev.piani', ALFA = /^alfa (\d{4}-\d\d-\d\d)$/, BASE = { alfa: true, scaglioni: [], avvisi: [] };
// Le parti dell'app che un piano può comprendere, con il nome che vede la persona
export const FUNZIONI = { '3d': 'Viaggi e anno in 3D', feste: 'Fuochi e feste sulla mappa' };
const pulisci = (p) => ({ alfa: !p || p.alfa !== false, scaglioni: (p && Array.isArray(p.scaglioni) ? p.scaglioni : []).filter((s) => s && dataOk(s.dal) && Array.isArray(s.funzioni)), avvisi: (p && Array.isArray(p.avvisi) ? p.avvisi : []).filter((a) => a && a.id && dataOk(a.dal) && dataOk(a.al) && a.it && a.it.t) });
let P = pulisci(leggiLS(LS, BASE));
// Da quando ha la chiave alfa; vuoto se non ce l'ha. Due dispositivi possono averla scritta in giorni diversi: vale il primo
export const chiaveAlfa = () => dati.fatti.map((q) => (ALFA.exec(q) || [])[1]).filter(Boolean).sort()[0] || '';
// Se il registro ha risposto almeno una volta vale quello, con la sua scadenza; altrimenti la chiave scritta nei dati
const alfaValida = (g) => { const i = iscrizione(); return i ? i.piano === 'alfa' && (i.aperta || i.fino >= g) : !!chiaveAlfa(); }, pieno = () => ['founder', 'pro'].includes((iscrizione() || {}).piano);
export const puo = (f, g = oggi()) => pieno() || !P.scaglioni.some((s) => s.dal <= g && s.funzioni.includes(f) && !(s.alfa !== false && alfaValida(g)));
export function daiChiave() { if (P.alfa && !chiaveAlfa() && cfg && haDati()) cambia({ t: 'fatto', cosa: `alfa ${oggi()}` }); }
// Senza account Google c'è solo la mappa da grattare. Chi aveva già viaggi o posti sul dispositivo non perde niente: resta tutto aperto finché non entra
const LIBERE = new Set(['benvenuto', 'invito', 'grattata', 'cerca', 'conferma', 'app', 'novita', 'aggiorna', 'informazioni', 'guida', 'marchio', 'altro', 'preferenze', 'vedute', 'leggenda', 'legenda', 'avviso-piano', 'riordino']);
const quanti = (x) => (Array.isArray(x) ? x : Object.keys(x || {})).length;
export const ospite = () => configurato() && (!cfg || cfg.modo === 'locale') && !quanti(dati.viaggi) && !quanti(dati.posti);
let entra = null;
export function invito() { apriFoglio({ nome: 'invito', titolo: 'Entra per avere tutto', vivo: false, corpo: (c, f) => metti(c, [h('p.testo', 'Senza account puoi grattare i paesi, e basta: restano solo qui. Con Google hai viaggi, date, posti, film, attività e widget, salvati nel tuo Drive.'), entra ? entra(() => chiudiFoglio(f)) : null]) }); }
export function guardaOspite(bottoneGoogle) { entra = bottoneGoogle; mettiGuardia((n) => { if (LIBERE.has(n) || !ospite()) return true; setTimeout(invito); return false; }); }
// La riga nel profilo
export const rigaChiave = () => { const g = chiaveAlfa(), i = iscrizione(), scatola = (t, d) => h('div.chiave-alfa', icona('stella', 22), h('span', h('b', t), h('small', d)));
  if (i) return i.piano === 'founder' ? scatola('Chiave founder', 'Tutto aperto, sempre.') : i.piano === 'pro' ? scatola('Piano Pro', 'Tutto aperto.') : i.piano === 'base' ? scatola('Piano Base', 'I tuoi viaggi e i tuoi dati si vedono sempre.') : i.aperta ? scatola('Chiave alfa', 'Tutto aperto e gratis finché dura la prova. Prima che finisca te lo dico.') : i.fino >= oggi() ? scatola('Chiave alfa', tx`Tutto aperto e gratis fino al ${dataLunga(i.fino)}. Prima che scada ti dico cosa succede.`) : scatola('Chiave alfa scaduta', tx`Valeva fino al ${dataLunga(i.fino)}. I tuoi viaggi e i tuoi dati si vedono sempre.`);
  if (inAttesa()) return scatola('La tua chiave', 'La sto leggendo…');
  return g ? h('div.chiave-alfa', icona('stella', 22), h('span', h('b', 'Chiave alfa'), h('small', tx`Tutto aperto e gratis, dal ${dataLunga(g)}. Se un giorno qualcosa cambia, te lo dico qui prima.`))) : null; };
// Una parte che adesso sta in un piano
export function chiusa(f) { apriFoglio({ nome: 'piano', titolo: FUNZIONI[f] || 'Maparasa', vivo: false, corpo: (c, q) => metti(c, [h('p.testo', 'Questa parte adesso è in un piano a pagamento. I tuoi viaggi e i tuoi dati restano tuoi, e si vedono sempre.'), h('div.righe-bottoni', bottone('.primario', null, 'Ho capito', () => chiudiFoglio(q)))]) }); return null; }
function avvisi() {
  const g = oggi(), visti = leggiLS('gev.avvisi', []), a = P.avvisi.find((q) => q.dal <= g && q.al >= g && !visti.includes(q.id)); if (!a || foglioAperto()) return; const x = a[LINGUA] || a.it;
  scriviLS('gev.avvisi', [...visti, a.id].slice(-60)); apriFoglio({ nome: 'avviso-piano', titolo: x.t, vivo: false, corpo: (c, f) => metti(c, [h('p.testo', x.d || ''), h('div.righe-bottoni', bottone('.primario', null, 'Ho capito', () => chiudiFoglio(f)), /^https:\/\//.test(a.link || '') ? h('a.secondario', { href: a.link, target: '_blank', rel: 'noopener' }, 'Leggi tutto') : null)]) });
}
export async function avviaPiani() {
  try { const r = await fetch(`app/piani.json?t=${Date.now()}`, { cache: 'no-store' }); if (r.ok) { P = pulisci(await r.json()); scriviLS(LS, P); avvisa('piani'); } } catch (e) { /* senza rete vale quello che si sapeva */ }
  daiChiave(); conta(); registrati(); setTimeout(avvisi, 4000);
}
