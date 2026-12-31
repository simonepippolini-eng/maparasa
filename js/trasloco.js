// Il cambio di indirizzo. La memoria del browser è legata all'indirizzo: qui si raccoglie tutto quello che l'app ha scritto (localStorage e IndexedDB, foto comprese) e lo si rimette uguale nella casa nuova.
// La pagina è trasloco.html, e serve in due modi. Nell'app Android il testo passa dal telefono: pezzi al vecchio indirizzo, metti() al nuovo. Nel browser la vecchia pagina apre la nuova e le parla.
// Al vecchio indirizzo non si cancella niente.
import { CASA } from './config.js';

const MIA = /^gev[.-]/, NOTI = ['gev-foto', 'gev-percorsi', 'gev-archivio', 'gev-salute'], PEZZO = 300000;
export const NUOVA = new URL(CASA).origin, VECCHIE = ['https://simonepippolini-eng.github.io'];
const promessa = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ko(r.error || new Error('memoria')); });
const finita = (t) => new Promise((ok, ko) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error || new Error('memoria')); });
async function quali() { try { return (await indexedDB.databases()).map((d) => d.name).filter((n) => MIA.test(n)); } catch (e) { return NOTI; } }
// Apre un archivio solo se c'è già
function apri(nome) { return new Promise((ok, ko) => { const r = indexedDB.open(nome); r.onupgradeneeded = () => r.transaction.abort(); r.onsuccess = () => ok(r.result); r.onerror = () => (r.error && r.error.name === 'AbortError' ? ok(null) : ko(r.error)); }); }

