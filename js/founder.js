// La pagina di chi fa l'app: chi è iscritto, con che piano, fino a quando. Il server risponde solo alla sua email.
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, conferma } from './fogli.js';
import { oggi, dataLunga, isoDi, plurale } from './base.js';
import { tx } from './lingua.js';
import { chiama } from './iscrizione.js';

const PIANI = { alfa: 'Alfa', base: 'Base', plus: 'Plus', pro: 'Pro' };
const traMesi = (g, n) => { const [a, m, d] = g.split('-').map(Number), u = new Date(a, m - 1 + n + 1, 0).getDate(); return isoDi(new Date(a, m - 1 + n, Math.min(d, u), 12)); };
const giorniFa = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoDi(d); };
const scaduta = (q) => q.piano === 'alfa' && q.alfa_fino < oggi();
const comeSta = (q) => (q.piano === 'founder' ? 'Founder' : q.piano === 'alfa' ? (scaduta(q) ? tx`Alfa, scaduta il ${dataLunga(q.alfa_fino)}` : tx`Alfa fino al ${dataLunga(q.alfa_fino)}`) : PIANI[q.piano]);
const FILTRI = { tutti: ['Tutti', () => true], alfa: ['Alfa', (q) => q.piano === 'alfa'], base: ['Base', (q) => q.piano === 'base'], plus: ['Plus', (q) => q.piano === 'plus'], pro: ['Pro', (q) => q.piano === 'pro'], prova: ['Chi prova le novità', (q, t) => t.prove.includes(q.email)] };
const AZIONI = [['Dai la chiave alfa', () => ({ piano: 'alfa', fino: traMesi(oggi(), 2) })], ['Spegni la chiave: diventa Base', () => ({ piano: 'base' })], ['Dai il piano Plus', () => ({ piano: 'plus' })], ['Dai il piano Pro', () => ({ piano: 'pro' })], ['Prova le novità prima degli altri', () => ({ prova: true })], ['Non prova più le novità', () => ({ prova: false })]];
export function apriFounder() {
  let tutto = null, no = false, cerca = '', filtro = 'tutti'; const scelti = new Set();
  const manda = async (via, dati) => { try { const x = await chiama('POST', via, dati); avviso(x.quanti === undefined ? 'Salvato' : tx`${x.quanti} cambiati`); scelti.clear(); } catch (e) { avviso('Non salvato: riprova'); } leggi(); };
  const f = apriFoglio({ nome: 'founder', titolo: 'Iscritti', vivo: false, corpo: (c) => {
    if (no) { metti(c, [h('p.testo', 'Non riesco a leggere il registro: controlla la connessione e riprova')]); return; } if (!tutto) { metti(c, [h('p.testo', 'Leggo il registro…')]); return; }
    const l = tutto.iscritti, vale = (q) => q.piano === 'alfa' && (tutto.aperta || !scaduta(q)), oggiN = tutto.aperture.filter((a) => a.giorno === oggi()).reduce((s, a) => s + a.quante, 0), lista = h('div.lista'), piede = h('div', { style: 'position:sticky;bottom:0;padding:10px 0;background:var(--piano)' });
    const conto = (t, n) => h('div.imp.alta', h('div', h('span', t), h('em', String(n)))), visti = () => l.filter((q) => q.piano !== 'founder' && q.email.includes(cerca) && FILTRI[filtro][1](q, tutto));
    const sotto = () => { piede.replaceChildren(); if (scelti.size) metti(piede, [bottone('.primario', null, tx`Cambia ${scelti.size}`, () => apriAzioni([...scelti], manda), { style: 'width:100%' })]); };
    const righe = () => { lista.replaceChildren(); const v = visti(), tutti = h('input', { type: 'checkbox', checked: !!v.length && v.every((q) => scelti.has(q.email)), onchange: (e) => { v.forEach((q) => (e.target.checked ? scelti.add(q.email) : scelti.delete(q.email))); righe(); } });
      metti(lista, [v.length ? h('label.interruttore', h('span', 'Seleziona tutti quelli in elenco'), tutti) : null, v.slice(0, 300).map((q) => h('label.interruttore', h('span', h('b', q.email), h('small', { style: 'display:block;opacity:.7' }, [tutto.aperta && q.piano === 'alfa' ? 'Alfa' : comeSta(q), tutto.prove.includes(q.email) ? 'Prova le novità' : '', dataLunga(q.ultimo), q.versione].filter(Boolean).join(' · '))), h('input', { type: 'checkbox', checked: scelti.has(q.email), onchange: (e) => { if (e.target.checked) scelti.add(q.email); else scelti.delete(q.email); sotto(); } })))]); sotto(); };
    const sel = h('select', { onchange: (e) => { filtro = e.target.value; scelti.clear(); righe(); } }, Object.entries(FILTRI).map(([k, [n]]) => h('option', { value: k }, n))); sel.value = filtro; righe();
    metti(c, [h('label.interruttore', h('span', 'Tutti alfa finché dura la prova'), h('input', { type: 'checkbox', checked: tutto.aperta, onchange: (e) => manda('aperta', { si: e.target.checked }) })), h('p.piccolo-testo', 'Accesa: le chiavi alfa valgono anche dopo la data. Spenta: alla scadenza si torna Base.'),
      h('section.gruppo', h('div.scatola', [conto('Iscritti', l.length), conto('Attivi negli ultimi 7 giorni', l.filter((q) => q.ultimo > giorniFa(7)).length), conto('Chiavi alfa valide', l.filter(vale).length), conto('Chi prova le novità', tutto.prove.length), conto('Dispositivi oggi, anche senza account', oggiN)])),
      h('label.campo', h('span', 'Piano'), sel), h('label.campo', h('span', 'Cerca una email'), h('input', { type: 'search', value: cerca, oninput: (e) => { cerca = e.target.value.trim().toLowerCase(); scelti.clear(); righe(); } })), lista, piede,
      tutto.diario.length ? h('section.sezione', h('h3', 'Ultime modifiche'), tutto.diario.slice(0, 8).map((d) => h('p.piccolo-testo', `${new Date(d.quando).toLocaleString()} · ${d.cosa}${d.quanti ? ' · ' + d.quanti : ''}`))) : null]);
  } });
  async function leggi() { try { tutto = await chiama('GET', 'elenco'); no = false; } catch (e) { no = true; } if (!f.chiuso) f.ridisegna(); }
  leggi(); return f;
}
function apriAzioni(email, manda) {
  apriFoglio({ nome: 'iscritto', titolo: 'Che cosa cambio?', sotto: email.length === 1 ? email[0] : plurale(email.length, 'iscritto', 'iscritti'), vivo: false, corpo: (c, f) => metti(c, [h('div', { style: 'display:grid;gap:10px' }, AZIONI.map(([t, d]) => bottone('.secondario', null, t, async () => {
    if (email.length > 1 && !await conferma({ titolo: tx`Cambiare ${email.length} iscritti?`, testo: t })) return; chiudiFoglio(f); for (let k = 0; k < email.length; k += 500) await manda('cambia', { email: email.slice(k, k + 500), ...d() }); }))),
  ]) });
}
