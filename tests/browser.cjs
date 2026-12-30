const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { readFile } = require('node:fs/promises');
const url = pathToFileURL(require.resolve('../index.html')).href;

let browser;
after(() => browser?.close());

async function open(t, width = 1440, options = {}) {
  browser ??= await chromium.launch({channel:'chrome'});
  const context = await browser.newContext({ viewport:{width, height:900}, timezoneId:'Europe/Bucharest', ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('file:')) { errors.push(r.url()); } });
  t.after(async () => { await page.context().close(); assert.deepEqual(errors, []); });
  await page.clock.setFixedTime(new Date('2026-03-26T14:00Z'));
  page.setDefaultTimeout(4500);
  await page.goto(url);
  return page;
}

async function save(page) {
  await page.locator('#save').click();
  await page.locator('#editor[open]').waitFor({state:'detached'});
}

async function add(page, account) {
  await page.locator('#add').click();
  await page.getByLabel('Email or account name', {exact:true}).fill(account);
  await save(page);
}

test('two logins, withdrawal and renewal, cancel, discard, delete, and reload', async t => {
  const p = await open(t);
  const rows = p.locator('#rows');
  const row = account => rows.getByRole('row').filter({ hasText:account });
  await p.locator('#add').click();
  await p.locator('#services').selectOption('Claude Code');
  await p.locator('#account').fill('first@example.com');
  await p.locator('#plan').selectOption('Max');
  await p.locator('#price').fill('19,99');
  await p.locator('#start').fill('2026-03-15');
  assert.equal(await p.locator('#end-preview').innerText(),'Mar 27, 2026');
  await save(p);
  assert.equal(await rows.getByRole('row').count(),1);
  assert.match(await rows.innerText(), /1 day left/);
  assert.equal(await rows.locator('.track .filled').count(),1);
  assert.match(await rows.innerText(), /Apr 15, 2026/);
  await row('first@').getByTitle('Subscription actions').click();
  await p.getByText('Add another account', {exact:true}).click();
  assert.equal(await p.locator('#account').inputValue(), '');
  assert.equal(await p.locator('#plan').inputValue(), 'Max');
  await p.locator('#account').fill('first@example.com');
  await p.locator('#save').click();
  await p.getByText(/already listed for that account/).waitFor();
  await p.locator('#account').fill('second@example.com');
  await save(p);
  await p.reload();
  assert.equal(await rows.getByRole('row').count(),2);
  assert.equal(await p.locator('#monthly').innerText(), '$39.98');
  await row('second@').getByRole('button',{name:/Edit/}).click();
  await p.locator('#status').selectOption('canceled');
  await p.locator('#until').fill('2026-04-25');
  await p.locator('#withdrawal').selectOption('off');
  await save(p);
  assert.equal(await p.locator('#monthly').innerText(), '$19.99');
  assert.equal(await p.locator('#window-count').innerText(), '1');
  assert.match(await row('second@').innerText(), /Ending/);
  assert.match(await row('second@').innerText(), /Ends Apr 25/);
  await p.locator('#windows').click();
  assert.doesNotMatch(await rows.innerText(),/second@/);
  await p.locator('#filter-tags [data-reset="filter"]').click();
  await row('first@').locator('[data-edit]').click();
  await p.locator('#more-fields summary').click();
  await p.locator('#notes').fill('Discard this');
  await p.keyboard.press('Escape');
  await p.getByText('Keep editing',{exact:true}).click();
  assert.equal(await p.locator('#notes').inputValue(), 'Discard this');
  await p.keyboard.press('Escape');
  await p.getByRole('button',{name:'Discard changes'}).click();
  await row('second@').getByTitle('Subscription actions').click();
  await p.getByText('Delete subscription',{exact:true}).click();
  await p.locator('#accept').click();
  await p.locator('#confirm[open]').waitFor({state:'detached'});
  await p.reload();
  assert.equal(await rows.getByRole('row').count(),1);
  await row('first@').locator('[data-edit]').click();
  assert.equal(await p.locator('#notes').inputValue(),'');
});

test('phone entry, custom deadline, overlapping calendar events, search, privacy and system theme', async t => {
  const p = await open(t,390);
  await p.locator('#demo').click();
  await p.getByText('No subscriptions yet').waitFor();
  await p.reload();
  await p.getByText('No subscriptions yet').waitFor();
  await p.locator('#add').click();
  await p.locator('#services').selectOption('');
  await p.locator('#service').fill('工具 <b>Custom</b>');
  await p.locator('#account').fill('private@example.com');
  await p.locator('#start').fill('2026-03-12');
  await p.locator('#cycle').selectOption('weekly');
  await p.locator('#withdrawal').selectOption('custom');
  await p.locator('#custom').fill('2026-03-26');
  await p.locator('#price').fill('20');
  await p.locator('#currency').selectOption('EUR');
  await save(p);
  assert.match(await p.locator('#rows').innerText(),/Ends today/);
  assert.match(await p.locator('#rows').innerText(),/<b>Custom<\/b>/);
  await p.locator('#search').fill('nobody');
  await p.locator('#reset').click();
  await p.locator('#privacy').click();
  assert.equal(await p.locator('#editor').isVisible(), false);
  assert.doesNotMatch(await p.locator('body').innerText(), /private@|€/);
  await p.locator('[data-edit]').click();
  await p.getByText('Show account details?').waitFor();
  assert.equal(await p.locator('#editor').isVisible(), false);
  await p.keyboard.press('Escape');
  await p.locator('a[href="#calendar"]').click();
  await p.locator('#next').waitFor();
  assert.doesNotMatch(await p.locator('#calendar-view').innerText(), /private@/);
  const events = p.locator('.event').filter({hasText:'Mar 26'});
  assert.equal(await events.count(), 2);
  await p.locator('#next').click();
  assert.equal(await p.locator('#calendar-view h2').innerText(),'April 2026');
  await p.locator('#today').click();
  await p.locator('#privacy').click();
  await events.first().click();
  assert.equal(await p.locator('#custom').inputValue(),'2026-03-26');
  await p.keyboard.press('Escape');
  await p.locator('#theme').click();
  await p.reload();
  assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
  await p.locator('#preferences').click();
  await p.locator('#appearance').selectOption('system');
  assert.equal(await p.locator('html').getAttribute('data-theme'),'light');
});

test('JSON export and non-destructive import with duplicate and malformed inputs', async t => {
  const p = await open(t);
  await add(p,'one@example.com');
  await p.locator('#preferences').click();
  const [backup] = await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
  const path = await backup.path();
  const json = JSON.parse(await readFile(path,'utf8'));
  assert.equal(json.records.length,1);
  assert.equal(json.records[0].account,'one@example.com');
  const destination = await open(t);
  await add(destination, 'two@example.com');
  const importFile = async file => {
    const [chooser] = await Promise.all([destination.waitForEvent('filechooser'),destination.locator('#import').click()]);
    await chooser.setFiles(file);
  };
  await destination.locator('#preferences').click();
  await importFile(path);
  await destination.locator('#merge').click();
  await destination.getByRole('heading', {name:'one@example.com'}).waitFor();
  await destination.locator('#preferences').click();
  await importFile(path);
  await destination.getByText(/0 new accounts/).waitFor();
  assert.equal(await destination.locator('#merge').isVisible(), false);
  await importFile({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('bad')});
  await destination.getByText('Choose a valid Daymark JSON backup.').waitFor();
  await destination.reload();
  assert.equal(await destination.locator('#rows tr').count(),2);
});

test('a stale tab cannot replace another edit, and a failed write preserves the draft', async t => {
  const p = await open(t);
  await add(p, 'shared@example.com');
  const other = await p.context().newPage();
  other.setDefaultTimeout(4500);
  await other.goto(url);
  await p.locator('[data-edit]').click();
  await p.locator('#plan').selectOption('__custom__');
  await p.locator('#custom-plan').fill('Older draft');
  await other.locator('[data-edit]').click();
  await other.locator('#plan').selectOption('__custom__');
  await other.locator('#custom-plan').fill('First saved');
  await save(other);
  await p.locator('#save').click();
  await p.locator('#edit-error').filter({hasText:'changed in another tab'}).waitFor();
  assert.equal(await p.locator('#custom-plan').inputValue(), 'Older draft');
  await p.keyboard.press('Escape');
  await p.locator('#accept').click();
  await p.reload();
  assert.match(await p.locator('#rows').innerText(),/First saved/);
  await p.locator('[data-edit]').click();
  await p.locator('#plan').selectOption('__custom__');
  await p.locator('#custom-plan').fill('Retried plan');
  await p.evaluate(() => {
    window.normalSet = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem');
    Storage.prototype.setItem = () => { throw new DOMException('Full','QuotaExceededError'); };
  });
  await p.locator('#save').click();
  await p.locator('#edit-error').filter({hasText:'Could not save'}).waitFor();
  assert.equal(await p.locator('#custom-plan').inputValue(),'Retried plan');
  await p.evaluate(() => { Object.defineProperty(Storage.prototype, 'setItem', window.normalSet); });
  await save(p);
  await p.reload();
  assert.match(await p.locator('#rows').innerText(),/Retried plan/);
  await p.evaluate(() => localStorage.setItem('daymark.book.v1','damaged'));
  await p.reload();
  await p.getByText('Subscriptions unavailable').waitFor();
  assert.equal(await p.locator('#dashboard').isVisible(), false);
  assert.equal(await p.evaluate(() => localStorage.getItem('daymark.book.v1')), 'damaged');
});

