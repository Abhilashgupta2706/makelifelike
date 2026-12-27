// Screenshot a page in this computer's Chrome or Edge on its real GPU. No packages needed. Node 22+.
// Usage: node render.mjs page.html out.png [--width 1600] [--height 1000] [--timeout 900]
// Run it from the project folder: it serves the current folder. Set CHROME to the browser path if it is not found.
// The page sets window.__ready = true when its final frame is on screen; it may set window.__status for progress.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { rmdirSync, existsSync } from 'node:fs';
import { readFile, writeFile, mkdir, mkdtemp, rm, stat, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.cwd();
const browsers = {
  win32: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
}[process.platform] || [];
const browser = process.env.CHROME || browsers.find(existsSync);
if (!browser) { console.error('no Chrome or Edge found: set CHROME to its path'); process.exit(2); }
const angle = process.env.ANGLE || { win32: 'd3d11', darwin: 'metal' }[process.platform] || 'gl';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args.splice(i, 2)[1]); };
const width = opt('--width', 1600), height = opt('--height', 1000), timeout = opt('--timeout', 900);
const [pagePath, out] = args;
if (!pagePath || !out) { console.error('usage: node render.mjs page.html out.png'); process.exit(2); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer(async (req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));

// One render at a time: there is one GPU, and a Chrome profile cannot be shared.
const lock = path.join(tmpdir(), 'mll-render.lock');
for (let waited = 0; ; waited += 5) {
  try { await mkdir(lock); break; } catch {}
  if (Date.now() - (await stat(lock).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs > 25 * 60e3) await rm(lock, { recursive: true, force: true }); // left by a killed run
  if (waited % 60 === 0) console.log('waiting for another render to finish');
  await new Promise(r => setTimeout(r, 5000));
}
process.on('exit', () => { try { rmdirSync(lock); } catch {} });
// Keep the lock fresh, so a render longer than the stale limit is not taken for a dead one.
setInterval(() => utimes(lock, new Date(), new Date()).catch(() => {}), 60e3).unref();

const profile = await mkdtemp(path.join(tmpdir(), 'mll-chrome-')); // fresh each run
const chrome = spawn(browser, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
  `--use-angle=${angle}`, '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-watchdog', '--hide-scrollbars', '--mute-audio', ...(process.env.CHROME_ARGS?.split(' ') || []), 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let browserWs;
const port = await new Promise((resolve, reject) => {
  let log = '';
  chrome.stderr.on('data', d => { log += d; const m = log.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:(\d+)\S+)/); if (m) { browserWs = m[1]; resolve(m[2]); } });
  chrome.on('exit', () => reject(new Error('chrome exited: ' + log.slice(-500))));
});

let code = 0;
try {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(), errors = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, m => m.error ? reject(new Error(m.error.message)) : resolve(m.result));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.value;

  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/${pagePath.replace(/\\/g, '/')}` });

  const start = Date.now(); let ready = false, lastLog = 0;
  while (Date.now() - start < timeout * 1000) {
    await new Promise(r => setTimeout(r, 1000));
    if (await evaluate('window.__ready === true')) { ready = true; break; }
    if (errors.length && Date.now() - start > 20000) break;
    if (Date.now() - lastLog > 30000) { lastLog = Date.now(); console.log('...', await evaluate('String(window.__status || "loading")')); }
  }
  await new Promise(r => setTimeout(r, 500));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const target = path.resolve(root, out);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(shot.data, 'base64'));
  console.log('gpu:', await evaluate(`(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`));
  const result = await evaluate('window.__result ? JSON.stringify(window.__result) : ""');
  if (result) console.log('result:', result);
  console.log('saved', target, 'in', Math.round((Date.now() - start) / 1000), 's', ready ? '' : '(NOT READY)');
  errors.slice(0, 10).forEach(e => console.error('CONSOLE ERROR:', e));
  if (errors.length || !ready) code = 1;
  ws.close();
} finally {
  chrome.removeAllListeners('exit');
  const done = new Promise(r => chrome.once('close', r));
  // Browser.close ends every Chrome process; kill() on Windows leaves children alive.
  chrome.removeAllListeners('exit');
  const b = new WebSocket(browserWs);
  await new Promise(r => { b.onopen = () => { b.send(JSON.stringify({ id: 1, method: 'Browser.close' })); }; b.onclose = r; b.onerror = r; setTimeout(r, 8000); });
  server.close();
  await new Promise(r => setTimeout(r, 2000));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(() => {});
}
process.exit(code);


