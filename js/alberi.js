// Gli alberi del 3D: da vicino un tronco e ciuffi di foglie veri (una figura disegnata qui, ritagliata foglia per foglia), da lontano una chioma sola con la stessa luce.
// Dove stanno e di che colore sono lo dice la foto dall'aereo (bosco, in rilievo.js).
const caso = (x) => () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };

// La figura: a sinistra un ciuffo di latifoglia, a destra un ramo d'abete. Nel colore c'è solo il chiaroscuro: la tinta la mette la foto
export function figuraFoglie(g) {
  const N = 256, c = document.createElement('canvas'); c.width = N * 2; c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), s = caso(11), to = (v, k = 0) => `rgb(${Math.round(v * (1 + k))},${Math.round(v)},${Math.round(v * (0.82 - k))})`;
  // rametti e foglie a punta, dalle più in ombra alle più in luce
  x.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = s() * 6.283; x.strokeStyle = 'rgb(70,60,48)'; x.lineWidth = 3; x.beginPath(); x.moveTo(N / 2, N / 2); x.quadraticCurveTo(N / 2 + Math.cos(a + 0.4) * 50, N / 2 + Math.sin(a + 0.4) * 50, N / 2 + Math.cos(a) * 96, N / 2 + Math.sin(a) * 96); x.stroke(); }
  for (let i = 0; i < 250; i++) { const k = i / 250, a = s() * 6.283, r = Math.sqrt(s()) * 106, l = 15 + s() * 12, w = l * (0.30 + s() * 0.14); x.save(); x.translate(N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r); x.rotate(a + (s() - 0.5) * 2.4); x.fillStyle = to(86 + k * 100 + s() * 50, (s() - 0.5) * 0.16); x.beginPath(); x.moveTo(-l * 0.55, 0); x.quadraticCurveTo(0, -w, l * 0.55, 0); x.quadraticCurveTo(0, w, -l * 0.55, 0); x.fill(); x.strokeStyle = 'rgba(40,40,30,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-l * 0.5, 0); x.lineTo(l * 0.5, 0); x.stroke(); x.restore(); }
  x.save(); x.translate(N, 0); x.beginPath(); x.rect(2, 2, N - 4, N - 4); x.clip(); const ago = (px, py, a, l, v) => { x.strokeStyle = to(v, -0.05); x.lineWidth = 2.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); };
  const ramo = (px, py, a, l, v) => { x.strokeStyle = 'rgb(74,58,44)'; x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); for (let k = 0; k <= l; k += 3.2) for (const d of [-1, 1]) ago(px + Math.cos(a) * k, py + Math.sin(a) * k, a + d * (0.75 + s() * 0.4), 15 + s() * 9, v + s() * 60); };
  for (let k = 0; k < 9; k++) { const y = 14 + k * 24, l = 112 * (1 - k / 10.5); for (const d of [-1, 1]) ramo(N / 2, y, Math.PI / 2 - d * 1.02, l, 90 + k * 6); } ramo(N / 2, 6, Math.PI / 2, 226, 130); x.restore();
  const d = x.getImageData(0, 0, N * 2, N), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 12) { p[i] = 120; p[i + 1] = 122; p[i + 2] = 98; } // intorno alle foglie niente nero: rimpicciolendo sporcherebbe i bordi
  const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, N * 2, N, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(p.buffer)); return t;
}

