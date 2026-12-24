import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { UploadQueue } from '../src/index.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto; // Node 18
if (!globalThis.CustomEvent) {
  globalThis.CustomEvent = class CustomEvent extends Event {
    constructor(type, init = {}) { super(type, init); this.detail = init.detail ?? null; }
  };
}

// Same interface as the IndexedDB store, kept in memory. Copies values, as a database does.
function memoryStore() {
  const metas = new Map(), files = new Map();
  return {
    files,
    async all() { return [...metas.values()].map(m => structuredClone(m)); },
    async file(id) { return files.get(id); },
    async add(m, data) { metas.set(m.id, structuredClone(m)); files.set(m.id, data); },
    async update(m) { if (metas.has(m.id)) metas.set(m.id, structuredClone(m)); },
    async remove(id) { metas.delete(id); files.delete(id); }
  };
}
const photo = n => ({ blob: new Blob(['jpeg' + n], { type: 'image/jpeg' }), fileName: n + '.jpg', canvas: () => {}, sha256: 'aa',
  facts: { lat: 1, lon: 2, when: '2026:12:24 10:00:00', offset: '+05:30', raw: { big: () => {} } }, place: { desc: { title: 'T', line: 'L' }, near: [1] } });
const make = (upload, opts = {}) => { const store = opts.store || memoryStore(); return { q: new UploadQueue({ upload, store, ...opts }), store }; };
const res = (status, headers = {}) => new Response(null, { status, headers });

test('photos upload oldest first and are deleted once accepted', async () => {
  const sent = []; let ok = false;
  const { q, store } = make(async i => { if (!ok) throw new TypeError('Failed to fetch'); sent.push([i.fileName, await i.blob.text(), i.blob.type, i.data.job]); return res(200); });
  await q.add(photo(1), { job: 7 }); await q.add(photo(2), { job: 8 }); await q.flush();
  assert.deepEqual((await q.list()).map(i => i.fileName), ['1.jpg', '2.jpg']);
  assert.deepEqual(await q.counts(), { waiting: 2, failed: 0 });
  ok = true; await q.flush();
  assert.deepEqual(sent, [['1.jpg', 'jpeg1', 'image/jpeg', 7], ['2.jpg', 'jpeg2', 'image/jpeg', 8]]);
  assert.equal(store.files.size, 0);
});

test('photos survive a reload', async () => {
  const store = memoryStore();
  const a = make(async () => { throw new Error('offline'); }, { store }).q;
  await a.add(photo(1)); await a.flush();
  let n = 0; const b = make(async () => { n++; }, { store }).q;
  await b.flush(); assert.equal(n, 1); assert.deepEqual(await b.counts(), { waiting: 0, failed: 0 });
});

test('server trouble keeps the photo waiting; a rejection sets it aside without blocking the rest', async () => {
  let status = 503; const events = [];
  const { q } = make(async i => (i.fileName === '1.jpg' ? res(status) : res(201)));
  ['uploaded', 'rejected'].forEach(t => q.addEventListener(t, e => events.push(t + ' ' + e.detail.item.fileName)));
  await q.add(photo(1)); await q.add(photo(2)); await q.flush();
  assert.deepEqual(await q.counts(), { waiting: 2, failed: 0 });
  status = 401; await q.flush(); // an expired login isn't the photo's fault
  assert.deepEqual(await q.counts(), { waiting: 2, failed: 0 });
  status = 422; await q.flush();
  assert.deepEqual(await q.counts(), { waiting: 0, failed: 1 });
  assert.deepEqual(events, ['rejected 1.jpg', 'uploaded 2.jpg']);
  assert.match((await q.list())[0].error, /422/);
  status = 200; await q.retry();
  assert.deepEqual(await q.counts(), { waiting: 0, failed: 0 });
});

test('an upload function can reject a photo for good', async () => {
  const { q } = make(async () => { throw Object.assign(new Error('Outside the site'), { permanent: true }); });
  await q.add(photo(1)); await q.flush();
  assert.deepEqual(await q.counts(), { waiting: 0, failed: 1 });
});

test('each photo is sent once when several things ask for a flush, and one added midway is included', async () => {
  const sent = []; let q;
  q = make(async i => { sent.push(i.fileName); if (i.fileName === '1.jpg') await q.add(photo(2)); await new Promise(r => setTimeout(r, 5)); }).q;
  await q.add(photo(1)); await Promise.all([q.flush(), q.flush(), q.flush()]); await q.flush();
  assert.deepEqual(sent, ['1.jpg', '2.jpg']);
});

test('a photo removed while uploading does not come back', async () => {
  let q; q = make(async i => { await q.remove(i.id); throw new Error('offline'); }).q;
  await q.add(photo(1)); await q.flush();
  assert.deepEqual(await q.list(), []);
});

test('a hung upload is cancelled and tried again later', async () => {
  const { q } = make((i, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('aborted')))), { timeoutMs: 10 });
  await q.add(photo(1)); await q.flush();
  const [i] = await q.list(); assert.equal(i.status, 'waiting'); assert.equal(i.attempts, 1);
});

test('a started queue retries by itself', async () => {
  let n = 0;
  const { q } = make(async () => { if (++n < 3) throw new Error('offline'); }, { retryMs: 5 });
  q.start(); await q.add(photo(1)); await new Promise(r => setTimeout(r, 150)); q.stop();
  assert.equal(n, 3); assert.deepEqual(await q.counts(), { waiting: 0, failed: 0 });
});

test('the default upload posts the file and its details to the url', async (t) => {
  let got; t.mock.method(globalThis, 'fetch', async (url, init) => { got = { url, ...init }; return res(200); });
  const q = new UploadQueue({ url: '/api/photos', headers: async () => ({ Authorization: 'Bearer x' }), store: memoryStore() });
  await q.add(photo(1), { job: 7 }); await q.flush();
  assert.equal(got.url, '/api/photos'); assert.equal(got.method, 'POST'); assert.equal(got.headers.Authorization, 'Bearer x');
  assert.equal(got.body.get('photo').name, '1.jpg');
  const d = JSON.parse(got.body.get('details'));
  assert.equal(d.facts.lat, 1); assert.equal(d.facts.raw, undefined); assert.equal(d.data.job, 7); assert.equal(d.sha256, 'aa'); assert.equal(d.place.desc.line, 'L');
  assert.equal(got.body.get('id'), d.id);
});

test('bad input is refused at once', async () => {
  assert.throws(() => new UploadQueue({}), /url or an upload/);
  await assert.rejects(make(async () => {}).q.add({}), TypeError);
});