test('keyboard entry, inactive account, filter, reactivation and date rollover', async t => {
  const p = await open(t, 820);
  await p.locator('#add').focus();
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'account');
  await p.keyboard.type('account name');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(() => document.activeElement.name), 'preset');
  await p.keyboard.press('Tab');
  await p.keyboard.press('Tab');
  await p.keyboard.press('n');
  assert.equal(await p.locator('#status').inputValue(), 'inactive');
  await p.locator('#account').focus();
  await p.keyboard.press('Enter');
  await p.locator('#editor[open]').waitFor({state:'detached'});
  await p.locator('#rows').getByText('Inactive',{exact:true}).waitFor();
  assert.equal(await p.locator('#active-count').innerText(),'0');
  await p.locator('#filters').click();
  await p.selectOption('#show','active');
  await p.getByRole('button',{name:'Apply filters'}).click();
  await p.getByText('No matching accounts').waitFor();
  await p.locator('#reset').click();
  await p.locator('[data-options]').click();
  await p.locator('#panel [data-quick=start]').click();
  await p.locator('#receipt').waitFor();
  assert.equal(await p.locator('#editor').isVisible(), false);
  await p.locator('#rows').getByText('12 days left').waitFor();
  await p.clock.setFixedTime(new Date('2026-04-07T12:00Z'));
  await p.reload();
  await p.locator('#rows').getByText('Ends today').waitFor();
  await p.clock.setFixedTime(new Date('2026-04-08T12:00Z'));
  await p.reload();
  assert.equal(await p.locator('#window-count').innerText(), '0');
  assert.equal(await p.locator('#active-count').innerText(), '1');
});

test('activating through the editor has the same day-13 reminder as the row menu', async t => {
  const page = await open(t);
  await page.locator('#add').click();
  await page.locator('#status').selectOption('inactive');
  await page.locator('#account').fill('dormant@example.com');
  await save(page);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('daymark.book.v1'))?.records);
  const records = await saved();
  assert.equal(records?.length,1);
  assert.equal(records[0].account,'dormant@example.com');
  assert.equal(records[0].status,'inactive');
  assert.equal(await page.locator('#all-emails').innerText(),'1');
  await page.reload();
  assert.deepEqual(await saved(),records);
  assert.equal(await page.locator('#rows h2').innerText(),'dormant@example.com');
  await page.locator('[data-edit]').click();
  await page.locator('#status').selectOption('active');
  await save(page);
  await page.reload();
  assert.equal((await saved())[0].id,records[0].id);
  assert.equal(await page.locator('#rows h2').innerText(),'dormant@example.com');
  assert.match(await page.locator('#rows').innerText(),/12 days left/);
  assert.equal(await page.locator('#window-count').innerText(), '1');
});

test('moving the only event on a calendar day restores the agenda and focus', async t => {
  const p = await open(t);
  await add(p, 'moved@example.com');
  await p.getByRole('link', {name:'Calendar'}).click();
  await p.locator('[data-date="2026-03-26"]').click();
  await p.locator('.event').click();
  await p.locator('#start').fill('2026-03-24');
  await save(p);
  assert.match(await p.locator('.agenda').innerText(), /Mar 24/);
  assert.equal(await p.locator('.event:focus').count(),1);
  assert.equal(await p.locator('button[data-date][aria-pressed=true]').count(),0);
});

test('the renewal filter includes day seven, and compact keyboard order follows the layout', async t => {
  const page = await open(t, 390);
  const buttons = [];
  for (let i=0; i<14; i++) {
    await page.keyboard.press('Tab');
    buttons.push(await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim()));
  }
  assert.deepEqual(buttons.slice(1,6), ['privacy','theme','preferences','Overview','Calendar']);
  assert.deepEqual(buttons.slice(-4), ['add','search','filters','find-email']);
  await page.locator('#add').click();
  await page.locator('#cycle').selectOption('weekly');
  await page.locator('#account').fill('weekly@example.com');
  await save(page);
  await page.locator('#filters').click();
  await page.locator('#show').selectOption('week');
  await page.getByText('Apply filters',{exact:true}).click();
  assert.match(await page.locator('#rows').innerText(),/Apr 2, 2026/);
});

test('hovering a selected day retains the selected color pair in both themes', async t => {
  const page = await open(t);
  await page.getByRole('link',{name:'Calendar'}).click();
  for (const scheme of ['light','dark']) {
    await page.emulateMedia({ colorScheme:scheme });
    const day = page.locator('[data-date]').first();
    await day.click();
    await day.hover();
    const read = () => day.evaluate(n => [getComputedStyle(n).color, getComputedStyle(n).backgroundColor]);
    const hover = await read();
    await page.mouse.move(0,0);
    assert.deepEqual(hover, await read());
    await day.click();
  }
});

async function choose(page, handle, action) {
  await handle.click();
  await page.locator(`#action-dock [data-quick="${action}"]`).click();
  await page.locator('#receipt').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
}

test('email accounts combine services, preserve plus aliases, support email-only entries and compare activity', async t => {
  const p = await open(t, 390);
  const rows = p.locator('#rows');
  const account = 'work@example.com';
  await p.locator('#add').click();
  await p.locator('#account').fill(account);
  await p.locator('#email-only').check();
  await save(p);
  assert.match(await rows.innerText(),/No services yet/);
  assert.equal(await p.locator('#inactive-emails').innerText(),'1');
  await p.locator('[data-add-service]').click();
  assert.equal(await p.locator('#account').inputValue(),account);
  await p.locator('#start').fill('2026-03-19');
  await p.locator('#price').fill('20');
  await p.locator('#more-fields summary').click();
  await p.locator('#initial').fill('2025-11-02');
  await save(p);
  await p.locator('[data-add-service]').click();
  assert.equal(await p.locator('#account').inputValue(),account);
  assert.equal(await p.locator('#services').inputValue(),'Claude Code');
  await p.locator('#account').fill('WORK@example.com ');
  await p.locator('#services').selectOption('Claude Code');
  await p.locator('#price').fill('15');
  await save(p);
  await p.reload();
  const work = p.locator('article').filter({hasText:/work@example.com/i});
  assert.equal(await rows.locator('article').count(),1);
  assert.equal(await work.locator('tr').count(),2);
  assert.equal(await work.locator('.service-count').innerText(),'2 of 2 services active');
  assert.match(await work.locator('.email-stats').innerText(),/Nov 2, 2025.*Mar 26, 2026.*\$35.00/s);
  await add(p,'work+test@example.com');
  assert.equal(await p.locator('#all-emails').innerText(),'2');
  const alias = rows.locator('article').filter({hasText:'work+test@'});
  await choose(p, alias.locator('[data-grab]'), 'end');
  assert.equal(await p.locator('#active-emails').innerText(),'1');
  assert.equal(await p.locator('#inactive-emails').innerText(),'1');
  await p.locator('#filters').click();
  await p.locator('#show').selectOption('inactive');
  await p.getByText('Apply filters',{exact:true}).click();
  assert.equal(await work.count(),0);
  assert.equal(await alias.count(),1);
  await p.locator('[data-reset=filter]').click();
  await p.locator('[data-scope=active]').click();
  assert.equal(await rows.locator('article').count(),1);
  assert.equal(await work.locator('tr').count(),2);
  await p.locator('[data-scope=inactive]').click();
  assert.equal(await work.count(),0);
  assert.equal(await alias.locator('.status.canceled').innerText(),'Ended');
  assert.match(await alias.locator('.renew-date').innerText(),/Ended Mar 26, 2026/);
  await p.locator('[data-scope=all]').click();
  await p.locator('#fold-all').click();
  assert.equal(await rows.locator('tr').count(),0);
  assert.equal(await rows.locator('[data-grab]').count(),3);
  assert.equal(await alias.locator('[data-grab] small').innerText(),'Ended');
  await choose(p,alias.locator('[data-grab]'),'start');
  assert.equal(await p.locator('#active-emails').innerText(),'2');
  assert.match(await alias.innerText(),/Active/);
  await p.locator('#privacy').click();
  assert.doesNotMatch(await p.locator('body').innerText(),/@example.com|\$/);
  await p.locator('[data-history]').first().click();
  assert.doesNotMatch(await p.locator('#panel').innerText(),/@example.com/);
  await p.keyboard.press('Escape');
  await p.locator('#privacy').click();
  await p.locator('#filters').click();
  await p.locator('#sort').selectOption('count');
  await p.locator('#direction').selectOption('-1');
  await p.getByText('Apply filters',{exact:true}).click();
  assert.match(await rows.locator('h2').first().innerText(),/^work@example.com$/i);
  await p.locator('#fold-all').click();
  await p.locator('#search').fill('Claude Code');
  assert.equal(await work.locator('tr').count(),1);
  assert.match(await work.locator('.service-count').innerText(),/2 of 2 services active/);
});

