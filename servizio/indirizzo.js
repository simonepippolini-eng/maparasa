// Cloudflare: solo la radice passa di qui, e riceve index.html senza rinvii. Tutto il resto sono file, serviti direttamente e senza limite di richieste.
export default { fetch(r, env) { const u = new URL(r.url); if (u.pathname === '/') u.pathname = '/index.html'; return env.FILE.fetch(new Request(u, r)); } };
