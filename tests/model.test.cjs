const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  today, shift, distance, nextRenewal, describe, summarize, events,
  priceCents, parseBackup, change, merge, samples
} = require('../model.js');

const subscription = {
  id: 'one', service: 'Codex', account: 'work@example.com', plan: 'Plus',
  status: 'active', start: '2024-01-31', cycle: 'monthly', price: 2000, currency: 'USD',
  withdrawal: '14d', renewal: null, until: null, notes: ''
};
const other = { ...subscription, id: 'two', account: 'other@example.com' };

test('the 14-day reminder counts calendar days after signup, including the final day', () => {
  const at = day => describe(subscription, day);
  assert.equal(at('2024-01-31').remaining, 14);
  assert.equal(at('2024-02-13').remaining, 1);
  assert.equal(at('2024-02-14').deadline, '2024-02-14');
  assert.equal(at('2024-02-14').open, true);
  assert.equal(at('2024-02-14').remaining, 0);
  assert.equal(at('2024-02-15').open, false);
  assert.equal(at('2024-02-29').deadline, '2024-02-14');
  assert.equal(describe({ ...subscription, withdrawal: 'off' }, '2024-02-01').deadline, null);
  assert.equal(describe({ ...subscription, withdrawal: '2024-02-07' }, '2024-02-01').remaining, 6);
});

test('local dates survive DST, leap years and a year boundary', () => {
  assert.equal(today(new Date(2026, 2, 29, 0, 1)), '2026-03-29');
  assert.equal(shift('2026-03-24', 14), '2026-04-07');
  assert.equal(shift('2024-02-27', 2), '2024-02-29');
  assert.equal(distance('2026-10-24', '2026-10-26'), 2);
  assert.equal(shift('2026-12-29', 14), '2027-01-12');
});

test('renewal stays anchored to the original day after a shorter month', () => {
  assert.equal(nextRenewal(subscription, '2024-01-31'), '2024-02-29');
  assert.equal(nextRenewal(subscription, '2024-02-29'), '2024-02-29');
  assert.equal(nextRenewal(subscription, '2024-03-01'), '2024-03-31');
  assert.equal(nextRenewal(subscription, '2025-02-01'), '2025-02-28');
  assert.equal(nextRenewal({ ...subscription, start: '2024-02-29', cycle: 'yearly' }, '2027-03-01'), '2028-02-29');
  assert.equal(nextRenewal({ ...subscription, cycle: 'quarterly' }, '2024-04-30'), '2024-04-30');
  assert.equal(nextRenewal({ ...subscription, renewal: '2024-03-03' }, '2024-04-04'), '2024-05-03');
  assert.equal(nextRenewal({ ...subscription, cycle: 'weekly' }, '2024-02-08'), '2024-02-14');
});

test('canceling stops charges while recording paid-through access independently', () => {
  const stopped = { ...subscription, status: 'canceled', until: '2024-02-10' };
  const last = describe(stopped, '2024-02-10');
  assert.equal(last.state, 'Ending');
  assert.equal(last.next, null);
  assert.equal(last.open, true);
  assert.equal(describe(stopped, '2024-02-11').state, 'Canceled');
  assert.equal(describe(subscription, '2024-01-01').state, 'Scheduled');
  assert.equal(describe(subscription, '2024-01-01').open, false);
  assert.equal(summarize([stopped], '2024-02-10').costs.length, 0);
});

test('spend rounds after summing and keeps different currencies separate', () => {
  const rows = [
    subscription, { ...other, cycle: 'yearly', price: 10_000 },
    { ...other, id:'three', cycle:'yearly', price:10_000 },
    { ...other, id:'four', currency:'EUR', price:2999 },
    { ...other, id:'five', price:null }, { ...other, id:'six', status:'canceled' }
  ];
  const stats = summarize(rows, '2024-02-15');
  assert.equal(stats.active, 5);
  assert.equal(stats.unknown, 1);
  assert.deepEqual(stats.costs, [
    {currency:'USD', annual:44_000, monthly:3667}, {currency:'EUR', annual:35_988, monthly:2999}
  ]);
  assert.equal(priceCents('19.99'), 1999);
  assert.equal(priceCents('10,50'), 1050);
  assert.equal(priceCents(''), null);
  assert.equal(priceCents('0'), 0);
  for (const bad of ['1.024', '-5', '12.', '3e6', ' ', '1,2.1']) { assert.throws(() => priceCents(bad)); }
});

