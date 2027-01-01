// Le case del 3D: pianta e altezza di ogni edificio vero lungo il percorso, coi tetti del colore che hanno nella foto. Dove l'altezza non è scritta sulla mappa si stima da quanto è fitto il quartiere.
// Dati di OpenStreetMap, dai riquadri di OpenFreeMap: si chiedono i riquadri di mappa, mai il percorso.
import { limita } from './base.js';
import { modelloRiquadri } from './strade.js';

const Z = 14, N = 2 ** Z, tempo1 = (ms) => (AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined), respira = () => new Promise((ok) => { setTimeout(ok); });
// ---------- Leggere un riquadro ----------
// Torna le forme di uno strato: [{ o: { chiave: valore }, a: [anelli di [x, y] da 0 a 1] }]
// tipo: 3 le superfici, 1 i punti
export function forme(b, strato, tipo = 3) {
  let i = 0; const V = new DataView(b.buffer, b.byteOffset, b.byteLength), num = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, salta = (t) => { if (t === 0) num(); else if (t === 1) i += 8; else if (t === 2) { const n = num(); i += n; } else if (t === 5) i += 4; else throw new Error('riquadro'); }, zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
  const campi = (fine, fai) => { while (i < fine) { const k = num(), t = k & 7, e = i; if (!fai(k >> 3, t)) { i = e; salta(t); } } i = fine; }, testo = () => { const n = num(), s = new TextDecoder().decode(b.subarray(i, i + n)); i += n; return s; }, lista = () => { const n = num() + i, l = []; while (i < n) l.push(num()); return l; }, o = [];
  campi(b.length, (k, t) => {
    if (k !== 3 || t !== 2) return false; const fine = num() + i; let nome = '', lato = 4096; const K = [], W = [], F = []; campi(fine, (q, w) => {
      if (q === 1) { nome = testo(); return true; } if (nome && nome !== strato) { i = fine; return true; }
      if (q === 2 && w === 2) { const f = num() + i, x = { t: [] }; campi(f, (a) => { if (a === 2) x.t = lista(); else if (a === 3) x.tipo = num(); else if (a === 4) x.g = lista(); else return false; return true; }); if (x.tipo === tipo && x.g) F.push(x); return true; }
      if (q === 3) { K.push(testo()); return true; } if (q === 5) { lato = num(); return true; }
      if (q === 4) { const f = num() + i; let v = null; campi(f, (a) => { if (a === 1) v = testo(); else if (a === 2) { v = V.getFloat32(i, true); i += 4; } else if (a === 3) { v = V.getFloat64(i, true); i += 8; } else if (a === 6) v = zz(num()); else v = num(); return true; }); W.push(v); return true; } return false;
    }); if (nome !== strato) return true;
    F.forEach((x) => { const p = {}, A = []; for (let j = 0; j < x.t.length; j += 2) p[K[x.t[j]]] = W[x.t[j + 1]]; let X = 0, Y = 0, j = 0, l = null; while (j < x.g.length) { const c = x.g[j++], n = c >> 3; if ((c & 7) === 7) continue; for (let r = 0; r < n; r++) { X += zz(x.g[j++]); Y += zz(x.g[j++]); if ((c & 7) === 1) A.push((l = [])); l.push([X / lato, Y / lato]); } } o.push({ o: p, a: A }); }); return true;
  }); return o;
}
// ---------- Geometria ----------
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
const gira = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
// Un tetto piano diviso in triangoli. fuori in senso antiorario, buchi in senso orario; torna i punti e i triangoli
export function triangoli(fuori, buchi = []) {
  let P = fuori.slice(); buchi.forEach((b) => { let m = 1e18, x = 0, y = 0; P.forEach((p, i) => b.forEach((q, j) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < m) { m = d; x = i; y = j; } })); P = [...P.slice(0, x + 1), ...b.slice(y), ...b.slice(0, y + 1), ...P.slice(x)]; }); // un taglio fino al buco: il contorno resta uno solo
  const l = P.map((_, i) => i), T = []; let giri = 0; while (l.length > 3 && giri < l.length) {
    const n = l.length, k = giri % n, ia = l[(k + n - 1) % n], ib = l[k], ic = l[(k + 1) % n], a = P[ia], b = P[ib], c = P[ic], g = gira(a, b, c); let orecchio = g > 1e-9; if (orecchio) for (const q of l) { const p = P[q]; if (q === ia || q === ib || q === ic || p === a || p === b || p === c) continue; if (gira(a, b, p) >= 0 && gira(b, c, p) >= 0 && gira(c, a, p) >= 0) { orecchio = false; break; } }
    if (orecchio || Math.abs(g) <= 1e-9) { if (orecchio) T.push(ia, ib, ic); l.splice(k, 1); giri = Math.max(0, k - 1); let s = 0; if (giri >= l.length) giri = s; l.push(...l.splice(0, giri)); giri = 0; } else giri++;
  } if (l.length === 3) T.push(...l); return { P, T };
}
// ---------- Quali edifici ----------
// ril: il rilievo già pronto. P: il percorso nelle sue misure. quanti: al massimo. Torna [{ f, b buchi, h, m da che altezza parte, c centro, a area }]
export async function edificiVicini(ril, P, quanti, via = () => false) {
  const { u0, v0, K } = ril, R = 420, C = 70, vic = new Map(), ch = (a, b) => a * 100003 + b, L = [], riq = new Map(); P.forEach((p, i) => { const q = P[Math.max(0, i - 1)], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 50)); for (let k = 1; k <= n; k++) L.push([q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n]); });
  L.forEach((p, i) => { const capo = Math.min(i, L.length - 1 - i); for (const [dx, dy] of [[0, 0], [-500, -500], [500, -500], [-500, 500], [500, 500]]) { const k = `${Math.floor((u0 + (p[0] + dx) / K) * N)}/${Math.floor((v0 - (p[1] + dy) / K) * N)}`; if (!riq.has(k) || riq.get(k) > capo) riq.set(k, capo); } const a = Math.floor(p[0] / C), b = Math.floor(p[1] / C), r = Math.ceil(R / C); for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) { const d = Math.hypot((a + x + 0.5) * C - p[0], (b + y + 0.5) * C - p[1]), k = ch(a + x, b + y); if (d < R && !(vic.get(k) <= d)) vic.set(k, d); } });
  const fila = [...riq].sort((a, b) => a[1] - b[1]).slice(0, 48).map((q) => q[0]), u = await modelloRiquadri(), tutti = [], punti = []; // le strade lunghe passano nei campi: prima si guardano le città ai due capi
  const coda = fila.slice(), uno = async () => { while (coda.length && !via()) { const k = coda.shift(), [X, Y] = k.split('/').map(Number); try { const r = await fetch(u.replace('{z}', Z).replace('{x}', ((X % N) + N) % N).replace('{y}', Y), { signal: tempo1(9000) }); if (!r.ok) continue; const dati = new Uint8Array(await r.arrayBuffer()), l = forme(dati, 'building'); forme(dati, 'poi', 1).forEach(({ o: q, a }) => { const n = q['name:latin'] || q.name, peso = Math.max(PESI[q.subclass] || 0, PESI[q.class] || 0); if (n && n.length < 34 && peso && a[0]) punti.push({ n, peso: peso + (q.rank > 0 ? Math.max(0, 1.5 - q.rank / 12) : 0), x: ((X + a[0][0][0]) / N - u0) * K, y: (v0 - (Y + a[0][0][1]) / N) * K }); }); await respira(); l.forEach((e) => tutti.push([X, Y, e])); } catch (e) { /* un riquadro che manca: lì niente case */ } } }; await Promise.all(Array.from({ length: 6 }, uno)); if (via()) return [];
  const o = [], pieno = new Map(); tutti.forEach(([X, Y, { o: q, a }]) => {
    if (q.hide_3d) return; let segno = 0, ora = null; const nuovo = () => { if (ora) o.push(ora); ora = null; }; a.forEach((r0) => {
      if (r0.length < 3) return; let r = r0.map(([x, y]) => [((X + x) / N - u0) * K, (v0 - (Y + y) / N) * K]); r = r.filter((p, i) => { const z = r[(i + 1) % r.length]; return Math.abs(p[0] - z[0]) + Math.abs(p[1] - z[1]) > 0.35; }); if (r.length < 3) return; if (r.length > 120) { const k = Math.ceil(r.length / 120); r = r.filter((_, i) => i % k === 0); } const A = area(r), s = Math.sign(A); if (!s) return; if (!segno) segno = s;
      if (s === segno) { nuovo(); if (Math.abs(A) < 14) return; const c = [0, 1].map((k) => r.reduce((m, p) => m + p[k], 0) / r.length); ora = { f: A > 0 ? r : r.reverse(), b: [], c, a: Math.abs(A), h: +q.render_height || 5, m: +q.render_min_height || 0, k: ch(Math.floor(c[0] / C), Math.floor(c[1] / C)) }; pieno.set(ora.k, (pieno.get(ora.k) || 0) + ora.a); } else if (ora && ora.b.length < 4 && Math.abs(A) > 30) ora.b.push(A < 0 ? r : r.reverse());
    }); nuovo();
  });
  const alti = o.filter((e) => e.h > e.m && vic.has(e.k)); alti.forEach((e) => { const caso = Math.abs(Math.sin(e.c[0] * 12.9898 + e.c[1] * 78.233) * 43758.5453) % 1; e.caso = caso; if (e.h === 5 && !e.m) e.h = e.a < 38 ? 3 : (5.5 + 11 * limita((pieno.get(e.k) || 0) / (C * C * 0.45), 0, 1)); e.v = vic.get(e.k) - Math.min(260, e.h * 5); }); return Object.assign(alti.sort((a, b) => a.v - b.v).slice(0, quanti), { monumenti: scegliMonumenti(ril, P, punti) });
}
// Il rilievo in pianura è un po' accentuato: le case lo sono molto meno, sennò sembrano tutte torri
export const altezze = (ril) => Math.min(ril.tira, 1.2);
// ---------- I monumenti ----------
// Quelli che la mappa conosce per nome, vicini al percorso: pochi, i più importanti, e mai due insieme
const PESI = { castle: 6, monument: 6, ruins: 5, archaeological_site: 5, attraction: 5, museum: 4, cathedral: 6, fort: 5, city_gate: 5, palace: 6, tower: 4, theatre: 3, stadium: 3, townhall: 3, place_of_worship: 2, memorial: 1 };
function scegliMonumenti(ril, P, tutti) {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const tot = s[s.length - 1] || 1, o = [];
  tutti.forEach(({ n, peso, x, y }) => { let m = 1e9, u = 0; const D = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], dx = P[i][0] - a[0], dy = P[i][1] - a[1], q = dx * dx + dy * dy, k = q ? limita(((x - a[0]) * dx + (y - a[1]) * dy) / q, 0, 1) : 0, d = Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y); const qui = (s[i - 1] + (s[i] - s[i - 1]) * k) / tot; D.push([d, qui]); if (d < m) { m = d; u = qui; } } const arriva = D.find((z) => z[0] < m + 110); if (arriva) u = limita((arriva[1] + u) / 2, arriva[1], arriva[1] + 0.06); // il nome compare quando ci si arriva, non solo nel punto più vicino
    if (m < 380) o.push({ n, x, y, u, voto: peso - m / 130 }); });
  const presi = [], tra = Math.max(0.1, 260 / tot); o.sort((a, b) => b.voto - a.voto).forEach((q) => { if (presi.length < 7 && q.voto > 0.6 && !presi.some((z) => z.n === q.n || Math.abs(z.u - q.u) < tra)) presi.push(q); }); return presi;
}
// ---------- Metterli nella scena ----------
// foto: la tela con la zona vista dall'alto, larga L metri. ombra: quanto è spostata l'ombra per ogni metro di altezza
export async function costruisci(ril, E, foto, L, via = () => false) {
  const tira = altezze(ril), S = ril.S, n = foto ? foto.width : 0, D = foto ? foto.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, n, n).data : null, pv = [], pi = [], ov = [], oi = [], muri = [[222, 208, 186], [232, 222, 204], [214, 190, 160], [205, 200, 192], [226, 200, 168], [196, 184, 172]], lungo = limita(Math.hypot(S[0], S[1]) / S[2], 0, 3), sx = (-S[0] / Math.hypot(S[0], S[1])) * lungo, sy = (-S[1] / Math.hypot(S[0], S[1])) * lungo; let fatti = 0;
  const punto = (x, y, z, h, e, u, nx, ny, nz, col, tetto) => { pv.push([x, y, z, h, e.c[0], e.c[1], u, nx, ny, nz, tetto, col[0], col[1], col[2], e.caso * 255]); return pv.length - 1; };
  for (const e of E) {
    if (++fatti % 400 === 0) { await respira(); if (via()) return null; } let z = 1e9, somma = 0; e.f.forEach((p) => { const t = ril.terra(p[0], p[1]); z = Math.min(z, t); somma += t; }); const giu = z - 1, su = (somma / e.f.length - giu) + e.h * tira, da = e.m ? (somma / e.f.length - giu) + e.m * tira : 0;
    let col = [150, 92, 70]; if (D) { const i = Math.floor((e.c[0] / L + 0.5) * n), j = Math.floor((0.5 - e.c[1] / L) * n); if (i > 0 && j > 0 && i < n - 1 && j < n - 1) { const s = [0, 0, 0]; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < 3; k++) s[k] += D[((j + b) * n + i + a) * 4 + k] / 5; col = s.map((v, k) => limita(v * 0.8 + (e.h > 28 ? 150 : [172, 108, 84][k]) * 0.2 + 8, 30, 235)); } } const m = muri[Math.floor(e.caso * 5.99)].map((v, k) => v * 0.82 + col[k] * 0.18);
    for (const r of [e.f, ...e.b]) { let u = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, N1 = [dy / l, -dx / l, 0], a = punto(p[0], p[1], giu, da, e, u, ...N1, m, 0); punto(q[0], q[1], giu, da, e, u + l, ...N1, m, 0); punto(p[0], p[1], giu, su, e, u, ...N1, m, 0); punto(q[0], q[1], giu, su, e, u + l, ...N1, m, 0); pi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); u += l; }); }
    // una casa piccola ha il tetto a falde, le altre piano
    const f = e.f, tondo = f.length <= 6 && f.length > 3 && !e.b.length && e.a > 40 && e.a < 620 && e.h < 26 && f.every((p, i) => gira(p, f[(i + 1) % f.length], f[(i + 2) % f.length]) > 0); const { P, T } = triangoli(f, e.b);
    if (tondo) { const alto = Math.min(4, Math.sqrt(e.a) * 0.2) * tira; f.forEach((p, i) => { const q = f[(i + 1) % f.length], a = [q[0] - p[0], q[1] - p[1], 0], b = [e.c[0] - p[0], e.c[1] - p[1], alto], w = [a[1] * b[2], -a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...w) || 1, N1 = w.map((v) => v / l), k = punto(p[0], p[1], giu, su, e, 0, ...N1, col, 1); punto(q[0], q[1], giu, su, e, 0, ...N1, col, 1); punto(e.c[0], e.c[1], giu, su + alto, e, 0, ...N1, col, 1); pi.push(k, k + 1, k + 2); }); }
    else { const k = pv.length; P.forEach((p) => punto(p[0], p[1], giu, su, e, 0, 0, 0, 1, col, 1)); T.forEach((i) => pi.push(k + i)); }
    // l'ombra per terra: ogni muro si stende dalla parte opposta al sole
    const H = Math.min(e.h * tira, 110), o = (p, k) => { const x = p[0] + sx * H * k, y = p[1] + sy * H * k; ov.push(x, y, ril.terra(x, y) + 0.9); return ov.length / 3 - 1; }; if (!e.m) { f.forEach((p, i) => { const q = f[(i + 1) % f.length], a = o(p, 0); o(q, 0); o(p, 1); o(q, 1); oi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }); const k = ov.length / 3; P.forEach((p) => o(p, 1)); T.forEach((i) => oi.push(k + i)); }
  }
  const buf = new ArrayBuffer(pv.length * 36), F = new Float32Array(buf), B = new Uint8Array(buf), J = new Int8Array(buf); pv.forEach((p, i) => { F.set(p.slice(0, 7), i * 9); const k = i * 36 + 28; J[k] = p[7] * 127; J[k + 1] = p[8] * 127; J[k + 2] = p[9] * 127; J[k + 3] = p[10] * 127; for (let c = 0; c < 4; c++) B[k + 4 + c] = p[11 + c]; }); return { buf, ix: new Uint32Array(pi), monumenti: (E.monumenti || []).map((q) => { let h = 12; E.forEach((e) => { if (Math.hypot(e.c[0] - q.x, e.c[1] - q.y) < Math.max(12, Math.sqrt(e.a) * 0.6)) h = Math.max(h, e.h); }); return { n: q.n, u: q.u, p: [q.x, q.y, ril.terra(q.x, q.y) + h * tira + 4] }; }), ombre: new Float32Array(ov), io: new Uint32Array(oi), quanti: E.length };
}
// ---------- Il disegno ----------
export const EV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in float h; layout(location=2) in vec3 cu; layout(location=3) in vec4 n; layout(location=4) in vec4 tinta; uniform mat4 uM; uniform vec3 uC; uniform vec4 uQui; uniform float uL, uTaglio; uniform sampler2D uNorm; out vec3 vN, vP, vB; out float vS, vH, vU, vT, vCaso;
void main() { float a = h; vec2 dir = uC.xy - uQui.xy; float lontana = max(length(dir), 1.0); dir /= lontana; vec2 v = cu.xy - uQui.xy; float s = dot(v, dir), l = abs(dot(v, vec2(-dir.y, dir.x))), largo = max(26.0, uQui.w) + max(s, 0.0) * 0.12;
  // le case fra la camera e chi si muove si abbassano quel tanto che basta per vederlo
  float tetto = max(4.0, uQui.z - p.z + max(s - 12.0, 0.0) * (uC.z - uQui.z) / lontana * 0.75), dentro = uTaglio * (1.0 - smoothstep(largo, largo + 45.0, l)) * smoothstep(-largo - 30.0, -largo, s); a = mix(a, min(a, tetto), dentro);
  vP = p + vec3(0.0, 0.0, a); vN = n.xyz; vT = n.w; vH = a; vU = cu.z; vB = tinta.rgb; vCaso = tinta.a; vS = texture(uNorm, vec2(cu.x / uL + 0.5, 0.5 - cu.y / uL)).b; gl_Position = uM * vec4(vP, 1.0); }`;
export const EF = ({ ARIA, RUMORE, NUVOLE }) => `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp usampler2D; in vec3 vN, vP, vB; in float vS, vH, vU, vT, vCaso; uniform vec3 uLuce, uOmbra; uniform vec2 uManto; uniform float uZ0, uEspo, uTira, uL, uHaFoto; uniform vec3 uGuad; uniform sampler2D uFoto; uniform sampler2DArray uFini; uniform usampler2D uIndice; uniform vec4 uGriglia; out vec4 col;
${ARIA}
${RUMORE}
${NUVOLE}
void main() { vec3 N = normalize(vN), b = pow(vB, vec3(1.45)) * uEspo; float d = distance(vP, uC), lucido = 0.0;
  if (vT < 0.5) { vec2 q = vec2(vU / 2.9, vH / (3.3 * uTira)), w = fwidth(q); float vicino = 1.0 - smoothstep(0.30, 0.75, max(w.x, w.y)); if (vicino > 0.01) { vec2 f = fract(q), e = max(w, vec2(0.02)); float fin = smoothstep(0.27 - e.x, 0.27 + e.x, f.x) * (1.0 - smoothstep(0.73 - e.x, 0.73 + e.x, f.x)) * smoothstep(0.25 - e.y, 0.25 + e.y, f.y) * (1.0 - smoothstep(0.78 - e.y, 0.78 + e.y, f.y)); lucido = fin * vicino; b = mix(b, b * vec3(0.26, 0.30, 0.36), lucido * 0.85); } else b *= 0.86; b *= mix(0.62, 1.0, smoothstep(0.0, 9.0, vH)); }
  else { // il tetto è quello vero, dalla foto dall'alto: la più fine che c'è
    if (uHaFoto > 0.5) { b = texture(uFoto, vec2(vP.x / uL + 0.5, 0.5 - vP.y / uL), -0.5).rgb; if (uGriglia.w > 0.0) { vec2 gq = vec2(vP.x, -vP.y) * uGriglia.x + uGriglia.yz; ivec2 c = ivec2(floor(gq)); if (all(greaterThanEqual(c, ivec2(0))) && all(lessThan(c, ivec2(uGriglia.w)))) { uint k = texelFetch(uIndice, c, 0).r; if (k > 0u) b = textureGrad(uFini, vec3(clamp(fract(gq), 0.002, 0.998), float(k - 1u)), dFdx(gq), dFdy(gq)).rgb; } } b = pow(b * uGuad, vec3(1.45)) * uEspo; } if (uManto.x > 0.0) b = mix(b, vec3(0.80, 0.84, 0.90), 0.85 * uManto.x * smoothstep(uManto.y - 170.0, uManto.y + 170.0, vP.z + uZ0)); }
  float s = max(0.0, dot(N, uS)) * vS * mix(0.30, 1.0, nuvole(vP)); vec3 V = (vP - uC) / d, o = b * (uOmbra * (vT < 0.5 ? vec3(1.55, 1.38, 1.18) : vec3(0.72 + 0.28 * N.z)) + uLuce * s); o += cielo(reflect(V, N) * vec3(1.0, 1.0, 0.0) + vec3(0.0, 0.0, 0.25)) * lucido * 0.10; float neb = 1.0 - exp(-pow(d / uNebbia, 1.35)); o = mix(o, cielo(normalize(vec3(V.xy, max(V.z, 0.03)))) * 0.92, neb); col = vec4(pellicola(o), 1.0); }`;
export const OV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 uM; uniform vec3 uC; out float vD; void main() { vec3 q = p + normalize(uC - p) * 2.0; vD = distance(p, uC); gl_Position = uM * vec4(q, 1.0); }`;
export const OF = `#version 300 es
precision highp float; in float vD; uniform float uForza; out vec4 col; void main() { col = vec4(0.0, 0.0, 0.0, uForza * (1.0 - smoothstep(2500.0, 7000.0, vD))); }`;
