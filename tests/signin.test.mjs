import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Store, SESSION_IDLE_MS } from '../server/store.mjs';
import { createApp } from '../server/index.mjs';
import { clearSignedOut, loginPath, markSignedOut, noteAutoSignIn, shouldAutoSignIn } from '../src/signin.js';

const memoryStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

test('automatic sign-in runs once a minute at most and never right after signing out', () => {
  const s = memoryStorage(), now = 1_000_000;
  assert.equal(shouldAutoSignIn(s, now), true);
  noteAutoSignIn(s, now);
  assert.equal(shouldAutoSignIn(s, now + 30_000), false);
  assert.equal(shouldAutoSignIn(s, now + 61_000), true);
  markSignedOut(s);
  assert.equal(shouldAutoSignIn(s, now + 120_000), false);
  clearSignedOut(s);
  assert.equal(shouldAutoSignIn(s, now + 120_000), true);
  assert.equal(shouldAutoSignIn({ getItem() { throw new Error('blocked'); } }), false);
  assert.equal(loginPath({ pathname: '/vms', search: '?a=1', hash: '#x' }), '/auth/login?returnTo=%2Fvms%3Fa%3D1%23x');
});

test('sessions roll forward on use and the cookie is renewed', async () => {
  const store = new Store(':memory:');
  const s = store.session({ id: 't', name: 'T' });
  const id = store.db.prepare('SELECT id FROM sessions').get().id;
  store.db.prepare('UPDATE sessions SET expires=? WHERE id=?').run(Date.now() + 1000, id);
  assert.ok(store.getSession(s.token).expires > Date.now() + SESSION_IDLE_MS - 60_000);
  store.db.prepare('UPDATE sessions SET expires=? WHERE id=?').run(Date.now() - 1, id);
  assert.equal(store.getSession(s.token), null);

  const fresh = store.session({ id: 't', name: 'T' });
  const server = http.createServer(createApp({ publicUrl: 'https://dashboard.example' }, store, { snapshot: () => ({}) }, {}));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/session`, { headers: { Cookie: `__Host-homebase=${fresh.token}` } });
    assert.equal((await res.json()).user.name, 'T');
    assert.match(res.headers.get('set-cookie'), new RegExp(`Max-Age=${SESSION_IDLE_MS / 1000}`));
    const anon = await fetch(`http://127.0.0.1:${server.address().port}/api/session`);
    assert.equal(anon.headers.get('set-cookie'), null);
  } finally { await new Promise(r => server.close(r)); store.close(); }
});