async function point(element) {
  const {x,y,width,height} = await element.boundingBox();
  return {x:x+width/2, y:y+height/2};
}
async function drag(page, handle, action, touch = null) {
  const dispatch = (type, pos) => touch.send('Input.dispatchTouchEvent',{
    type,touchPoints:pos ? [{...pos,id:1}] : []
  });
  const move = pos => touch ? dispatch('touchMove',pos) : page.mouse.move(pos.x,pos.y,{steps:5});
  await handle.evaluate(n=>n.scrollIntoView({block:'center'}));
  await page.evaluate(()=>Promise.all(document.getAnimations().map(anim=>anim.finished.catch(()=>{}))));
  const start = await point(handle);
  if (touch) { await dispatch('touchStart',start); }
  else {
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
  }
  await move({x:start.x+24,y:start.y});
  const dock = page.locator('#action-dock');
  await dock.waitFor();
  if (action === 'escape') { await page.keyboard.press('Escape'); }
  else if (action === 'cancel') { await move({x:4,y:4}); }
  else {
    const button = dock.locator(`[data-quick="${action}"]`);
    await move(await point(button));
    await dock.locator('.over').waitFor();
  }
  if (touch) { await dispatch('touchEnd'); }
  else { await page.mouse.up(); }
  await dock.waitFor({state:'hidden'});
  if (!['escape','cancel'].includes(action)) { await page.locator('#receipt').waitFor(); }
  assert.equal(await page.locator('dialog[open]').count(),0);
}

test('dragging a service changes its position within the email, not its billing or the email order',async t=>{
  const p = await open(t,1440,{reducedMotion:'reduce'});
  await add(p,'order@example.com');
  await add(p,'other@example.com');
  const owner = p.locator('article').filter({hasText:'order@example.com'});
  for (const service of ['Claude Code','Kimi']) {
    await owner.locator('[data-add-service]').click();
    await p.locator('#services').selectOption(service);
    await save(p);
  }
  const names = ()=>owner.locator('.service strong').allInnerTexts();
  const book = ()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daymark.book.v1')).records);
  const original = await book();
  const rows = owner.locator('tr');
  const move = async (from,to,below)=>{
    await owner.evaluate(n=>n.scrollIntoView({block:'center'}));
    const handle = rows.nth(from).locator('[data-grab]');
    const box = await rows.nth(to).boundingBox();
    const start = await point(handle);
    await p.mouse.move(start.x,start.y);
    await p.mouse.down();
    await p.mouse.move(start.x,box.y+(below ? box.height-6 : 6),{steps:10});
    assert.equal(await p.locator('#drag-label').innerText(),(below ? 'After ' : 'Before ')+(await names())[to]);
    await p.mouse.up();
    await p.locator('#receipt').waitFor();
  };
  await move(2,0,false);
  assert.deepEqual(await names(),['Codex','Kimi','Claude Code']);
  await p.locator('#undo').click();
  await p.locator('#receipt').waitFor({state:'hidden'});
  assert.deepEqual(await book(),original);
  await move(0,2,true);
  await p.reload();
  assert.deepEqual(await names(),['Claude Code','Codex','Kimi']);
  assert.deepEqual(await book(),[original[1],original[3],original[2],original[0]]);
  assert.deepEqual(await p.locator('article h2').allInnerTexts(),['order@example.com','other@example.com']);
  await rows.first().locator('[data-grab]').press('Enter');
  await p.getByRole('button',{name:'Move down'}).press('Enter');
  await p.locator('#receipt').waitFor();
  assert.deepEqual(await names(),['Codex','Claude Code','Kimi']);
  await drag(p,rows.first().locator('[data-grab]'),'claim');
  assert.match(await rows.first().innerText(),/Claimed/);
});

test('drag updates only the selected email and preserves past starts, ends and claims in history, calendar and backup', async t => {
  const p = await open(t);
  await add(p,'same@work.example');
  await add(p,'same@home.example');
  await p.clock.setFixedTime(new Date('2026-03-28T14:00Z'));
  await p.reload();
  const work = p.locator('article').filter({hasText:'same@work.example'});
  const home = p.locator('article').filter({hasText:'same@home.example'});
  const grip = work.locator('[data-grab]');
  await drag(p,grip,'cancel');
  await drag(p,grip,'escape');
  assert.equal(await p.locator('#receipt').isVisible(),false);
  assert.equal(await p.locator('#active-count').innerText(),'2');
  await drag(p,grip,'claim');
  assert.match(await work.innerText(),/Claimed Mar 28/);
  assert.match(await home.innerText(),/10 days left/);
  assert.equal(await p.locator('#window-count').innerText(),'1');
  assert.equal(await p.locator('#active-count').innerText(),'2');
  await drag(p,grip,'end');
  assert.equal(await p.locator('#active-count').innerText(),'1');
  assert.match(await work.innerText(),/Ended Mar 28/);
  await p.clock.setFixedTime(new Date('2026-03-30T14:00Z'));
  await p.reload();
  await drag(p,grip,'start');
  assert.match(await work.innerText(),/12 days left/);
  assert.match(await work.locator('.email-stats').innerText(),/Mar 26, 2026.*Mar 30, 2026/s);
  assert.match(await home.innerText(),/8 days left/);
  assert.equal(await p.locator('#active-count').innerText(),'2');
  await work.locator('[data-history]').click();
  const history = p.locator('.timeline li');
  assert.equal(await history.count(),4);
  assert.deepEqual(await history.locator('time').allInnerTexts(),
    ['Mar 30, 2026','Mar 28, 2026','Mar 28, 2026','Mar 26, 2026']);
  await p.keyboard.press('Escape');
  await p.getByRole('link',{name:'Calendar'}).click();
  await p.locator('[data-date="2026-03-28"]').click();
  assert.deepEqual(await p.locator('.agenda .kind').allInnerTexts(),['Withdrawal claimed','Ended']);
  await p.locator('.agenda button.event').first().click();
  await p.getByRole('heading',{name:'Subscription history'}).waitFor();
  await p.keyboard.press('Escape');
  await p.locator('#preferences').click();
  const [backup] = await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
  const restore = await open(t);
  await restore.clock.setFixedTime(new Date('2026-03-30T14:00Z'));
  await restore.reload();
  await restore.locator('#preferences').click();
  await restore.locator('#backup-file').setInputFiles(await backup.path());
  await restore.locator('#merge').click();
  await restore.locator('article').filter({hasText:'same@work.example'}).locator('[data-history]').click();
  assert.deepEqual(await restore.locator('.timeline .kind').allInnerTexts(),
    ['Subscribed','Ended','Withdrawal claimed','Subscribed']);
});

test('phone drags reorder expanded and collapsed services without changing billing',async t=>{
  const p = await open(t,390,{hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await add(p,'phone@example.com');
  await p.locator('[data-add-service]').click();
  await save(p);
  const touch = await p.context().newCDPSession(p);
  const handles = p.locator('[data-grab]');
  for (const compact of [false,true]) {
    if (compact) { await p.locator('#fold-all').tap(); }
    await p.locator('.email-detail').evaluate(el=>el.scrollIntoView({block:'center'}));
    await p.evaluate(()=>Promise.all(document.getAnimations().map(anim=>anim.finished.catch(()=>{}))));
    const start = await point(handles.first()), end = await point(handles.last());
    const send = (type,pos)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pos ? [pos] : []});
    await send('touchStart',start);
    await send('touchMove',{x:start.x,y:start.y+32});
    await send('touchMove',end);
    await send('touchEnd');
    await p.locator('#receipt').waitFor();
    await p.reload();
    assert.deepEqual(await p.locator('.service strong').allInnerTexts(),
      compact ? ['Claude Code','Codex'] : ['Codex','Claude Code']);
    assert.equal(await p.locator('#active-count').innerText(),'2');
    assert.equal(await p.locator('#window-count').innerText(),'2');
  }
});

test('touch drag on a narrow phone can claim, undo, end and restart without opening an editor', async t => {
  const p = await open(t,390,{hasTouch:true,isMobile:true});
  await add(p,'phone@example.com');
  const touch = await p.context().newCDPSession(p);
  const grip = p.locator('[data-grab]');
  await drag(p,grip,'claim',touch);
  assert.equal(await p.locator('#window-count').innerText(),'0');
  await p.locator('#undo').tap();
  await p.locator('#receipt').waitFor({state:'hidden'});
  assert.equal(await p.locator('#window-count').innerText(),'1');
  await drag(p,grip,'end',touch);
  assert.equal(await p.locator('#active-emails').innerText(),'0');
  await drag(p,grip,'start',touch);
  await p.reload();
  assert.equal(await p.locator('#active-emails').innerText(),'1');
  await p.locator('[data-history]').tap();
  assert.deepEqual(await p.locator('.timeline .kind').allInnerTexts(),['Subscribed','Ended','Subscribed']);
});


