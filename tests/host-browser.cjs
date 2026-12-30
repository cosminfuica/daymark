const {test,after} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {startServer} = require('../host/server.cjs');

let browser;
after(()=>browser?.close());

async function fixture(t) {
  browser ??= await chromium.launch({channel:'chrome'});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'daymark-browsers-'));
  const config = {file:path.join(dir,'book.sqlite'),port:0};
  let host = await startServer(config);
  const url = host.localURL;
  config.port = Number(new URL(url).port);
  const errors = [];
  const devices = [];
  async function visit(width=1440, source=url) {
    const page = await browser.newPage({viewport:{width,height:width<600?844:920},timezoneId:'Europe/Bucharest'});
    page.setDefaultTimeout(7500);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',req=>{
      if(!req.url().startsWith(url+'/') && !req.url().startsWith('file:')) { errors.push(req.url()); }
    });
    devices.push(page);
    await page.goto(source);
    await page.locator('#dashboard').waitFor();
    return page;
  }
  t.after(async()=>{
    await Promise.all(devices.map(p=>p.context().close()));
    await host.close();
    fs.rmSync(dir,{recursive:true,force:true});
    assert.deepEqual(errors,[]);
  });
  return {visit,url,stop:()=>host.close(),restart:async()=>{host=await startServer(config)}};
}

async function start(page,email) {
  await page.locator('#add').click();
  await page.locator('#account').fill(email);
}

async function save(page) {
  await page.locator('#save').click();
  await page.locator('#editor[open]').waitFor({state:'detached'});
}

test('two devices share additions, quick changes, Undo, and removals without keeping a browser copy',async t=>{
  const {visit} = await fixture(t);
  const a = await visit(), b = await visit(390);
  assert.equal(await a.locator('#demo').isVisible(),false);
  assert.equal(await a.locator('#rows article').count(),0);
  await start(a,'shared@example.com');
  await a.locator('#price').fill('12');
  await save(a);
  await b.getByRole('heading',{name:'shared@example.com'}).waitFor();
  await b.locator('[data-add-service]').click();
  assert.equal(await b.locator('#account').inputValue(),'shared@example.com');
  await b.locator('#price').fill('20');
  await save(b);
  await a.locator('#rows').getByText('2 of 2 services active').waitFor();
  assert.equal(await a.locator('#monthly').innerText(),'$32.00');
  const codex = a.locator('tr').filter({hasText:'Codex'});
  await codex.locator('[data-grab]').click();
  await a.locator('#action-dock [data-quick=end]').click();
  await b.locator('.status.canceled').waitFor();
  assert.equal(await b.locator('#active-count').innerText(),'1');
  await a.locator('#undo').click();
  await b.locator('#rows').getByText('2 of 2 services active').waitFor();
  await b.locator('tr').filter({hasText:'Codex'}).locator('[data-options]').click();
  await b.locator('#remove').click();
  await b.locator('#accept').click();
  await a.locator('#rows').getByText('1 active service').waitFor();
  assert.equal(await a.locator('#monthly').innerText(),'$20.00');
  assert.equal(await b.evaluate(()=>localStorage.getItem('daymark.book.v1')),null);
  await a.reload();
  await a.locator('tr').filter({hasText:'Claude Code'}).waitFor();
});

test('service order syncs and a stale move cannot overwrite a concurrent edit',async t=>{
  const {visit} = await fixture(t);
  const a = await visit(), b = await visit(390);
  await start(a,'shared@example.com');
  await save(a);
  await a.locator('[data-add-service]').click();
  await save(a);
  await b.locator('tr').nth(1).waitFor();
  await b.route('**/api/book',async route=>{
    if (route.request().headers()['if-none-match']) { return route.fulfill({status:304}); }
    await route.continue();
  });
  await b.locator('[data-grab]').first().click();
  await a.locator('[data-grab]').first().click();
  await a.getByRole('button',{name:'Move down'}).click();
  await a.locator('#receipt').waitFor();
  await a.locator('[data-edit]').first().click();
  await a.locator('#price').fill('32');
  await save(a);
  await b.getByRole('button',{name:'Move down'}).click();
  await b.locator('#receipt-text').filter({hasText:/order changed/}).waitFor();
  await b.reload();
  await b.locator('tr').nth(1).waitFor();
  assert.deepEqual(await b.locator('.service strong').allInnerTexts(),['Codex','Claude Code']);
  assert.match(await b.locator('tr').first().innerText(),/\$32/);
});

