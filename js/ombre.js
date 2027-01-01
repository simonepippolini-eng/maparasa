// Le ombre vere del sole (o della luna): la scena vista dalla parte della luce, rifatta solo quando ci si è spostati di un pezzo. Palazzi e alberi se la fanno addosso l'un l'altro.
import { croce, punto, unita } from './vettori.js';
const LARGO = 560, ALTO = 1500, PASSO = 110;
// Da mettere in testa agli shader che ricevono l'ombra; n: quanto staccarsi dalla superficie, perché non si faccia ombra da sola
export const OMBRA = `precision highp sampler2DShadow; uniform sampler2DShadow uMappa; uniform mat4 uMO; uniform float uHaMappa, uGrana, uRicco;
float ombraSole(vec3 p, vec3 n) { if (uHaMappa < 0.5) return 1.0; vec3 q = (uMO * vec4(p + n, 1.0)).xyz * 0.5 + 0.5; vec2 m = abs(q.xy - 0.5); float l = max(m.x, m.y); if (l > 0.49 || q.z > 0.999) return 1.0; if (uRicco < 0.5) return mix(texture(uMappa, q), 1.0, smoothstep(0.43, 0.49, l)); float s = 0.0; for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566 + 0.4; s += texture(uMappa, vec3(q.xy + (i == 0 ? vec2(0.0) : vec2(cos(a), sin(a)) * 1.3 * uGrana), q.z)); } return mix(s / 5.0, 1.0, smoothstep(0.43, 0.49, l)); }`;
const CASE = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in float h; uniform mat4 uM; void main() { gl_Position = uM * vec4(p + vec3(0.0, 0.0, h), 1.0); }`;
const ALBERI = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=2) in vec4 dove; layout(location=3) in vec4 tinta; uniform mat4 uM; void main() { float r = tinta.a * 6.283, c = cos(r), s = sin(r), largo = 0.86 + 0.42 * fract(tinta.a * 37.0); gl_Position = uM * vec4(dove.xyz + vec3(vec2(p.x * c - p.y * s, p.x * s + p.y * c) * largo, p.z) * dove.w, 1.0); }`;
const NIENTE = `#version 300 es
precision mediump float; void main() { }`;
export class Ombre {
  constructor(g, prog, n) {
    this.g = g; this.n = n; this.qui = null; this.m = new Float32Array(16); this.pC = n > 1 ? prog(CASE, NIENTE) : null; this.pA = n > 1 ? prog(ALBERI, NIENTE) : null; this.t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.t); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, n, n);
    [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v));
    if (n > 1) { this.f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.t, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); this.buona = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; g.bindFramebuffer(g.FRAMEBUFFER, null); }
  }
  // T: dove guarda la camera; S: da dove viene la luce
  aggiorna(T, S, caso, boschi) {
    if (!this.buona || (!caso && !boschi.length)) return; const k = `${Math.round(T[0] / PASSO)}|${Math.round(T[1] / PASSO)}`; if (k === this.qui) return; this.qui = k; const { g, n, m } = this, c = [Math.round(T[0] / PASSO) * PASSO, Math.round(T[1] / PASSO) * PASSO, T[2]], R = unita(croce(S, [0, 0, 1])), U = croce(R, S);
    [R, U, S].forEach((a, i) => { const q = i < 2 ? 1 / LARGO : -1 / ALTO; for (let j = 0; j < 3; j++) m[j * 4 + i] = a[j] * q; m[12 + i] = -punto(a, c) * q; }); m[15] = 1;
    g.bindFramebuffer(g.FRAMEBUFFER, this.f); g.viewport(0, 0, n, n); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.BLEND); g.disable(g.CULL_FACE); g.clear(g.DEPTH_BUFFER_BIT); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.6, 4);
    if (caso) { g.useProgram(this.pC.p); g.uniformMatrix4fv(this.pC.u.uM, false, m); g.bindVertexArray(caso.va); g.drawElements(g.TRIANGLES, caso.n, g.UNSIGNED_INT, 0); }
    if (boschi.length) { g.useProgram(this.pA.p); g.uniformMatrix4fv(this.pA.u.uM, false, m); for (const b of boschi) { const f = b.forme[b.forme.length - 1]; g.bindVertexArray(f.va); g.bindBuffer(g.ARRAY_BUFFER, b.dove); for (const q of b.gruppi) { if (Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) > LARGO * 1.9) continue; g.vertexAttribPointer(2, 4, g.FLOAT, false, 20, q.da * 20); g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, 20, q.da * 20 + 16); g.drawArraysInstanced(g.TRIANGLES, 0, f.n, q.n); } } }
    g.disable(g.POLYGON_OFFSET_FILL); g.bindVertexArray(null);
  }
  dai(u, lega) { const { g } = this; if (!u.uMO) return; if (u.uMappa) { lega(7, g.TEXTURE_2D, this.t); g.uniform1i(u.uMappa, 7); } g.uniformMatrix4fv(u.uMO, false, this.m); g.uniform1f(u.uHaMappa, this.qui ? 1 : 0); g.uniform1f(u.uGrana, 1 / this.n); }
}
