const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const Ledger = require('../model.js');
const source = readFileSync(require.resolve('../storage.js'), 'utf8') + '\nStorageBook';
const [one, two] = Ledger.samples('2026-03-01');

function session() {
  const values = new Map();
  const context = {
    Ledger,
    localStorage: { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v) },
    navigator: { locks: { request: (name, options, operation) => operation({name}) } }
  };
  return { store:runInNewContext(source, context), values, ...context };
}

test('first visit differs from an intentionally empty list', async () => {
  const {store} = session();
  assert.equal(store.read(), null);
  await store.write(() => []);
  assert.deepEqual(store.read(), []);
});

test('both commit orders retain independent additions and reject stale edits', async () => {
  for (const [a,b] of [[one,two],[two,one]]) {
    const {store} = session();
    const add = entry => store.write(records => Ledger.change(records, null, entry));
    await add(a);
    await add(b);
    const [first, second] = [store.read(), store.read()];
    assert.deepEqual(first, [b, a]);
    await store.write(list => Ledger.change(list, first[1], {...a, notes:'New'}));
    await assert.rejects(store.write(list => Ledger.change(list, second[1], null)), /changed/);
    assert.deepEqual(store.read(), [b, {...a,notes:'New'}]);
  }
});

test('blocked, full or unreadable storage preserves the last snapshot', async () => {
  const {store, values, navigator, localStorage} = session();
  await store.write(() => [one]);
  navigator.locks.request = (name, options, run) => run(null);
  await assert.rejects(store.write(() => []), /Another tab/);
  delete navigator.locks;
  localStorage.setItem = () => { throw new Error('full'); };
  await assert.rejects(store.write(() => []), /Could not save/);
  assert.deepEqual(store.read(), [one]);
  values.set(store.key,'broken');
  await assert.rejects(store.write(() => []), /could not read/);
  assert.equal(values.get(store.key),'broken');
  localStorage.getItem = () => { throw new Error('blocked'); };
  assert.throws(() => store.read(), /unavailable/);
});