test('overlapping saves keep independent entries and reject conflicting drafts',async t=>{
  const {visit} = await fixture(t);
  const a = await visit(), b = await visit(390);
  await Promise.all([start(a,'one@example.com'),start(b,'two@example.com')]);
  let releases;
  const gate = new Promise(resolve=>{releases=resolve});
  let waiting=0;
  const collide = async route=>{
    if (route.request().method()==='PUT' && ++waiting<=2) {
      if(waiting===2) { releases(); }
      await gate;
    }
    await route.continue();
  };
  await Promise.all([a.route('**/api/book',collide),b.route('**/api/book',collide)]);
  await Promise.all([save(a),save(b)]);
  assert.equal(waiting,3);
  await Promise.all([a,b].map(p=>p.locator('article').nth(1).waitFor()));
  await Promise.all([a,b].map(p=>p.locator('article').filter({hasText:'one@example.com'}).locator('[data-edit]').click()));
  await a.locator('#plan').selectOption('__custom__');
  await a.locator('#custom-plan').fill('Confirmed');
  await b.locator('#plan').selectOption('__custom__');
  await b.locator('#custom-plan').fill('Draft on phone');
  await save(a);
  await b.locator('#save').click();
  await b.locator('#edit-error').filter({hasText:'changed'}).waitFor();
  assert.equal(await b.locator('#custom-plan').inputValue(),'Draft on phone');
  await b.keyboard.press('Escape');
  await b.locator('#accept').click();
  await b.locator('#rows').getByText('Confirmed').waitFor();
  assert.equal(await b.locator('article').count(),2);
});

test('a stopped host never swaps in samples or acknowledges a failed save, reconnect retains the draft',async t=>{
  const {visit,stop,restart} = await fixture(t);
  const p = await visit(390);
  await start(p,'durable@example.com');
  await save(p);
  await p.locator('[data-edit]').click();
  await p.locator('#plan').selectOption('__custom__');
  await p.locator('#custom-plan').fill('Keep until reconnected');
  await stop();
  await p.locator('#save').click();
  await p.locator('#edit-error').filter({hasText:/connect|reach|offline/i}).waitFor();
  assert.equal(await p.locator('#custom-plan').inputValue(),'Keep until reconnected');
  assert.equal(await p.locator('#demo').isVisible(),false);
  await p.locator('#sync-warning').waitFor();
  await restart();
  await p.locator('#sync-warning').waitFor({state:'hidden'});
  await save(p);
  await p.reload();
  await p.locator('#rows').getByText('Keep until reconnected').waitFor();
});

test('local export and opt-in hosted import keep records, claims and earlier starts',async t=>{
  const {visit} = await fixture(t);
  const local = await visit(1440,pathToFileURL(require.resolve('../index.html')).href);
  await start(local,'migrated@example.com');
  await local.locator('#more-fields summary').click();
  await local.locator('#initial').fill('2025-01-03');
  await save(local);
  await local.locator('[data-grab]').click();
  await local.locator('#action-dock [data-quick=claim]').click();
  await local.locator('#receipt').waitFor();
  await local.locator('#preferences').click();
  const [backup] = await Promise.all([local.waitForEvent('download'),local.locator('#export').click()]);
  const source = JSON.parse(fs.readFileSync(await backup.path()));
  const shared = await visit();
  const [chooser]=await Promise.all([shared.waitForEvent('filechooser'),shared.locator('#import-start').click()]);
  await chooser.setFiles(await backup.path());
  await shared.locator('#merge').click();
  await shared.getByRole('heading',{name:'migrated@example.com'}).waitFor();
  await shared.locator('#preferences').click();
  const [copy]=await Promise.all([shared.waitForEvent('download'),shared.locator('#export').click()]);
  assert.deepEqual(JSON.parse(fs.readFileSync(await copy.path())),source);
  await local.reload();
  assert.deepEqual(await local.evaluate(()=>JSON.parse(localStorage.getItem('daymark.book.v1'))),source);
});