test('keyboard quick actions, stop and resume, and failed Undo preserve dates, selection and retry', async t => {
  const p = await open(t);
  await add(p,'keyboard@example.com');
  const grip = p.locator('[data-grab]');
  await grip.focus();
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('#action-dock [data-quick=stop]:focus').count(),1);
  await p.keyboard.press('Escape');
  assert.equal(await grip.evaluate(n=>document.activeElement===n),true);
  await p.keyboard.press('Space');
  await p.keyboard.press('Enter');
  await p.locator('#receipt').waitFor();
  assert.match(await p.locator('#rows').innerText(),/Ending.*Ends Apr 25/s);
  assert.equal(await p.locator('#active-count').innerText(),'1');
  assert.equal(await grip.evaluate(n=>document.activeElement===n),true);
  await choose(p,grip,'resume');
  assert.match(await p.locator('#rows').innerText(),/Active.*12 days left.*Apr 26, 2026/s);
  await grip.focus();
  await p.keyboard.press('Enter');
  await p.keyboard.press('Tab');
  await p.keyboard.press('Tab');
  await p.keyboard.press('Enter');
  await p.locator('#rows .claimed').waitFor();
  await p.locator('[data-edit]').click();
  assert.equal(await p.locator('#claimed').inputValue(),'2026-03-26');
  assert.equal(await p.locator('#withdrawal [value=off]').isDisabled(),true);
  await p.keyboard.press('Escape');
  await p.evaluate(() => {
    window.normalSet = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem');
    Storage.prototype.setItem = () => { throw new DOMException('Full','QuotaExceededError'); };
  });
  await p.keyboard.press('Control+z');
  await p.locator('#receipt-text').filter({hasText:'Could not save'}).waitFor();
  assert.equal(await p.locator('#window-count').innerText(),'0');
  assert.equal(await p.locator('#undo').isVisible(),true);
  await p.evaluate(() => { Object.defineProperty(Storage.prototype, 'setItem', window.normalSet); });
  await p.locator('#undo').focus();
  await p.keyboard.press('Enter');
  await p.getByText('Change undone',{exact:true}).waitFor();
  assert.equal(await p.locator('#window-count').innerText(),'1');
  assert.equal(await grip.evaluate(n=>document.activeElement===n),true);
  await p.reload();
  assert.match(await p.locator('#rows').innerText(),/Active.*12 days left.*Apr 26, 2026/s);
});


test('restart in the editor keeps prior dates corrected before or after changing status', async t => {
  const p = await open(t);
  for (const timing of ['before','after']) {
    await p.locator('#add').click();
    await p.locator('#account').fill(timing+'@example.com');
    await p.locator('#status').selectOption('ended');
    await p.locator('#ended').fill('2026-03-22');
    await p.locator('#more-fields summary').click();
    await p.locator('#start').fill('2026-03-20');
    await p.locator('#claimed').fill('2026-03-22');
    await save(p);
    const email = p.locator('article').filter({hasText:timing+'@example.com'});
    await email.locator('[data-edit]').click();
    if (timing === 'before') {
      await p.locator('#initial').fill('2026-01-03');
      await p.locator('#claimed').fill('2026-03-21');
      await p.locator('#ended').fill('2026-03-23');
    }
    await p.locator('#status').selectOption('active');
    if (timing === 'after') { await p.locator('#initial').fill('2026-01-03'); }
    await save(p);
    await p.reload();
    await email.locator('[data-history]').click();
    const dates = await p.locator('.timeline time').allInnerTexts();
    assert.deepEqual(dates, ['Mar 26, 2026',...(timing === 'before' ?
      ['Mar 23, 2026','Mar 21, 2026'] : ['Mar 22, 2026','Mar 22, 2026']),'Mar 20, 2026','Jan 3, 2026']);
    await p.keyboard.press('Escape');
  }
});

