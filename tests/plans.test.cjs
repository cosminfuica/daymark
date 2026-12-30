const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../model.js');
const Catalog = require('../catalog.js');

const day = '2026-03-26';
const base = {
  id:'current',account:'work@example.com',service:'Claude Code',plan:'Pro',start:'2026-02-01',
  cycle:'monthly',price:2000,currency:'USD',status:'active',renewal:null,until:null,
  withdrawal:'14d',notes:'',via:'apple'
};
const roundTrip = records => L.parseBackup(JSON.stringify({version:1,records}));

const cost = (service,plan,cycle='monthly',via='web',currency='USD') =>
  Catalog.price(service,plan,via,currency,cycle);
test('tier prices match the chosen store, currency and actual billing interval',()=>{
  assert.equal(cost('Codex','Plus'),2000);
  assert.equal(cost('Codex','Plus','monthly','apple'),1999);
  assert.equal(cost('Claude-Code','Pro','yearly'),20_000);
  assert.equal(cost('Claude Code','Pro','yearly','apple'),21_499);
  assert.equal(cost('Claude Code','Max','monthly','apple','RON'),69_999);
  assert.equal(cost('Google Antigravity','Google AI Pro'),1999);
  assert.equal(cost('Cursor','Pro+'),6000);
  assert.equal(cost('Kimi Code','Pro','yearly'),37_200);
  assert.equal(cost('GLM','Lite','quarterly'),4320);
  assert.equal(cost('GLM','Max','yearly'),141_120);
  assert.equal(cost('Z.ai','Pro'),8000);
  assert.equal(cost('Claude Code','Pro','monthly','android'),null);
  assert.equal(cost('Claude Code','Pro','monthly','web','CAD'),null);
  assert.equal(cost('Kimi','Pro','weekly'),null);
  assert.equal(cost('Claude Code','Private deal'),null);
  assert.equal(cost('Other studio','Pro'),null);
});

test('purchase channels survive restart, undo and backup without changing legacy entries',()=>{
  const legacy = {...base};delete legacy.via;
  assert.deepEqual(roundTrip([legacy]),[legacy]);
  const ended = L.apply(base,'end',day);
  const next = L.apply(ended,'start',day);
  const updated = {...next,via:'web'};
  assert.equal(roundTrip([updated])[0].previous[0].via,'apple');
  assert.equal(L.timeline([updated]).find(e=>e.past && e.kind==='Subscribed').via,'apple');
  assert.equal(L.timeline([updated]).find(e=>!e.past && e.kind==='Subscribed').via,'web');
  assert.deepEqual(L.change([next],next,ended),[ended]);
  for(const via of ['invalid','toString',{},null]) {
    assert.throws(()=>roundTrip([{...base,via}]));
    assert.throws(()=>roundTrip([{...next,previous:[{...next.previous[0],via}]}]));
  }
});

function past(id,account,start,ended,extra={}) {
  return {...base,id,account,status:'canceled',start,ended,...extra};
}

test('recommend by each email’s latest end for the selected service, including aliases and paid-through dates',()=>{
  const records = roundTrip([
    past('first','a@example.com','2022-01-03','2022-03-01'),
    past('back',' A@example.com ','2026-01-02','2026-02-02',{plan:'Max'}),
    past('second','b@example.com','2024-06-11','2024-10-10',{service:'Claude-Code'}),
    {...base,id:'other',account:'b@example.com',service:'Codex'},
    past('until','c@example.com','2025-01-01',undefined,{until:'2025-08-03'}),
    past('third','z@example.com','2024-06-11','2024-10-10',{service:'Claude'}),
    past('same','a+alt@example.com',day,day),
    past('never','d@example.com','2020-03-01','2020-04-04',{service:'Cursor'})
  ]);
  const rank = (service,idle=false) => L.recommend(records,service,day,idle).map(r=>[r.email,r.end]);
  assert.deepEqual(rank('Claude Code'),[
    ['b@example.com','2024-10-10'],['z@example.com','2024-10-10'],['c@example.com','2025-08-03'],
    ['a@example.com','2026-02-02'],['a+alt@example.com',day]
  ]);
  assert.deepEqual(rank('Claude Code',true),rank('Claude Code').slice(1));
  assert.deepEqual(rank('Cursor'),[['d@example.com','2020-04-04']]);
  assert.deepEqual(rank('Codex'),[]);
});