// Le forme, in un cubo alto uno: posto, verso, [u, v, che cos'è: 0 tronco, 1 foglie, 2 chioma piena], quanto è in luce
const tri = (v, l) => l.forEach((q) => v.push(...q));
const tronco = (v, h, r) => { for (let i = 0; i < 4; i++) { const f = (k, z) => { const a = (k / 4) * 6.2832, q = r * (1 - z * 0.45); return [Math.cos(a) * q, Math.sin(a) * q, z * h, Math.cos(a), Math.sin(a), 0, k / 4, z, 0, 0.7]; }, a = f(i, 0), b = f(i + 1, 0), c = f(i, 1), d = f(i + 1, 1); tri(v, [a, b, c, b, d, c]); } };
// una palla irregolare: il cuore scuro della chioma, o la chioma intera vista da lontano
const palla = (v, c, rx, rz, giri, fasce, mosso, tipo, luce, s) => { const P = Array.from({ length: fasce + 1 }, (_, j) => Array.from({ length: giri }, (_, i) => { const t = (j / fasce) * Math.PI, a = ((i + (j % 2) * 0.5) / giri) * 6.2832, k = j % fasce ? 1 + (s() - 0.5) * mosso : 1, n = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), -Math.cos(t)]; return [c[0] + n[0] * rx * k, c[1] + n[1] * rx * k, c[2] + n[2] * rz * k, ...n, a, t, tipo, luce * (0.55 + 0.45 * (0.5 + 0.5 * n[2]))]; })); for (let j = 0; j < fasce; j++) for (let i = 0; i < giri; i++) { const i1 = (i + 1) % giri, a = P[j][i], b = P[j][i1], d = P[j + 1][i], e = P[j + 1][i1]; if (j) tri(v, [a, b, d]); if (j < fasce - 1) tri(v, [b, e, d]); } };
function latifoglia(mezza = false) {
  const v = [], s = caso(5), bolle = [[0, 0, 0.72, 0.25], [0.17, 0.05, 0.56, 0.21], [-0.12, 0.15, 0.58, 0.21], [-0.08, -0.17, 0.53, 0.20], [0.09, -0.10, 0.66, 0.20], [0.02, 0.10, 0.44, 0.19]]; tronco(v, 0.42, 0.024); if (mezza) palla(v, [0, 0, 0.6], 0.27, 0.27, 6, 4, 0.3, 2, 0.45, s); else bolle.slice(0, 4).forEach(([x, y, z, r]) => palla(v, [x, y, z], r * 0.72, r * 0.72, 5, 3, 0.3, 2, 0.42, s)); const quanti = mezza ? 4 : 8;
  bolle.forEach(([bx, by, bz, r]) => { for (let i = 0; i < quanti; i++) { // ciuffi sparsi sulla bolla, ognuno girato un po' a modo suo
    const t = Math.acos(1 - 2 * ((i + 0.5) / quanti)), a = i * 2.39996 + s() * 0.7, n = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)], o = [bx + n[0] * r * 0.8, by + n[1] * r * 0.8, bz + n[2] * r * 0.8], m = [n[0] + (s() - 0.5) * 1.1, n[1] + (s() - 0.5) * 1.1, n[2] + (s() - 0.5) * 1.1], l = Math.hypot(...m) || 1, w = m.map((q) => q / l), su = Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]; let e = [su[1] * w[2] - su[2] * w[1], su[2] * w[0] - su[0] * w[2], su[0] * w[1] - su[1] * w[0]]; const le = Math.hypot(...e); e = e.map((q) => q / le); const f = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]], k = r * (0.62 + s() * 0.22) * (mezza ? 1.38 : 1.04), gi = s() * 6.283, cs = Math.cos(gi), sn = Math.sin(gi);
    const c0 = [o[0] - 0.02, o[1], o[2] - 0.58], lc = Math.hypot(...c0) || 1, N1 = n.map((q, j) => q * 0.6 + (c0[j] / lc) * 0.4), luce = 0.5 + 0.5 * Math.min(1, Math.max(0, (o[2] - 0.3) / 0.5)), q = (a1, b1) => { const x = a1 * cs - b1 * sn, y = a1 * sn + b1 * cs; return [0, 1, 2].map((j) => o[j] + (e[j] * x + f[j] * y) * k).concat(N1, [(a1 * 0.5 + 0.5) * 0.5, b1 * 0.5 + 0.5, 1, luce]); }; const A = q(-1, -1), B = q(1, -1), C = q(1, 1), D = q(-1, 1); tri(v, [A, B, C, A, C, D]); } }); return v;
}
function abete(mezza = false) {
  const v = [], s = caso(9); tronco(v, 0.9, 0.018); const P = mezza ? 6 : 10; for (let i = 0; i < 6; i++) { const f = (k, z, r) => { const a = (k / 6) * 6.2832; return [Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.4, a, z, 2, 0.36]; }; tri(v, [f(i, 0.14, 0.13), f(i + 1, 0.14, 0.13), f(i + 0.5, 0.94, 0)]); }
  for (let j = 0; j < P; j++) { const k = j / (P - 1), z = 0.16 + k * 0.76, r = 0.27 * (1 - k) ** 0.85 + 0.035, n = mezza ? 5 : j > 7 ? 5 : 7; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5 + s() * 0.3) / n) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), r1 = r * (0.85 + s() * 0.3), w = r1 * (mezza ? 0.78 : 0.56), giu = r1 * (0.42 + s() * 0.16), q = (b, t) => [ca * r1 * t - sa * w * b, sa * r1 * t + ca * w * b, z + 0.05 - giu * t * (0.6 + 0.4 * t) - Math.abs(b) * 0.018, ca * 0.75, sa * 0.75, 0.62, 0.5 + (b * 0.5 + 0.5) * 0.5, t, 1, (0.45 + 0.55 * t) * (0.72 + 0.28 * k)]; const A = q(-1, 0), B = q(1, 0), C = q(1, 1), D = q(-1, 1); tri(v, [A, B, C, A, C, D]); } } return v;
}
const lontana = () => { const v = [], s = caso(3); tronco(v, 0.3, 0.02); palla(v, [0, 0, 0.6], 0.34, 0.4, 8, 5, 0.34, 2, 1, s); return v; };
const lontano = () => { const v = []; [[0.06, 0.60, 0.27], [0.30, 0.82, 0.20], [0.56, 1, 0.13]].forEach(([da, a, l]) => { for (let i = 0; i < 6; i++) { const f = (k, z, r) => { const u = (k / 6) * 6.2832; return [Math.cos(u) * r, Math.sin(u) * r, z, Math.cos(u) * 0.85, Math.sin(u) * 0.85, 0.5, u, z, 2, 0.6 + 0.4 * z]; }; tri(v, [f(i, da, l), f(i + 1, da, l), f(i + 0.5, a, 0)]); } }); return v; };
const FORME = [[abete, () => abete(true), lontano], [latifoglia, () => latifoglia(true), lontana]];

