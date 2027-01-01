// Un viaggio in 3D, tutto di fila: ogni spostamento con il suo mezzo, dalla porta di casa al ritorno. Le strade lunghe si guardano dall'alto, i pezzi più belli da vicino, e fra una scena e l'altra la camera non stacca mai.
// Tutte le scene usano un motore solo (rilievo.js); se ne tengono pronte due o tre alla volta, così mentre se ne guarda una si prepara la prossima.
import { LOC, dico, tx } from './lingua.js';
import { limita, dataLunga, oggi, leggiLS, scriviLS } from './base.js';
import { avviso, chiudiFoglio } from './fogli.js';
import { dati, dateViaggio, nelViaggio, viaggioVero } from './dati.js';
import { info } from './geo.js';
import { finaleDi, durataOk } from './durata.js';
import { distanzaKm } from './geo.js';
import { caricaLuoghi } from './luoghi.js';
import { quanti, passiDelViaggio, passiDi } from './passi.js';
import { MEZZI, perMezzo, kmMosse } from './mosse.js';
import { cammino, puntaDi, nomeCitta, insieme, arco } from './tratta.js';
import { racconta, piu } from './giorno.js';
import { eTrek } from './trekking.js';
import { sceltaDi, siVede, apriMontaggio } from './montaggio.js';
import { scena3d, tempiDi, apriSorvolo, lontanoDaCasa, INSIEME } from './sorvolo.js';
import { vistaPer } from './rilievo.js';
import { puo, chiusa } from './piani.js';
import { SANS } from './tela.js';

const W = 1080, H = 1920, FETTA = 14, LUNGA = 45; // una fetta di strada da vicino: tanti chilometri; da LUNGA in su una strada si guarda dall'alto
const giorno = (g) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long', ...(g.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: 'numeric' }) });

// ---------- Quanto dura ----------
// Con una durata scelta tutto si stringe o si allarga insieme. Le strade lunghe, i voli e i passaggi si possono correre molto; da vicino, sotto i due secondi e mezzo non si capirebbe più niente
const stringi = (p, k) => { const c = p.corsa || 0; return p.riepilogo ? c : k >= 1 ? c * k : Math.max(Math.min(c, p.larga || p.raccordo || p.m === 'aereo' ? 1.2 : 2.4), c * k); };
const secondi = (parti, k, fine, svelta) => parti.reduce((s, p, i) => s + tempiDi({ ...p, svelta, corsa: stringi(p, k), catena: true, fine: i === parti.length - 1 ? fine : 0 }).durata - (i ? INSIEME : 0), 0);
// Il passo giusto per stare in quei secondi; se non ci si sta nemmeno di corsa, resta il più svelto
function ritmo(parti, dura) {
  const fine = finaleDi(dura), cerca = (svelta) => { let a = 0.02, b = 2.2; if (secondi(parti, b, fine, svelta) <= dura) return { k: b, svelta }; for (let i = 0; i < 24; i++) { const k = (a + b) / 2; if (secondi(parti, k, fine, svelta) > dura) b = k; else a = k; } return { k: a, svelta }; }, piano = cerca(false); return piano.k < 0.6 ? cerca(true) : piano;
}
// Quanto verrebbe lungo davvero, coi passaggi fra una scena e l'altra: { s secondi, k passo }
export function misura(parti0, dura) { const parti = parti0.map((p) => ({ ...p })); if (!parti.length) return { s: 0, k: 1 }; parti.push(riepilogo(parti, parti[parti.length - 1])); unisci(parti); const { k, svelta } = dura ? ritmo(parti, dura) : { k: 1, svelta: false }; return { s: 2 * Math.ceil(secondi(parti, k, finaleDi(dura), svelta) / 2 - 1e-6), k }; }