test('current, scheduled, undated and never-used logins do not get an invented end date',()=>{
  const rows = [
    base,{...base,status:'canceled',until:day},{...base,start:'2026-04-01'},
    {...base,status:'canceled'},{...base,status:'canceled',ended:'2026-03-30'}
  ];
  for (const record of rows) {
    const earlier = past('past',record.account,'2022-01-03','2022-03-01');
    assert.deepEqual(L.recommend(roundTrip([earlier,record]),'Claude Code',day),[]);
  }
  const login = {...base,status:'inactive',price:null,start:null,withdrawal:'off'};
  assert.deepEqual(L.recommend([login],'Claude Code',day),[]);
  const expired = {...base,status:'canceled',until:day};
  assert.equal(L.recommend([expired],'Claude Code','2026-03-27')[0].end,day);
  const old = past('unknown',base.account,'2020-01-01',undefined);
  assert.equal(L.recommend([expired,old],'Claude Code','2026-03-27')[0].end,day);
});

test('end range includes historical end dates, excludes open access and ignores withdrawal deadlines',()=>{
  const earlier = past('old',base.account,'2025-12-01','2026-01-06');
  const current = L.apply(earlier,'start','2026-01-10');
  const ended = L.apply(current,'end','2026-02-03');
  assert.equal(L.lastEnd(current,day),'2026-01-06');
  assert.equal(L.lastEnd(ended,day),'2026-02-03');
  assert.equal(L.lastEnd(ended,day,'2026-01-06','2026-01-06'),'2026-01-06');
  assert.equal(L.lastEnd(ended,day,'2026-01-07','2026-02-02'),null);
  assert.equal(L.lastEnd({...base,status:'canceled',until:day},day),null);
  assert.equal(L.lastEnd(base,day),null);
});

const suspended = {id:'flag',account:' WORK@example.com ',service:'Claude-Code',status:'suspended',reported:day};
const old = past('old',base.account,'2022-01-03','2022-03-01');

test('shared plans use one preset, recommendation history and suspension across both names',()=>{
  for (const [service,alias] of [['Codex','ChatGPT'],['Antigravity','Gemini']]) {
    const history = {...old,service:alias};
    assert.equal(L.recommend([history],service,day)[0]?.end,old.ended);
    assert.equal(Catalog.services.filter(s=>[service,alias].includes(s.name)).length,1);
    assert.throws(()=>L.change([{...suspended,service:alias}],null,{...base,service},day),/suspended/i);
    const legacy = [{...suspended,service},{...suspended,service:alias,id:'other'}];
    assert.deepEqual(roundTrip(legacy),legacy);
    assert.throws(()=>L.clearSuspension(legacy,legacy.slice(0,1),legacy[0]),/changed/);
    assert.throws(()=>L.clearSuspension([legacy[0],{...legacy[1],reported:'2026-03-27'}],legacy,legacy[0]),/changed/);
    const plans = [{...base,service},{...base,service:alias,id:'second'}];
    assert.deepEqual(roundTrip(plans),plans);
    assert.throws(()=>L.change([plans[0]],null,plans[1],day),/already listed/);
  }
  assert.equal(cost('Antigravity','Google AI Plus'),499);
});

test('legacy charges under shared names can stop and undo independently without allowing duplicate edits',()=>{
  for (const [service,alias] of [['Codex','ChatGPT'],['Antigravity','Gemini']]) {
    const first = {...base,service};
    const second = {...base,service:alias,id:'second'};
    const both = roundTrip([first,second]);
    const stopped = L.apply(first,'stop',day);
    const one = L.change(both,first,stopped,day);
    assert.deepEqual(L.change(one,stopped,first,day),both);
    const neither = roundTrip(L.change(one,second,L.apply(second,'stop',day),day));
    assert.deepEqual(L.summarize(neither,day).costs,[]);
    for (const edit of [{plan:'Max'},{account:'other@example.com'},{service:'Cursor'}]) {
      const different = {...second,...edit};
      assert.throws(()=>L.change([first,different],different,second,day),/already listed/);
    }
  }
});

test('Start today cannot add another charge for an active shared plan',()=>{
  for (const [service,alias] of [['Codex','ChatGPT'],['Antigravity','Gemini']]) {
    const active = {...base,service:alias};
    for (const period of [
      {...old,service},
      {...old,service,start:null,withdrawal:'off'},
      {...old,service,start:day,ended:day},
      {...old,service,status:'inactive',ended:null,price:null,start:null,withdrawal:'off'}
    ]) {
      const records = roundTrip([active,period]);
      assert.throws(()=>L.change(records,period,L.apply(period,'start',day),day),/already listed/);
      assert.equal(L.summarize(records,day).costs[0].monthly,2000);
    }
  }
});