test('filter removal and Undo keep the keyboard on a visible control in both account layouts', async t => {
  const p = await open(t,390);
  await p.setViewportSize({width:390,height:844});
  const visibleFocus = async () => {
    await p.evaluate(()=>Promise.all(document.getAnimations().map(anim=>anim.finished.catch(()=>{}))));
    return p.evaluate(()=>{
      const a = document.activeElement;
      const r = a.getBoundingClientRect();
      return a.matches('button:focus-visible') && r.top >= 0 && r.bottom <= innerHeight &&
        a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
  };
  await p.locator('[data-scope=active]').click();
  for (const folded of [false,true]) {
    if (folded) { await p.locator('#fold-all').click(); }
    const target = p.locator('article').filter({hasText:'lab@example.com'}).locator('[data-grab]');
    await target.evaluate(n=>n.scrollIntoView({block:'center'}));
    await target.focus();
    await p.keyboard.press('Enter');
    await p.keyboard.press('Tab');
    await p.keyboard.press('Enter');
    await p.locator('#receipt').waitFor();
    assert.equal(await target.count(),0);
    assert.equal(await visibleFocus(),true);
    await p.keyboard.press('Meta+z');
    await p.locator('#notice').waitFor();
    assert.equal(await target.evaluate(n=>document.activeElement===n),true);
    assert.equal(await visibleFocus(),true);
  }
});

test('restarting keeps an earlier custom deadline open and makes the two claims independent', async t => {
  const p = await open(t,390);
  await p.locator('#add').click();
  await p.locator('#account').fill('overlap@example.com');
  await p.locator('#start').fill('2026-03-20');
  await p.locator('#withdrawal').selectOption('custom');
  await p.locator('#custom').fill('2026-03-31');
  await save(p);
  const handle = p.locator('[data-grab]');
  await choose(p,handle,'end');
  await choose(p,handle,'start');
  await p.reload();
  assert.equal(await p.locator('#window-count').innerText(),'2');
  await p.getByRole('link',{name:'Calendar'}).click();
  await p.locator('.event').filter({hasText:'Mar 31'}).filter({hasText:'Withdrawal'}).waitFor();
  await p.getByRole('link',{name:'Overview'}).click();
  await choose(p,handle,'claim');
  await p.locator('#windows').click();
  assert.equal(await p.locator('#window-count').innerText(),'1');
  assert.match(await p.locator('#rows').innerText(),/Mar 31/);
  await drag(p,handle,'claim-0');
  await p.locator('#empty').waitFor();
  assert.equal(await p.locator('#window-count').innerText(),'0');
  await p.locator('#undo').click();
  await p.locator('#notice').waitFor();
  assert.equal(await p.locator('#window-count').innerText(),'1');
  assert.match(await p.locator('#rows').innerText(),/Claimed Mar 26/);
});

test('Ended accepts an end date alone and validates a known signup under earlier dates', async t => {
  const p = await open(t,390);
  await p.locator('#add').click();
  await p.locator('#account').fill('history@example.com');
  assert.equal(await p.locator('#status option').filter({hasText:/^Ended$/}).count(),1);
  await p.locator('#status').selectOption({label:'Ended'});
  const start = p.locator('#start'), end = p.locator('#ended');
  assert.equal(await end.isVisible(),true);
  assert.equal(await p.locator('#more-fields').evaluate(el=>el.open),false);
  assert.equal(await p.locator('#until').isVisible(),false);
  assert.equal(await end.evaluate(el=>el.required),true);
  assert.equal(await start.isVisible(),false);
  await p.locator('#more-fields summary').click();
  await start.fill('2025-11-07');
  assert.equal(await end.evaluate(el=>el.validity.valueMissing),true);
  await end.fill('2025-11-06');
  await p.locator('#save').click();
  assert.equal(await end.evaluate(el=>el.validity.rangeUnderflow),true);
  await end.fill('2026-03-27');
  await p.locator('#save').click();
  assert.equal(await end.evaluate(el=>el.validity.rangeOverflow),true);
  await end.fill('2025-11-28');
  await p.locator('#price').fill('29');
  await p.locator('#cycle').selectOption('quarterly');
  await save(p);
  await p.reload();
  const row = p.locator('#rows tr');
  assert.equal(await row.locator('.status').innerText(),'Ended');
  assert.match(await row.innerText(),/Nov 7, 2025.*Ended Nov 28, 2025/s);
  assert.equal(await p.locator('#monthly').innerText(),'$0.00');
  assert.equal(await p.locator('#active-count').innerText(),'0');
  assert.equal(await p.locator('#window-count').innerText(),'0');
  assert.equal(await p.locator('#inactive-emails').innerText(),'1');
  await row.locator('[data-edit]').click();
  assert.equal(await p.locator('#status').inputValue(),'ended');
  assert.equal(await end.inputValue(),'2025-11-28');
  assert.equal(await p.locator('#cycle').inputValue(),'quarterly');
  await end.fill('2025-11-29');
  await save(p);
  await p.locator('[data-history]').click();
  assert.deepEqual(await p.locator('.timeline time').allInnerTexts(),['Nov 29, 2025','Nov 7, 2025']);
  await p.keyboard.press('Escape');
  await row.locator('[data-edit]').click();
  await p.locator('#status').selectOption('canceled');
  assert.equal(await p.locator('#until').inputValue(),'');
  await p.locator('#status').selectOption('ended');
  assert.equal(await end.inputValue(),'2025-11-29');
  await p.locator('#status').selectOption('canceled');
  await p.locator('#until').fill('2025-11-30');
  await save(p);
  assert.equal(await row.locator('.status').innerText(),'Ended');
  await p.locator('[data-history]').click();
  assert.deepEqual(await p.locator('.timeline time').allInnerTexts(),['Nov 30, 2025','Nov 7, 2025']);
});

test('Canceled and Ended save only the required end date and no inferred reminder',async t=>{
  const p = await open(t);
  for (const [status,field] of [['canceled','until'],['ended','ended']]) {
    await p.locator('#add').click();
    await p.locator('#account').fill(status+'@example.com');
    await p.locator('#status').selectOption(status);
    assert.deepEqual(await p.locator('#billing input[type=date]:visible').evaluateAll(nodes=>nodes.map(n=>n.id)),[field]);
    assert.equal(await p.locator('#withdrawal').isVisible(),false);
    await p.locator('#save').click();
    assert.ok(await p.locator('#'+field).evaluate(el=>el.validity.valueMissing));
    await p.locator('#'+field).fill('2026-03-22');
    await save(p);
    await p.reload();
    const row = p.locator('article').filter({hasText:status+'@example.com'});
    await row.locator('[data-history]').click();
    assert.deepEqual(await p.locator('.timeline time').allInnerTexts(),['Mar 22, 2026']);
    await p.keyboard.press('Escape');
    await row.locator('[data-edit]').click();
    assert.equal(await p.locator('#start').inputValue(),'');
    assert.equal(await p.locator('#'+field).inputValue(),'2026-03-22');
    await p.locator('#status').selectOption('active');
    await save(p);
    await row.locator('[data-history]').click();
    assert.deepEqual(await p.locator('.timeline time').allInnerTexts(),['Mar 26, 2026','Mar 22, 2026']);
    await p.keyboard.press('Escape');
  }
});

test('a service shortcut logs earlier periods for the same plan without editing its current subscription',async t=>{
  const p = await open(t);
  await p.locator('#add').click();
  await p.locator('#account').fill('work@example.com');
  await p.locator('#services').selectOption('');
  await p.locator('#service').fill('Custom Studio');
  await p.locator('#plan').selectOption('__custom__');
  await p.locator('#custom-plan').fill('Plus');
  await p.locator('#price').fill('20');
  await p.locator('#more-fields summary').click();
  await p.locator('#notes').fill('Current plan only');
  await save(p);
  const records = () => p.evaluate(()=>JSON.parse(localStorage.getItem('daymark.book.v1')).records);
  const [active] = await records();
  await p.locator('[data-options]').click();
  const past = p.getByRole('button',{name:'Add past subscription',exact:true});
  assert.equal(await past.count(),1);
  await past.click();
  assert.equal(await p.locator('#account').inputValue(),active.account);
  assert.equal(await p.locator('#service').inputValue(),active.service);
  assert.equal(await p.locator('#custom-plan').inputValue(),active.plan);
  assert.equal(await p.locator('#status').inputValue(),'ended');
  for(const field of ['start','ended','notes','price']) { assert.equal(await p.locator('#'+field).inputValue(),''); }
  await p.locator('#more-fields summary').click();
  await p.locator('#start').fill('2026-03-01');
  await p.locator('#ended').fill('2026-03-05');
  await p.locator('#price').fill('12');
  await save(p);
  await p.reload();
  const data = await records();
  assert.equal(data.length,2);
  assert.deepEqual(data.find(r=>r.id===active.id),active);
  assert.equal(data.find(r=>r.id!==active.id).price,1200);
  assert.equal(await p.locator('.service-count').innerText(),'1 active service');
  assert.match(await p.locator('.email-stats').innerText(),/Mar 1, 2026.*Mar 26, 2026.*\$20.00/s);
  assert.equal(await p.locator('#monthly').innerText(),'$20.00');
  assert.equal(await p.locator('#active-count').innerText(),'1');
  await p.getByRole('link',{name:'Calendar'}).click();
  await p.locator('#calendar-view .event').filter({hasText:'Mar 5'}).filter({hasText:'Ended'}).waitFor();
  assert.equal(await p.locator('.event .renewal').count(),0);
  await p.locator('#next').click();
  assert.equal(await p.locator('.event .renewal').count(),1);
});

test('history on a masked email-only account keeps a recent past claim separate from paid access',async t=>{
  const p = await open(t,390);
  await p.locator('#add').click();
  await p.locator('#account').fill('earlier@example.com');
  await p.locator('#email-only').check();
  await save(p);
  await p.locator('#privacy').click();
  await p.locator('[data-history]').click();
  assert.doesNotMatch(await p.locator('#panel').innerText(),/earlier@/);
  await p.locator('#history-add').click();
  await p.getByRole('heading',{name:'Show account details?'}).waitFor();
  await p.locator('#reveal').click();
  assert.equal(await p.locator('#account').inputValue(),'earlier@example.com');
  await p.locator('#more-fields summary').click();
  await p.locator('#start').fill('2026-03-20');
  await p.locator('#status').selectOption('canceled');
  await p.locator('#until').fill('2026-04-19');
  await p.locator('#status').selectOption('ended');
  await p.locator('#ended').fill('2026-03-22');
  await save(p);
  assert.equal(await p.locator('#active-count').innerText(),'0');
  assert.equal(await p.locator('#window-count').innerText(),'1');
  assert.doesNotMatch(await p.locator('body').innerText(),/earlier@/);
  await p.locator('#privacy').click();
  await p.locator('tr [data-edit]').click();
  await p.locator('#more-fields summary').click();
  await p.locator('#claimed').fill('2026-03-23');
  await save(p);
  assert.equal(await p.locator('#window-count').innerText(),'0');
  await p.locator('#preferences').click();
  const [backup] = await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
  const copy = await open(t);
  await copy.locator('#preferences').click();
  await copy.locator('#backup-file').setInputFiles(await backup.path());
  await copy.locator('#merge').click();
  await copy.locator('#rows .claimed').waitFor();
  assert.equal(await copy.locator('#active-count').innerText(),'0');
  await copy.locator('[data-history]').click();
  assert.deepEqual(await copy.locator('.timeline .kind').allInnerTexts(),['Withdrawal claimed','Ended','Subscribed']);
  assert.deepEqual(await copy.locator('.timeline time').allInnerTexts(),['Mar 23, 2026','Mar 22, 2026','Mar 20, 2026']);
});

test('plan selectors suggest prices by store and cycle, preserving overrides and recorded purchases', async t=>{
  const p = await open(t,390);
  await p.locator('#add').click();
  await p.locator('#account').fill('store@example.com');
  assert.equal(await p.locator('#services').evaluate(el=>el.tagName),'SELECT');
  for(const name of ['Codex','Claude Code','Antigravity','Cursor','Kimi','GLM']) {
    assert.equal(await p.locator('#services option').filter({hasText:name}).count(),1);
  }
  await p.locator('#services').selectOption('Claude Code');
  await p.locator('#plan').selectOption('Pro');
  const price = p.locator('#price');
  assert.equal(await price.inputValue(),'20');
  await p.locator('#cycle').selectOption('yearly');
  assert.equal(await price.inputValue(),'200');
  await p.locator('#via').selectOption('apple');
  assert.equal(await price.inputValue(),'214.99');
  await p.locator('#currency').selectOption('RON');
  assert.equal(await price.inputValue(),'1199.99');
  await p.locator('#via').selectOption('android');
  assert.equal(await price.inputValue(),'');
  await price.fill('875.45');
  await p.locator('#via').selectOption('apple');
  assert.equal(await price.inputValue(),'875.45');
  await save(p);
  await p.reload();
  await p.locator('tr [data-edit]').click();
  assert.equal(await p.locator('#via').inputValue(),'apple');
  assert.equal(await price.inputValue(),'875.45');
  assert.equal(await p.locator('#plan').inputValue(),'Pro');
  await p.locator('#cycle').selectOption('monthly');
  assert.equal(await price.inputValue(),'875.45');
  await p.locator('#use-price').click();
  assert.equal(await price.inputValue(),'99.99');
  await save(p);
  assert.match(await p.locator('#rows').innerText(),/Apple App Store/);
  await p.locator('[data-history]').click();
  assert.match(await p.locator('.timeline').innerText(),/Apple App Store/);
});

test('service changes clear suggested amounts, reuse a saved store price and support free logins', async t=>{
  const p = await open(t);
  await p.locator('#add').click();
  await p.locator('#account').fill('mobile@example.com');
  await p.locator('#plan').selectOption('Plus');
  assert.equal(await p.locator('#price').inputValue(),'20');
  await p.locator('#services').selectOption('Kimi');
  assert.equal(await p.locator('#price').inputValue(),'');
  await p.locator('#plan').selectOption('Max');
  await p.locator('#via').selectOption('android');
  assert.equal(await p.locator('#price').inputValue(),'');
  await p.locator('#price').fill('90');
  await save(p);
  await p.locator('#add').click();
  await p.locator('#account').fill('work@example.com');
  await p.locator('#services').selectOption('Kimi');
  await p.locator('#via').selectOption('android');
  await p.locator('#plan').selectOption('Max');
  assert.match(await p.locator('#use-price').innerText(),/90/);
  await p.locator('#use-price').click();
  assert.equal(await p.locator('#price').inputValue(),'90');
  await p.locator('#services').selectOption('Cursor');
  await p.locator('#plan').selectOption('Free');
  assert.equal(await p.locator('#status').inputValue(),'inactive');
  await save(p);
  assert.equal(await p.locator('#active-count').innerText(),'1');
  assert.equal(await p.locator('#monthly').innerText(),'$90.00');
});

async function comparisonBook(page) {
  const base = {service:'Claude Code',plan:'Pro',status:'canceled',cycle:'monthly',price:1350,
    currency:'USD',withdrawal:'14d',renewal:null,until:null,notes:'Private',via:'web'};
  const rows = [
    ['first','return@example.com','2022-01-03','2022-03-01'],
    ['second','return@example.com','2026-01-02','2026-02-02'],
    ['old','oldest@example.com','2024-06-11','2024-10-10'],
    ['third','idle@example.com','2025-01-01',null,{until:'2025-08-03'}],
    ['busy','busy@example.com','2021-01-03','2021-01-14'],
    ['active','busy@example.com','2026-01-05',null,{status:'active',plan:'Max'}],
    ['unrelated','oldest@example.com','2026-01-06',null,{service:'Codex',plan:'Plus',status:'active'}],
    ['unknown','unknown@example.com','2025-03-12',null]
  ];
  const records = rows.map(([id,account,start,ended,extra])=>({...base,id,account,start,ended,...extra}));
  await page.evaluate(data=>localStorage.setItem('daymark.book.v1',JSON.stringify({version:1,records:data})),records);
  await page.reload();
}

test('Find email uses the latest service end, offers idle accounts, and opens a fresh draft',async t=>{
  const p = await open(t,390);
  await comparisonBook(p);
  assert.equal(await p.getByRole('button',{name:'Find email',exact:true}).count(),1);
  await p.locator('#find-email').click();
  await p.locator('#find-service').selectOption('Claude Code');
  const results = p.locator('#recommendations');
  assert.deepEqual(await results.locator('.candidate-email').allInnerTexts(),
    ['oldest@example.com','idle@example.com','return@example.com']);
  assert.match(await results.innerText(),/Oct 10, 2024/);
  assert.doesNotMatch(await results.innerText(),/unknown@|busy@|Mar 1, 2022/);
  await p.locator('#idle-only').check();
  assert.equal(await results.locator('.candidate-email').first().innerText(),'idle@example.com');
  await p.locator('#idle-only').uncheck();
  await p.locator('#use-email').click();
  const field = name=>p.locator('#'+name).inputValue();
  assert.equal(await field('account'),'oldest@example.com');
  assert.equal(await field('services'),'Claude Code');
  assert.equal(await field('plan'),'Pro');
  assert.equal(await field('price'),'20');
  assert.equal(await field('start'),'2026-03-26');
  for(const name of ['ended','claimed','notes']) { assert.equal(await field(name),''); }
  await save(p);
  await p.reload();
  await p.locator('#find-email').click();
  await p.locator('#find-service').selectOption('Claude Code');
  assert.equal(await results.locator('.candidate-email').first().innerText(),'idle@example.com');
  await p.locator('#find-service').selectOption('GLM');
  assert.equal(await results.locator('.candidate-email').count(),0);
  await p.locator('#find-past').click();
  assert.equal(await field('services'),'GLM');
  assert.equal(await field('status'),'ended');
  assert.equal(await field('account'),'');
  await p.keyboard.press('Escape');
  await p.locator('#privacy').click();
  await p.locator('#find-email').click();
  await p.locator('#find-service').selectOption('Claude Code');
  assert.doesNotMatch(await p.locator('#panel').innerHTML(),/@example/);
  await p.locator('#use-email').click();
  await p.getByRole('heading',{name:'Show account details?'}).waitFor();
  await p.locator('#reveal').click();
  assert.equal(await field('account'),'idle@example.com');
});

test('filter on a service and end dates, order by each email’s last matching end and reset',async t=>{
  const p = await open(t);
  await comparisonBook(p);
  await p.locator('#filters').click();
  assert.equal(await p.locator('#filter-service').count(),1);
  await p.locator('#filter-service').selectOption('Claude Code');
  await p.locator('#sort').selectOption('end');
  await p.locator('#end-from').fill('2026-02-02');
  await p.locator('#end-to').fill('2024-10-10');
  const apply = ()=>p.getByRole('button',{name:'Apply filters'}).click();
  await apply();
  assert.equal(await p.locator('#filter-form').isVisible(),true);
  await p.locator('#end-from').fill('2024-10-10');
  await p.locator('#end-to').fill('2026-02-02');
  await apply();
  const names = ()=>p.locator('#rows h2').allInnerTexts();
  assert.deepEqual(await names(),['oldest@example.com','idle@example.com','return@example.com']);
  assert.equal(await p.locator('#rows tr').count(),3);
  assert.doesNotMatch(await p.locator('#rows').innerText(),/Codex|Mar 1, 2022/);
  assert.equal(await p.getByRole('button',{name:'Remove filter for Claude Code'}).count(),1);
  assert.equal(await p.getByRole('button',{name:'Remove End date sort, oldest first'}).count(),1);
  await p.locator('#filters').click();
  await p.locator('#end-from').fill('2022-01-01');
  await apply();
  assert.deepEqual(await names(),['oldest@example.com','idle@example.com','return@example.com']);
  await p.locator('#filters').click();
  await p.locator('#direction').selectOption('-1');
  await apply();
  assert.deepEqual(await names(),['return@example.com','idle@example.com','oldest@example.com']);
  await p.locator('[data-reset="range"]').click();
  assert.equal((await names()).length,5);
  assert.equal((await names()).at(-1),'unknown@example.com');
  assert.doesNotMatch(await p.locator('#rows').innerText(),/Codex/);
  await p.locator('#filters').click();
  await p.locator('#clear-filter').click();
  assert.equal((await names()).length,5);
  assert.equal(await p.locator('#filter-tags button').count(),0);
});

test('selecting a paid tier after Free restores the active or ended form',async t=>{
  const p = await open(t);
  await p.locator('#add').click();
  for (const status of ['active','ended']) {
    await p.locator('#status').selectOption(status);
    await p.locator('#plan').selectOption('Free');
    assert.equal(await p.locator('#billing').isVisible(),false);
    await p.locator('#plan').selectOption('Plus');
    assert.equal(await p.locator('#status').inputValue(),status);
    assert.equal(await p.locator('#price').inputValue(),'20');
  }
});

test('legacy custom service, plan and prices survive opening and saving without assigning a store',async t=>{
  const p = await open(t);
  const old = {id:'custom',account:'first@example.com',plan:'Founders <beta>',service:'Studio + Docs',
    status:'active',start:'2025-03-20',price:1599,cycle:'monthly',currency:'EUR',until:null,renewal:null,notes:'kept',withdrawal:'off'};
  await p.evaluate(record=>localStorage.setItem('daymark.book.v1',JSON.stringify({version:1,records:[record]})),old);
  await p.reload();
  await p.locator('tr [data-edit]').click();
  assert.equal(await p.locator('#custom-plan').inputValue(),old.plan);
  assert.equal(await p.locator('#via').inputValue(),'');
  await save(p);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('daymark.book.v1')).records),[old]);
  await p.locator('#add').click();
  await p.locator('#services').selectOption(old.service);
  await p.locator('#plan').selectOption(old.plan);
  await p.locator('#via').selectOption('android');
  await p.locator('#account').fill('new@example.com');
  await save(p);
  await p.reload();
  assert.equal(await p.locator('#rows .service').filter({hasText:old.plan}).count(),2);
});

