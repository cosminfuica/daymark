const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../model.js');
const day = '2026-03-26';
const base = {
  id:'first', account:'work@example.com', service:'Codex', plan:'Plus', status:'active',
  start:'2026-03-18', price:2000, currency:'USD', cycle:'monthly', renewal:null,
  withdrawal:'14d', until:null, notes:'keep this'
};
const contact = {...base,id:'login',account:'free@example.com',service:'',start:null,plan:'',
  status:'inactive',price:null,withdrawal:'off',notes:''};
const decode = records => L.parseBackup(JSON.stringify({version:1,records}));

test('end-only periods keep the actual end through recommendations, restart and backup',()=>{
  for (const [field,kind] of [['until','Access ends'],['ended','Ended']]) {
    const past = {...base,status:'canceled',start:null,withdrawal:'off',[field]:'2026-03-05'};
    const records = decode(L.change([],null,past,day));
    assert.deepEqual(L.events(records,'2026-03').map(e=>[e.kind,e.date]),[[kind,'2026-03-05']]);
    assert.equal(L.recommend(records,'ChatGPT',day)[0]?.end,'2026-03-05');
    assert.equal(L.accounts(records,day)[0].first,null);
    assert.equal(L.summarize(records,day).open,0);
    const [active] = decode([L.apply(past,'start',day)]);
    assert.equal(L.lastEnd(active,day),'2026-03-05');
    assert.equal(L.describe(active,day).deadline,'2026-04-07');
    assert.deepEqual(L.timeline([active]).map(e=>e.kind),[kind,'Subscribed']);
    for (const edit of [{withdrawal:'14d'},{[field]:null},{[field]:'2026-02-31'},{claimed:day}]) {
      assert.throws(()=>decode([{...past,...edit}]));
    }
  }
});

test('resuming access with only a paid-through date uses the next billing day without inventing a signup',()=>{
  const ending = {...base,status:'canceled',start:null,until:'2026-03-31',withdrawal:'off'};
  assert.equal(L.recommend([ending],'Codex',day).length,0);
  const [active] = decode([L.apply(ending,'resume',day)]);
  assert.equal(active.start,null);
  assert.equal(L.nextRenewal(active,day),'2026-04-01');
  assert.deepEqual(L.timeline([active]),[]);
  assert.equal(decode([L.apply(active,'stop',day)])[0].until,ending.until);
});

test('email groups preserve aliases and count each active service once across plans', () => {
  const groups = L.accounts([
    base,
    {...base,id:'p2',account:' WORK@EXAMPLE.COM ',service:'codex',plan:'Pro',start:'2026-03-20'},
    {...base,id:'p3',service:'Claude Code',start:'2025-11-03',status:'canceled'},
    {...base,id:'p4',service:'Antigravity',status:'canceled',until:day},
    {...base,id:'p5',service:'Scheduled',start:'2026-06-05'},
    {...base,id:'alias',account:'work+lab@example.com'},
    contact
  ], day);
  assert.equal(groups.length,3);
  assert.deepEqual(groups.map(g => [g.email,g.active,g.total,g.first,g.latest]),[
    ['work@example.com',2,4,'2025-11-03','2026-03-20'],
    ['work+lab@example.com',1,1,'2026-03-18','2026-03-18'],
    ['free@example.com',0,0,null,null]
  ]);
  assert.equal(groups[0].stats.costs[0].monthly,4000);
  assert.equal(groups[0].stats.open,3);
  assert.deepEqual(decode([contact]),[contact]);
  assert.throws(()=>decode([{...base,service:''}]));
});

test('recording and clearing a claim changes only the reminder and calendar', () => {
  const claimed = L.apply(base,'claim',day);
  assert.equal(claimed.claimed,day);
  assert.equal(L.describe(claimed,day).open,false);
  assert.equal(L.describe(claimed,day).state,'Active');
  assert.equal(L.summarize([claimed],day).costs[0].monthly,2000);
  assert.equal(L.events([claimed],'2026-03').some(e=>e.kind==='Withdrawal claimed' && e.date===day),true);
  assert.equal(L.events([claimed],'2026-03').some(e=>e.kind==='Withdrawal'),false);
  assert.equal(L.describe(L.apply(claimed,'unclaim',day),day).open,true);
  assert.throws(()=>L.apply(claimed,'claim',day));
  assert.throws(()=>L.apply({...base,withdrawal:'off'},'claim',day));
  assert.throws(()=>L.apply({...base,start:'2026-04-04'},'claim',day));
});

