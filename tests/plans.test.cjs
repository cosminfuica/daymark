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

test('tier prices match the chosen store, currency and actual billing interval',()=>{
  const cost = (service,plan,cycle='monthly',via='web',currency='USD') =>
    Catalog.price(service,plan,via,currency,cycle);
  assert.equal(cost('Codex','Plus'),2000);
  assert.equal(cost('Codex','Plus','monthly','apple'),1999);
  assert.equal(cost('Claude-Code','Pro','yearly'),20000);
  assert.equal(cost('Claude Code','Pro','yearly','apple'),21499);
  assert.equal(cost('Claude Code','Max','monthly','apple','RON'),69999);
  assert.equal(cost('Google Antigravity','Google AI Pro'),1999);
  assert.equal(cost('Cursor','Pro+'),6000);
  assert.equal(cost('Kimi Code','Pro','yearly'),37200);
  assert.equal(cost('GLM','Lite','quarterly'),4320);
  assert.equal(cost('GLM','Max','yearly'),141120);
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
