// Keeps photos on the device until the server has them. Photos go into IndexedDB first, so they
// survive a lost signal, a reload or a closed page, and are deleted only after the server accepts them.

// Worth sending again: the server is busy or down, or the login has expired. Not the photo's fault.
const RETRY_STATUS = s => s === 401 || s === 408 || s === 425 || s === 429 || s >= 500;

/** The queue's storage: details and image bytes in separate stores, so listing doesn't load every photo. */
function idbStore(name) {
  let opening = null;
  const open = () => (opening ||= new Promise((res, rej) => {
    const r = indexedDB.open('terrastamp-' + name, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('files'); };
    r.onsuccess = () => { r.result.onclose = () => { opening = null; }; res(r.result); };
    r.onerror = () => { opening = null; rej(r.error); };
  }));
  const run = async (mode, work) => {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(['items', 'files'], mode);
      const req = work(tx.objectStore('items'), tx.objectStore('files'));
      tx.oncomplete = () => res(req && req.result);
      tx.onabort = tx.onerror = () => rej(tx.error || new Error('The photo could not be stored'));
    });
  };
  return {
    all: () => run('readonly', items => items.getAll()),
    file: id => run('readonly', (_, files) => files.get(id)),
    add: (item, data) => run('readwrite', (items, files) => { items.put(item); files.put(data, item.id); }),
    // Only when it still exists, so a photo removed mid-upload doesn't come back without its file.
    update: item => run('readwrite', items => { items.getKey(item.id).onsuccess = e => { if (e.target.result !== undefined) items.put(item); }; }),
    remove: id => run('readwrite', (items, files) => { items.delete(id); files.delete(id); })
  };
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID()
  : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''));

/**
 * An upload queue that waits for a connection.
 *
 * url: where to POST each photo as multipart form data: "photo" (the file), "id" and "details" (JSON).
 * headers: an object, or a function returning one, for example with a fresh login token.
 * upload: replaces the built-in POST. Called with (item, { signal }), where item.blob is the photo.
 *   Return nothing or a Response. Throw to try again later, or throw an error with permanent: true to reject.
 * name: use different names for queues that must not share photos, for example one per signed-in user.
 *
 * Events: "change" (detail { waiting, failed }), "uploaded" (detail { item, response }) and
 * "rejected" (detail { item, error }): the server refused the photo. It is kept until retry() or remove().
 */
export class UploadQueue extends EventTarget {
  constructor({ url, headers, upload, name = 'uploads', timeoutMs = 120000, retryMs = 5000, maxRetryMs = 300000, store } = {}) {
    super();
    if (!url && !upload) throw new TypeError('UploadQueue needs a url or an upload function');
    Object.assign(this, { url, headers, name, timeoutMs, retryMs, maxRetryMs });
    this._send = upload || ((item, o) => this._post(item, o));
    this._store = store || idbStore(name);
    this._running = false; this._work = null; this._again = false;
    this._timer = null; this._misses = 0; this._lastAdded = 0;
    this._wake = () => { if (!globalThis.document || !document.hidden) this.flush().catch(() => {}); };
  }

  /** Send what is waiting now, and again whenever the connection or the page comes back. */
  start() {
    if (this._running) return;
    this._running = true;
    if (globalThis.addEventListener) globalThis.addEventListener('online', this._wake);
    if (globalThis.document) document.addEventListener('visibilitychange', this._wake);
    this._wake();
  }

  /** Stop sending after the current photo. Waiting photos stay stored. */
  stop() {
    this._running = false;
    clearTimeout(this._timer);
    if (globalThis.removeEventListener) globalThis.removeEventListener('online', this._wake);
    if (globalThis.document) document.removeEventListener('visibilitychange', this._wake);
  }

  /**
   * Store a stamped photo. Resolves with its queue item once it is safely on the device, and rejects
   * if it can't be stored (a full phone, say). data: anything of yours to send with it, such as a job number.
   */
  async add(result, data = null) {
    if (!result || !(result.blob instanceof Blob)) throw new TypeError('add() needs a stamped photo with a blob');
    const { raw, ...facts } = result.facts || {};
    const item = {
      id: newId(), fileName: result.fileName || 'photo.jpg', type: result.blob.type, size: result.blob.size,
      facts, place: { desc: (result.place && result.place.desc) || null }, sha256: result.sha256 || '', data,
      addedAt: this._lastAdded = Math.max(Date.now(), this._lastAdded + 1),
      status: 'waiting', attempts: 0, error: ''
    };
    // Bytes rather than a Blob: some versions of Safari lose Blobs kept in IndexedDB.
    await this._store.add(item, await result.blob.arrayBuffer());
    await this._changed();
    if (this._running) this._wake();
    return item;
  }

