// Cloudflare: passano di qui solo la radice, che riceve index.html senza rinvii, e il registro (/api/). Tutto il resto sono file, serviti direttamente.
import { registro } from './registro.js';
export default { fetch(r, env) { const u = new URL(r.url); if (u.pathname.startsWith('/api/')) return registro(r, env, u); if (u.pathname === '/') u.pathname = '/index.html'; return env.FILE.fetch(new Request(u, r)); } };
