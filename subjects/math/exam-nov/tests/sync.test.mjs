import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, applyRound } from '../js/state.js';
import { createSync } from '../js/sync.js';

// In-memory stand-in for the Firestore REST API, with an optional delay per request.
function fakeCloud() {
  const docs = new Map();
  const cloud = { docs, delay: 0 };
  globalThis.fetch = async (url, init = {}) => {
    if (cloud.delay) await new Promise((r) => setTimeout(r, cloud.delay));
    const u = new URL(url);
    const method = init.method || 'GET';
    const json = (status, body) => ({ ok: status < 300, status, json: async () => body });
    if (method === 'POST') {
      const code = u.searchParams.get('documentId');
      if (docs.has(code)) return json(409, {});
      docs.set(code, JSON.parse(init.body));
      return json(200, docs.get(code));
    }
    const code = u.pathname.split('/').pop();
    if (!docs.has(code)) return json(404, {});
    if (method === 'PATCH') docs.set(code, JSON.parse(init.body));
    return json(200, docs.get(code));
  };
  cloud.read = (code) => JSON.parse(docs.get(code).fields.data.stringValue);
  return cloud;
}
const memoryStore = () => { let disk = null; return createStore({ load: () => disk && JSON.parse(disk), save: (s) => { disk = JSON.stringify(s); return true; } }); };

test('a damaged cloud copy heals instead of blocking sync forever', async () => {
  const cloud = fakeCloud();
  const store = memoryStore();
  store.state.character = 'wizard';
  applyRound(store.state, 1, 8, 8);
  const sync = createSync(store);
  await sync.run();
  const code = store.state.code;
  cloud.docs.set(code, { fields: { data: { stringValue: 'garbage' }, updatedAt: { integerValue: '1' } } });
  await sync.run();
  assert.equal(sync.status, 'saved');
  assert.equal(cloud.read(code).stations['1'].best, 1);
});

test('a change made while a sync is running is pushed right after it', async () => {
  const cloud = fakeCloud();
  cloud.delay = 20;
  const store = memoryStore();
  store.state.character = 'wizard';
  const sync = createSync(store);
  await sync.run();
  const first = sync.run();
  applyRound(store.state, 1, 6, 8);
  sync.run(); // arrives while the first sync is still running
  await first;
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(cloud.read(store.state.code).stations['1'].best, 6 / 8);
});

test('joining another code first saves this device\'s journey, then switches', async () => {
  const cloud = fakeCloud();
  const a = memoryStore();
  a.state.character = 'warrior';
  applyRound(a.state, 1, 8, 8);
  const syncA = createSync(a);
  await syncA.run();
  const codeA = a.state.code;
  applyRound(a.state, 2, 5, 8); // not pushed yet

  const b = memoryStore();
  b.state.character = 'wizard';
  const syncB = createSync(b);
  await syncB.run();
  const codeB = b.state.code;

  assert.equal(await syncA.join(codeB), true);
  assert.equal(a.state.code, codeB);
  assert.equal(a.state.character, 'wizard');
  assert.equal(a.state.stations[1], undefined); // the other journey's progress did not leak in
  assert.equal(cloud.read(codeA).stations['2'].best, 5 / 8); // and nothing of the old one was lost
  assert.equal(await syncA.join('9999'), false);
});

test('a reset is not undone by a sync that was already running', async () => {
  const cloud = fakeCloud();
  cloud.delay = 20;
  const store = memoryStore();
  store.state.character = 'wizard';
  applyRound(store.state, 1, 8, 8);
  const sync = createSync(store);
  await sync.run();
  const oldCode = store.state.code;
  const pending = sync.run();
  sync.forget();
  store.reset();
  await pending;
  assert.equal(store.state.code, null);
  assert.deepEqual(store.state.stations, {});
  assert.equal(cloud.read(oldCode).stations['1'].best, 1);
});