test('the calendar has one reminder per window and correctly spaced renewals', () => {
  const sub = { ...subscription, cycle: 'weekly' };
  assert.deepEqual(events([sub], '2024-02').map(e => [e.date, e.kind]), [
    ['2024-02-07', 'Renewal'], ['2024-02-14', 'Withdrawal'], ['2024-02-14', 'Renewal'],
    ['2024-02-21', 'Renewal'], ['2024-02-28', 'Renewal']
  ]);
  assert.deepEqual(events([sub], '2024-01').map(e => e.kind), ['Subscribed']);
  assert.deepEqual(events([{...subscription, status:'canceled', until:'2024-02-26'}], '2024-02').map(e => e.kind), ['Withdrawal', 'Access ends']);
  assert.equal(events([], '2024-01').length, 0);
});

test('one provider can have distinct logins and independent edit and delete', () => {
  const both = change([subscription], null, other);
  assert.equal(both.length, 2);
  const updated = change(both, other, { ...other, plan: 'Pro' });
  assert.equal(updated.find(s => s.id === 'one').plan, 'Plus');
  assert.throws(() => change(updated, other, null), /changed/);
  assert.deepEqual(change(updated, updated.find(s => s.id === 'two'), null), [subscription]);
  assert.throws(() => change(both, null, {...other, id:'third', account:'WORK@EXAMPLE.COM'}), /already/);
  assert.equal(change([{...subscription, status:'canceled'}], null, {...subscription,id:'third'}).length, 2);
});

const backup = records => JSON.stringify({ version:1, records });
test('backup parsing rejects invalid data before changes and merges without overwriting', () => {
  assert.deepEqual(parseBackup(backup([subscription])), [subscription]);
  for (const bad of [
    '', 'null', '[]', '{}', '{"version":2,"records":[]}', backup([subscription, subscription]),
    ...[{start:'2025-02-29'}, {start:'2024-13-40'}, {currency:'ABC'}, {price:1.123}, {account:''},
       {price:-1}, {cycle:'sometimes'}, {withdrawal:'2024-01-20'}, {status:'pending'}, {renewal:'bad'},
       {until:'2024-03-01'}, {service:'   '}, {id:'../file'}].map(field => backup([{...subscription,...field}]))
  ]) { assert.throws(() => parseBackup(bad)); }
  const merged = merge([subscription], [other, { ...subscription, plan: 'Older' }]);
  assert.deepEqual(merged, [subscription, other]);
  assert.deepEqual(merge(merged, [subscription, other]), merged);
  assert.deepEqual(merge(merged, [{...other,id:'third'}]), merged);
});

test('all sample accounts are valid over leap and month boundaries', () => {
  for (const day of ['2026-01-01','2026-12-29','2028-02-29','2027-03-31']) {
    const records = samples(day);
    assert.deepEqual(parseBackup(JSON.stringify({version:1, records})), records);
    assert.equal(summarize(records, day).open, 3);
    assert.equal(new Set(records.map(s => s.service)).size < records.length, true);
  }
});

test('a canceled paid-through plan only counts during its actual access dates', () => {
  const r = {...subscription, status:'canceled', start:'2026-04-04', until:'2026-04-18'};
  assert.equal(summarize([r], '2026-03-26').active, 0);
  assert.equal(describe(r, '2026-03-26').state, 'Scheduled');
  assert.equal(describe(r, '2026-04-04').state, 'Ending');
  assert.equal(summarize([r], '2026-04-18').active, 1);
  assert.equal(summarize([r], '2026-04-19').active, 0);
  assert.equal(describe({...r, until:null}, '2026-03-26').state,'Canceled');
});