test('a price chosen for an unlisted store survives status changes and never silently changes currencies', async t=>{
  const p = await open(t,390);
  await p.locator('#add').click();
  await p.locator('#account').fill('unsupported@example.com');
  await p.locator('#services').selectOption('GLM');
  await p.locator('#plan').selectOption('Pro');
  await p.locator('#via').selectOption('android');
  assert.equal(await p.locator('#price').inputValue(),'');
  await p.locator('#use-price').click();
  assert.equal(await p.locator('#price').inputValue(),'80');
  await p.locator('#status').selectOption('ended');
  assert.equal(await p.locator('#price').inputValue(),'80');
  await p.locator('#currency').selectOption('RON');
  assert.equal(await p.locator('#price').inputValue(),'');
  assert.equal(await p.locator('#currency').inputValue(),'RON');
  await p.locator('#use-price').filter({hasText:'USD'}).click();
  assert.equal(await p.locator('#currency').inputValue(),'USD');
  assert.equal(await p.locator('#price').inputValue(),'80');
});

test('typed services and plan names replace automatic prices but keep a manual charge',async t=>{
  const p = await open(t);
  const old = {id:'alias',account:'alias@example.com',plan:'Pro',service:'Claude',status:'active',
    start:'2025-03-20',price:null,cycle:'monthly',currency:'USD',until:null,renewal:null,notes:'',withdrawal:'off'};
  await p.evaluate(record=>localStorage.setItem('daymark.book.v1',JSON.stringify({version:1,records:[record]})),old);
  await p.reload();
  await p.locator('tr [data-edit]').click();
  await p.locator('#via').selectOption('web');
  assert.equal(await p.locator('#price').inputValue(),'20');
  await p.locator('#service').fill('GLM');
  assert.equal(await p.locator('#price').inputValue(),'80');
  assert.equal(await p.locator('#plan option[value="Lite"]').count(),1);
  assert.equal(await p.locator('#plan option[value="Max 5x"]').count(),0);
  await p.locator('#plan').selectOption('__custom__');
  await p.locator('#custom-plan').fill('Pro');
  await p.locator('#cycle').selectOption('quarterly');
  assert.equal(await p.locator('#price').inputValue(),'192');
  await p.locator('#custom-plan').fill('Lite');
  assert.equal(await p.locator('#price').inputValue(),'43.2');
  await p.locator('#price').fill('37.89');
  await p.locator('#custom-plan').fill('Pro');
  assert.equal(await p.locator('#price').inputValue(),'37.89');
  await save(p);
  assert.equal(await p.locator('#monthly').innerText(),'$12.63');
});

