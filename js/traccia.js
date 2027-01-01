// La strada fatta davvero. L'app, mentre ci si muove, segna un punto ogni due secondi: qui si puliscono, si capisce se si camminava o si era su un mezzo, e i giri per casa si buttano.
// Il percorso rado del diario (un punto ogni tanto) resta per i viaggi e per i giorni in cui la traccia non c'è.
import { distanzaKm } from './geo.js';

const MIN = 6e4, DA = 1, FINE = 2, RETE = 4;
// Sei numeri per punto: tempo, longitudine e latitudine in milionesimi, precisione e velocità in decimi, passi * 8 + segno
export function leggiTraccia(l) { const o = []; for (let i = 0; i + 5 < l.length; i += 6) { const g = ((l[i + 5] % 8) + 8) % 8, n = (l[i + 5] - g) / 8; o.push({ t: l[i], p: [l[i + 1] / 1e6, l[i + 2] / 1e6], pr: l[i + 3] / 10, v: l[i + 4] < 0 ? null : l[i + 4] / 10, n: n < 0 ? null : n, s: g & 3, rete: !!(g & RETE) }); } return o.sort((a, b) => a.t - b.t); }

// Ogni volta che ci si è mossi è un pezzo a sé: da quando si parte a quando ci si ferma
export function corse(P) {
  const o = []; let c = []; const chiudi = () => { if (c.length > 2) o.push(c); c = []; };
  P.forEach((q) => { const u = c[c.length - 1]; if (q.s === DA || (u && q.t - u.t > 7 * MIN)) chiudi(); c.push(q); if (q.s === FINE) chiudi(); }); chiudi(); return o;
}
// ---------- La pulizia ----------
// Un filtro che va avanti e poi torna indietro: ogni punto pesa per quanto il telefono ne era sicuro, e quelli impossibili non pesano niente.
// Torna gli stessi istanti con la posizione più probabile; via: il punto era sbagliato
export function liscia(C) {
  const n = C.length, c = Math.cos((C[0].p[1] * Math.PI) / 180) * 111320, X = C.map((q) => [(q.p[0] - C[0].p[0]) * c, (q.p[1] - C[0].p[1]) * 110570]), st = []; let x = [X[0][0], 0, X[0][1], 0], P = [Math.max(25, C[0].pr ** 2), 0, 25], salta = 0;
  // quanto può cambiare la velocità: poco a piedi, molto di più su un mezzo
  const svelto = C.map((q, i) => { let m = q.v || 0; for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) m = Math.max(m, C[k].v || 0); return m > 3.5; });
  for (let i = 0; i < n; i++) {
    const dt = i ? Math.max(0.2, Math.min(60, (C[i].t - C[i - 1].t) / 1e3)) : 0, a = svelto[i] ? 2.2 : 0.35, q = a * a, pa = [P[0] + 2 * dt * P[1] + dt * dt * P[2] + (q * dt ** 3) / 3, P[1] + dt * P[2] + (q * dt * dt) / 2, P[2] + q * dt], xa = [x[0] + x[1] * dt, x[1], x[2] + x[3] * dt, x[3]];
    const s = Math.max(4, C[i].pr * (C[i].rete ? 1.1 : 0.9)), R = s * s, S = pa[0] + R, ix = X[i][0] - xa[0], iy = X[i][1] - xa[2], lontano = (ix * ix + iy * iy) / S > 16; let via = false;
    if (lontano && salta < 4) { via = true; salta++; x = xa; P = pa; } else if (lontano) { x = [X[i][0], 0, X[i][1], 0]; P = [R, 0, 100]; salta = 0; st.push({ xa: null, x, P, via: false }); continue; } // dopo quattro di fila ha ragione il telefono: si riparte da lì
    else { salta = 0; const k0 = pa[0] / S, k1 = pa[1] / S; x = [xa[0] + k0 * ix, xa[1] + k1 * ix, xa[2] + k0 * iy, xa[3] + k1 * iy]; P = [pa[0] * (1 - k0), pa[1] * (1 - k0), pa[2] - k1 * pa[1]]; if (C[i].v != null && C[i].v < 0.3) { const z = 0.15, K = P[2] + z, a0 = P[1] / K, a1 = P[2] / K; x = [x[0] - a0 * x[1], x[1] * (1 - a1), x[2] - a0 * x[3], x[3] * (1 - a1)]; P = [P[0] - a0 * P[1], P[1] * (1 - a1), P[2] * (1 - a1)]; } } // fermo: la velocità è zero
    st.push({ xa, pa, dt, x, P, via });
  }
  const o = new Array(n); let xs = st[n - 1].x, Ps = st[n - 1].P; o[n - 1] = xs;
  for (let i = n - 2; i >= 0; i--) { const s = st[i], d = st[i + 1]; if (!d.xa) { xs = s.x; Ps = s.P; o[i] = xs; continue; } const A = s.P, B = d.pa, det = B[0] * B[2] - B[1] * B[1], F = [A[0] + d.dt * A[1], A[1], A[1] + d.dt * A[2], A[2]], g = [(F[0] * B[2] - F[1] * B[1]) / det, (F[1] * B[0] - F[0] * B[1]) / det, (F[2] * B[2] - F[3] * B[1]) / det, (F[3] * B[0] - F[2] * B[1]) / det], e = [xs[0] - d.xa[0], xs[1] - d.xa[1], xs[2] - d.xa[2], xs[3] - d.xa[3]]; xs = [s.x[0] + g[0] * e[0] + g[1] * e[1], s.x[1] + g[2] * e[0] + g[3] * e[1], s.x[2] + g[0] * e[2] + g[1] * e[3], s.x[3] + g[2] * e[2] + g[3] * e[3]]; o[i] = xs; }
  return C.map((q, i) => ({ ...q, p: [C[0].p[0] + o[i][0] / c, C[0].p[1] + o[i][2] / 110570], w: Math.hypot(o[i][1], o[i][3]), via: st[i].via }));
}
const lungo = (P, a = 0, b = P.length - 1) => { let k = 0; for (let i = a + 1; i <= b; i++) k += distanzaKm(P[i - 1].p, P[i].p); return k * 1e3; };
// ---------- A piedi, su un mezzo, fermo ----------
export function fasi(P) {
  const n = P.length, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + distanzaKm(P[i - 1].p, P[i].p) * 1e3); const coiPassi = P.some((q) => q.n > 0), N = [0]; for (let i = 1; i < n; i++) N.push(N[i - 1] + (P[i].n || 0));
  let l = []; for (let i = 0; i < n; i++) { let a = i, b = i; while (a > 0 && P[i].t - P[a - 1].t <= 14e3) a--; while (b < n - 1 && P[b + 1].t - P[i].t <= 14e3) b++; if (a === b) { if (a > 0) a--; if (b < n - 1) b++; } const s = Math.max(1, (P[b].t - P[a].t) / 1e3), v = (L[b] - L[a]) / s, k = (N[b] - N[a]) / s; const m = coiPassi ? (v > 6.5 || (v > 3.4 && k < 1.6) || (v > 1.3 && k < 0.35) ? 'mezzo' : v < 0.35 ? 'fermo' : 'piedi') : v > 3.4 ? 'mezzo' : v < 0.35 ? 'fermo' : 'piedi'; const u = l[l.length - 1]; if (u && u.m === m) u.b = i; else l.push({ m, a: u ? u.b : 0, b: i }); }
  const dura = (q) => (P[q.b].t - P[q.a].t) / 1e3, unisci = () => { l = l.reduce((o, q) => { const u = o[o.length - 1]; if (u && u.m === q.m) u.b = q.b; else o.push({ ...q }); return o; }, []); };
  // una corsetta non è un'auto; un semaforo, una coda o due passi svelti fra due pezzi di strada in auto sono ancora la stessa strada
  const giro = (se, come) => { l.forEach((q, i) => { if (se(q, l[i - 1], l[i + 1])) q.m = come; }); unisci(); };
  giro((q) => q.m === 'mezzo' && (dura(q) < 20 || L[q.b] - L[q.a] < 110), 'piedi'); giro((q, a, b) => q.m === 'fermo' && a && b && a.m === b.m && dura(q) < (a.m === 'mezzo' ? 420 : 300), 'mezzo?');
  l.forEach((q, i) => { if (q.m === 'mezzo?') q.m = l[i - 1].m; }); unisci(); const passiIn = (q) => N[q.b] - N[q.a];
  giro((q, a, b) => q.m !== 'mezzo' && a && b && a.m === 'mezzo' && b.m === 'mezzo' && (coiPassi ? passiIn(q) < 45 : dura(q) < 100), 'mezzo'); const spunti = (q) => { for (let i = q.a; i <= q.b; i++) if (P[i].v > 3.5) return true; return false; }; giro((q, a, b) => q.m === 'piedi' && (coiPassi || spunti(q)) && ((a && a.m === 'mezzo') || (b && b.m === 'mezzo')) && L[q.b] - L[q.a] > 60 && passiIn(q) < (L[q.b] - L[q.a]) * 0.3, 'mezzo'); // in coda si va piano, ma senza passi non si cammina
  giro((q) => q.m === 'fermo' && dura(q) < 40, 'piedi'); return l;
}
const giri = (P) => { const m = [...P.map((q) => q.pr)].sort((a, b) => a - b); return m[m.length >> 1] || 10; };
/** Una camminata è vera se porta da qualche parte: cucina, salotto e cucina no, duecento metri fino ai cassonetti sì. */
export function veraCamminata(P, passi) {
  const m = lungo(P); let largo = 0; for (const a of P) largo = Math.max(largo, distanzaKm(P[0].p, a.p) * 1e3); return m >= 90 && largo >= Math.max(40, giri(P) * 1.8) && (passi == null || passi >= m * 0.45);
}
// Dai punti fitti alle tratte: { m: 'piedi' | 'mezzo', P }, e da quando a quando la traccia racconta qualcosa
export function daTraccia(T) {
  const o = [], coperto = []; corse(T).forEach((C0) => {
    const fitta = C0.filter((q) => q.pr <= 60); let C = fitta.length >= C0.length * 0.5 ? fitta : C0; if (C.length < 3) return; C = liscia(C).filter((q) => !q.via); if (C.length < 3) return; coperto.push([C0[0].t, C0[C0.length - 1].t]); const coiPassi = C.some((q) => q.n != null);
    fasi(C).forEach((f) => { const P = C.slice(f.a, f.b + 1); if (f.m === 'fermo' || P.length < 3) return; const m = lungo(P); if (f.m === 'piedi') { if (veraCamminata(P, coiPassi ? P.slice(1).reduce((s, q) => s + (q.n || 0), 0) : null)) o.push({ m: 'piedi', P }); } else if (m >= 220) o.push({ m: 'mezzo', P }); });
  }); return { tratte: o, coperto };
}
const insieme = (a, b, l) => l.reduce((s, [x, y]) => s + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
// vicino: { visite, tratte } dal diario rado. Dove c'è la traccia vale lei; treni, metro, navi e aerei restano quelli riconosciuti prima, ma con la strada vera.
// mezzi: (punti con l'ora) → [{ a, b, m }], chi sa distinguere un treno da un'auto
// Al lavoro, in fiera, nel giardino di un amico si cammina tanto senza andare da nessuna parte. Quei passi contano, ma non sono spostamenti: niente strada sulla mappa, niente pezzi nella giornata, niente nei viaggi.
// Dove si sta a lungo (tre ore quel giorno) o si torna spesso (quattro giorni nelle ultime settimane) vale finché non ci si allontana di quattrocento metri.
// In qualunque altro posto, se ci si è stati almeno venti minuti, vale per chi gira lì attorno entro trecento metri e torna dov'era. Chi va da un posto a un altro si è spostato, anche di poco.
// Vicino a casa un'uscita corta è un'uscita: lì conta solo il cortile, o il girare in tondo.
const LI = 0.4, ATTORNO = 0.3, CORTILE = 0.08, ORA = 36e5;
export function sulPosto(P, visite, casa = null, m = 'piedi') {
  const a = P[0], off = -new Date(a.t).getTimezoneOffset() * 6e4, g = (t) => Math.floor((t + off) / 864e5), qui = visite.filter((v) => distanzaKm(v.p, a.p) < LI); if (!qui.length) return false; const v = qui.reduce((m1, z) => (z.b - z.a > m1.b - m1.a ? z : m1)), daCasa = !!casa && distanzaKm(casa, v.p) < 0.35;
  const oggi = g(a.t), da = oggi * 864e5 - off, ore = (l) => l.reduce((s, z) => s + Math.max(0, Math.min(z.b, da + 864e5) - Math.max(z.a, da)), 0) / ORA, giorni = new Set(qui.filter((z) => z.b - z.a >= ORA).flatMap((z) => [g(z.a), g(z.b)])).size;
  if (!daCasa && (ore(qui) >= 3 || giorni >= 4) && P.every((q) => distanzaKm(v.p, q.p) < LI)) return true;
  if (m !== 'piedi' || ore(qui.filter((z) => distanzaKm(z.p, a.p) < 0.15)) < 1 / 3) return false; const largo = P.reduce((x, q) => Math.max(x, distanzaKm(a.p, q.p)), 0), gira = lungo(P) / 1e3 > largo * 4, torna = distanzaKm(a.p, P[P.length - 1].p) < Math.max(0.04, largo * 0.35);
  return daCasa ? largo < CORTILE || (gira && largo < ATTORNO) : largo < ATTORNO && (gira || torna);
}
export function conTraccia(vicino, T, { mezzi = null, andamento = null, alleggerisci = (x) => x, casa = null } = {}) {
  if (!T.length) return vicino; const { tratte, coperto } = daTraccia(T); if (!coperto.length) return vicino; const off = (t) => -new Date(t).getTimezoneOffset(), tenute = [], occupato = [], posto = [];
  vicino.tratte.forEach((q) => {
    const quanto = insieme(q.a, q.b, coperto) / Math.max(1, q.b - q.a); if (!['treno', 'metro', 'tram', 'nave', 'aereo'].includes(q.m)) { if (quanto < 0.5) tenute.push(q); return; }
    occupato.push([q.a, q.b]); if (q.m !== 'aereo' && quanto > 0.6) { const P = T.filter((z) => z.t >= q.a && z.t <= q.b && z.pr <= 60); if (P.length > 20) { const L = liscia(P).filter((z) => !z.via).map((z) => z.p); tenute.push({ ...q, via: alleggerisci(L, q.m), fitta: 1 }); return; } } tenute.push(q);
  });
  tratte.forEach(({ m, P }) => {
    const a = P[0].t, b = P[P.length - 1].t; if (insieme(a, b, occupato) > (b - a) * 0.5) return; if (sulPosto(P, vicino.visite, casa, m)) { if (m === 'piedi') posto.push({ a, b, km: lungo(P) / 1e3, n: P.reduce((s, q) => s + (q.n || 0), 0), off: off(a) }); return; } const metti = (m1, Q) => { if (Q.length < 2) return; const pt = alleggerisci(Q.map((q) => q.p), m1); tenute.push({ m: m1, a: Q[0].t, b: Q[Q.length - 1].t, da: pt[0], al: pt[pt.length - 1], via: pt.slice(1, -1), km: lungo(Q) / 1e3, off: off(Q[0].t), fitta: 1, x: andamento ? andamento(Q, m1) : undefined }); };
    if (m === 'piedi') metti('piedi', P); else (mezzi ? mezzi(P) : [{ a: 0, b: P.length - 1, m: 'auto' }]).forEach((c) => metti(c.m, P.slice(c.a, c.b + 1)));
  });
  tenute.sort((x, y) => x.a - y.a); const mosse = tenute.filter((q) => q.fitta).map((q) => [q.a, q.b]); // una sosta con in mezzo una camminata sono due soste
  const visite = vicino.visite.flatMap((v) => mosse.reduce((o, [a, b]) => o.flatMap((z) => (b <= z.a || a >= z.b ? [z] : [{ ...z, b: a }, { ...z, a: b }].filter((x) => x.b - x.a >= 5 * MIN))), [v])); return { visite, tratte: tenute, posto };
}
