'use strict';

const StorageBook = (() => {
  const key = 'daymark.book.v1';

  function read() {
    let source;
    try {
      source = localStorage.getItem(key);
    } catch {
      throw new Error('Browser storage is unavailable. Allow storage for this page and try again.');
    }
    if (source === null) { return null; }
    try {
      return Ledger.parseBackup(source);
    } catch {
      throw new Error('Daymark could not read the saved list. The original data is still in this browser.');
    }
  }

  function encode(records) {
    return JSON.stringify({ version: 1, records });
  }

  async function write(update) {
    function save() {
      const current = read();
      const records = update(current ?? []);
      const data = encode(records);
      try {
        localStorage.setItem(key, data);
      } catch {
        throw new Error('Could not save. Check the browser’s storage space and permissions, then try again.');
      }
      return records;
    }
    if (!navigator.locks) { return save(); }
    return navigator.locks.request(key, {ifAvailable: true}, lock => {
      if (!lock) { throw new Error('Another tab is saving. Please try again.'); }
      return save();
    });
  }

  if (typeof location !== 'undefined' && ['http:', 'https:'].includes(location.protocol)) {
    return sharedBook(encode);
  }
  return { key, read, encode, write, shared:false };
})();

function sharedBook(encode) {
  let revision, onChange, onConnection, lastStatus;
  let checking = false, writing = false, generation = 0;
  const offline = 'Cannot reach the Mac mini. Check Daymark and Tailscale, then try again.';
  class HostError extends Error {}

  function report(error = null) {
    const status = error?.message || '';
    if (lastStatus === status) { return; }
    lastStatus = status;
    onConnection(error);
  }

  async function request(options) {
    try {
      return await fetch('/api/book',{cache:'no-store',signal:AbortSignal.timeout(8000),...options});
    } catch {
      throw new HostError(offline);
    }
  }

  async function snapshot(response) {
    if (response.status === 403) { throw new HostError('Connect with the same Tailscale account as the Mac mini.'); }
    if (response.status === 507) { throw new Error('The Mac mini could not save this change. Check its storage and permissions.'); }
    if (response.status === 413) { throw new Error('This change exceeds the 6 MB shared storage limit.'); }
    if (response.status === 400) { throw new Error('Daymark could not save these records. Check the entries and dates.'); }
    if (!response.ok) { throw new HostError(offline); }
    const tag = response.headers.get('etag');
    if (!tag) { throw new Error('Open the address printed by daymark status to load the shared records.'); }
    try {
      return {tag,records:Ledger.parseBackup(await response.text())};
    } catch {
      throw new Error('Could not read the shared list. Check the Mac mini before editing.');
    }
  }

  function showSnapshot(next) {
    if (next.tag === revision) { return; }
    onChange(next.records);
    revision = next.tag;
  }

  async function refresh() {
    if (checking || writing || document.hidden) { return; }
    checking = true;
    const started = generation;
    try {
      const response = await request({headers:revision ? {'If-None-Match':revision} : {}});
      const next = response.status === 304 && revision ? null : await snapshot(response);
      if (started !== generation) { return; }
      if (next) { showSnapshot(next); }
      report();
    } catch (error) {
      if (started === generation) { report(error); }
    } finally {
      checking = false;
    }
  }

  function refreshInBackground() {
    refresh().catch(reportError);
  }

  function watch(show, status) {
    onChange = show;
    onConnection = status;
    window.addEventListener('online',refreshInBackground);
    window.addEventListener('pageshow',refreshInBackground);
    document.addEventListener('visibilitychange',refreshInBackground);
    setInterval(refreshInBackground,3000);
    refreshInBackground();
  }

  async function read() {
    return (await snapshot(await request())).records;
  }

  async function write(update) {
    if (writing) { throw new Error('A save is in progress. Try again in a moment.'); }
    writing = true;
    generation++;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const current = await snapshot(await request());
        let records;
        try {
          records = update(current.records);
        } catch (error) {
          // A newer report can invalidate this draft before the next background refresh.
          showSnapshot(current);
          report();
          throw error;
        }
        const response = await request({method:'PUT',body:encode(records),
          headers:{'Content-Type':'application/json','If-Match':current.tag}});
        if (response.status === 412) { continue; }
        const saved = await snapshot(response);
        revision = saved.tag;
        report();
        return saved.records;
      }
      throw new Error('Another device is updating the list. Try saving again.');
    } catch (error) {
      if (error instanceof HostError) { report(error); }
      throw error;
    } finally {
      writing = false;
    }
  }

  return {shared:true,encode,watch,read,refresh,write};
}