export async function raccogli() {
  const ls = {}, db = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MIA.test(k) && k !== 'gev.traslocato') ls[k] = localStorage.getItem(k); }
  for (const n of await quali()) { const d = await apri(n); if (!d) continue; const negozi = {}; for (const s of d.objectStoreNames) { const t = d.transaction(s, 'readonly'), o = t.objectStore(s), [k, v] = await Promise.all([promessa(o.getAllKeys()), promessa(o.getAll())]); negozi[s] = { chiave: o.keyPath, da: o.autoIncrement, righe: k.map((q, i) => [q, v[i]]) }; } db[n] = { v: d.version, negozi }; d.close(); }
  return { ls, db };
}
export const quante = (o) => Object.keys(o.ls).length + Object.values(o.db).reduce((s, d) => s + Object.values(d.negozi).reduce((a, q) => a + q.righe.length, 0), 0);
const pieno = (t) => { try { const d = JSON.parse(t || 'null'); return !!d && (Object.keys(d.paesi || {}).length + (d.viaggi || []).length + (d.posti || []).length > 0); } catch (e) { return false; } };
// Rimette tutto. Se nella casa nuova c'è già qualcosa non lo copre: i viaggi vecchi si uniscono alla prima apertura (app.js), il resto riempie solo i vuoti
export async function posa(o) {
  const gia = pieno(localStorage.getItem('gev.dati')); if (gia && pieno(o.ls['gev.dati'])) localStorage.setItem('gev.da-unire', o.ls['gev.dati']);
  for (const [k, v] of Object.entries(o.ls)) if (MIA.test(k) && (!gia || localStorage.getItem(k) === null)) localStorage.setItem(k, v);
  for (const [n, d] of Object.entries(o.db)) {
    if (!MIA.test(n)) continue; const r = indexedDB.open(n, d.v); r.onupgradeneeded = () => { for (const [s, q] of Object.entries(d.negozi)) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { ...(q.chiave ? { keyPath: q.chiave } : {}), autoIncrement: !!q.da }); }; const b = await promessa(r);
    for (const [s, q] of Object.entries(d.negozi)) { const t = b.transaction(s, 'readwrite'), z = t.objectStore(s), fine = finita(t), ci = new Map((await Promise.all([promessa(z.getAllKeys()), promessa(z.getAll())])).reduce((a, l) => a.map((x, i) => [x, l[i]])));
      for (const [k, v] of q.righe) { const u = ci.get(k); if (u === undefined) z.put(v, ...(q.chiave ? [] : [k])); else if (u && v && u.g && v.g && typeof u.g === 'object') z.put({ ...v, ...u, g: { ...v.g, ...u.g }, sporco: true }, ...(q.chiave ? [] : [k])); } await fine; }
    b.close();
  }
  const ora = await raccogli(), manca = [...Object.keys(o.ls).filter((k) => MIA.test(k) && ora.ls[k] === undefined), ...Object.entries(o.db).flatMap(([n, d]) => Object.entries(d.negozi).flatMap(([s, q]) => { const l = new Set((((ora.db[n] || {}).negozi || {})[s] || { righe: [] }).righe.map(([k]) => String(k))); return q.righe.filter(([k]) => !l.has(String(k))); }))]; if (manca.length) throw new Error(`mancano ${manca.length}`); return quante(o);
}
// ---------- In testo e ritorno, per passare dal telefono ----------
const in64 = (b) => new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.onerror = () => ko(f.error); f.readAsDataURL(b); }), da64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function inTesto(o) {
  const giu = async (x) => { if (x instanceof Blob) return { $blob: await in64(x), t: x.type }; if (x instanceof ArrayBuffer) return { $buf: await in64(new Blob([x])) }; if (ArrayBuffer.isView(x)) return { $vista: await in64(new Blob([x])), t: x.constructor.name }; if (Array.isArray(x)) return Promise.all(x.map(giu)); if (x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype) { const r = {}; for (const [k, v] of Object.entries(x)) r[k] = await giu(v); return r; } return x; };
  return JSON.stringify(await giu(o));
}
export function daTesto(t) {
  const VISTE = { Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
  return JSON.parse(t, (k, x) => { if (!x || typeof x !== 'object') return x; if (typeof x.$blob === 'string') return new Blob([da64(x.$blob)], { type: x.t || '' }); if (typeof x.$buf === 'string') return da64(x.$buf).buffer; if (typeof x.$vista === 'string' && VISTE[x.t]) return new VISTE[x.t](da64(x.$vista).buffer); return x; });
}

// ---------- La pagina ----------
const it = () => { try { const l = JSON.parse(localStorage.getItem('gev.lingua') || '""'); return l ? l === 'it' : /^it/i.test(navigator.language || 'it'); } catch (e) { return true; } };
const dillo = (a, b) => { const p = document.getElementById('detto'); if (p) p.textContent = it() ? a : b; };
async function perApp() {
  const S = window.__trasloco = { stato: 'comincio', n: 0, pezzi: [], errore: '' }, rotto = (e) => { console.warn('trasloco', e); S.errore = String((e && e.message) || e); S.stato = 'rotto'; };
  if (location.origin !== NUOVA) { try { const t = await inTesto(await raccogli()); for (let i = 0; i < t.length; i += PEZZO) S.pezzi.push(t.slice(i, i + PEZZO)); S.n = S.pezzi.length; S.stato = 'pronto'; } catch (e) { rotto(e); } return; }
  const l = []; S.metti = (i, s) => { l[i] = s; }; S.fine = (n) => { S.stato = 'poso'; Promise.resolve().then(async () => { if (l.length !== n || l.some((q) => typeof q !== 'string')) throw new Error('pezzi'); S.n = await posa(daTesto(l.join(''))); S.stato = 'fatto'; }).catch(rotto); }; S.stato = 'aspetto';
}
// La casa nuova, aperta dalla vecchia: dice che c'è, riceve, risponde. Si fida solo del vecchio indirizzo
function daBrowser() {
  const chi = window.opener; if (!chi || location.origin !== NUOVA) { location.replace('./'); return; } let preso = false; dillo('Porto qui le tue cose…', 'Bringing your things here…');
  const bussa = () => { if (!preso) { VECCHIE.forEach((o) => { try { chi.postMessage({ t: 'maparasa-pronto' }, o); } catch (e) { /* chiusa */ } }); setTimeout(bussa, 400); } }; setTimeout(() => { if (!preso) location.replace('./'); }, 20000);
  window.addEventListener('message', async (e) => { if (preso || e.source !== chi || !VECCHIE.includes(e.origin) || !e.data || e.data.t !== 'maparasa-dati') return; preso = true; try { const n = await posa(e.data.o); chi.postMessage({ t: 'maparasa-fatto', n }, e.origin); dillo('Fatto.', 'Done.'); setTimeout(() => location.replace('./'), 600); } catch (q) { console.warn('trasloco', q); chi.postMessage({ t: 'maparasa-rotto' }, e.origin); dillo('Non ci sono riuscito. Le tue cose sono ancora al vecchio indirizzo: torna lì e riprova.', 'That didn\'t work. Your things are still at the old address: go back and try again.'); } }); bussa();
}
if (/\/trasloco\.html$/.test(location.pathname)) { if (location.hash === '#app') perApp(); else daBrowser(); }