test('ending then starting again preserves prior dates, claim, price, notes and identity', () => {
  const old = L.apply(L.apply(base,'claim',day),'end',day);
  assert.equal(old.ended,day);
  assert.equal(L.describe(old,day).state,'Canceled');
  assert.equal(L.summarize([old],day).active,0);
  const next = L.apply(old,'start','2026-04-05');
  assert.deepEqual([next.id,next.start,next.price,next.notes],['first','2026-04-05',2000,'keep this']);
  assert.equal(next.previous[0].start,base.start);
  assert.equal(next.previous[0].ended,day);
  assert.equal(next.previous[0].claimed,day);
  assert.equal(L.describe(next,'2026-04-05').remaining,12);
  assert.equal(L.describe(next,'2026-04-05').next,'2026-05-05');
  const records = decode([next]);
  const group=L.accounts(records,'2026-04-06')[0];
  assert.deepEqual([group.first,group.latest],['2026-03-18','2026-04-05']);
  assert.deepEqual(L.events(records,'2026-03').map(e=>e.kind),['Subscribed','Withdrawal claimed','Ended']);
  assert.throws(()=>L.apply(next,'start','2026-04-06'));
  assert.throws(()=>L.apply(next,'bogus','2026-04-06'));
});

test('turning renewal off preserves access and resuming does not reset the clock', () => {
  const active = {...base,renewal:'2026-04-01'};
  const stopping = L.apply(active,'stop',day);
  assert.equal(stopping.until,'2026-03-31');
  assert.equal(L.describe(stopping,day).state,'Ending');
  assert.equal(L.describe(stopping,'2026-04-01').state,'Canceled');
  assert.equal(L.summarize([stopping],day).costs.length,0);
  const resumed = L.apply(stopping,'resume',day);
  assert.equal(L.describe(resumed,day).remaining,4);
  assert.equal(L.describe(resumed,day).next,'2026-04-01');
  assert.equal(resumed.start,base.start);
  assert.throws(()=>L.apply(stopping,'resume','2026-04-01'));
  assert.throws(()=>L.apply(contact,'start',day));
});

test('legacy records, contradictory event dates, atomic undo and stale undo', () => {
  const legacy = decode([base])[0];
  const end = L.apply(legacy,'end',day);
  const changed = L.change([legacy],legacy,end);
  assert.deepEqual(L.change(changed,end,legacy),[base]);
  assert.throws(()=>L.change([{...end,notes:'New note'}],end,base),/changed/);
  const again = L.apply(end,'start',day);
  assert.equal(again.previous.length,1);
  assert.deepEqual(decode([again]),[again]);
  for(const item of [{claimed:'bad'}, {claimed:'2026-01-01'}, {ended:day}, {pausedRenewal:day},
    {status:'canceled',until:day,pausedRenewal:'2026-01-01'},
    {previous:[{start:'2026-05-05'}]}, {previous:[null]}, {previous:'wrong'},
    {previous:[{start:'2026-02-01',ended:'2026-01-20',claimed:null,plan:''}]}]) {
    assert.throws(()=>decode([{...base,...item}]));
  }
});

test('resuming a stopped plan keeps the original billing schedule even on the due day or after February', () => {
  const plan = {...base,start:'2026-01-06',renewal:'2026-01-31'};
  for (const date of ['2026-02-14','2026-02-28']) {
    const [stopped] = decode([L.apply(plan,'stop',date)]);
    assert.equal(L.describe(stopped,date).next,null);
    const [resumed] = decode([L.apply(stopped,'resume',date)]);
    assert.equal(L.describe(resumed,date).next,'2026-02-28');
    assert.equal(L.describe(resumed,'2026-03-01').next,'2026-03-31');
  }
  const stopped = L.apply(base,'stop','2026-04-18');
  assert.equal(L.describe(L.apply(stopped,'resume','2026-04-18'),'2026-04-18').next,'2026-04-18');
});


