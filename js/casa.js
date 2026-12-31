// Al vecchio indirizzo, quando quello nuovo è pronto (CAMBIO in config.js): chi non ha niente qui ci va subito, col link che aveva aperto; chi ha i suoi viaggi li porta di là con un tocco.
// Il tocco serve: è il solo modo in cui un browser lascia parlare due indirizzi diversi. Nell'app Android ci pensa il telefono.
import { CASA, CAMBIO } from './config.js';
import { dico, tx } from './lingua.js';
import { leggiLS, scriviLS, oggi } from './base.js';
import { h, bottone } from './fogli.js';

const VECCHIE = ['https://simonepippolini-eng.github.io'], NUOVA = new URL(CASA).origin;
const vai = () => location.replace(CASA + location.search + location.hash);
// Vero se la pagina si ferma qui
export async function cambioCasa() {
  if (!CAMBIO || !VECCHIE.includes(location.origin) || /; wv\)/.test(navigator.userAgent) || window.__gevPonte) return false;
  const d = leggiLS('gev.dati', null), qui = !!d && (Object.keys(d.paesi || {}).length + (d.viaggi || []).length + (d.posti || []).length > 0); if (!qui || leggiLS('gev.traslocato', '')) { vai(); return true; }
  const detto = h('p', { role: 'status' }), porta = bottone('.primario', null, 'Porta tutto nella casa nuova', () => {
    const w = window.open(`${CASA}trasloco.html#da`, '_blank'); if (!w) { detto.textContent = dico('Il browser ha bloccato la finestra: permettila per questo sito e riprova.'); return; } porta.disabled = true; detto.textContent = dico('Porto le tue cose…'); let dato = false;
    const senti = async (e) => {
      if (e.source !== w || e.origin !== NUOVA || !e.data) return;
      if (e.data.t === 'maparasa-pronto' && !dato) { dato = true; try { const m = await import('./trasloco.js'); w.postMessage({ t: 'maparasa-dati', o: await m.raccogli() }, NUOVA); } catch (q) { console.warn('casa', q); dato = false; porta.disabled = false; detto.textContent = dico('Non ci sono riuscito: riprova.'); } }
      else if (e.data.t === 'maparasa-fatto') { window.removeEventListener('message', senti); scriviLS('gev.traslocato', oggi()); detto.textContent = dico('Fatto: è tutto di là. Da adesso Maparasa si apre dal nuovo indirizzo.'); porta.replaceWith(h('a.primario', { href: CASA }, 'Apri Maparasa')); }
      else if (e.data.t === 'maparasa-rotto') { porta.disabled = false; dato = false; detto.textContent = dico('Non ci sono riuscito: le tue cose sono ancora qui. Riprova.'); }
    }; window.addEventListener('message', senti);
  });
  document.getElementById('avvio').replaceChildren(h('div.casa-nuova', h('img', { src: 'marchio.svg', alt: '', width: 96, height: 96 }), h('h1', 'Maparasa ha un indirizzo suo'), h('p', tx`Da oggi è ${new URL(CASA).host}. Un tocco e porto lì viaggi, foto, percorsi e impostazioni: qui non cancello niente.`), porta, detto)); return true;
}