test('a failed first read never shows sample data and retry recovers an empty shared book',async t=>{
  const {visit} = await fixture(t);
  const p = await visit();
  await p.route('**/api/book', route=>route.fulfill({status:503,body:'Unavailable'}));
  await p.reload();
  await p.getByText('Subscriptions unavailable').waitFor();
  assert.equal(await p.locator('#dashboard').isVisible(),false);
  assert.equal(await p.locator('#rows article').count(),0);
  await p.unroute('**/api/book');
  await p.locator('#retry').click();
  await p.getByText('No subscriptions yet').waitFor();
  assert.equal(await p.locator('#demo').isVisible(),false);
  assert.equal(await p.locator('#connection').innerText(),'Mac mini');
});

test('a background read completing late cannot replace a newer acknowledged edit',async t=>{
  const {visit} = await fixture(t);
  const p = await visit();
  let reading,release,done;
  const gotOldData = new Promise(resolve=>{reading=resolve});
  const gate = new Promise(resolve=>{release=resolve});
  const complete = new Promise(resolve=>{done=resolve});
  let captured = false;
  await p.route('**/api/book',async route=>{
    if (captured || !route.request().headers()['if-none-match']) { return route.continue(); }
    captured = true;
    const response = await route.fetch({headers:{'if-none-match':'"earlier"'}});
    assert.equal(response.status(),200);
    reading();
    await gate;
    await route.fulfill({response});
    done();
  });
  await p.evaluate(()=>window.dispatchEvent(new Event('online')));
  await gotOldData;
  try {
    await start(p,'fresh@example.com');
    await save(p);
    await p.getByRole('heading',{name:'fresh@example.com'}).waitFor();
  } finally {release()}
  await complete;
  await p.evaluate(()=>new Promise(resolve=>{ requestAnimationFrame(()=>requestAnimationFrame(resolve)); }));
  assert.equal(await p.locator('#rows h2').innerText(),'fresh@example.com');
  await p.reload();
  await p.getByRole('heading',{name:'fresh@example.com'}).waitFor();
});