// ---------- Più scene in fila, che si comportano come una sola ----------
export function catena(parti0, dura = 0) {
  const parti = parti0.map((p) => ({ ...p })); if (parti.length > 1) unisci(parti); if (dura) { const { k, svelta } = ritmo(parti, dura); parti.forEach((p) => { p.corsa = stringi(p, k); p.svelta = svelta; }); parti[parti.length - 1].fine = finaleDi(dura); } const n = parti.length, credito = new Set(), motore = {}, capiente = !(typeof navigator !== 'undefined' && navigator.deviceMemory > 0 && navigator.deviceMemory < 6);
  const D = parti.map((p, i) => ({ ...p, catena: true, motore, ultima: i === n - 1, crediti: (l) => { l.forEach((c) => credito.add(c)); return [...credito]; } })), T = D.map(tempiDi), da = [0]; for (let i = 1; i < n; i++) da.push(da[i - 1] + T[i - 1].durata - INSIEME);
  const giusto = 2 * Math.ceil((da[n - 1] + T[n - 1].durata) / 2 - 1e-6) - da[n - 1] - T[n - 1].durata; D[n - 1].corsa += giusto; T[n - 1] = tempiDi(D[n - 1]); // il finale cade a inizio battuta
  const durata = Math.round((da[n - 1] + T[n - 1].durata) * 10) / 10, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), sc = new Map(), mano = { giro: 0, alza: 0, zoom: 1 }; let ora = 0, livello = 0, chiusa = false, fermo = null, attesa = 0, orologio = 0;
  const quale = (t) => { let i = 0; while (i < n - 1 && t >= da[i + 1]) i++; return i; }, carica = (i) => {
    if (i < 0 || i >= n || chiusa) return null; if (sc.has(i)) return sc.get(i); const q = { s: null, ok: false, rotta: false, tolta: false, p: 0 }; sc.set(i, q); try { q.s = scena3d(D[i]); } catch (e) { q.rotta = q.ok = true; q.e = e; q.fatto = Promise.resolve(); return q; }
    q.fatto = q.s.prepara((p) => { q.p = p; }, () => q.tolta).then(() => { if (q.tolta) return; q.s.ril.crediti.forEach((c) => credito.add(c)); if (livello) q.s.ril.qualita(livello); q.ok = true; q.rotta = !q.s.pronto(); }).catch((e) => { console.warn('tappa', e); q.e = e; q.ok = q.rotta = true; }); return q;
  }, togli = (i) => { const q = sc.get(i); if (!q) return; q.tolta = true; sc.delete(i); if (q.s) q.s.chiudi(); };
  const cura = (t) => { ora = t; const i = quale(t), q = carica(i); if (q && q.ok) { const z = carica(i + 1); if (z && z.ok && capiente) carica(i + 2); } [...sc.keys()].forEach((k) => { if (k < i - 1 || k > i + 2 || (k === i - 1 && q && q.ok && t > da[i] + INSIEME)) togli(k); }); return i; }, qui = () => sc.get(quale(ora)) || [...sc.values()][0];
  // una tappa che non si è riuscita a scaricare: resta il titolo
  const cartello = (x, i) => { x.fillStyle = '#0c1018'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 60px ${SANS}`; x.fillText(D[i].titolo || '', W / 2, H / 2, W - 120); x.font = `400 40px ${SANS}`; x.fillText(D[i].sotto || '', W / 2, H / 2 + 70, W - 120); x.textAlign = 'left'; };
  const una = (x, i, t) => { const q = sc.get(i); if (!q || !q.ok) return false; if (q.rotta) { cartello(x, i); return true; } Object.assign(q.s.mano, mano); q.s.su(x, limita(t - da[i], 0, T[i].durata)); return true; };
  const dillo = (x, q, al) => { if (al <= 0) return; x.save(); x.globalAlpha = al; x.fillStyle = 'rgba(12,15,20,.72)'; x.beginPath(); if (x.roundRect) x.roundRect(W / 2 - 330, H - 268, 660, 96, 48); else x.rect(W / 2 - 330, H - 268, 660, 96); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 38px ${SANS}`; x.fillText(dico('Preparo la prossima tappa'), W / 2, H - 218); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(W / 2 - 220, H - 198, 440, 6); x.fillStyle = '#e2bd6c'; x.fillRect(W / 2 - 220, H - 198, 440 * (q ? q.p : 0), 6); x.restore(); };
  function disegna(x, t) {
    const i = cura(t), q = sc.get(i), prima = sc.get(i - 1), adesso = performance.now(); if (!q || !q.ok) { // la prossima non è pronta: la camera continua piano ad andare avanti, e se tarda lo si dice
      if (prima && prima.ok && !prima.rotta) { attesa += orologio ? Math.min(0.1, (adesso - orologio) / 1000) : 0; orologio = adesso; prima.s.deriva[1] = attesa; una(x, i - 1, da[i]); dillo(x, q, limita((attesa - 1.6) / 0.5, 0, 1)); return; }
      if (!fermo) { fermo = document.createElement('canvas'); fermo.width = W; fermo.height = H; fermo.getContext('2d').drawImage(x.canvas, 0, 0); } x.drawImage(fermo, 0, 0); x.fillStyle = 'rgba(6,9,14,.45)'; x.fillRect(0, 0, W, H); dillo(x, q, 1); return;
    } fermo = null; orologio = 0; if (attesa && !q.rotta) { q.s.deriva[0] = attesa; attesa = 0; } const k = i ? limita((t - da[i]) / INSIEME, 0, 1) : 1; if (k >= 1 || !una(x, i - 1, t)) { una(x, i, t); return; }
    if (q.rotta) { x.save(); x.globalAlpha = k; cartello(x, i); x.restore(); return; } Object.assign(q.s.mano, mano); q.s.disegna(limita(t - da[i], 0, T[i].durata)); x.save(); x.globalAlpha = k * k * (3 - 2 * k); x.drawImage(q.s.canvas, 0, 0, W, H); x.restore();
  }
  return { canvas: cv, durata, mano, INIZIO: T[0].INI, stop: da[n - 1] + T[n - 1].stop, disegna: (t) => disegna(cx, t), su: disegna, get D() { return D[quale(ora)]; }, attendi: async (t) => { const i = cura(t), q = carica(i); if (q && !q.ok) await q.fatto; }, manca: (t) => { const q = sc.get(quale(t)); return !q || !q.ok; },
    prepara: async (passo, via) => { const q = carica(0), giro = setInterval(() => { passo(q.p); if (via()) togli(0); }, 200); await q.fatto; clearInterval(giro); if (q.rotta && !via()) throw q.e || new Error('tappa'); }, pronto: () => { const q = qui(); return !!q; }, chiudi: () => { chiusa = true; [...sc.keys()].forEach(togli); if (motore.chiudi) motore.chiudi(); },
    ril: { get canvas() { const q = qui(); return q && q.s ? q.s.ril.canvas : cv; }, get livello() { return livello; }, qualita: (l) => { livello = l; sc.forEach((q) => { if (q.s) q.s.ril.qualita(l); }); } }, daStriscia: (X, Y) => { const q = qui(); return q && q.ok && !q.rotta ? q.s.daStriscia(X, Y) : -1; }, quandoA: (u) => { const i = quale(ora), q = sc.get(i); return q && q.s ? da[i] + q.s.quandoA(u) : ora; }, get grafici() { const q = qui(); return q && q.s ? q.s.grafici : []; }, set grafici(l) { const q = qui(); if (q && q.s) q.s.grafici = l; }, tempi: da };
}
// Da che distanza guarda ogni scena, e da che parte va all'inizio o alla fine
const lontano = (d) => (d.larga ? vistaPer((d.vistaKm || d.km) * 1000) : limita(640 + (d.vistaKm || d.km) * 125, 850, 5200)), verso = (p, fine) => { const c = cammino({ punti: p }), a = c.punto(fine ? 0.82 : 0), b = c.punto(fine ? 1 : 0.18); return Math.atan2((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]); };
// Mette i passaggi fra una scena e l'altra. Se la seconda comincia lontano da dove finisce la prima, in mezzo ci va un raccordo: solo la camera che ci va
function unisci(parti) {
  parti.forEach((p) => { if (p.senzaCasa) return; if (p.m !== 'aereo' && !p.raccordo) p.punti = lontanoDaCasa(p.punti, p.capi); p.senzaCasa = true; }); // la camera non deve puntare la porta di casa
  for (let i = parti.length - 1; i > 0; i--) {
    const A = parti[i - 1], B = parti[i]; if (B.riepilogo) continue; const a = A.punti[A.punti.length - 1], b = B.punti[0], km = distanzaKm(a, b), dm = Math.sqrt(lontano(A) * lontano(B)) * 1.35; if (km * 1000 < dm * 0.9) continue;
    parti.splice(i, 0, { raccordo: true, larga: km > 30, punti: arco(a, b, 40), km: 0, vistaKm: km, m: 'vuoto', g: B.g, o: B.o, min: 0, daKm: B.kmPrima == null ? B.daKm : B.kmPrima, corsa: limita(1.6 + km / 90, 2, 4.2), titolo: '', sotto: '' });
  }
  for (let i = 1; i < parti.length; i++) {
    const A = parti[i - 1], B = parti[i], a = A.punti[A.punti.length - 1], b = B.riepilogo ? a : B.punti[0], dA = lontano(A), dB = lontano(B), y1 = verso(A.punti, true), y2 = B.riepilogo ? y1 : verso(B.punti, false), dy = Math.atan2(Math.sin(y2 - y1), Math.cos(y2 - y1)), d = Math.max(Math.sqrt(dA * dB) * 1.25, distanzaKm(a, b) * 750);
    A.esce = B.entra = { a, b, y: y1 + dy * 0.5, i: 0.64, d, k: limita(0.45 * Math.log(dB / dA), -0.55, 0.55) }; const fatti = (A.daKm || 0) + A.km; if (B.kmPrima == null || A.raccordo) B.kmPrima = fatti;
  }
}