test('overlapping periods keep custom withdrawal dates and validate their independent claim histories', () => {
  const stopped = L.apply({...base,withdrawal:'2026-04-04'},'end',day);
  const started = L.apply(stopped,'start','2026-03-27');
  assert.equal(L.summarize([started],'2026-03-28').open,2);
  assert.deepEqual(L.events([started],'2026-04').filter(e=>e.kind==='Withdrawal').map(e=>e.date),['2026-04-04','2026-04-08']);
  const [claimed] = decode([L.apply(started,'claim-0','2026-03-28')]);
  assert.equal(claimed.previous[0].claimed,'2026-03-28');
  assert.equal(claimed.claimed,undefined);
  assert.equal(L.summarize([claimed],'2026-03-28').open,1);
  assert.equal(L.summarize([L.apply(claimed,'unclaim-0','2026-03-29')],'2026-03-29').open,2);
  assert.equal(L.summarize([started],'2026-04-05').open,1);
  assert.throws(()=>L.apply(started,'claim-99','2026-03-28'));
  for(const field of [{withdrawal:'bad'},{withdrawal:'2026-03-01'},{claimed:'bad'}, {claimed:'2026-01-01'}]){
    assert.throws(()=>decode([{...claimed,previous:[{...claimed.previous[0],...field}]}]));
  }
});

test('dated ended periods keep their own history, prices and reminders without changing active service totals',()=>{
  const past = {...base,id:'old',status:'canceled',start:'2025-01-01',ended:'2025-03-02',price:1350};
  const recent = {...past,id:'recent',start:'2026-03-14',ended:'2026-03-16'};
  const records = decode(L.change(L.change([base],null,past),null,recent));
  const [account] = L.accounts(records,day);
  assert.deepEqual([account.first,account.latest,account.active,account.total],['2025-01-01',base.start,1,1]);
  assert.deepEqual(account.stats,{active:1,open:2,unknown:0,costs:[{currency:'USD',annual:24_000,monthly:2000}]});
  assert.equal(L.describe(past,day).next,null);
  assert.equal(L.describe(recent,day).open,true);
  assert.throws(()=>L.change(records,null,{...past,id:'repeat'}),/already listed/);
  assert.deepEqual(L.timeline(records).filter(e=>e.kind==='Ended').map(e=>e.date),[past.ended,recent.ended]);
  const restarted = {...L.apply(recent,'start',day),plan:'Pro'};
  const duplicate = {...recent,id:'copy',plan:' PLUS ',service:'codex',account:'WORK@EXAMPLE.COM'};
  assert.throws(()=>L.change([restarted],null,duplicate),/already listed/);
  for (const edit of [{ended:day},{plan:'Pro'},{service:'Claude Code'},{account:'home@example.com'}]) {
    assert.equal(L.change([restarted],null,{...duplicate,...edit}).length,2);
  }
});

test('a same-day past period never blocks closing another saved plan or restoring either one',()=>{
  const past = {...base,id:'prior',status:'canceled',ended:base.start};
  const records = L.change([base],null,past);
  const stopped = L.apply(base,'stop',day);
  assert.deepEqual(decode(L.change(records,base,stopped)),[past,stopped]);
  assert.deepEqual(decode(L.change([stopped],null,past)),[past,stopped]);
  for (const date of [base.start,day]) {
    const closed = L.apply(base,'end',date);
    const both = decode(L.change(records,base,closed));
    assert.deepEqual(both,[past,closed]);
    assert.deepEqual(L.change(both,closed,base),records);
    assert.deepEqual(L.merge([past],both),both);
    assert.deepEqual(L.merge(both,both),both);
    assert.equal(L.summarize(both,day).active,0);
    assert.throws(()=>decode([closed,closed]),/duplicate/);
    assert.throws(()=>L.change(both,null,{...closed,id:'third'}),/already listed/);
  }
});