// tipi: [abeti, latifoglie], ognuno una fila piatta di x, y, z, altezza, r, g, b, caso. Si tengono a quadretti di terreno, così da vicino si disegna la forma ricca e da lontano quella semplice
const LATO = 80;
export function pianta(g, tipi) {
  return tipi.map((l, i) => {
    if (!l.length) return null; const m = l.length / 8, celle = new Map(); for (let k = 0; k < m; k++) { const c = `${Math.floor(l[k * 8] / LATO)}|${Math.floor(l[k * 8 + 1] / LATO)}`; if (!celle.has(c)) celle.set(c, []); celle.get(c).push(k); }
    const buf = new ArrayBuffer(m * 20), F = new Float32Array(buf), C = new Uint8Array(buf), gruppi = []; let j = 0; celle.forEach((q) => { const da = j, c = [0, 0, 0]; q.forEach((k) => { F.set(l.slice(k * 8, k * 8 + 4), j * 5); C.set(l.slice(k * 8 + 4, k * 8 + 8), j * 20 + 16); for (let a = 0; a < 3; a++) c[a] += l[k * 8 + a] / q.length; j++; }); gruppi.push({ da, n: j - da, c }); });
    const dove = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, dove); g.bufferData(g.ARRAY_BUFFER, buf, g.STATIC_DRAW);
    const forme = FORME[i].map((f) => { const d = new Float32Array(f()), va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [4, 4, 24]].forEach(([k, n, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, n, g.FLOAT, false, 40, o); }); for (const k of [2, 3]) { g.enableVertexAttribArray(k); g.vertexAttribDivisor(k, 1); } g.bindVertexArray(null); return { va, n: d.length / 10 }; });
    return { dove, forme, gruppi };
  }).filter(Boolean);
}
// fin: fin dove la forma ricca e fin dove quella di mezzo, in metri. Dal più vicino al più lontano: quello che sta dietro non si calcola due volte
export function disegnaAlberi(g, boschi, C, F, fin) {
  for (const b of boschi) { const visti = []; for (const q of b.gruppi) { const d = [q.c[0] - C[0], q.c[1] - C[1], q.c[2] - C[2]], l = Math.hypot(...d); if (d[0] * F[0] + d[1] * F[1] + d[2] * F[2] < -LATO * 0.7 || l > 5400) continue; visti.push([l, q]); } visti.sort((x, y) => x[0] - y[0]); let era = -1;
    for (const [l, q] of visti) { const k = l < fin[0] ? 0 : l < fin[1] ? 1 : 2; if (k !== era) { era = k; g.bindVertexArray(b.forme[k].va); g.bindBuffer(g.ARRAY_BUFFER, b.dove); } g.vertexAttribPointer(2, 4, g.FLOAT, false, 20, q.da * 20); g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, 20, q.da * 20 + 16); g.drawArraysInstanced(g.TRIANGLES, 0, b.forme[k].n, q.n); } }
}

