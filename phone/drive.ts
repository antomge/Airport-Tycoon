/**
 * Pilote un téléphone Android branché ou simulé : de vrais doigts, de vraies touches, et un œil dans la page.
 * Sans Playwright, qui fait croire à la page qu'elle est toujours devant : on ne saurait pas si le jeu se met en pause.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Answer } from '../src/cloud/fake-supabase.ts';
import { SDK } from './sdk.ts';

const PORT = 9333, ADB = path.join(SDK, 'platform-tools/adb');
export const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const adb = (...args: string[]) => execFileSync(ADB, args, { encoding: 'utf8', timeout: 60_000 }).trim();
export const sh = (command: string) => adb('shell', command);
export const screenshot = (file: string) => writeFileSync(file, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));

type Handle = (method: string, url: string, headers: Record<string, string>, body: string | null) => Promise<Answer>;
interface Message { id?: number; method?: string; params?: Record<string, never>; result?: { result?: { value?: unknown }; exceptionDetails?: { exception?: { description?: string } } }; error?: { message: string } }

/** La page du jeu. `server` répond à la place de ce qui part vers `site`. */
export async function attach(app: string, site: string, server: Handle, problems: string[]) {
  // une pub a ses propres pages, à côté de celle du jeu
  let page: { url: string; webSocketDebuggerUrl: string } | undefined;
  for (const end = Date.now() + 10_000; !page && Date.now() < end; await wait(150)) {
    try {
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${sh(`pidof ${app}`)}`);
      page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json() as { url: string; webSocketDebuggerUrl: string }[]).find((p) => p.url.startsWith('https://localhost'));
    } catch { /* l'application s'ouvre encore */ }
  }
  if (!page) throw new Error('La page du jeu ne répond pas');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
  let n = 0;
  const waiting = new Map<number, (m: Message) => void>();
  const send = (method: string, params: object = {}) => new Promise<Message>((ok, no) => {
    const id = ++n, late = setTimeout(() => no(new Error(`${method} : pas de réponse`)), 10_000);
    waiting.set(id, (m) => { clearTimeout(late); if (m.error) no(new Error(m.error.message)); else ok(m); });
    socket.send(JSON.stringify({ id, method, params }));
  });
  socket.onmessage = ({ data }: MessageEvent<string>) => {
    const m = JSON.parse(data) as Message, p = m.params as unknown as { requestId: string; request: { method: string; url: string; headers: Record<string, string>; postData?: string }; type: string; args: { value?: unknown; description?: string }[]; exceptionDetails: { exception?: { description?: string }; text: string } };
    if (m.id) waiting.get(m.id)?.(m);
    if (m.method === 'Runtime.exceptionThrown') problems.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    // « Pas de pub : … » est un avertissement : il explique un contrôle raté, sans en être un
    if (m.method === 'Runtime.consoleAPICalled' && p.type === 'warning') console.log('   le jeu note :', p.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') problems.push(p.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Fetch.requestPaused') void answer(p);
  };
  async function answer({ requestId, request }: { requestId: string; request: { method: string; url: string; headers: Record<string, string>; postData?: string } }) {
    const lower = Object.fromEntries(Object.entries(request.headers).map(([k, v]) => [k.toLowerCase(), v]));
    const a = request.method === 'OPTIONS' ? { status: 204 } : await server(request.method, request.url, lower, request.postData ?? null) as Answer;
    await send('Fetch.fulfillRequest', { requestId, responseCode: a.status, responseHeaders: [['Access-Control-Allow-Origin', '*'], ['Access-Control-Allow-Headers', '*, authorization'], ['Content-Type', 'application/json']].map(([name, value]) => ({ name, value })), body: a.body === undefined ? '' : Buffer.from(JSON.stringify(a.body)).toString('base64') });
  }
  await send('Runtime.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: `${site}/*` }] });

  async function js<T>(expression: string): Promise<T> {
    const { result } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result?.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result?.result?.value as T;
  }
  /** attend que ce soit vrai dans la page */
  async function until(expression: string, ms = 10_000): Promise<void> {
    for (const end = Date.now() + ms; !await js<boolean>(`!!(${expression})`); await wait(100)) if (Date.now() > end) throw new Error(`Toujours faux : ${expression}`);
  }
  return {
    js, until,
    async tap(selector: string) {
      const find = `document.querySelector(${JSON.stringify(selector)})`;
      await until(find);
      await wait(600);
      const [x, y] = await js<[number, number]>(`(() => { const r = ${find}.getBoundingClientRect(); return [(r.x + r.width / 2) * devicePixelRatio, (r.y + r.height / 2) * devicePixelRatio]; })()`);
      sh(`input tap ${Math.round(x)} ${Math.round(y)}`);
      await wait(400);
    },
    close() { socket.close(); adb('forward', '--remove', `tcp:${PORT}`); },
  };
}
