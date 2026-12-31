// La pagina di chi fa l'app: chi è iscritto, con che piano, fino a quando. Il server risponde solo alla sua email.
import { h, metti, bottone, riga, apriFoglio, chiudiFoglio, avviso } from './fogli.js';
import { oggi, dataOk, dataLunga, isoDi, plurale } from './base.js';
import { tx } from './lingua.js';
import { chiama } from './iscrizione.js';

const PIANI = { alfa: 'Alfa', base: 'Base', pro: 'Pro' };
const traMesi = (g, n) => { const [a, m, d] = g.split('-').map(Number), u = new Date(a, m - 1 + n + 1, 0).getDate(); return isoDi(new Date(a, m - 1 + n, Math.min(d, u), 12)); };
const giorniFa = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoDi(d); };
const scaduta = (q) => q.piano === 'alfa' && q.alfa_fino < oggi();
const comeSta = (q) => (q.piano === 'founder' ? 'Founder' : q.piano === 'alfa' ? (scaduta(q) ? tx`Alfa, scaduta il ${dataLunga(q.alfa_fino)}` : tx`Alfa fino al ${dataLunga(q.alfa_fino)}`) : PIANI[q.piano]);
export function apriFounder() {
  let tutto = null, no = false, cerca = '';
  const f = apriFoglio({ nome: 'founder', titolo: 'Iscritti', vivo: false, corpo: (c) => {
    if (no) { metti(c, [h('p.testo', 'Non riesco a leggere il registro: controlla la connessione e riprova')]); return; } if (!tutto) { metti(c, [h('p.testo', 'Leggo il registro…')]); return; }
    const l = tutto.iscritti, oggiN = tutto.aperture.filter((a) => a.giorno === oggi()).reduce((s, a) => s + a.quante, 0), lista = h('div.lista');
    const conto = (t, n) => h('div.imp.alta', h('div', h('span', t), h('em', String(n))));
    const righe = () => { lista.replaceChildren(); metti(lista, l.filter((q) => q.email.includes(cerca)).slice(0, 200).map((q) => riga('persona', q.email, tx`${comeSta(q)}. Usata il ${dataLunga(q.ultimo)}, versione ${q.versione || '?'}`, () => q.piano !== 'founder' && apriUno(q, leggi)))); }; righe();
    metti(c, [h('section.gruppo', h('div.scatola', [conto('Iscritti', l.length), conto('Attivi negli ultimi 7 giorni', l.filter((q) => q.ultimo > giorniFa(7)).length), conto('Chiavi alfa valide', l.filter((q) => q.piano === 'alfa' && !scaduta(q)).length), conto('Chiavi alfa scadute', l.filter(scaduta).length), conto('Dispositivi oggi, anche senza account', oggiN)])),
      h('label.campo', h('span', 'Cerca una email'), h('input', { type: 'search', value: cerca, oninput: (e) => { cerca = e.target.value.trim().toLowerCase(); righe(); } })), lista]);
  } });
  async function leggi() { try { tutto = await chiama('GET', 'elenco'); no = false; } catch (e) { no = true; } if (!f.chiuso) f.ridisegna(); }
  leggi(); return f;
}
function apriUno(q, dopo) {
  apriFoglio({ nome: 'iscritto', titolo: q.email, vivo: false, corpo: (c, f) => {
    const p = h('select', Object.entries(PIANI).map(([k, n]) => h('option', { value: k }, n))), d = h('input', { type: 'date', value: q.alfa_fino }); p.value = PIANI[q.piano] ? q.piano : 'alfa';
    const salva = async (piano, fino) => { if (!dataOk(fino)) { avviso('Scegli una data'); return; } try { await chiama('POST', 'cambia', { email: q.email, piano, fino }); avviso('Salvato'); chiudiFoglio(f); dopo(); } catch (e) { avviso('Non salvato: riprova'); } };
    metti(c, [h('p.testo', tx`Iscritto dal ${dataLunga(q.creato)}.`), h('label.campo', h('span', 'Piano'), p), h('label.campo', h('span', 'La chiave vale fino al'), d),
      h('div.righe-bottoni', bottone('.primario', null, 'Salva', () => salva(p.value, d.value)), bottone('.secondario', null, 'Rinnova di 2 mesi', () => salva('alfa', traMesi(q.alfa_fino > oggi() ? q.alfa_fino : oggi(), 2))))]);
  } });
}