export const BV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 dove; layout(location=3) in vec4 tinta; layout(location=4) in vec4 k; uniform mat4 uM; uniform vec3 uC; uniform float uL, uSoffio; uniform sampler2D uNorm; out vec3 vN, vP, vB; out vec2 vK; out float vO, vS, vT;
void main() { float r = tinta.a * 6.283, c = cos(r), s = sin(r), largo = 0.86 + 0.42 * fract(tinta.a * 37.0); vec3 q = vec3(vec2(p.x * c - p.y * s, p.x * s + p.y * c) * largo, p.z), m = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); float d = distance(dove.xyz, uC), v = smoothstep(5200.0, 3600.0, d);
  float onda = uSoffio * 1.3 + tinta.a * 40.0 + p.z * 3.0; q.xy += vec2(sin(onda), cos(onda * 0.83)) * 0.006 * p.z * p.z; if (k.z > 0.5 && k.z < 1.5) q += n * sin(onda * 2.6 + p.x * 30.0) * 0.004; // un filo d'aria
  vP = dove.xyz + q * dove.w * v; vN = m; vB = tinta.rgb; vK = k.xy; vT = k.z; vO = k.w; vS = texture(uNorm, vec2(dove.x / uL + 0.5, 0.5 - dove.y / uL)).b; gl_Position = v > 0.0 ? uM * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
export const BF = ({ ARIA, RUMORE, NUVOLE, OMBRA }) => `#version 300 es
precision highp float; in vec3 vN, vP, vB; in vec2 vK; in float vO, vS, vT; uniform vec3 uLuce, uOmbra; uniform vec2 uManto; uniform float uZ0, uEspo, uMorbidi; uniform sampler2D uFoglie; out vec4 col;
${ARIA}
${RUMORE}
${NUVOLE}
${OMBRA}
void main() { float a = 1.0, luceF = 1.0; vec3 N = normalize(vN), b = pow(vB, vec3(1.45)) * uEspo * 1.7; float d = distance(vP, uC);
  if (vT < 0.5) b = vec3(0.17, 0.125, 0.09) * uEspo * (0.55 + 0.9 * abs(rum(vec2(vK.x * 22.0 + rum(vK * vec2(4.0, 9.0)) * 3.0, vK.y * 11.0)) - 0.45) * 2.0); // corteccia
  else if (vT < 1.5) { vec4 f = texture(uFoglie, vK); float w = max(fwidth(f.a), 0.02), lod = max(0.0, log2(max(length(dFdx(vK * vec2(512.0, 256.0))), length(dFdy(vK * vec2(512.0, 256.0)))))); a = clamp((f.a * (1.0 + lod * 0.22) - 0.45) / w + 0.5, 0.0, 1.0); if (a < mix(0.5, 0.06, uMorbidi)) discard; b *= pow(f.rgb / vec3(0.56, 0.57, 0.48), vec3(1.35)); luceF = 1.0; }
  else { float q = rum(vP.xy * 1.5 + vP.z * 1.1) * 0.55 + rum(vP.yz * 3.3 + vP.x * 2.1) * 0.45, vic = 1.0 - smoothstep(900.0, 2600.0, d); vec3 V0 = normalize(uC - vP); if (abs(dot(N, V0)) < (q - 0.25) * 0.55 * vic) discard; b *= mix(1.0, 0.45 + 1.1 * q, vic); N = normalize(N + (vec3(q, rum(vP.zx * 2.0), rum(vP.xy * 2.4)) - 0.5) * 1.1 * vic); }
  if (uManto.x > 0.0 && vT > 0.5) b = mix(b, vec3(0.80, 0.84, 0.90), smoothstep(0.15, 0.8, N.z) * 0.75 * uManto.x * smoothstep(uManto.y - 170.0, uManto.y + 170.0, vP.z + uZ0));
  float ns = dot(N, uS), s = max(0.0, ns * 0.72 + 0.28) * vS * mix(0.30, 1.0, nuvole(vP)) * mix(0.35, 1.0, ombraSole(vP, N * 1.6 + uS * 1.8)); vec3 V = (vP - uC) / d; float contro = pow(max(dot(V, uS), 0.0), 5.0) * vS * (vT > 0.5 ? 1.0 : 0.0), passa = max(0.0, -ns) * 0.22 * vS * (vT > 0.5 && vT < 1.5 ? 1.0 : 0.0);
  vec3 o = b * (uOmbra * vO * (0.62 + 0.38 * N.z) * 1.05 + uLuce * (s * (0.25 + 0.85 * vO) + contro * 0.30)) + b * vec3(1.15, 1.25, 0.45) * uLuce * (passa + contro * 0.25) * vO; // le foglie lasciano passare un po' di sole
  float neb = 1.0 - exp(-pow(d / uNebbia, 1.35)); o = mix(o, cielo(normalize(vec3(V.xy, max(V.z, 0.03)))) * 0.92, neb); col = vec4(pellicola(o), a); }`;
