'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {Script} = require('node:vm');
const {startServer} = require('../host/server.cjs');
const Ledger = require('../model.js');

const day = '2026-03-26';
const initial = Ledger.samples(day).slice(0, 2);
const storage = new Script(fs.readFileSync(require.resolve('../storage.js'), 'utf8') + '\nStorageBook');

// Extend a replay at every request it actually reached. Equal slots put several
// peer commits in one gap. Each history has one parent: drop its last commit.
function* extensions(history, requests) {
  if (history.length === 3) { return; }
  for (let before = history.at(-1)?.before ?? 1; before <= requests; before++) {
    for (const {id} of initial) {
      if (history.some(step => step.id === id && step.action === 'delete')) { continue; }
      for (const action of ['edit', 'delete']) {
        yield [...history, {before, id, action}];
      }
    }
  }
}

async function replay(origin, action, history) {
  const url = origin + '/api/book';
  const read = () => fetch(url, {signal:AbortSignal.timeout(8000)});
  const seed = await read();
  await seed.text();
  let tag = seed.headers.get('etag');

  async function replace(records) {
    const response = await fetch(url, {
      method:'PUT', signal:AbortSignal.timeout(8000),
      headers:{Origin:origin, 'Content-Type':'application/json', 'If-Match':tag},
      body:JSON.stringify({version:1, records})
    });
    await response.text();
    assert.equal(response.status, 200);
    tag = response.headers.get('etag');
  }

  await replace(initial);
  let expected = initial;
  const trace = [action + ' ' + initial[0].id];
  let requests = 0;
  async function scheduledFetch(route, options) {
    requests++;
    if (requests > 6) { assert.fail('More than three GET/PUT pairs'); }
    for (const step of history) {
      if (step.before !== requests) { continue; }
      trace.push(`peer ${step.action} ${step.id}`);
      expected = step.action === 'delete' ? expected.filter(r => r.id !== step.id) :
        expected.map(r => r.id === step.id ? {...r, notes:'peer ' + trace.length} : r);
      await replace(expected);
    }
    const response = await fetch(origin + route, {...options, headers:{Origin:origin, ...options.headers}});
    trace.push(`${options.method ?? 'GET'} ${response.status}`);
    return response;
  }

  // Open the draft through watch, but never start a polling timer.
  const context = {
    Ledger, AbortSignal, location:new URL(origin), window:new EventTarget(), document:new EventTarget(),
    setInterval:() => undefined, reportError:assert.fail, fetch:read
  };
  const book = storage.runInNewContext(context);
  const [original] = await new Promise((resolve, reject) => {
    book.watch(resolve, error => { if (error) { reject(error); } });
  });
  context.fetch = scheduledFetch;
  const draft = action === 'delete' ? null : {...original, notes:'local'};
  const [result] = await Promise.allSettled([
    book.write(records => Ledger.change(records, original, draft, day))
  ]);

  // Three collisions end the save before it can read the last peer's change.
  const exhausted = [2, 4, 6].every(slot => history.some(step => step.before === slot));
  const stale = history.some(step => step.id === initial[0].id);
  const outcome = exhausted ? 'busy' : stale ? 'stale' : 'saved';
  if (outcome === 'saved') {
    expected = expected.slice(1);
    if (action === 'edit') { expected.unshift({...initial[0], notes:'local'}); }
  }
  const scenario = trace.join(' → ');
  const after = await read();
  assert.equal(after.status, 200, scenario);
  assert.deepEqual((await after.json()).records, expected, scenario);
  assert.ok(requests <= 6, scenario);
  if (outcome === 'saved') {
    assert.equal(result.status, 'fulfilled', scenario);
    assert.deepEqual(result.value, expected, scenario);
  } else {
    assert.equal(result.status, 'rejected', scenario);
    assert.match(result.reason.message, exhausted ? /another device is updating/i : /entry changed/i, scenario);
  }
  return {requests, outcome};
}

test('a shared edit or delete never overwrites a peer save, including on retry', {timeout:45_000}, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daymark-saves-'));
  const server = startServer({file:path.join(dir, 'book.sqlite'), port:0});
  t.after(async () => (await server).close());
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const {localURL} = await server;
  for (const action of ['edit', 'delete']) {
    const totals = {saved:0, stale:0, busy:0};
    const histories = [[]];
    for (const history of histories) {
      const {requests, outcome} = await replay(localURL, action, history);
      totals[outcome]++;
      histories.push(...extensions(history, requests));
    }
    t.diagnostic(`${action}: ${histories.length} histories ${JSON.stringify(totals)}`);
    assert.deepEqual(totals, {saved:39, stale:210, busy:6});
  }
});