test('hidden price hints clear their accessible descriptions when switching to an unknown plan',async t=>{
  const p = await open(t);
  await p.locator('#add').click();
  await p.locator('#services').selectOption('Claude Code');
  await p.locator('#plan').selectOption('Max');
  await p.locator('#via').selectOption('apple');
  assert.match(await p.locator('#price-note').textContent(),/App Store/);
  await p.locator('#services').selectOption('Kimi');
  await p.locator('#plan').selectOption('__custom__');
  await p.locator('#custom-plan').fill('Special plan');
  await p.locator('#via').selectOption('android');
  assert.equal(await p.locator('#price-note').textContent(),'');
});

async function reportSuspension(p,row) {
  await row.locator('[data-options]').click();
  await p.getByRole('button',{name:'Mark suspended',exact:true}).click();
  await p.locator('#accept').click();
  await p.locator('#confirm[open]').waitFor({state:'detached'});
}

test('suspended service stays visible in compact view, filters and reload, with billing unchanged',async t=>{
  const p = await open(t,390,{colorScheme:'dark'});
  await comparisonBook(p);
  const old = p.locator('[data-id=old]');
  const owner = p.locator('[data-owner=old]');
  const totals = await p.locator('.metric').allInnerTexts();
  await reportSuspension(p,old);
  await p.reload();
  const flag = owner.locator('[data-suspension]');
  assert.equal(await flag.innerText(),'Suspended');
  assert.equal(await old.locator('.access .status').innerText(),'Suspended');
  assert.equal(await owner.locator('tr').count(),2);
  assert.doesNotMatch(await owner.locator('[data-id=unrelated]').innerText(),/suspended/i);
  assert.deepEqual(await p.locator('.metric').allInnerTexts(),totals);
  await owner.locator('[data-fold]').click();
  assert.ok(await flag.isVisible());
  await p.locator('#filters').click();
  await p.locator('#show').selectOption('suspended');
  await p.getByRole('button',{name:'Apply filters'}).click();
  assert.deepEqual(await p.locator('#rows h2').allInnerTexts(),['oldest@example.com']);
  assert.equal(await owner.locator('[data-grab]').count(),1);
  await flag.click();
  await p.locator('#action-dock [data-review-report]').click();
  assert.match(await p.locator('#consequence').innerText(),/Mar 26, 2026/);
  await p.locator('#keep').click();
  assert.ok(await flag.isVisible());
  await p.locator('#privacy').click();
  await flag.press('Enter');
  await p.locator('#action-dock [data-review-report]').press('Enter');
  assert.doesNotMatch(await p.locator('#confirm').innerHTML(),/@example/);
  await p.locator('#accept').click();
  await p.locator('#reset').click();
  await p.reload();
  assert.equal(await p.locator('[data-suspension]').count(),0);
  assert.deepEqual(await p.locator('.metric').allInnerTexts(),totals);
  assert.match(await old.innerText(),/Oct 10, 2024/);
});

test('suspended logins are skipped by Find email and rejected by the editor and quick actions, but keep history',async t=>{
  const p = await open(t);
  await comparisonBook(p);
  const old = p.locator('[data-id=old]');
  await reportSuspension(p,old);
  await p.locator('#find-email').click();
  await p.locator('#find-service').selectOption('Claude Code');
  assert.deepEqual(await p.locator('.candidate-email').allInnerTexts(),['idle@example.com','return@example.com']);
  assert.match(await p.locator('#recommendations .suspension-note').innerText(),/oldest@example.com/);
  await p.locator('#find-service').selectOption('Codex');
  assert.equal(await p.locator('#recommendations .suspension-note').count(),0);
  await p.keyboard.press('Escape');
  await old.locator('[data-grab]').click();
  assert.match(await p.locator('#action-dock').innerText(),/suspended/i);
  assert.equal(await p.locator('#action-dock [data-quick=start]').count(),0);
  await p.keyboard.press('Escape');
  await old.locator('[data-options]').click();
  assert.equal(await p.locator('#panel [data-quick=start]').count(),0);
  await p.locator('#manage').click();
  assert.equal(await p.locator('#save').isEnabled(),true);
  await p.locator('#status').selectOption('active');
  assert.ok(await p.locator('#save').isDisabled());
  await p.keyboard.press('Escape');
  await p.locator('#accept').click();
  await p.locator('#add').click();
  await p.locator('#account').fill(' OLDEST@example.com ');
  await p.locator('#services').selectOption('Claude Code');
  await p.locator('#plan').selectOption('Max');
  await p.locator('#via').selectOption('android');
  assert.match(await p.locator('#suspension-warning').innerText(),/suspended/i);
  assert.ok(await p.locator('#save').isDisabled());
  await p.locator('#account').fill('another@example.com');
  assert.ok(await p.locator('#save').isEnabled());
  await p.locator('#account').fill('oldest@example.com');
  await p.locator('#services').selectOption('Kimi');
  assert.ok(await p.locator('#save').isEnabled());
  await p.locator('#services').selectOption('');
  await p.locator('#service').fill('Claude');
  assert.ok(await p.locator('#save').isDisabled());
  await p.locator('#status').selectOption('ended');
  await p.locator('#more-fields summary').click();
  await p.locator('#start').fill('2025-01-03');
  await p.locator('#ended').fill('2025-01-20');
  await save(p);
  assert.equal(await p.locator('tr .status.suspended').count(),2);
  await p.locator('#privacy').click();
  await p.locator('#find-email').click();
  await p.locator('#find-service').selectOption('Claude Code');
  assert.doesNotMatch(await p.locator('#panel').innerHTML(),/@example/);
  assert.match(await p.locator('#recommendations .suspension-note').innerText(),/Email \d/);
});

test('one shared suspension covers older flags under both names and clears both together',async t=>{
  const p = await open(t);
  const reports = ['Codex','ChatGPT'].map(service=>({
    id:service,account:'shared@example.com',status:'suspended',service,reported:'2026-03-20'
  }));
  await p.evaluate(records=>localStorage.setItem('daymark.book.v1',JSON.stringify({version:1,records})),reports);
  await p.reload();
  assert.equal(await p.locator('tr .status.suspended').count(),1);
  await p.locator('[data-suspension]').click();
  await p.locator('#accept').click();
  await p.locator('#confirm').waitFor({state:'hidden'});
  await p.reload();
  assert.equal(await p.locator('[data-suspension]').count(),0);
  assert.equal(await p.locator('article h2').innerText(),'shared@example.com');
});

test('a saved cancellation with no known end remains editable without guessing a date',async t=>{
  const p = await open(t);
  await comparisonBook(p);
  await p.locator('[data-id=unknown] [data-edit]').click();
  await p.locator('#notes').fill('Still unknown');
  await save(p);
  await p.reload();
  await p.locator('[data-id=unknown] [data-edit]').click();
  assert.equal(await p.locator('#notes').inputValue(),'Still unknown');
  assert.equal(await p.locator('#until').inputValue(),'');
});

test('record a suspended login with no subscription, restore it, and keep the email',async t=>{
  const p = await open(t,320);
  await p.locator('#add').click();
  await p.locator('#account').fill('flagged@example.com');
  await p.locator('#services').selectOption('GLM');
  await p.locator('#status').selectOption('suspended');
  for (const id of ['billing','via','plan','more-fields']) { assert.equal(await p.locator('#'+id).isVisible(),false); }
  await save(p);
  await p.reload();
  assert.equal(await p.locator('#result-count').innerText(),'1 email · 0 plans');
  assert.equal(await p.locator('#monthly').innerText(),'$0.00');
  assert.equal(await p.locator('#rows tr .service strong').innerText(),'GLM');
  assert.equal(await p.locator('#rows tr .access .status').innerText(),'Suspended');
  assert.match(await p.locator('#rows tr .start-date').innerText(),/Reported.*Mar 26, 2026/s);
  await p.locator('#find-email').click();
  await p.locator('#find-service').selectOption('GLM');
  assert.match(await p.locator('#recommendations').innerText(),/suspended/i);
  assert.equal(await p.locator('#use-email').count(),0);
  await p.locator('#find-new').click();
  await p.locator('#account').fill('flagged@example.com');
  assert.ok(await p.locator('#save').isDisabled());
  await p.locator('#plan').selectOption('Lite');
  await p.locator('#clear-login').click();
  await p.locator('#keep').click();
  assert.ok(await p.locator('#save').isDisabled());
  await p.locator('#clear-login').click();
  await p.locator('#accept').click();
  await p.locator('#confirm[open]').waitFor({state:'detached'});
  assert.equal(await p.locator('#plan').inputValue(),'Lite');
  assert.ok(await p.locator('#save').isEnabled());
  await p.keyboard.press('Escape');
  await p.locator('#accept').click();
  await p.locator('[data-add-service]').click();
  assert.equal(await p.locator('#account').inputValue(),'flagged@example.com');
  await p.locator('#services').selectOption('GLM');
  await save(p);
  assert.equal(await p.locator('#active-count').innerText(),'1');
});

