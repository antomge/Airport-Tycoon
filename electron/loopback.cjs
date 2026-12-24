// Le retour de la page de connexion. Google refuse de s'ouvrir dans la fenêtre d'un programme : elle s'ouvre dans le navigateur
// du joueur, qui revient ensuite à une adresse de son propre ordinateur (RFC 8252, partie 7.3). Personne d'autre ne peut la joindre.
const { randomBytes } = require('node:crypto');
const http = require('node:http');

/** le temps de choisir son compte, de retrouver son mot de passe et son téléphone */
const PATIENCE_MS = 10 * 60_000;
/** après la réponse, le temps que le navigateur affiche la dernière page */
const LINGER_MS = 5_000;

const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = ({ lang, icon }, [title, text]) => `<!doctype html><html lang="${lang === 'en' ? 'en' : 'fr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pocket Tarmac</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#8fd273;color:#22304d;font:18px/1.5 system-ui,sans-serif}main{margin:16px;padding:32px;max-width:24em;background:#fbfaf6;text-align:center;border-bottom:6px solid #d5dae4}img{width:96px;image-rendering:pixelated}h1{margin:12px 0 4px;font-size:26px}p{margin:0}</style>
<main>${icon ? `<img alt="" src="data:image/png;base64,${icon}">` : ''}<h1>${safe(title)}</h1><p>${safe(text)}</p></main></html>`;

/**
 * Attend une seule réponse. `home` : l'adresse à donner à Google. `result` : { code }, 'refused' ou 'cancelled'.
 * `words` : { lang, icon, done: [titre, texte], refused: [titre, texte] }, ce que le navigateur affiche à la fin.
 */
function listen(words, { patience = PATIENCE_MS, linger = LINGER_MS } = {}) {
  return new Promise((ready, failed) => {
    const secret = randomBytes(24).toString('hex');
    let answer, tell, home = '';
    const result = new Promise((ok) => { tell = ok; });
    const close = () => { server.close(); server.closeAllConnections(); };
    const finish = (value) => {
      if (answer) return;
      answer = value;
      clearTimeout(timer);
      setTimeout(close, value === 'cancelled' ? 0 : linger).unref();
      tell(value);
    };
    const server = http.createServer((q, a) => {
      const say = (status, headers, body = '') => a.writeHead(status, {
        'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', Connection: 'close',
        'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", ...headers,
      }).end(body);
      const url = URL.parse(q.url, home), known = url && q.method === 'GET' && q.headers.host === new URL(home).host;
      if (known && url.pathname === `/${secret}`) {
        const code = url.searchParams.get('code');
        finish(code ? { code } : 'refused');
        // tout de suite une autre adresse : le code ne reste ni à l'écran, ni dans l'historique
        return say(303, { Location: `/${secret}/fin` });
      }
      if (known && answer && url.pathname === `/${secret}/fin`) return say(200, { 'Content-Type': 'text/html; charset=utf-8' }, page(words, typeof answer === 'object' ? words.done : words.refused));
      say(404, {});
    });
    const timer = setTimeout(() => finish('refused'), patience);
    server.on('error', (e) => { clearTimeout(timer); failed(e); });
    server.listen(0, '127.0.0.1', () => {
      home = `http://127.0.0.1:${server.address().port}/${secret}`;
      ready({ home, result, cancel: () => finish('cancelled') });
    });
  });
}
module.exports = { listen };