// ---------- Quali pezzi ----------
const NOMI = { auto: 'In auto', bus: 'In bus', treno: 'In treno', tram: 'In tram', metro: 'In metro', nave: 'In nave', aereo: 'In volo', piedi: 'A piedi', bici: 'In bici', altro: 'In viaggio' }, aPiedi = (m) => m === 'piedi' || m === 'bici';
// Una fetta di strada, da a a b (frazioni), col suo tempo, la sua velocità e, in volo, la sua quota
function fetta(t, a, b) {
  const c = cammino(t), u0 = c.tempo(a), u1 = Math.max(u0 + 1e-6, c.tempo(b)), S = c.s.map((x) => x / c.tot), punti = [c.punto(a), ...t.punti.filter((_, i) => S[i] > a + 1e-6 && S[i] < b - 1e-6), c.punto(b)], x = t.x || {}, parte = (l) => { if (!l || l.length < 4) return null; const n = l.length, o = l.slice(Math.floor(u0 * n), Math.max(Math.floor(u0 * n) + 1, Math.ceil(u1 * n))); while (o.length < 5) o.push(o[o.length - 1]); return o; };
  return { punti, km: t.km * (b - a), min: t.min * (u1 - u0), o: t.o + t.min * u0, tempo: t.circa ? undefined : (d) => (c.tempo(a + d * (b - a)) - u0) / (u1 - u0), v: parte(x.v), b: parte(x.b), q: t.m === 'aereo' ? parte(x.q) : null };
}
// Il pezzo più bello di una strada lunga: dove il terreno si muove di più, lontano dai capi
async function piuBello(t, lungo) {
  const k = lungo / t.km, p = await Promise.race([import('./quote.js').then((m) => m.profilo(t.punti, 9, 0.8)), new Promise((ok) => { setTimeout(() => ok(null), 7000); })]).catch(() => null); if (!p || !p.q.length) return 0.5 - k / 2; const tot = p.km[p.km.length - 1] || 1; let meglio = 0.5 - k / 2, voto = -1;
  for (let a = 0.14; a + k < 0.88; a += 0.02) { const q = p.q.filter((_, i) => p.km[i] / tot >= a && p.km[i] / tot <= a + k); if (q.length < 3) continue; let su = 0; for (let i = 1; i < q.length; i++) su += Math.abs(q[i] - q[i - 1]); const v = Math.max(...q) - Math.min(...q) + su * 0.4 + Math.max(...q) * 0.25; if (v > voto) { voto = v; meglio = a; } } return meglio;
}
const base = (g, t) => ({ g, m: t.m, vm: puntaDi(t), salita: 0, passi: 0, trek: eTrek(g, t) });
const corsaDi = (km, m, larga) => (m === 'aereo' ? limita(8 + km / 420, 8.5, 12.5) : larga ? limita(6 + km / 130, 6.4, 10) : m === 'piedi' ? limita(7.5 + km * 0.5, 8, 12) : limita(6.4 + km * 0.16, 7, 9.5));
const arrivo = (t) => (t.w && t.w.a && t.m === 'aereo' ? t.w.a.n : nomeCitta(t.punti[t.punti.length - 1])), partenza = (t) => (t.w && t.w.da && t.m === 'aereo' ? t.w.da.n : nomeCitta(t.punti[0])), meta = (p) => nomeCitta(p[Math.floor(p.length / 2)]), nome = (t) => dico(NOMI[t.m] || NOMI.altro);
// Un pezzo di una tratta come scena. prima: i chilometri del viaggio fatti fino all'inizio della tratta
function pezzo(g, t, a, b, prima, titolo, sotto, vicino = false) { const f = fetta(t, a, b), larga = !vicino && (t.m === 'aereo' || f.km > 30); return { ...base(g, t), ...f, larga, capi: [a < 1e-6, b > 1 - 1e-6], daKm: Math.round((prima + t.km * a) * 10) / 10, titolo, sotto, corsa: corsaDi(f.km, t.m, larga) }; }
// Una tratta intera, divisa dove si scende a guardare da vicino. dove: ['parte', 'bello', 'arriva']
async function dividi(g, t, prima, dove, titolo, sotto) {
  const k = FETTA / t.km, tagli = []; if (dove.includes('parte')) tagli.push([0, k]); if (dove.includes('bello')) { const m = await piuBello(t, FETTA + 2); const q = (FETTA + 2) / t.km; if ((!dove.includes('parte') || m > k * 2.5) && (!dove.includes('arriva') || m + q < 1 - k * 2.5)) tagli.push([m, m + q]); } if (dove.includes('arriva')) tagli.push([1 - k, 1]);
  const o = []; let u = 0; for (const [a, b] of tagli) { if (a > u + 1e-6) o.push(pezzo(g, t, u, a, prima, u ? '' : titolo, u ? '' : sotto)); const f = pezzo(g, t, a, b, prima, '', '', true), qui = b >= 1 ? arrivo(t) : meta(f.punti); if (!a) { f.titolo = titolo; f.sotto = sotto; } else { f.titolo = b >= 1 ? (qui ? tx`L'arrivo a ${qui}` : dico('L\'arrivo')) : qui || dico('Per strada'); f.sotto = tx`dopo ${quanti(t.km * a)} km`; } o.push(f); u = b; } if (u < 1 - 1e-6) o.push(pezzo(g, t, u, 1, prima, u ? '' : titolo, u ? '' : sotto)); return o;
}
// Una tratta in auto o in treno di centinaia di chilometri
export async function apriLunga(g, t) {
  const dura = durataOk(leggiLS('gev.dura-tratta', 0)), rifai = (f, d) => { scriviLS('gev.dura-tratta', d); chiudiFoglio(f); apriLunga(g, t); };
  await caricaLuoghi(); const dest = arrivo(t), parti = await dividi(g, t, 0, dura && dura <= 20 ? [] : t.km > 150 && !(dura && dura <= 30) ? ['parte', 'bello', 'arriva'] : dura && dura <= 30 ? ['arriva'] : ['parte', 'arriva'], dest ? tx`${nome(t)}, verso ${dest}` : nome(t), dataLunga(g));
  const ult = parti[parti.length - 1], ore = `${Math.floor(Math.round(t.min) / 60)}:${String(Math.round(t.min) % 60).padStart(2, '0')}`, p = puntaDi(t), fine = riepilogo(parti, ult); parti.push(fine); Object.assign(fine, { kmTutti: t.km, totali: [t.circa ? null : [tx`${ore} ore`, 'in tutto'], [`${Math.round(t.km / Math.max(t.min / 60, 0.1))} km/h`, 'di media'], p ? [`${p} km/h`, 'di punta'] : null, partenza(t) && dest ? [partenza(t), 'la partenza'] : null, dest ? [dest, 'l\'arrivo'] : null].filter(Boolean) }); return apriSorvolo({ parti, dura, rifai });
}
// L'ultima scena: la camera sale e si vede tutto il viaggio disegnato
function riepilogo(parti, ult) {
  const punti = parti.flatMap((p) => (p.m === 'aereo' ? p.punti : lontanoDaCasa(p.punti, p.capi))), lon = punti.map((p) => p[0]), lat = punti.map((p) => p[1]), largo = Math.max(distanzaKm([Math.min(...lon), lat[0]], [Math.max(...lon), lat[0]]), distanzaKm([lon[0], Math.min(...lat)], [lon[0], Math.max(...lat)]));
  return { ...ult, raccordo: true, riepilogo: true, larga: largo > 30, punti, km: 0, vistaKm: Math.max(1, largo * 0.8), daKm: ult.daKm + ult.km, min: 0, o: ult.o + ult.min, v: null, b: null, q: null, m: 'vuoto', titolo: '', sotto: '', corsa: 0.6 };
}
// ---------- Un viaggio intero ----------
// Tutti gli spostamenti che si possono vedere in 3D, in ordine. ch: il nome con cui la persona li accende e li spegne (montaggio.js)
export async function tratte3D(v) {
  await caricaLuoghi(); const d = dateViaggio(v), G = []; for (let g = d.dal, i = 0; g && g <= (d.al || d.dal) && g <= oggi() && i < 60; g = piu(g, 1), i++) G.push(g); const T = [], visti = new Map(); let salto = 0;
  for (const g of G) {
    const r = await racconta(g, v).catch(() => null); if (r) salto = pezziDi(g, r.l.filter((t) => t.punti.length > 1 && (t.circa || r.circa || nelViaggio(v, g, t.o, t.min))), T, visti, salto);
  } return T;
}
// I pezzi di un giorno: quelli attaccati dello stesso mezzo diventano uno. corti: in una giornata da sola contano anche le strade brevi. Torna i chilometri che non si vedono
function pezziDi(g, tutte, T, visti, salto, corti = false) {
  const l = []; tutte.forEach((t) => { const u = l[l.length - 1]; if (u && u[0].m === t.m && t.m !== 'aereo' && t.o - u[u.length - 1].o - u[u.length - 1].min < (corti ? 15 : 40) && distanzaKm(u[u.length - 1].punti[u[u.length - 1].punti.length - 1], t.punti[0]) < 3) u.push(t); else l.push([t]); });
    for (const q of l) { let t = q.length > 1 ? insieme(q) : { ...q[0] }; t.circa = q.some((z) => z.circa); if (t.m === 'aereo' && t.punti.length < 4) t = { ...t, punti: arco(t.punti[0], t.punti[t.punti.length - 1]) }; if (t.punti.length < (corti || t.km > 40 ? 2 : 4) || t.km < (corti ? 0.4 : aPiedi(t.m) ? 0.9 : 1.5)) { salto += t.km; continue; } const k = `${g}|${t.m}|${Math.round(t.km * 10) / 10}`, n = visti.get(k) || 0; visti.set(k, n + 1); T.push({ g, t, ch: n ? `${k}#${n}` : k, salto, trek: eTrek(g, t), corti }); salto = 0; }
  return salto;
}
// La giornata da sola: tutti i suoi spostamenti, anche quelli di un chilometro. r: il racconto del giorno, già tagliato se fa parte di un viaggio
export async function tratteGiorno(g, r = null) { await caricaLuoghi(); r = r || await racconta(g); const T = []; pezziDi(g, r.l.filter((t) => t.punti.length > 1 && t.m !== 'metro'), T, new Map(), 0, true); return T; }
const costo = ({ t }, k = 1) => Math.max(1.2, corsaDi(t.km, t.m, t.m === 'aereo' || t.km > 30) * k) + 2.8, FINALE = 13;
// Chi si vede. Se la persona non ha detto niente sceglie l'app, in circa tempo secondi: i voli, le strade lunghe e i trekking ci sono sempre; la stessa strada fatta due volte vale meno
export function scelti(T, S, tempo = 90, k = 1) {
  if (S && !S.auto) return T.map((q, i) => ({ q, i })).filter(({ q }) => siVede(q, S));
  const voto = ({ t, trek }, i) => (t.m === 'aereo' ? 12 : trek ? 9 : aPiedi(t.m) ? 3.6 + Math.min(2.4, t.km / 3) : t.km > LUNGA ? 7 + Math.min(3, t.km / 150) : 1.5 + t.km / 14) + (i === 0 || i === T.length - 1 ? 1.5 : 0), cand = T.map((q, i) => ({ q, i, w: voto(q, i) })).filter((z) => z.q.corti || aPiedi(z.q.t.m) || z.q.t.km >= 4), presi = []; let speso = 0;
  while (cand.length) { cand.sort((a, b) => b.w - a.w); const z = cand.shift(); if (z.w < (z.q.corti ? 0 : z.q.v ? 0.5 : 1.3)) break; const c = costo(z.q, k); if (presi.length && speso + c > tempo) { if (z.w < 6) continue; if (speso + c > tempo * 1.35) continue; } presi.push(z); speso += c; const p = z.q.t.punti; cand.forEach((y) => { const r = y.q.t.punti, vic = (a, b) => distanzaKm(a, b) < 5; if (y.q.t.m === z.q.t.m) y.w *= 0.94; if (z.q.v && y.q.v === z.q.v) y.w *= 0.5; /* in un anno si passa da tutti i viaggi, non si resta in uno solo */ if (y.q.t.m !== 'aereo' && ((vic(p[0], r[0]) && vic(p[p.length - 1], r[r.length - 1])) || (vic(p[0], r[r.length - 1]) && vic(p[p.length - 1], r[0])))) y.w *= y.q.t.km > LUNGA ? 0.8 : 0.45; }); }
  return presi.sort((a, b) => a.i - b.i);
}
export const durata3D = (l) => Math.round(Math.min(TROPPO, l.reduce((s, q) => s + costo(q), 0)) + FINALE);
const TROPPO = 200; // oltre questi secondi ogni pezzo si accorcia
// Con una durata scelta: i pezzi che ci stanno a un passo ancora bello da vedere. Se la persona ha scelto i pezzi restano tutti, e si corre
function entroI(T, S, dura) {
  if (!dura || (S && !S.auto)) return scelti(T, S); const k = dura <= 30 ? 0.3 : dura <= 60 ? 0.42 : dura <= 90 ? 0.6 : dura <= 120 ? 0.75 : 0.9; let tempo = dura - finaleDi(dura) - 2, l = [];
  for (let i = 0; i < 14; i++) { l = scelti(T, null, tempo, k); if (l.length < 2 || misura(l.map((z) => intera(z.q)), dura).k >= k * 0.8) break; tempo *= 0.86; } return l;
}
const intera = ({ g, t, prima = 0 }, tit = '', sotto = '') => pezzo(g, t, 0, 1, prima, tit, sotto);
// Quello che serve al foglio delle scelte: quali pezzi metterebbe l'app in quel tempo, e quanto verrebbe lungo con quelli accesi
export const daSola = (T, dura = 0) => new Set(entroI(T, null, dura).map((z) => z.q.ch));
export const quantoDura = (l, dura = 0) => (dura ? misura(l.map((q) => intera(q)), dura).s : durata3D(l));
// Tutti i viaggi di un anno, uno dietro l'altro. A ogni pezzo resta attaccato il suo viaggio
export const viaggiDi = (anno) => dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter(({ v, d }) => d.dal && d.dal.startsWith(anno) && d.dal <= oggi() && viaggioVero(v)).sort((a, b) => a.d.dal.localeCompare(b.d.dal) || String(a.d.al).localeCompare(String(b.d.al))).map((q) => q.v);
export async function tratteAnno(anno) { const T = [], visti = new Set(); for (const v of viaggiDi(anno)) for (const q of await tratte3D(v)) { const chi = `${q.g}|${Math.round(q.t.o)}|${q.t.m}`; if (visti.has(chi)) continue; visti.add(chi); /* due viaggi che si toccano nello stesso giorno */ T.push({ ...q, v, ch: `${v.id}|${q.ch}` }); } return T; }
export const siPuoAnno3D = (anno) => viaggiDi(anno).some((v) => (v.mosse || []).some((q) => q.p && q.m !== 'aereo' && q.km > 1));
// Per il foglio delle scelte: le voci, e quali metterebbe l'app da sola
export async function voci3D(v, anno = '', dura = 0, g = '') { const T = g ? await tratteGiorno(g, pezzi1.get(g)) : anno ? await tratteAnno(anno) : await tratte3D(v), app = daSola(T, dura); return T.map((q) => ({ ...q, m: q.t.m, km: q.t.km, da: { n: partenza(q.t) }, a: { n: arrivo(q.t) }, app: app.has(q.ch) })); }
// tempo: quanti secondi si hanno, finale escluso. S: cosa ha scelto la persona, durata compresa. T: le tratte, se si hanno già (un anno intero)
export async function tappeDi(v, S = null, tempo = 90, T = null) {
  const dura = (S && S.dura) || 0, fila = !!T; T = T || await tratte3D(v); const presi = dura ? entroI(T, S, dura) : scelti(T, S, tempo, fila ? 0.7 : 1), via = S && !S.auto ? S.via : new Set(); if (!presi.length) return []; let km = 0; T.forEach((q) => { km += q.salto; q.prima = km; if (!via.has(q.ch)) km += q.t.km; }); // spento dalla persona vuol dire fuori anche dal conto
  if (dura) tempo = dura - finaleDi(dura) - 2; let speso = dura ? misura(presi.map((z) => intera(z.q)), 0).s - 15 : presi.reduce((s, z) => s + costo(z.q), 0); const vic = new Map(), stretto = dura ? 1 : limita(TROPPO / speso, 0.5, 1); // dove si scende a guardare da vicino, finché c'è tempo
  const lunghe = presi.filter((z) => z.q.t.km > LUNGA && !['aereo', 'nave', 'metro'].includes(z.q.t.m)), piano = []; if (lunghe[0]) piano.push([lunghe[0], 'parte'], [lunghe[0], 'arriva']); lunghe.slice().sort((a, b) => b.q.t.km - a.q.t.km).forEach((z) => { if (z.q.t.km > 110) piano.push([z, 'bello']); }); if (lunghe.length > 1) piano.push([lunghe[lunghe.length - 1], 'arriva']); piano.forEach(([z, che]) => { const c = che === 'bello' ? 19 : 11; if (speso + c > tempo) return; speso += c; vic.set(z, [...(vic.get(z) || []), che]); });
  const parti = []; let ora = null; for (const z of presi) { const { g, t, prima, trek } = z.q, dest = arrivo(t), qui = aPiedi(t.m) ? meta(t.punti) : ''; let tit = t.m === 'aereo' ? [partenza(t), dest].filter(Boolean).join(' – ') || nome(t) : aPiedi(t.m) ? [dico(trek ? 'Trekking' : NOMI[t.m]), qui].filter(Boolean).join(', ') : dest ? tx`${nome(t)}, verso ${dest}` : nome(t), sotto = giorno(g); if (z.q.v && z.q.v !== ora) { ora = z.q.v; [tit, sotto] = [ora.nome, tit]; } /* in un anno, il primo pezzo di ogni viaggio porta il nome del viaggio */ parti.push(...(vic.has(z) ? await dividi(g, t, prima, vic.get(z), tit, sotto) : [pezzo(g, t, 0, 1, prima, tit, sotto)])); } if (stretto < 1) parti.forEach((p) => { p.corsa = Math.max(3.6, p.corsa * stretto); }); return parti;
}
export async function apriViaggio3D(v) {
  if (!puo('3d')) return chiusa('3d');
  avviso('Metto in fila il viaggio…'); const quale = { viaggio: v.id, tre: true }, S = sceltaDi(quale), T = await tratte3D(v), parti = await tappeDi(v, S), rifai = (f) => { chiudiFoglio(f); apriViaggio3D(v); };
  if (!parti.length) { if (T.length) { avviso('Hai spento tutto: scegli almeno uno spostamento'); apriMontaggio(quale, () => apriViaggio3D(v)); return null; } avviso('Di questo viaggio non ho le strade: qui il 3D non si può fare', { ms: 6000 }); return null; }
  const d = dateViaggio(v), n = d.dal && d.al ? Math.round((Date.parse(d.al) - Date.parse(d.dal)) / 864e5) + 1 : 0, p = passiDelViaggio(v.id), ult = parti[parti.length - 1], prima = parti[0], tolti = S.auto ? [] : T.filter((q) => S.via.has(q.ch)), meno = (m) => tolti.filter((q) => !m || q.t.m === m).reduce((s, q) => s + q.t.km, 0); prima.sotto = [prima.titolo, prima.sotto].filter(Boolean).join(', '); prima.titolo = v.nome;
  const fine = riepilogo(parti, ult); parti.push(fine); Object.assign(fine, { kmTutti: Math.max(0, kmMosse(v) - meno()), totali: [n > 1 ? [String(n), 'giorni'] : null, ...perMezzo(v.mosse || []).map((z) => ({ ...z, km: z.km - meno(z.m) })).filter((z) => z.km >= 1).slice(0, 4).map((z) => [`${quanti(z.km)} km`, dico(MEZZI[z.m]).toLowerCase()]), p && p.n ? [quanti(p.n), 'passi'] : null].filter(Boolean) });
  return apriSorvolo({ parti, dura: S.dura, scegli: { solo: T.length < 2, fuori: S.auto ? T.length - daSola(T, S.dura).size : T.length - scelti(T, S).length, apri: (f) => apriMontaggio(quale, () => rifai(f)) } });
}
// Un anno intero in 3D: i pezzi migliori di ogni viaggio, in fila
export async function apriAnno3D(anno) {
  if (!puo('3d')) return chiusa('3d');
  avviso(tx`Metto in fila il ${anno}…`); const quale = { anno, tre: true }, S = sceltaDi(quale), T = await tratteAnno(anno), parti = await tappeDi(null, S, 90, T), rifai = (f) => { chiudiFoglio(f); apriAnno3D(anno); };
  if (!parti.length) { if (T.length) { avviso('Hai spento tutto: scegli almeno uno spostamento'); apriMontaggio(quale, () => apriAnno3D(anno)); return null; } avviso('Di quest\'anno non ho le strade: qui il 3D non si può fare', { ms: 6000 }); return null; }
  const fuori = S.auto ? [] : T.filter((q) => S.via.has(q.ch)), meno = (m) => fuori.filter((q) => restano.includes(q.v) && (!m || q.t.m === m)).reduce((s, q) => s + q.t.km, 0), restano = viaggiDi(anno).filter((v) => T.some((q) => q.v === v && !fuori.includes(q))), mosse = restano.flatMap((v) => v.mosse || []), paesi = new Set(restano.flatMap((v) => v.paesi || []).filter((k) => info(k).n)), prima = parti[0];
  prima.sotto = [prima.titolo, prima.sotto].filter(Boolean).join(', '); prima.titolo = tx`Il mio ${anno}`; const fine = riepilogo(parti, parti[parti.length - 1]); parti.push(fine);
  Object.assign(fine, { kmTutti: Math.max(0, restano.reduce((s, v) => s + kmMosse(v), 0) - meno()), totali: [[String(restano.length), restano.length === 1 ? 'viaggio' : 'viaggi'], paesi.size ? [String(paesi.size), paesi.size === 1 ? 'paese' : 'paesi'] : null, ...perMezzo(mosse).map((z) => ({ ...z, km: z.km - meno(z.m) })).filter((z) => z.km >= 1).slice(0, 4).map((z) => [`${quanti(z.km)} km`, dico(MEZZI[z.m]).toLowerCase()])].filter(Boolean) });
  return apriSorvolo({ parti, dura: S.dura, scegli: { solo: T.length < 2, fuori: S.auto ? T.length - daSola(T, S.dura).size : T.length - scelti(T, S).length, apri: (f) => apriMontaggio(quale, () => rifai(f)) } });
}
// Una giornata in 3D: i suoi spostamenti uno dietro l'altro, con il mezzo di ognuno, e alla fine tutta la giornata dall'alto
const pezzi1 = new Map(); // giorno → racconto di cui si sta facendo il 3D: il foglio delle scelte deve vedere gli stessi pezzi
export async function apriGiorno3D(g, r = null) {
  avviso('Metto in fila la giornata…'); if (r) pezzi1.set(g, r); else pezzi1.delete(g); const quale = { giorno: g, tre: true }, S = sceltaDi(quale), T = await tratteGiorno(g, r), parti = await tappeDi(null, S, 90, T), rifai = (f) => { chiudiFoglio(f); apriGiorno3D(g, r); };
  if (!parti.length) { if (T.length) { avviso('Hai spento tutto: scegli almeno uno spostamento'); apriMontaggio(quale, () => apriGiorno3D(g, r)); return null; } avviso('Di questo giorno non ho le strade: qui il 3D non si può fare', { ms: 6000 }); return null; }
  const tutte = r ? r.l : (await racconta(g)).l, tolti = S.auto ? [] : T.filter((q) => S.via.has(q.ch)), km = {}; tutte.forEach((t) => { km[t.m] = (km[t.m] || 0) + t.km; }); tolti.forEach((q) => { km[q.t.m] -= q.t.km; });
  const voci = Object.entries(km).filter(([, k]) => k >= 0.1).sort((a, b) => b[1] - a[1]), passi = tolti.length || (r && r.parte) ? 0 : passiDi(g), da = Math.min(...tutte.map((t) => t.o)), a = Math.max(...tutte.map((t) => t.o + t.min)), fine = riepilogo(parti, parti[parti.length - 1]), detto = (k) => `${k < 10 ? k.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(k)} km`; parti.push(fine);
  Object.assign(fine, { kmTutti: voci.reduce((s, [, k]) => s + k, 0), totali: [...voci.slice(0, 4).map(([m, k]) => [detto(k), dico(MEZZI[m] || 'Spostamento').toLowerCase()]), passi ? [quanti(passi), 'passi'] : null, tutte.some((t) => t.circa) || voci.length > 3 ? null : [`${ore1(da)} – ${ore1(a)}`, 'dalla prima all\'ultima strada']].filter(Boolean) });
  return apriSorvolo({ parti, dura: S.dura, scegli: { solo: T.length < 2, fuori: S.auto ? T.length - daSola(T, S.dura).size : T.length - scelti(T, S).length, apri: (f) => apriMontaggio(quale, () => rifai(f)) } });
}
const ore1 = (m) => `${Math.floor((((m % 1440) + 1440) % 1440) / 60)}:${String(Math.floor((((m % 1440) + 1440) % 1440) % 60)).padStart(2, '0')}`;