test('suspensions survive backup, plan deletion and drag menus while active billing can still stop', async t=>{
  const p = await open(t,390);
  await add(p,'paying@example.com');
  const row = p.locator('#rows tr');
  const grip = row.locator('[data-grab]');
  await reportSuspension(p,row);
  assert.equal(await p.locator('#active-count').innerText(),'1');
  await p.locator('#fold-all').click();
  await p.locator('.compact-services [data-grab]').click();
  assert.ok(await p.locator('#action-dock [data-quick=stop]').isVisible());
  await p.keyboard.press('Escape');
  await p.locator('#fold-all').click();
  await drag(p,grip,'claim');
  assert.match(await row.innerText(),/Claimed/);
  await drag(p,grip,'stop');
  assert.equal(await row.locator('.status').innerText(),'Suspended');
  assert.match(await row.innerText(),/Ends Apr 25/);
  await p.locator('#undo').click();
  await p.locator('#receipt').waitFor({state:'hidden'});
  assert.equal(await row.locator('.status').innerText(),'Suspended');
  assert.match(await row.innerText(),/Next renewal.*Apr 26, 2026/s);
  assert.ok(await p.locator('[data-suspension]').isVisible());
  await choose(p,grip,'stop');
  await grip.click();
  assert.equal(await p.locator('#action-dock [data-quick=resume]').count(),0);
  await p.keyboard.press('Escape');
  await choose(p,grip,'end');
  await row.locator('[data-options]').click();
  await p.locator('#remove').click();
  await p.locator('#accept').click();
  await row.locator('[data-edit]').waitFor({state:'detached'});
  assert.equal(await row.locator('.status').innerText(),'Suspended');
  assert.equal(await p.locator('[data-suspension]').count(),1);
  assert.equal(await p.locator('#result-count').innerText(),'1 email · 0 plans');
  await p.locator('#preferences').click();
  const [backup] = await Promise.all([p.waitForEvent('download'),p.locator('#export').click()]);
  const file = await readFile(await backup.path());
  const data = JSON.parse(file);
  assert.equal(data.records.length,1);
  assert.equal(data.records[0].status,'suspended');
  const other = await open(t);
  await other.locator('#preferences').click();
  await other.locator('#backup-file').setInputFiles({name:'saved.json',mimeType:'application/json',buffer:file});
  await other.locator('#file-result').filter({hasText:'1 suspension warning'}).waitFor();
  await other.locator('#merge').click();
  await other.locator('[data-suspension]').waitFor();
  await other.locator('#add').click();
  await other.locator('#account').fill('paying@example.com');
  assert.ok(await other.locator('#save').isDisabled());
  await other.locator('#services').selectOption('Cursor');
  await save(other);
  assert.equal(await other.locator('#active-count').innerText(),'1');
});

test('two suspensions on one email can be cleared separately, even with no available quick action',async t=>{
  const p = await open(t,390,{hasTouch:true});
  await p.locator('#add').tap();
  await p.locator('#account').fill('both@example.com');
  await p.locator('#status').selectOption('inactive');
  await save(p);
  const row = p.locator('#rows tr');
  await reportSuspension(p,row);
  await row.locator('[data-grab]').tap();
  assert.match(await p.locator('#action-dock').innerText(),/Login suspended/);
  assert.equal(await p.locator('#action-dock [data-quick]').count(),0);
  assert.ok(await p.locator('#close-quick:focus').count());
  await p.keyboard.press('Escape');
  await p.locator('[data-add-service]').tap();
  await p.locator('#services').selectOption('');
  await p.locator('#service').fill('R&D <Studio>');
  await p.locator('#status').selectOption('suspended');
  await save(p);
  assert.equal(await p.locator('[data-suspension]').count(),2);
  assert.equal(await p.locator('#result-count').innerText(),'1 email · 1 plan');
  await p.locator('#filters').tap();
  await p.locator('#filter-service').selectOption('R&D <Studio>');
  await p.locator('#show').selectOption('suspended');
  await p.locator('#filter-form .primary').tap();
  assert.match(await p.locator('#rows tr .service').innerText(),/R&D <Studio>/);
  assert.equal(await p.locator('#rows [data-grab]').count(),1);
  await p.locator('[data-suspension]').tap();
  await p.locator('#accept').tap();
  await p.locator('#reset').click();
  assert.equal(await p.locator('[data-suspension]').count(),1);
  assert.match(await p.locator('tr:has([data-suspension]) .service').innerText(),/Codex/);
  await row.locator('[data-options]').tap();
  await p.getByRole('button',{name:'Clear suspension',exact:true}).tap();
  await p.locator('#accept').tap();
  await p.locator('[data-suspension]').waitFor({state:'detached'});
  await choose(p,row.locator('[data-grab]'),'start');
  assert.equal(await p.locator('#active-count').innerText(),'1');
});

test('sync keeps focus on a useful control and removes suspended addresses from active suggestions', async t=>{
  const p = await open(t,390,{reducedMotion:'reduce'});
  const email = 'picked@example.com';
  await add(p,email);
  await choose(p,p.locator('[data-grab]'),'end');
  const other = await p.context().newPage();
  other.setDefaultTimeout(4500);
  await other.goto(url);
  const mark = async ()=>{
    await reportSuspension(other,other.locator('#rows tr'));
    await p.locator('[data-suspension]').waitFor();
  };
  const clear = async ()=>{
    await other.locator('[data-suspension]').click();
    await other.locator('#accept').click();
    await p.locator('[data-suspension]').waitFor({state:'detached'});
  };
  const choices = ()=>p.locator('#account').evaluate(el=>Array.from(el.list.options,o=>o.value));
  const focus = ()=>p.evaluate(()=>document.activeElement.id);
  await p.locator('#find-email').click();
  await p.locator('#use-email').focus();
  await mark();
  assert.equal(await focus(),'find-service');
  await p.locator('#find-new').click();
  assert.deepEqual(await choices(),[]);
  await p.locator('#services').selectOption('Cursor');
  assert.deepEqual(await choices(),[email]);
  await p.locator('#services').selectOption('');
  await p.locator('#service').fill('OpenAI Codex');
  assert.deepEqual(await choices(),[]);
  await p.locator('#status').selectOption('ended');
  assert.deepEqual(await choices(),[email]);
  await p.locator('#status').selectOption('active');
  await p.locator('#account').fill(email);
  await p.locator('#clear-login').focus();
  await clear();
  assert.equal(await focus(),'status');
  assert.deepEqual(await choices(),[email]);
  await p.locator('#save').focus();
  await mark();
  assert.equal(await focus(),'account');
  assert.deepEqual(await choices(),[]);
  assert.equal(await p.locator('#account').inputValue(),email);
  await p.keyboard.press('Escape');
  await p.locator('#accept').click();
  await clear();
  await p.locator('[data-grab]').click();
  await p.locator('#action-dock [data-quick=start]').focus();
  await mark();
  assert.equal(await p.locator('[data-grab]:focus').count(),1);
});

test('clearing inside the editor never leaves an obsolete suspension notice over a restored login', async t=>{
  const p = await open(t,390,{reducedMotion:'reduce'});
  await add(p,'restored@example.com');
  const row = p.locator('#rows tr');
  await choose(p,row.locator('[data-grab]'),'end');
  await reportSuspension(p,row);
  await p.locator('#notice').filter({hasText:'Login marked suspended'}).waitFor();
  await p.locator('#find-email').click();
  await p.locator('#find-new').click();
  await p.locator('#account').fill('restored@example.com');
  await p.locator('#clear-login').click();
  await p.locator('#accept').click();
  await save(p);
  assert.equal(await p.locator('#active-count').innerText(),'1');
  assert.equal(await p.locator('[data-suspension]').count(),0);
  assert.equal(await p.locator('#notice:visible').filter({hasText:/suspended/i}).count(),0);
});

test('a remote warning keeps the focused grip and draft field within a short phone viewport',async t=>{
  const p = await open(t,390,{viewport:{width:390,height:700},reducedMotion:'reduce'});
  await add(p,'compact@example.com');
  await choose(p,p.locator('[data-grab]'),'end');
  await p.reload();
  const other = await p.context().newPage();
  other.setDefaultTimeout(4500);
  await other.goto(url);
  async function checkPosition(selector) {
    const visible = await p.locator(selector+':focus').evaluate(el=>{
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && getComputedStyle(el).outlineStyle !== 'none' &&
        el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    });
    assert.ok(visible,selector+' must have visible keyboard focus');
  }
  async function tabTo(selector) {
    for(let i=0;i<36;i++) {
      await p.keyboard.press('Tab');
      if(await p.locator(selector+':focus').count()) { return checkPosition(selector); }
    }
    assert.fail('Could not tab to '+selector);
  }
  await tabTo('[data-grab]');
  await p.keyboard.press('Enter');
  await p.locator('#action-dock [data-quick=start]').waitFor();
  await reportSuspension(other,other.locator('#rows tr'));
  await p.locator('[data-suspension]').waitFor();
  await checkPosition('[data-grab]');
  await other.locator('[data-suspension]').click();
  await other.locator('#accept').click();
  await p.locator('[data-suspension]').waitFor({state:'detached'});
  await p.setViewportSize({width:320,height:568});
  await p.locator('#find-email').click();
  await p.locator('#use-email').click();
  await tabTo('#withdrawal');
  await reportSuspension(other,other.locator('#rows tr'));
  await p.locator('#suspension-warning').waitFor();
  await checkPosition('#withdrawal');
});