test('a report covers one login across service aliases, plans and stores, including after plan deletion',()=>{
  const next = {...old,id:'next',account:'work+lab@example.com',ended:'2023-02-01'};
  const other = {...old,id:'other',service:'Codex'};
  const rows = roundTrip(L.change([old,next,other],null,suspended,day));
  const names = service=>L.recommend(rows,service,day).map(c=>c.email);
  assert.deepEqual(names('Claude'),[next.account]);
  assert.deepEqual(names('Codex'),[old.account]);
  assert.deepEqual(L.recommend(rows,'Claude Code',day,true).map(c=>c.email),[next.account]);
  const remaining = L.change(rows,old,null,day);
  assert.throws(()=>L.change(remaining,null,{...base,via:'web',plan:'Max'},day),/suspended/i);
  assert.equal(L.change(remaining,null,{...base,service:'Cursor'},day)[0].service,'Cursor');
  assert.equal(L.change(remaining,null,{...base,account:next.account},day)[0].account,next.account);
  const restored = L.change(rows,suspended,null,day);
  assert.equal(L.recommend(restored,'Claude Code',day)[0].email,old.account);
  assert.deepEqual(restored,[old,next,other]);
});

test('suspension leaves charges, reminders, claims and past entries intact and blocks restarts on stale snapshots',()=>{
  const rows = L.change([base],null,suspended,day);
  assert.deepEqual(L.summarize(rows,day),L.summarize([base],day));
  assert.deepEqual(L.events(rows,'2026-03'),L.events([base],'2026-03'));
  assert.deepEqual(L.timeline(rows),L.timeline([base]));
  assert.equal(L.accounts(rows,day)[0].total,1);
  assert.equal(L.accounts([suspended],day)[0].total,0);
  assert.deepEqual(L.actions(suspended,day),[]);
  assert.deepEqual(L.change(rows,base,{...base,price:1500},day)[0].price,1500);
  assert.equal(L.change(rows,base,L.apply(base,'claim',day),day)[0].claimed,day);
  assert.equal(L.change(rows,null,old,day)[0].ended,old.ended);
  const stopped = L.apply(base,'stop',day);
  const frozen = L.change(rows,base,stopped,day);
  assert.throws(()=>L.change(frozen,stopped,L.apply(stopped,'resume',day),day),/suspended/i);
  assert.deepEqual(L.change(frozen,stopped,base,day,suspended.id),rows);
  assert.throws(()=>L.change(frozen,stopped,base,day,'stale-report'),/suspended/i);
  const ended = L.apply(base,'end',day);
  const closed = L.change(rows,base,ended,day);
  assert.throws(()=>L.change(closed,ended,L.apply(ended,'start',day),day),/suspended/i);
  for (const draft of [base,{...base,start:'2026-04-01'},{...old,ended:null,until:day}]) {
    assert.throws(()=>L.change([suspended],null,draft,day),/suspended/i);
  }
  const moving = {...base,service:'Kimi'};
  assert.throws(()=>L.change([moving,suspended],moving,base,day),/suspended/i);
});

test('suspensions round-trip, deduplicate on import and cannot be cleared with a stale report',()=>{
  const newer = {...suspended,id:'replacement',service:'Claude',account:base.account,reported:'2026-03-27'};
  const rows = roundTrip([base,newer]);
  assert.deepEqual(L.merge(rows,[suspended]),rows);
  assert.deepEqual(L.merge([base],[suspended]),[base,suspended]);
  assert.throws(()=>L.change(rows,suspended,null,day),/changed/);
  assert.throws(()=>L.change(rows,null,suspended,day),/already.*suspended/i);
  assert.throws(()=>roundTrip([newer,suspended]),/duplicate/i);
  for (const bad of [{reported:'2026-02-30'},{id:'bad id'},{service:''},{account:' '},{price:2000},{start:day}]) {
    assert.throws(()=>roundTrip([{...suspended,...bad}]));
  }
  const custom = {...suspended,service:'My Service'};
  assert.throws(()=>L.change([custom],null,{...base,service:' my service '},day),/suspended/i);
});
