// Renders the graphics card and processor pictures in the GPU and CPU pop-ups from the 3D model, into src/art/.
//   CHROME=/path/to/chrome npm run art:parts      (a machine with a real GPU takes a few seconds)
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const out = resolve(import.meta.dirname, '../src/art'), profile = await mkdtemp(join(tmpdir(), 'part-art-'));
await mkdir(out, { recursive: true });
let finish; const finished = new Promise((ok, fail) => { finish = error => error ? fail(new Error(error)) : ok(); });
const read = async req => { const parts = []; for await (const part of req) parts.push(part); return Buffer.concat(parts); };
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null }, plugins: [{ name: 'save-art', configureServer(s) {
  s.middlewares.use('/__art', async (req, res) => {
    const name = req.url.slice(1), body = await read(req); res.end();
    if (name === 'done') finish(); else if (name === 'error') finish(body.toString());
    else if (/^[a-z-]+\.webp$/.test(name)) { await writeFile(join(out, name), body); console.log(name, `${Math.round(body.length / 1024)} KB`); }
    else console.log(body.toString());
  });
} }] });
await server.listen();
const chrome = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-first-run', `--user-data-dir=${profile}`, '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', `${server.resolvedUrls.local[0]}scripts/part-art/index.html`], { stdio: 'ignore' });
chrome.on('error', e => finish(e.message));
const timer = setTimeout(() => finish('timed out'), 240_000);
try { await finished; } finally { clearTimeout(timer); chrome.kill(); await server.close(); await rm(profile, { recursive: true, force: true, maxRetries: 5 }); }