  /** Every stored photo, oldest first, without the image itself. */
  async list() { return (await this._store.all()).sort((a, b) => a.addedAt - b.addedAt); }

  /** The image of a stored photo, or null. */
  async file(id) {
    const item = (await this._store.all()).find(i => i.id === id), data = item && await this._store.file(id);
    return data ? new Blob([data], { type: item.type }) : null;
  }

  async counts() {
    const all = await this._store.all(), failed = all.filter(i => i.status === 'failed').length;
    return { waiting: all.length - failed, failed };
  }

  /** Delete a photo from the queue without sending it. */
  async remove(id) { await this._store.remove(id); await this._changed(); }

  /** Put rejected photos back in line (all of them, or one by id) and send. */
  async retry(id) {
    for (const i of await this.list()) {
      if (i.status === 'failed' && (id === undefined || i.id === id)) await this._store.update({ ...i, status: 'waiting', error: '' });
    }
    await this._changed();
    return this.flush();
  }

  /** Send everything waiting now. Stops at the first connection problem. */
  flush() {
    if (this._work) { this._again = true; return this._work; }
    clearTimeout(this._timer);
    this._work = (async () => {
      let wait = 0;
      do { this._again = false; wait = await this._locked(); } while (this._again && !wait);
      if (wait && this._running) this._timer = setTimeout(this._wake, wait);
    })().finally(() => { this._work = null; });
    return this._work;
  }

  // One tab at a time, so a photo isn't sent twice when the page is open in two tabs.
  _locked() {
    const locks = globalThis.navigator && navigator.locks;
    if (!locks) return this._drain();
    return locks.request('terrastamp-' + this.name, { ifAvailable: true }, lock => (lock ? this._drain() : this.retryMs));
  }

  // Resolves with 0 when nothing is left to send, or the milliseconds to wait before trying again.
  async _drain() {
    for (;;) {
      const item = (await this.list()).find(i => i.status === 'waiting');
      if (!item) return 0;
      const data = await this._store.file(item.id);
      if (!data) { await this._store.remove(item.id); continue; } // removed since it was listed
      let error = null, response, retryAfter = 0;
      const abort = new AbortController(), timer = setTimeout(() => abort.abort(), this.timeoutMs);
      try {
        response = await this._send({ ...item, blob: new Blob([data], { type: item.type }) }, { signal: abort.signal });
        if (response instanceof Response && !response.ok) {
          error = Object.assign(new Error(`The server answered ${response.status}`), { permanent: !RETRY_STATUS(response.status) });
          retryAfter = (+response.headers.get('Retry-After') || 0) * 1000;
        }
      } catch (e) { error = e instanceof Error ? e : new Error(String(e)); } finally { clearTimeout(timer); }

      if (!error) {
        this._misses = 0;
        await this._store.remove(item.id);
        this._fire('uploaded', { item, response });
        await this._changed();
        continue;
      }
      const next = { ...item, attempts: item.attempts + 1, error: error.message, status: error.permanent ? 'failed' : 'waiting' };
      await this._store.update(next);
      if (error.permanent) { this._fire('rejected', { item: next, error }); await this._changed(); continue; }
      const wait = Math.min(this.maxRetryMs, Math.max(retryAfter, this.retryMs * 2 ** Math.min(this._misses++, 10)));
      await this._changed();
      return wait;
    }
  }

  async _post({ blob, status, attempts, error, ...details }, { signal }) {
    const headers = typeof this.headers === 'function' ? await this.headers() : this.headers;
    const body = new FormData();
    body.append('id', details.id);
    body.append('details', JSON.stringify(details));
    body.append('photo', blob, details.fileName);
    return fetch(this.url, { method: 'POST', body, headers, signal });
  }

  async _changed() { this._fire('change', await this.counts()); }
  _fire(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}