test('an import never restores a previously listed entry removed on another device during preview', async t=>{
  const {visit} = await fixture(t);
  const a = await visit(), b = await visit(390);
  await start(a,'removed@example.com');
  await save(a);
  await b.getByRole('heading',{name:'removed@example.com'}).waitFor();
  await a.locator('#preferences').click();
  const [backup]=await Promise.all([a.waitForEvent('download'),a.locator('#export').click()]);
  const data = JSON.parse(fs.readFileSync(await backup.path()));
  data.records.push({...data.records[0],id:'another',account:'new@example.com'});
  await a.locator('#backup-file').setInputFiles({
    name:'older.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  });
  await a.locator('#file-result').filter({hasText:'1 new entry. 1 already listed.'}).waitFor();
  await b.locator('[data-options]').click();
  await b.locator('#remove').click();
  await b.locator('#accept').click();
  await b.getByText('No subscriptions yet').waitFor();
  await a.locator('#merge').click();
  await a.getByRole('heading',{name:'new@example.com'}).waitFor();
  await b.reload();
  await b.getByRole('heading',{name:'new@example.com'}).waitFor();
  for(const p of [a,b]) { assert.deepEqual(await p.locator('#rows h2').allInnerTexts(),['new@example.com']); }
});

const past = page=>page.getByRole('button',{name:'Add past subscription',exact:true});
test('add a past subscription from an empty list and another from history on a second device', async t=>{
  const {visit} = await fixture(t);
  const a = await visit(), b = await visit(390);
  assert.equal(await past(a).count(),1);
  await past(a).click();
  assert.equal(await a.locator('#status').inputValue(),'ended');
  await a.locator('#account').fill('past@example.com');
  await a.locator('#more-fields summary').click();
  await a.locator('#start').fill('2024-01-15');
  await a.locator('#ended').fill('2024-03-05');
  await save(a);
  await b.getByRole('heading',{name:'past@example.com'}).waitFor();
  await b.locator('[data-history]').click();
  await past(b).click();
  assert.equal(await b.locator('#account').inputValue(),'past@example.com');
  assert.equal(await b.locator('#status').inputValue(),'ended');
  await b.locator('#more-fields summary').click();
  await b.locator('#start').fill('2025-04-04');
  await b.locator('#ended').fill('2025-04-20');
  await save(b);
  await a.locator('#rows tr').nth(1).waitFor();
  assert.equal(await a.locator('#active-count').innerText(),'0');
  assert.equal(await a.locator('#inactive-emails').innerText(),'1');
  assert.equal(await a.locator('.service-count').innerText(),'1 inactive service');
  await a.locator('[data-history]').click();
  assert.deepEqual(await a.locator('.timeline time').allInnerTexts(),
    ['Apr 20, 2025','Apr 4, 2025','Mar 5, 2024','Jan 15, 2024']);
});

async function pickClaude(page) {
  await page.locator('#find-email').click();
  await page.locator('#find-service').selectOption('Claude Code');
  await page.locator('#use-email').waitFor();
}

test('a shared recommendation refreshes and refuses a stale draft when another device subscribes',async t=>{
  const {visit,stop,restart} = await fixture(t);
  const a = await visit(390), b = await visit();
  await a.locator('#add-past').click();
  await a.locator('#account').fill('choose@example.com');
  await a.locator('#services').selectOption('Claude Code');
  await a.locator('#plan').selectOption('Pro');
  await a.locator('#via').selectOption('apple');
  assert.equal(await a.locator('#start').isVisible(),false);
  await a.locator('#ended').fill('2025-03-18');
  await save(a);
  await b.getByRole('heading',{name:'choose@example.com'}).waitFor();
  assert.match(await b.locator('#rows').innerText(),/Apple App Store/);
  await pickClaude(a);
  await stop();
  await a.locator('#recommendations').filter({hasText:'Reconnect'}).waitFor();
  assert.equal(await a.locator('#use-email').count(),0);
  await restart();
  await a.locator('#use-email').waitFor();
  await a.locator('#use-email').click();
  assert.equal(await a.locator('#via').inputValue(),'apple');
  await a.locator('#plan').selectOption('Max');
  await pickClaude(b);
  await b.locator('#use-email').click();
  await save(b);
  await a.locator('#save').click();
  await a.locator('#edit-error').filter({hasText:'account changed'}).waitFor();
  assert.equal(await a.locator('#plan').inputValue(),'Max');
  await a.locator('#status').selectOption('canceled');
  await a.locator('#until').fill('2099-12-31');
  await a.locator('#save').click();
  await a.locator('#edit-error').filter({hasText:'account changed'}).waitFor();
  assert.equal(await a.locator('#until').inputValue(),'2099-12-31');
  await a.keyboard.press('Escape');
  await a.locator('#accept').click();
  await a.reload();
  await a.locator('#find-email').click();
  await a.locator('#find-service').selectOption('Claude Code');
  await a.locator('#find-new').waitFor();
  await b.locator('tr').filter({has:b.locator('.status.active')}).locator('[data-grab]').click();
  await b.locator('#action-dock [data-quick=end]').click();
  await a.locator('#use-email').waitFor();
  assert.equal(await a.locator('.candidate-email').innerText(),'choose@example.com');
  assert.match(await a.locator('.chosen').innerText(),/today/);
  await a.locator('#find-service').selectOption('GLM');
  await a.locator('#find-new').click();
  assert.equal(await a.locator('#services').inputValue(),'GLM');
  assert.equal(await a.locator('#account').inputValue(),'');
  assert.equal(await a.locator('#status').inputValue(),'active');
});

test('suspensions sync into open editors, menus and rankings, including a write already in flight',async t=>{
  const {visit,stop,restart} = await fixture(t);
  const a = await visit(), b = await visit(390);
  await a.locator('#add-past').click();
  await a.locator('#account').fill('blocked@example.com');
  await a.locator('#more-fields summary').click();
  await a.locator('#start').fill('2025-01-03');
  await a.locator('#ended').fill('2025-03-05');
  await save(a);
  await b.locator('[data-options]').waitFor();
  const report = async ()=>{
    await b.locator('[data-options]').click();
    await b.locator('#suspension').click();
    await b.locator('#accept').click();
    await b.locator('[data-suspension]').waitFor();
  };
  const clear = async ()=>{
    await b.locator('[data-suspension]').click();
    await b.locator('#accept').click();
    await b.locator('[data-suspension]').waitFor({state:'detached'});
  };
  await a.locator('#find-email').click();
  await a.locator('#use-email').click();
  await a.locator('#plan').selectOption('Plus');
  let release, reached;
  const gate = new Promise(resolve=>{release=resolve});
  const pending = new Promise(resolve=>{reached=resolve});
  await a.route('**/api/book',async route=>{
    if (route.request().headers()['if-none-match']) { return route.fulfill({status:304}); }
    if (route.request().method()==='PUT') { reached(); await gate; }
    await route.continue();
  });
  await a.locator('#save').click();
  await pending;
  try { await report(); } finally { release(); }
  await a.locator('#edit-error').filter({hasText:'suspended'}).waitFor();
  assert.equal(await a.locator('#account:focus').count(),1);
  assert.equal(await a.locator('#known-emails option').count(),0);
  await a.locator('#suspension-warning').waitFor();
  assert.ok(await a.locator('#save').isDisabled());
  assert.equal(await a.locator('#plan').inputValue(),'Plus');
  assert.equal(await a.locator('#active-count').innerText(),'0');
  await a.unroute('**/api/book');
  await clear();
  await a.locator('#save:enabled').waitFor();
  assert.equal(await a.locator('#edit-error').innerText(),'');
  await a.keyboard.press('Escape');
  await a.locator('#accept').click();
  await a.locator('[data-options]').click();
  await a.locator('#panel [data-quick=start]').waitFor();
  await report();
  await a.locator('#panel .suspension-note').waitFor();
  assert.equal(await a.locator('#panel [data-quick=start]').count(),0);
  await a.keyboard.press('Escape');
  await stop();
  await restart();
  await a.reload();
  await a.locator('#find-email').click();
  await a.locator('#recommendations .suspension-note').waitFor();
  assert.equal(await a.locator('#use-email').count(),0);
  await clear();
  await a.locator('#use-email').waitFor();
  assert.equal(await a.locator('.candidate-email').innerText(),'blocked@example.com');
});

test('a refused suspension keeps the confirmation usable by keyboard and permits a retry',async t=>{
  const {visit} = await fixture(t);
  const p = await visit(390);
  await start(p,'retry@example.com');
  await save(p);
  await p.locator('[data-options]').press('Enter');
  await p.locator('#suspension').press('Enter');
  await p.route('**/api/book',route=>route.request().method()==='PUT' ? route.fulfill({status:507}) : route.continue());
  await p.locator('#accept').press('Enter');
  await p.locator('#confirm-error').filter({hasText:'could not save'}).waitFor();
  assert.equal(await p.locator('#keep:focus').count(),1);
  assert.equal(await p.locator('[data-suspension]').count(),0);
  await p.unroute('**/api/book');
  await p.keyboard.press('Tab');
  assert.equal(await p.locator('#accept:focus').count(),1);
  await p.keyboard.press('Enter');
  await p.locator('[data-suspension]').waitFor();
  await p.reload();
  await p.locator('[data-suspension]').waitFor();
  assert.equal(await p.locator('#active-count').innerText(),'1');
});
