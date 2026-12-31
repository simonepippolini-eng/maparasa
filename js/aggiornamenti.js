// Versioni: a ogni apertura l'app guarda se ce n'è una nuova, la prepara di nascosto e la propone dicendo cosa cambia.
// Le novità stanno in novita.json: la copia in uso dice che versione hai, quella appena scaricata dice cosa arriva. Una versione con "obbligo": true non si propone: l'app si ferma e si aggiorna da sola.
// L'app Android fa lo stesso per conto suo (Rinnova.java), guardando «minima» in app/versione.json; alle app di prima, che non lo sanno fare, la porta gliela chiude questa pagina.
import { LINGUA, tx } from './lingua.js';
import { avvisa, dataLunga, leggiLS, scriviLS, pausa } from './base.js';
import { h, metti, apriFoglio, avviso, foglioAperto } from './fogli.js';
import { haDati } from './dati.js';

let reg = null, mia = null, pronta = null, chiesto = false, daSolo = false, controllata = 0, proposta = 0;
const sw = () => navigator.serviceWorker;
export const versionePronta = () => pronta;   // { v, lista } oppure null
export const versioneMia = () => (mia && mia[0]) || null;

const leggi = async (r) => { const l = r && r.ok ? await r.json() : null; return Array.isArray(l) && l.length ? l : null; };
async function novitaScaricate() {
  const n = (await caches.keys()).filter((k) => /^maparasa-v\d+$/.test(k)).sort((a, b) => b.slice(10) - a.slice(10))[0];
  return n ? leggi(await (await caches.open(n)).match('novita.json')) : null;
}
async function trovata() {
  if (!reg.waiting || !sw().controller) return;
  if (daSolo) { aggiorna(); return; }
  const l = await novitaScaricate().catch(() => null), i = l && mia ? l.findIndex((x) => x.v === mia[0].v) : -1;
  pronta = { v: l ? l[0].v : '', lista: l ? l.slice(0, i < 0 ? 1 : Math.max(1, i)) : [] };
  if (pronta.lista.some((x) => x.obbligo) && obbliga()) return;
  avvisa('versione', pronta); proponi();
}
// ---------- Gli aggiornamenti che non aspettano ----------
let aperta = Date.now(), ferma = null; // aperta: da quando la persona è davanti all'app
function chiudiPorta(testo, bottone = null) { if (!ferma) { ferma = h('div.ferma', { role: 'alertdialog', 'aria-modal': 'true' }); document.body.append(ferma); } ferma.replaceChildren(h('div', h('img', { src: 'marchio.svg', alt: '', width: 96, height: 96 }), h('h1', 'Aggiornamento importante'), h('p', { role: 'status' }, testo), bottone)); }
// Appena aperta si ferma subito; se invece la persona sta scrivendo qualcosa, aspetta che chiuda il pannello. Due giri a vuoto di fila e si torna alla proposta di sempre: nessuno resta chiuso fuori
function obbliga() {
  let giri = 0; try { giri = +sessionStorage.getItem('gev.obbligo') || 0; } catch (e) { /* senza memoria */ } if (giri >= 2) return false;
  const via = () => { if (foglioAperto() && Date.now() - aperta > 20000) { setTimeout(via, 1500); return; } try { sessionStorage.setItem('gev.obbligo', String(giri + 1)); } catch (e) { /* pazienza */ } chiudiPorta('Ci vogliono pochi secondi, e le tue cose restano dove sono.'); aggiorna(); }; via(); return true;
}
const numero = (v) => String(v || '').split('.').map(Number), prima = (a, b) => { const x = numero(a), y = numero(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
// L'app Android prima della 3.1 sa solo proporre: se il sito ne chiede una più nuova, ci si ferma qui e l'aggiornamento parte da questo pulsante
export async function fermaApp() {
  for (let i = 0; i < 40 && !(window.__gevApp && window.__gevApp.versione); i++) { if (!/; wv\)/.test(navigator.userAgent)) return false; await pausa(250); } const a = window.__gevApp; if (!a || !a.versione || !prima(a.versione, '3.1') || !navigator.onLine) return false;
  const v = await fetch(`app/versione.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!v || !(v.minima >= 21) || !(v.versione >= v.minima)) return false;
  const parti = () => a.cerca().catch(() => {}); chiudiPorta('Con questa versione non si va più avanti. Scarico quella nuova e Android ti chiede di installarla: tocca Aggiorna, le tue cose restano dove sono. Dalla prossima farà tutto da sola.', h('button.primario', { type: 'button', onclick: parti }, 'Aggiorna')); parti(); return true;
}
function proponi() {
  if (!pronta || foglioAperto()) return; // con un pannello aperto non disturbo: resta la pillola sulla mappa
  proposta = Date.now();
  avviso(pronta.v ? tx`È pronta la versione ${pronta.v}` : 'C\'è una versione nuova', { azione: 'Aggiorna', fai: aggiorna, ms: 15000 });
}
export function aggiorna() {
  chiesto = true;
  if (reg && reg.waiting) reg.waiting.postMessage('aggiorna');
  setTimeout(() => location.reload(), 5000); // di solito riparte prima, appena la versione nuova prende il posto della vecchia
}
// Risponde 'pronta', 'ultima' o 'rete' (non è riuscita a controllare o a scaricare)
export async function cercaAggiornamenti() {
  if (!reg) return 'rete';
  controllata = Date.now();
  try { await reg.update(); } catch (e) { return 'rete'; }
  const n = reg.installing;
  if (n && sw().controller) {
    const fine = await new Promise((ok) => { const vedi = () => { if (n.state !== 'installing') ok(n.state); }; n.addEventListener('statechange', vedi); vedi(); });
    if (fine === 'redundant') return 'rete';
  }
  if (reg.waiting && sw().controller) { if (!pronta) await trovata(); return 'pronta'; }
  return 'ultima';
}
export function apriNovita() {
  apriFoglio({ nome: 'novita', titolo: pronta ? 'Aggiornamento pronto' : 'Novità', corpo: (c) => {
    const l = pronta ? pronta.lista : mia || [];
    metti(c, [pronta ? h('div', h('p.testo', 'Ci vogliono pochi secondi e i tuoi viaggi restano come sono.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: (e) => { e.currentTarget.disabled = true; aggiorna(); } }, 'Aggiorna adesso'))) : null,
      l.map((x) => h('section.sezione', h('h3', tx`Versione ${x.v}`), h('p.piccolo-testo', dataLunga(x.data)), h('ul.novita', (x[LINGUA] || x.it).map((t) => h('li', t))))),
      l.length ? null : h('p.testo', 'Non riesco a leggere le novità: controlla la connessione')]);
  } });
}
export async function avviaAggiornamenti({ cornice = false } = {}) {
  daSolo = cornice; // nella cornice non c'è nessuno a toccare «Aggiorna»
  mia = await fetch('novita.json').then(leggi).catch(() => null);
  avvisa('versione', pronta);
  const v = versioneMia(), vista = leggiLS('gev.versione', '');
  if (v && v.v !== vista) {
    try { sessionStorage.removeItem('gev.obbligo'); } catch (e) { /* pazienza */ }
    scriviLS('gev.versione', v.v);
    if (!cornice && (vista || haDati()) && !foglioAperto()) avviso(tx`Ora hai la versione ${v.v}`, { azione: 'Novità', fai: apriNovita, ms: 9000 });
  }
  if (!cornice) fermaApp();
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  sw().addEventListener('controllerchange', () => { if (chiesto) location.reload(); });
  try { reg = await sw().register('sw.js'); } catch (e) { return; }
  const segui = () => { const n = reg.installing; if (n) n.addEventListener('statechange', () => { if (n.state === 'installed') trovata(); }); };
  reg.addEventListener('updatefound', segui);
  segui(); // il browser può aver cominciato a scaricarla prima che arrivassimo qui
  trovata();
  cercaAggiornamenti();
  // sul telefono l'app resta in memoria: riaprirla non la fa ripartire, quindi si controlla anche quando torna davanti
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return; aperta = Date.now();
    if (pronta) { if (Date.now() - proposta > 5 * 60 * 1000) proponi(); } else if (Date.now() - controllata > 60 * 1000) cercaAggiornamenti();
  });
  window.addEventListener('online', () => { if (!pronta) cercaAggiornamenti(); });
}
