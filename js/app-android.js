// L'app Android: è questa mappa più il mappamondo sulla schermata Home. Sta nella cartella app/ e si scarica da qui.
import { h, metti, apriFoglio, bottone, avviso, foglioAperto } from './fogli.js';
import { icona } from './icone.js';
import { leggiLS, scriviLS, avvisa } from './base.js';

const APK = 'app/Maparasa.apk';
export const suAndroid = () => /Android/i.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent) && !window.__gevPonte; // dentro l'app la voce la mette lei
// Un tocco solo: se l'app c'è già si apre e chiede dove mettere il widget, altrimenti parte lo scaricamento.
export const linkWidget = () => `intent://widget#Intent;scheme=maparasa;package=app.maparasa;S.browser_fallback_url=${encodeURIComponent(new URL(APK, document.baseURI).href)};end`;

// L'invito in cima alla mappa: solo nel browser di un telefono Android. Il browser non sa dire se l'app c'è già: chi ce l'ha lo dice una volta e l'invito non torna
export const daInstallare = () => suAndroid() && !leggiLS('gev.app-ce', 0);
export function apriApp() {
  apriFoglio({ nome: 'app', titolo: suAndroid() ? 'Installa l\'app' : 'L\'app Android', vivo: false, corpo: (c) => metti(c, [
    h('img', { src: 'app/mappamondo.webp', alt: '', width: 400, height: 264, style: 'display:block;margin:0 auto 14px;max-width:100%;height:auto' }),
    h('p.testo', 'È questa stessa mappa, e in più segna i viaggi da sola, conta i passi e mette il mappamondo sulla Home.'),
    suAndroid() ? null : h('p.testo', { style: 'margin-top:12px' }, 'Aprila dal telefono Android, all\'indirizzo app.maparasa.com: in alto trovi «Installa l\'app».'),
    h('a.primario', { href: APK, download: 'Maparasa.apk', style: 'width:100%;box-sizing:border-box;margin-top:14px;text-decoration:none' }, icona('scarica', 20), h('span', 'Scarica l\'app')),
    h('section.sezione', h('h3', 'Tre tocchi'), h('ol.passi', [
      'Quando ha finito di scaricare, tocca Apri.',
      'Se Android chiede il permesso, attiva «Consenti da questa fonte» e torna indietro. Poi tocca Installa.',
      'Apri l\'app ed entra con Google: ritrovi i tuoi viaggi. Da lì in poi si aggiorna da sola.',
    ].map((t) => h('li', t)))),
    suAndroid() ? h('div', { style: 'text-align:center;margin-top:14px' }, bottone('.testuale', null, 'Ho già l\'app: aprila', () => { scriviLS('gev.app-ce', 1); avvisa('dati'); location.href = linkWidget(); })) : null,
  ]) });
}

// ---------- Versioni nuove dell'app ----------
// L'app guarda da sola se ce n'è una più nuova (window.__gevApp, messo da lei). La prima non lo sapeva fare: gliela propone il sito,
// da un indirizzo fuori dal sito, altrimenti proverebbe ad aprirla da sé invece di darla al browser. È l'ultima col nome vecchio: da lì si passa a Maparasa.
const APK_PER_VECCHIA = 'https://github.com/simonepippolini-eng/gratta-e-viaggia/raw/main/app/Gratta-e-Viaggia.apk';
export const appVecchia = () => !!window.__gevPonte && !window.__gevApp;
const proponiApp = () => avviso('C\'è una versione nuova dell\'app', { azione: 'Scarica', fai: () => { location.href = APK_PER_VECCHIA; }, ms: 15000 });
export function avviaApp() {
  let ultima = Date.now();
  setTimeout(() => { if (appVecchia() && !foglioAperto()) proponiApp(); }, 6000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && appVecchia() && Date.now() - ultima > 60000) { ultima = Date.now(); if (!foglioAperto()) proponiApp(); } });
}
// Vero se c'è un'app più nuova: la proposta è già sullo schermo
export async function cercaApp() {
  if (appVecchia()) { proponiApp(); return true; }
  try { return !!(window.__gevApp && await window.__gevApp.cerca()); } catch (e) { return false; }
}
