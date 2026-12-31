// Quanto dura un film: la sceglie la persona. 0 vuol dire che decide l'app.
// Le strade lunghe e i passaggi si possono correre (la scia della camera li tiene leggibili), le camminate molto meno: lo decide chi disegna.
import { dico, tx } from './lingua.js';
import { h, metti, apriFoglio, chiudiFoglio } from './fogli.js';

export const DURATE = [0, 20, 30, 60, 90, 120, 180]; // sempre pari: la musica ha una battuta ogni due secondi
export const durataOk = (d) => (DURATE.includes(+d) ? +d : 0);
export const orologio = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
// Il finale coi numeri: in un film corto non può prendersi mezzo film. La musica chiude sempre negli ultimi dieci secondi
export const finaleDi = (d) => (!d || d >= 90 ? 10 : d >= 60 ? 8 : d >= 30 ? 6 : 5);
const nome = (d) => (!d ? dico('Decide l\'app') : d < 60 ? tx`${d} secondi` : d === 60 ? dico('1 minuto') : d % 60 ? orologio(d) : tx`${d / 60} minuti`);
export const pillole = (ora, scegli) => h('div.etichette.durate', { role: 'group', 'aria-label': dico('Quanto dura') }, DURATE.map((d) => h('button.etichetta', { type: 'button', 'data-dura': d, 'aria-pressed': String(d === ora), onclick: (e) => { e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); scegli(d); } }, nome(d))));
// Per chi ha solo la durata da scegliere: una strada sola, un volo, un trekking
export function apriDurata(ora, fatto) {
  apriFoglio({ nome: 'durata', titolo: 'Quanto dura', vivo: false, corpo: (c, f) => metti(c, [h('p.testo', 'Più è corto, più si va veloci.'), pillole(ora, (d) => { chiudiFoglio(f); if (d !== ora) fatto(d); })]) });
}
