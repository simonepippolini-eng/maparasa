// Le chiavi e i piani. Adesso è tutto aperto a tutti: chi entra riceve la chiave alfa, che resta scritta nei suoi dati e nel suo Drive.
// Quando qualcosa entrerà in un piano lo dirà app/piani.json, che si legge dalla rete a ogni apertura: si cambia senza una versione nuova. Un punto solo, puo(), decide cosa è aperto.
//   scaglioni: [{ id, dal: '2027-03-01', funzioni: ['3d'], alfa: true }]   alfa: chi ha la chiave alfa continua ad averla aperta
//              piano: 'plus' apre anche a chi ha Plus; senza, serve Pro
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
export const puo = (f, g = oggi()) => pieno() || !P.scaglioni.some((s) => s.dal <= g && s.funzioni.includes(f) && !(s.piano === 'plus' && (iscrizione() || {}).piano === 'plus') && !(s.alfa !== false && alfaValida(g)));
export function daiChiave() { if (P.alfa && !chiaveAlfa() && cfg && haDati()) cambia({ t: 'fatto', cosa: `alfa ${oggi()}` }); }
// Senza account Google c'è solo la mappa da grattare. Chi aveva già viaggi o posti sul dispositivo non perde niente: resta tutto aperto finché non entra
const LIBERE = new Set(['benvenuto', 'invito', 'grattata', 'cerca', 'conferma', 'app', 'novita', 'aggiorna', 'informazioni', 'guida', 'marchio', 'altro', 'preferenze', 'vedute', 'leggenda', 'legenda', 'avviso-piano', 'riordino', 'piani']);
const quanti = (x) => (Array.isArray(x) ? x : Object.keys(x || {})).length;
export const ospite = () => configurato() && (!cfg || cfg.modo === 'locale') && !quanti(dati.viaggi) && !quanti(dati.posti);
let entra = null;
export function invito() { apriFoglio({ nome: 'invito', titolo: 'Entra per avere tutto', vivo: false, corpo: (c, f) => metti(c, [h('p.testo', 'Senza account puoi grattare i paesi, e basta: restano solo qui. Con Google hai viaggi, date, posti, film, attività e widget, salvati nel tuo Drive.'), entra ? entra(() => chiudiFoglio(f)) : null]) }); }
export function guardaOspite(bottoneGoogle) { entra = bottoneGoogle; mettiGuardia((n) => { if (LIBERE.has(n) || !ospite()) return true; setTimeout(invito); return false; }); }
// La riga nel profilo
export const rigaChiave = () => { const g = chiaveAlfa(), i = iscrizione(), scatola = (t, d) => h('div.chiave-alfa', icona('stella', 22), h('span', h('b', t), h('small', d)));
  if (i) return i.piano === 'founder' ? scatola('Chiave founder', 'Tutto aperto, sempre.') : i.piano === 'pro' ? scatola('Piano Pro', 'Tutto aperto.') : i.piano === 'plus' ? scatola('Piano Plus', 'Widget dal vivo e tutti gli aspetti della mappa.') : i.piano === 'base' ? scatola('Piano Base', 'I tuoi viaggi e i tuoi dati si vedono sempre.') : i.aperta ? scatola('Chiave alfa', 'Tutto aperto e gratis finché dura la prova. Prima che finisca te lo dico.') : i.fino >= oggi() ? scatola('Chiave alfa', tx`Tutto aperto e gratis fino al ${dataLunga(i.fino)}. Prima che scada ti dico cosa succede.`) : scatola('Chiave alfa scaduta', tx`Valeva fino al ${dataLunga(i.fino)}. I tuoi viaggi e i tuoi dati si vedono sempre.`);
  if (inAttesa()) return scatola('La tua chiave', 'La sto leggendo…');
  return g ? h('div.chiave-alfa', icona('stella', 22), h('span', h('b', 'Chiave alfa'), h('small', tx`Tutto aperto e gratis, dal ${dataLunga(g)}. Se un giorno qualcosa cambia, te lo dico qui prima.`))) : null; };
// ---------- il confronto fra i piani ----------
// Prezzi e parti sono una proposta: finché non si paga, la pagina lo dice. L'ordine delle colonne: senza account, Base, Plus, Pro; il numero dice da quale colonna in poi una parte c'è
const COLONNE = [['Senza account', 'Gratis'], ['Base', 'Gratis'], ['Plus', '1,99 €'], ['Pro', '3,99 €']];
const CONFRONTO = [['Grattare i paesi', 0], ['Viaggi, date, posti e foto', 1], ['Tutto salvato nel tuo Drive', 1], ['Passi e attività', 1], ['Widget del mappamondo', 1], ['Widget dal vivo, con Sole e Luna', 2], ['Tutti gli aspetti della mappa', 2], ['Video 3D dei viaggi', 3], ['Film dal satellite e anno in 3D', 3], ['Fuochi e feste sulla mappa', 3]];
export const nomePiano = () => { const i = iscrizione(); return i ? { alfa: 'Alfa', base: 'Base', plus: 'Plus', pro: 'Pro', founder: 'Founder' }[i.piano] || '' : ospite() ? 'Senza account' : ''; };
export function apriPiani() {
  apriFoglio({ nome: 'piani', titolo: 'I piani', vivo: false, corpo: (c) => {
    const i = iscrizione(), mia = i ? { base: 1, plus: 2, pro: 3 }[i.piano] || 0 : ospite() ? 0 : -1, qui = i && !{ base: 1, plus: 1, pro: 1 }[i.piano] ? -1 : mia, alfa = i && i.piano === 'alfa' && alfaValida(oggi()), col = (k) => 'td' + (k === qui ? '.mio' : '');
    metti(c, [h('p.testo', alfa ? 'Hai la chiave alfa: adesso è tutto aperto e gratis, come nel piano Pro.' : i && i.piano === 'founder' ? 'Hai la chiave founder: tutto aperto, sempre.' : qui >= 0 ? tx`Adesso sei qui: ${nomePiano()}.` : 'Entra con Google per avere la chiave alfa: tutto aperto e gratis.'),
      h('table.confronto', h('thead', h('tr', h('td'), COLONNE.map(([n, p], k) => h(k === qui ? 'th.mio' : 'th', { scope: 'col' }, h('b', n), h('small', p), k > 1 ? h('small', 'al mese') : null)))),
        h('tbody', CONFRONTO.map(([t, da]) => h('tr', h('th', { scope: 'row' }, t), COLONNE.map((x, k) => h(col(k), k >= da ? icona('fatto', 18) : h('i', '–'), h('span.solo-voce', k >= da ? 'Sì' : 'No'))))))),
      h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Per ora non si paga niente e non c\'è niente da comprare: chi entra ha tutto. Prezzi e contenuti sono indicativi e possono cambiare. Prima che i piani partano te lo dico qui.'),
      h('p.piccolo-testo', 'I tuoi viaggi e i tuoi dati si vedono sempre, con qualsiasi piano.'), ospite() && entra ? h('div', { style: 'margin-top:14px' }, entra(() => chiudiFoglio(foglioAperto()))) : null]);
  } });
}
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
