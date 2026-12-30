'use strict';

const $ = id => document.getElementById(id);
const { today, shift, distance, addMonths, cycles } = Ledger;
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const motionOff = matchMedia('(prefers-reduced-motion: reduce)');
const filters = {
  all: 'All statuses', active: 'Active plans', open: 'Open withdrawal windows',
  week: 'Renews within 7 days', ending: 'Ending', ended: 'Ended', canceled: 'Ended or canceled',
  inactive: 'Inactive services', scheduled: 'Scheduled', claimed: 'Withdrawal claimed', suspended: 'Suspended logins'
};
const orders = {
  added: 'Recently added', priority: 'Open windows first', email: 'Email', first:'First subscription', latest:'Latest subscription',
  count:'Active service count', service: 'Service', status: 'Status', start: 'Subscribed',
  end: 'End date', deadline: 'Withdrawal date', next: 'Next renewal', price: 'Monthly cost'
};
const view = { day: today(), demo: false, records: [], scope: 'all', folded: new Set(), filter: 'all', order: 'added', direction: 1,
  service:'', from:'', to:'', month: today().slice(0, 7), selectedDay: '', private: false };
const quick = setupQuickActions(confirmSuspension);

function escapeHTML(value) {
  return String(value).replaceAll(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function dateText(date, short = false) {
  return (short ? shortDate : longDate).format(Date.parse(date));
}

function money(amount, currency, full = false) {
  if (view.private) { return '••••'; }
  if (amount === null) { return 'Not set'; }
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency, minimumFractionDigits: full || amount % 100 ? 2 : 0
  }).format(amount / 100).replace('\u00a0', ' ');
}

function logo(service) {
  const name = Catalog.find(service)?.logo;
  const content = name ? `<img src="assets/${name}.svg" alt="" width="28" height="28">` :
    escapeHTML(Array.from(service)[0]?.toUpperCase() || '?');
  return `<span class="logo ${name || 'unknown'}" aria-hidden="true">${content}</span>`;
}

function identity(record) {
  const plan = record.plan ? ` <span class="plan">· ${escapeHTML(record.plan)}</span>` : '';
  return `${logo(record.service)}<span><strong>${escapeHTML(record.service)}${plan}</strong>
    <small>${view.private ? '••••••••' : escapeHTML(record.account).replace('@', '@<wbr>')}</small></span>`;
}

function withdrawalCell(record, meta) {
  const { deadline, remaining, open } = meta;
  if (record.claimed) { return `<span class="claimed" title="${dateText(record.claimed)}">${icon('circle-check')}Claimed ${dateText(record.claimed, true)}</span>`; }
  if (!deadline) { return '<span class="ended">Off</span>'; }
  const date = dateText(deadline);
  if (!open) {
    return `<span class="ended" title="${date}">${icon('clock-3')}${remaining < 0 ? 'Ended' : 'Until'} ${dateText(deadline, true)}</span>`;
  }
  const span = Math.max(1, distance(record.start, deadline));
  const segments = record.withdrawal === '14d' ? span : 14;
  const left = Math.ceil(segments * remaining / span);
  const bars = Array.from({length:segments}, (_, i) => i < left ? '<i class="filled"></i>' : '<i></i>').join('');
  const tone = remaining <= 3 ? 'urgent' : remaining <= 7 ? 'soon' : '';
  return `<div class="window" title="Estimated through ${date}"><div>
    <b class="${remaining <= 3 ? 'due' : ''}">${daysLeft(remaining)}</b><small>${dateText(deadline, true)}</small>
    </div><span class="track ${tone}" aria-hidden="true">${bars}</span></div>`;
}

function daysLeft(remaining) {
  return remaining === 0 ? 'Ends today' : remaining === 1 ? '1 day left' : remaining + ' days left';
}

function serviceRow({record:r, meta, label, report}) {
  const standalone = r.status === 'suspended';
  const renewal = meta.next ? dateText(meta.next) :
    r.ended ? 'Ended ' + dateText(r.ended) :
    r.until ? `${r.until >= view.day ? 'Ends' : 'Ended'} ${dateText(r.until, r.until >= view.day)}` : 'None';
  const unit = standalone || r.price === null || view.private ? '' : ` <small>/&nbsp;${cycles[r.cycle].unit}</small>`;
  const price = standalone || r.status === 'inactive' ? '—' : money(r.price, r.currency);
  const name = escapeHTML(r.service) + (view.private ? '' : ' for ' + escapeHTML(r.account));
  const badge = report ? `<button data-suspension="${report.id}" aria-haspopup="dialog" aria-label="Suspended: review ${name}" title="Reported ${dateText(report.reported)}">
      <span class="status suspended">Suspended</span></button>` :
    `<span class="status ${meta.state.toLowerCase()}">${label}</span>`;
  const first = r.previous?.[0]?.start;
  const description = [r.plan,Catalog.channels[r.via]].filter(Boolean).join(' · ');
  const earlier = meta.earlier.map(period => {
    const text = period.claimed ? 'Claimed ' + dateText(period.claimed,true) :
      daysLeft(distance(view.day,period.deadline)) + ' · ' + dateText(period.deadline,true);
    return `<small class="earlier-window">${dateText(period.start,true)} start · ${text}</small>`;
  }).join('');
  return `<tr data-id="${r.id}">
    <td class="provider"><div class="pair">
      <button class="grip icon" data-grab aria-controls="action-dock" aria-expanded="false" title="Drag or click for quick actions" aria-label="Quick actions for ${name}">${icon('grip-vertical')}</button>
      <button class="service" ${standalone ? 'data-review' : 'data-edit'}><span class="sr">${standalone ? 'Review suspension for' : 'Edit'} </span>${logo(r.service)}
        <span><strong>${escapeHTML(r.service)}</strong>${description ? `<small>${escapeHTML(description)}</small>` : ''}</span>
        ${view.private ? '' : `<span class="sr"> for ${escapeHTML(r.account)}</span>`}
      </button></div></td>
    <td class="access">${badge}</td>
    <td class="start-date"><small>${standalone ? 'Reported' : first ? 'Latest start' : 'Subscribed'}</small>${standalone ? dateText(r.reported) : r.start ? dateText(r.start) : r.status === 'inactive' ? 'Never' : 'Unknown'}
      ${first ? `<small>First ${dateText(first)}</small>` : ''}</td>
    <td class="cooling">${standalone ? '' : `<small>${earlier ? 'Current withdrawal' : 'Withdrawal'}</small>${withdrawalCell(r,meta)}${earlier}`}</td>
    <td class="renew-date">${standalone ? '' : `<small>${r.until || r.ended ? 'Access' : 'Next renewal'}</small>${renewal}`}</td>
    <td class="fee"><span class="price${price.length > 10 ? ' long' : ''}">${price}${unit}</span></td>
    <td class="more"><button data-options class="icon" aria-label="Actions for ${name}" title="Subscription actions" aria-haspopup="dialog">${icon('ellipsis')}</button></td>
  </tr>`;
}

function accountTitle(group) {
  return view.private ? 'Email ' + (group.index + 1) : group.email;
}

function emailPanel(group, n) {
  const folded = view.folded.has(group.key);
  const {first, latest, stats, active, total, items} = group;
  const key = (group.records[0] || group.suspensions[0]).id;
  const title = escapeHTML(accountTitle(group));
  const initials = group.email.split('@').slice(0,2).map(s => Array.from(s)[0] || '').join('').toUpperCase();
  const amount = stats.costs.map(c => money(c.monthly,c.currency,true)).join(' · ');
  const totalText = view.private ? '••••' : amount ? amount + (stats.unknown ? '*' : '') : stats.unknown ? 'Not set' : '—';
  const count = !total ? (group.suspensions.length ? 'No subscriptions' : 'No services yet') : total === 1 ? (active ? '1 active service' : '1 inactive service') :
    `${active} of ${total} services active`;
  const detail = `services-${key}`;
  return `<article class="panel email-panel" data-owner="${key}" aria-labelledby="email-${key}" style="--n:${n}">
    <div class="email-heading">
      <div class="who">
        <span class="avatar shade-${group.index%5}" aria-hidden="true">${view.private ? icon('mail') : escapeHTML(initials)}</span>
        <div><h2 id="email-${key}">${title.replace('@','@<wbr>')}</h2>
          <span class="service-count ${active ? 'has-access' : ''}">${count}</span>
          ${group.end && (view.order === 'end' || view.from || view.to) ? `<small class="last-end">${view.from || view.to ? 'Latest match' : 'Last end'} · ${dateText(group.end)}</small>` : ''}</div>
      </div>
      <div class="email-stats">
        <div class="email-date"><small>First subscribed</small>${first ? dateText(first) : '—'}</div>
        <div class="email-date"><small>Latest start</small>${latest ? dateText(latest) : '—'}</div>
        <div class="email-cost"><small>Monthly spend</small><strong>${totalText}</strong></div>
      </div>
      <div class="email-tools">
        <button data-add-service class="button" aria-label="Add service for ${title}" title="Add a service to this account">${icon('plus')}<span>Add service</span></button>
        <button data-history class="icon" title="Subscription history" aria-label="Subscription history for ${title}">${icon('history')}</button>
        ${items.length ? `<button data-fold class="icon" aria-controls="${detail}" aria-expanded="${!folded}" aria-label="${folded ? 'Expand' : 'Collapse'} ${title}" title="${folded ? 'Expand' : 'Collapse'} services">${icon('chevron-down')}</button>` :
        !total && group.records.length ? `<button data-edit data-id="${key}" class="icon" title="Edit email" aria-label="Edit ${title}">${icon('pencil')}</button>` : ''}
      </div>
    </div>
    ${items.length ? `<div id="${detail}" class="email-detail">
      ${folded ? `<div class="compact-services">${items.map(({record:r,meta,label,report}) => `<button data-id="${r.id}" data-grab aria-controls="action-dock" aria-expanded="false"
        ${report ? `data-suspension="${report.id}"` : ''} title="Drag or tap for quick actions">${logo(r.service)}<span>${escapeHTML(r.service)}${r.plan ? ' · ' + escapeHTML(r.plan) : ''}</span><small class="${report ? 'login-warning' : meta.access ? 'live' : ''}">${label}</small></button>`).join('')}</div>` :
        `<table aria-label="Services for ${title}"><tbody>${items.map(serviceRow).join('')}</tbody></table>`}
    </div>` : ''}
  </article>`;
}

function results(byEmail) {
  const query = $('search').value.trim().toLowerCase();
  const service = Catalog.serviceKey(view.service);
  const matches = view.records.map(record => {
    const meta = Ledger.describe(record,view.day);
    const closed = record.ended || (record.until && record.until < view.day);
    const group = byEmail.get(Ledger.accountKey(record.account));
    const report = Ledger.suspension(group.suspensions,record);
    return {record,meta,report,label:report ? 'Suspended' : closed ? 'Ended' : meta.state,
      end:Ledger.lastEnd(record,view.day,view.from,view.to)};
  }).filter(({record, meta, end, report}) => {
    if (record.status === 'suspended' && record !== report) { return false; }
    if (service && Catalog.serviceKey(record.service) !== service) { return false; }
    if ((view.from || view.to) && !end) { return false; }
    const terms = [record.service, Catalog.label(record.service), record.plan, view.private ? '' : record.account].join(' ').toLowerCase();
    if (!terms.includes(query)) { return false; }
    switch (view.filter) {
      case 'all': return true;
      case 'active': return meta.access;
      case 'ended': return meta.state === 'Canceled' && Boolean(end);
      case 'inactive': return Boolean(record.service) && record.status !== 'suspended' && !meta.access;
      case 'suspended': return Boolean(report);
      case 'claimed': return record.claimed || record.previous?.some(period => period.claimed);
      case 'week': return meta.next && distance(view.day, meta.next) <= 7;
      case 'open': return meta.pending.length;
      default: return meta.state.toLowerCase() === view.filter;
    }
  });
  const sortValue = ({record, meta, label, end}) => {
    switch (view.order) {
      case 'priority': return meta.pending[0] || null;
      case 'service': return record.service.toLowerCase();
      case 'status': return label;
      case 'start': return record.start || null;
      case 'end': return end;
      case 'deadline': return meta.pending[0] || meta.deadline;
      case 'next': return meta.next;
      case 'price': return record.price === null || record.price === undefined ? null : record.price * cycles[record.cycle].perYear;
    }
  };
  return matches.sort((a,b) => {
    const x = sortValue(a), y = sortValue(b);
    if (x === null || y === null) { return Number(x === null) - Number(y === null); }
    if (view.order === 'price' && a.record.currency !== b.record.currency) {
      return a.record.currency.localeCompare(b.record.currency);
    }
    return view.direction * (x < y ? -1 : x > y ? 1 : 0);
  });
}

function emailResults() {
  const groups = Ledger.accounts(view.records,view.day);
  const active = groups.filter(g => g.active > 0).length;
  $('all-emails').textContent = groups.length;
  $('active-emails').textContent = active;
  $('inactive-emails').textContent = groups.length - active;
  const byEmail = new Map(groups.map((g,index) => [g.key, {...g,index,items:[]}]));
  const visible = new Set();
  for (const item of results(byEmail)) {
    const group = byEmail.get(Ledger.accountKey(item.record.account));
    if (view.scope === 'active' && !group.active || view.scope === 'inactive' && group.active) { continue; }
    if (item.end && (!group.end || item.end > group.end)) { group.end = item.end; }
    if (!item.record.service && group.total) { continue; }
    if (item.record.service) { group.items.push(item); }
    visible.add(group);
  }
  const value = g => ({email:g.key, first:g.first, latest:g.latest, count:g.active, end:g.end})[view.order];
  const list = [...visible];
  for (const group of list) {
    const attached = new Set(group.items.filter(i=>i.report && i.record !== i.report).map(i=>i.report.id));
    group.items = group.items.filter(i=>!attached.has(i.record.id));
  }
  if (['email','first','latest','count','end'].includes(view.order)) {
    list.sort((a,b) => {
      const x = value(a) ?? null, y = value(b) ?? null;
      if (x === null || y === null) { return Number(x === null) - Number(y === null); }
      return view.direction * (x < y ? -1 : x > y ? 1 : 0);
    });
  }
  return list;
}

function updateList(animate = false) {
  quick.close();
  const focused = document.activeElement;
  const focusedId = focused.closest('[data-id]')?.dataset.id;
  const focusedOwner = focused.closest('[data-owner]')?.dataset.owner;
  const serviceIndex = focusedId ? [...$('rows').querySelectorAll('[data-grab]')].findIndex(
    button => button.closest('[data-id]').dataset.id === focusedId) : -1;
  const old = new Map();
  if (animate && !motionOff.matches) {
    for (const node of $('rows').children) { old.set(node.dataset.owner,node.getBoundingClientRect().top); }
  }
  const list = emailResults();
  const count = list.length;
  for (const button of $('scopes').children) { button.setAttribute('aria-pressed',button.dataset.scope === view.scope); }
  const allFolded = list.every(g => !g.items.length || view.folded.has(g.key));
  $('fold-all').hidden = $('gesture-help').hidden = !list.some(g => g.items.length);
  $('gesture-help').lastChild.textContent = list.some(g=>g.items.length>1) && view.order === 'added' ?
    'Drag to sort or tap for actions' : allFolded ? 'Drag or tap a service for quick actions' : 'Drag or tap a handle for quick actions';
  $('fold-all').innerHTML = allFolded ? icon('chevrons-down')+'Expand all' : icon('chevrons-up')+'Collapse all';
  $('account-toolbar').hidden = !view.records.length;
  const tags = [];
  const tag = (key,label) => tags.push(`<button data-reset="${key}" aria-label="Remove filter for ${escapeHTML(label)}">${escapeHTML(label)} ${icon('x')}</button>`);
  if (view.service) { tag('service',view.service); }
  if (view.filter !== 'all') { tag('filter',filters[view.filter]); }
  if (view.from && view.to) { tag('range',dateText(view.from) + ' – ' + dateText(view.to)); }
  else if (view.from) { tag('range','Ended from ' + dateText(view.from)); }
  else if (view.to) { tag('range','Ended through ' + dateText(view.to)); }
  if (view.order !== 'added') {
    const label = orders[view.order];
    const direction = view.order === 'end' ? (view.direction > 0 ? 'oldest first' : 'newest first') :
      (view.direction > 0 ? 'ascending' : 'descending');
    tags.push(`<button data-reset="order" aria-label="Remove ${label} sort, ${direction}">${icon(view.direction > 0 ? 'arrow-up' : 'arrow-down')} ${label} ${icon('x')}</button>`);
  }
  $('filter-tags').innerHTML = tags.join('');
  $('filter-tags').hidden = !tags.length;
  $('filter-count').hidden = !tags.length;
  $('filter-count').textContent = tags.length;
  $('rows').innerHTML = list.map(emailPanel).join('');
  if (old.size) {
    for (const node of $('rows').children) {
      const start = old.get(node.dataset.owner);
      const delta = start === undefined ? 6 : start - node.getBoundingClientRect().top;
      if (delta) { node.animate([{transform: `translateY(${delta}px)`, opacity: start === undefined ? 0 : .8}, {transform:'none',opacity:1}],
        {duration:280,easing:'cubic-bezier(.2,.8,.2,1)'}); }
    }
  }
  if (focusedOwner) {
    const panel = $('rows').querySelector(`[data-owner="${focusedOwner}"]`);
    const item = focusedId && $('rows').querySelector(`[data-id="${focusedId}"]`);
    const selector = ['options','grab','edit','review','suspension','history','fold','add-service'].find(k => focused.hasAttribute('data-'+k));
    const replacement = focusedId ? item : panel;
    const target = replacement?.matches('button') ? replacement : replacement?.querySelector('[data-'+selector+']');
    const handles = $('rows').querySelectorAll('[data-grab]');
    const neighbor = handles[Math.min(serviceIndex,handles.length-1)];
    const control = target || neighbor || panel?.querySelector('[data-fold]') || $('scopes').querySelector('[aria-pressed=true]');
    (control.getClientRects().length ? control : $('add')).focus({preventScroll:true});
  }
  $('empty').hidden = Boolean(count);
  const hasData = view.records.length > 0;
  $('empty-title').textContent = hasData ? 'No matching accounts' : 'No subscriptions yet';
  $('empty-message').textContent = hasData ? 'Try another service, email or filter.' : StorageBook.shared ?
    'Add an account or import a backup from the original Daymark page.' : 'Choose Add account to track your first email.';
  $('import-start').hidden = !StorageBook.shared || hasData;
  $('add-past').hidden = hasData;
  $('reset').hidden = !hasData;
  const plans = list.reduce((sum,g) => sum + g.items.filter(i=>i.record.status !== 'suspended').length,0);
  $('result-count').textContent = `${count} ${count === 1 ? 'email' : 'emails'} · ${plans} ${plans === 1 ? 'plan' : 'plans'}`;
  $('announcement').textContent = $('result-count').textContent;
}

function updateSummary() {
  const stats = Ledger.summarize(view.records, view.day);
  $('active-label').textContent = stats.active === 1 ? 'Active plan' : 'Active plans';
  $('window-label').textContent = stats.open === 1 ? 'Withdrawal window' : 'Withdrawal windows';
  let cost = money(0, 'USD', true);
  if (stats.costs.length > 1) { cost = stats.costs.length + ' currencies'; }
  else if (stats.costs.length) {
    const { monthly, currency } = stats.costs[0];
    cost = monthly < 10_000_000 ? money(monthly, currency, true) : new Intl.NumberFormat('en-US', {
      style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1
    }).format(monthly / 100);
  }
  else if (stats.unknown) { cost = 'Not set'; }
  if (view.private) { cost = '••••'; }
  if (stats.unknown && stats.costs.length && !view.private) { cost += '*'; }
  $('spend').title = stats.unknown ? 'Some prices are missing. View cost details.' : 'View monthly and yearly costs';
  $('monthly').classList.toggle('compact', cost.length > 9);
  for (const [id, value] of [['monthly', cost], ['active-count', stats.active], ['window-count', stats.open]]) {
    const node = $(id);
    if (String(value) === node.textContent) { continue; }
    node.textContent = value;
    node.classList.add('count-change');
    node.onanimationend = () => node.classList.remove('count-change');
  }
}

function render(animate = false) {
  quick.close($('action-dock').contains(document.activeElement));
  const calendar = location.hash === '#calendar';
  $('demo').hidden = !view.demo;
  $('storage-label').textContent = StorageBook.shared ? 'Mac mini and backups' : view.demo ? 'Storage and backups' : 'Stored in this browser';
  document.querySelectorAll('nav a').forEach(link => {
    if ((link.hash === '#calendar') === calendar) { link.setAttribute('aria-current', 'page'); }
    else { link.removeAttribute('aria-current'); }
  });
  $('page-title').textContent = calendar ? 'Calendar' : 'Email accounts';
  document.title = 'Daymark · ' + $('page-title').textContent;
  $('calendar-view').hidden = !calendar;
  $('list-view').hidden = calendar;
  $('filter-tags').hidden = calendar;
  document.querySelector('.list-controls').hidden = calendar;
  updateSummary();
  if (calendar) { updateCalendar(); }
  else { updateList(animate); }
  if ($('editor').open) {
    refreshEmailChoices();
    refreshSuspension();
  }
  refreshFinder();
}

function showRecords(records, animate = false) {
  $('loading').hidden = true;
  $('notice').hidden = true;
  quick.dismiss();
  view.demo = records === null;
  view.records = records ?? Ledger.samples(view.day);
  const services = new Set(view.records.map(record => Catalog.label(record.service)).filter(Boolean));
  $('tracked-services').innerHTML = Array.from(services, service => choiceMarkup(service)).join('');
  $('failure').hidden = true;
  $('dashboard').hidden = false;
  $('page-error').textContent = '';
  render(animate);
  const menu = $('suspension');
  if (menu && $('panel').open) {
    const record = view.records.find(r=>r.id === menu.dataset.record);
    if (!record) { $('panel').close(); }
    else if ((Ledger.suspension(view.records,record)?.id || '') !== menu.dataset.report) {
      const focused = document.activeElement;
      actionsFor(record);
      if (!$('confirm').open) { ($(focused.id) || $('suspension')).focus(); }
    }
  }
  if (document.activeElement.matches(':focus-visible')) { document.activeElement.scrollIntoView({block:'nearest'}); }
}

function load() {
  if (StorageBook.shared) { return StorageBook.refresh(); }
  $('loading').hidden = true;
  let records;
  try {
    records = StorageBook.read();
  } catch (error) {
    $('dashboard').hidden = true;
    $('failure').hidden = false;
    $('read-error').textContent = error.message;
    return;
  }
  showRecords(records);
}

function showConnection(error) {
  $('loading').hidden = true;
  if ($('dashboard').hidden) {
    $('failure').hidden = false;
    $('read-error').textContent = error?.message || 'Waiting for the shared list.';
    return;
  }
  $('connection').hidden = false;
  $('connection').textContent = error ? 'Offline' : 'Mac mini';
  $('connection').className = 'status ' + (error ? 'ending' : 'active');
  $('sync-warning').hidden = !error;
  $('sync-message').textContent = error ? error.message + ' Showing the last saved list.' : '';
  refreshFinder();
}

function clearFilters(filter = 'all') {
  $('search').value = '';
  view.service = view.from = view.to = '';
  view.filter = filter;
  view.scope = 'all';
  view.order = filter === 'open' ? 'priority' : 'added';
  view.direction = 1;
}

function resetList(filter) {
  clearFilters(filter);
  if (location.hash === '#calendar') { location.hash = 'overview'; }
  else { updateList(true); }
}

function matchTabOrder(width, left, right) {
  const narrow = matchMedia(`(max-width: ${width}px)`);
  function arrange() {
    const [first, second] = narrow.matches ? [right, left] : [left, right];
    if (first.nextElementSibling === second) { return; }
    if (first.contains(document.activeElement)) { first.after(second); }
    else { second.before(first); }
  }
  narrow.onchange = arrange;
  arrange();
}

matchTabOrder(760, document.querySelector('.appbar nav'), document.querySelector('.tools'));
matchTabOrder(980, document.querySelector('.list-controls'), $('add'));
const compactSearch = matchMedia('(max-width: 640px)');
function sizeSearch() {
  $('search').placeholder = compactSearch.matches ? 'Search' : 'Email or service';
}
sizeSearch();
compactSearch.onchange = sizeSearch;
$('search').addEventListener('input', () => updateList());
$('reset').onclick = () => { resetList(); $('search').focus(); };
$('active').onclick = () => resetList(view.filter === 'active' && location.hash !== '#calendar' ? 'all' : 'active');
$('windows').onclick = () => resetList(view.filter === 'open' && location.hash !== '#calendar' ? 'all' : 'open');
$('retry').onclick = load;
$('sync-retry').onclick = load;
$('demo').onclick = async () => {
  try {
    showRecords(await StorageBook.write(records => records));
    resetList();
    $('add').focus();
  } catch (error) {
    $('page-error').textContent = error.message;
  }
};
$('filter-tags').onclick = event => {
  const button = event.target.closest('button');
  if (!button) { return; }
  const field = button.dataset.reset;
  if (field === 'filter') { view.filter = 'all'; }
  else if (field === 'order') { view.order = 'added'; view.direction = 1; }
  else if (field === 'range') { view.from = view.to = ''; }
  else if (field === 'service') { view.service = ''; }
  updateList(true);
  $('filters').focus();
};
$('scopes').onclick = event => {
  const scope = event.target.closest('button')?.dataset.scope;
  if (!scope) { return; }
  if (scope === 'inactive' && (view.filter === 'active' || view.filter === 'ending')) { view.filter = 'all'; }
  view.scope = scope;
  updateList(true);
};
$('fold-all').onclick = () => {
  const list = emailResults().filter(g => g.items.length);
  const expand = list.every(g => view.folded.has(g.key));
  list.forEach(g => expand ? view.folded.delete(g.key) : view.folded.add(g.key));
  updateList(true);
};

function themeButton() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('theme').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  $('theme').setAttribute('aria-label', $('theme').title);
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
}

function setMode(mode) {
  try {
    localStorage.setItem('daymark.theme', mode);
  } catch {
    $('page-error').textContent = 'Could not save your theme preference in this browser.';
  }
  applyTheme(mode);
  themeButton();
  $('theme').firstChild.animate(motionOff.matches ? [{opacity:0},{opacity:1}] :
    [{transform:'rotate(-60deg) scale(.8)',opacity:0}, {transform:'none',opacity:1}], {duration:280});
}

$('theme').onclick = () => setMode(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
themePreference.onchange = () => {
  if (themeMode() === 'system') { applyTheme('system'); themeButton(); }
};
$('privacy').onclick = () => {
  quick.dismiss();
  view.private = !view.private;
  if (view.private) {
    // A closing dialog can still show the email during its exit transition.
    for (const dialog of document.querySelectorAll('dialog:not([open])')) {
      for (const animation of dialog.getAnimations()) { animation.finish(); }
    }
  }
  $('privacy').title = view.private ? 'Show accounts and prices' : 'Hide accounts and prices';
  $('privacy').setAttribute('aria-label', $('privacy').title);
  $('privacy').innerHTML = icon(view.private ? 'eye-off' : 'eye');
  $('search').value = '';
  render(true);
};
document.querySelector('.skip').onclick = event => {
  event.preventDefault();
  $('content').focus();
};
window.addEventListener('hashchange', () => { render(); });
window.addEventListener('storage', event => {
  if (!StorageBook.shared && (event.key === StorageBook.key || event.key === null)) { load(); }
  if (event.key === 'daymark.theme' || event.key === null) { applyTheme(themeMode()); themeButton(); }
});

function refreshDay() {
  const now = today();
  if (view.day === now) { return; }
  if (view.month === view.day.slice(0, 7)) { view.month = now.slice(0, 7); view.selectedDay = ''; }
  view.day = now;
  render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshDay(); } });
setInterval(refreshDay, 30_000);

let noticeTimer;
function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message;
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 3200);
}

function showPanel(title, html) {
  $('panel-title').textContent = title;
  $('panel-body').innerHTML = html;
  $('panel-error').textContent = '';
  $('panel').showModal();
  $('panel').scrollTop = 0;
}

function ask(title, details, accept, cancel, action) {
  $('question').textContent = title;
  $('consequence').textContent = details;
  $('accept').textContent = accept;
  $('keep').textContent = cancel;
  $('confirm-error').textContent = '';
  $('accept').onclick = async () => {
    if ($('accept').disabled) { return; }
    $('keep').disabled = $('accept').disabled = true;
    $('accept').style.minWidth = $('accept').offsetWidth + 'px';
    $('accept').textContent = 'Saving…';
    $('confirm-error').textContent = '';
    try {
      const focus = await action();
      $('confirm').close();
      focus?.focus({preventScroll:true});
      focus?.scrollIntoView({block:'nearest'});
    } catch (error) {
      $('confirm-error').textContent = error.message;
    } finally {
      $('keep').disabled = $('accept').disabled = false;
      $('accept').textContent = accept;
      $('accept').style.minWidth = '';
      if ($('confirm').open) { $('keep').focus(); }
    }
  };
  $('confirm').showModal();
}

const presets = Catalog.services.map(s => s.name);
const form = $('edit-form');
let editing = null;
let saving = false;
let restartFrom = null;
let recommendation;
let manualPrice;
let statusBeforeFree;
let automaticStart;
let initialDraft;

function choiceMarkup(label, value = label) {
  return `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`;
}

$('via').innerHTML = Object.entries(Catalog.channels).map(([key,name]) => choiceMarkup(name,key)).join('') +
  choiceMarkup('Not recorded','');
$('cycle').innerHTML = Object.entries(cycles).map(([key, info]) => choiceMarkup(info.label, key)).join('');
$('currency').innerHTML = Ledger.currencies.map(c => choiceMarkup(c)).join('');

function serviceChoices() {
  const choices = new Map(presets.map(name => [Catalog.serviceKey(name),name]));
  for (const {service} of view.records) {
    const key = Catalog.serviceKey(service);
    if (service && !choices.has(key)) { choices.set(key,service); }
  }
  return [...choices.values()].map(name=>choiceMarkup(Catalog.label(name),name)).join('');
}

function serviceName() {
  return $('services').value || $('service').value.trim();
}

function planName() {
  return $('plan').value === '__custom__' ? $('custom-plan').value.trim() : $('plan').value;
}

function planChoices(selected = '') {
  const service = serviceName();
  const plans = Catalog.find(service)?.plans || [];
  $('service-mark').innerHTML = service ? logo(service) : icon('plus');
  const canChooseFree = !editing || editing.status === 'inactive';
  const options = plans.filter(p=>!p.free || canChooseFree || p.name === selected);
  const saved = new Set(view.records.filter(r => !view.demo && r.plan &&
    Catalog.serviceKey(r.service) === Catalog.serviceKey(service) && !Catalog.plan(service,r.plan)).map(r=>r.plan));
  saved.delete('__custom__');
  const group = (title,names) => names.length ? `<optgroup label="${title}">${names.map(name=>choiceMarkup(name)).join('')}</optgroup>` : '';
  $('plan').innerHTML = choiceMarkup('Choose plan','') +
    options.filter(p=>!p.legacy).map(p=>choiceMarkup(p.name)).join('') +
    group('Earlier plans',options.filter(p=>p.legacy).map(p=>p.name)) +
    group('Saved plans',[...saved]) + choiceMarkup('Custom plan…','__custom__');
  const custom = selected && !plans.some(p=>p.name === selected);
  $('plan').value = custom ? '__custom__' : selected;
  $('custom-plan').value = custom ? selected : '';
}

function updatePrice(fill) {
  const service = serviceName(), plan = planName();
  const via = $('via').value, currency = $('currency').value, cycle = $('cycle').value;
  const offer = Catalog.plan(service,plan);
  const list = Catalog.price(service,plan,via,currency,cycle);
  const input = $('price');
  if (fill && !manualPrice) {
    input.value = list === null ? '' : String(list / 100);
    input.setCustomValidity('');
    if (list !== null) { input.animate([{opacity:.55},{opacity:1}],{duration:motionOff.matches ? 120 : 180}); }
  }
  const help = $('price-help'), use = $('use-price');
  help.hidden = true;
  $('price-note').textContent = '';
  if (!plan || offer?.free) { return; }
  let amount = list;
  let unit = currency;
  let label = via === 'apple' ? 'App Store price' : 'Web price';
  if (amount === null && !view.demo && !view.private) {
    const previous = view.records.filter(r=>r.id !== editing?.id && r.price !== null && r.via === via &&
      r.plan === plan && r.currency === currency && r.cycle === cycle &&
      Catalog.serviceKey(r.service) === Catalog.serviceKey(service)).sort((a,b)=>
        (b.start || b.ended || b.until || '').localeCompare(a.start || a.ended || a.until || ''))[0];
    if (previous) { amount = previous.price; label = 'Last recorded price'; }
  }
  if (amount === null && via !== 'web') {
    amount = Catalog.price(service,plan,'web',currency,cycle);
    label = 'Web price only';
  }
  if (amount === null && currency !== 'USD') {
    unit = 'USD';
    const store = Catalog.price(service,plan,via,unit,cycle);
    amount = store ?? Catalog.price(service,plan,'web',unit,cycle);
    label = store !== null && via === 'apple' ? 'US App Store price' : 'US web price';
  }
  const same = unit === currency && input.value !== '' && amount !== null && Number(input.value.replace(',','.')) === amount / 100;
  if ((amount === null && !offer) || (same && list === null)) { return; }
  help.hidden = false;
  $('price-note').textContent = amount === null ? 'Enter the amount on your receipt.' :
    label + (offer?.seat ? ' per seat' : '') + (offer?.legacy ? ' · Earlier plan' : '') + (same ? ' · Editable' : '');
  use.hidden = same || amount === null;
  if (!use.hidden) {
    const currencyDisplay = unit === currency ? 'symbol' : 'code';
    use.textContent = 'Use ' + new Intl.NumberFormat('en-US',{style:'currency',currency:unit,currencyDisplay}).format(amount/100);
    use.onclick = () => {
      $('currency').value = unit;
      input.value = String(amount / 100);
      manualPrice = false;
      input.setCustomValidity('');
      $('edit-error').textContent = '';
      updatePrice(false);
      input.focus();
    };
  }
}

function toggleField(name, visible) {
  $(name).hidden = !visible;
  $(name).querySelector('input').disabled = !visible;
}

function refreshEmailChoices() {
  const service = !$('email-only').checked && ['active','canceled'].includes($('status').value) && serviceName();
  const groups = view.demo || view.private ? [] : Ledger.accounts(view.records,view.day);
  $('known-emails').innerHTML = groups
    .filter(group=>!service || !Ledger.suspension(group.suspensions,{account:group.email,service}))
    .map(group=>choiceMarkup(group.email)).join('');
}

function refreshSuspension() {
  const focused = document.activeElement;
  const box = $('suspension-warning');
  const status = $('status').value;
  const login = {account:$('account').value,service:serviceName()};
  const report = !$('email-only').checked && Ledger.suspension(view.records,login);
  const reporting = !$('email-only').checked && status === 'suspended';
  const blocked = report && Ledger.startsAccess(editing,{
    ...login, status, start:['active','canceled'].includes(status) ? $('start').value : null,
    until:status === 'canceled' ? $('until').value : null
  },view.day);
  $('save').disabled = saving || Boolean(report && (reporting || blocked));
  if (!report && !box.hidden && !reporting) { $('edit-error').textContent = ''; }
  box.hidden = !report && !reporting;
  $('clear-login').hidden = !report || reporting;
  $('clear-login').onclick = report ? () => confirmSuspension(report,report) : null;
  const message = report ? `Suspended on ${report.service}` : 'Mark this login suspended';
  const help = blocked ? 'Use another email. Only clear this warning after access returns.' :
    reporting && report ? 'This login is already marked suspended.' :
    report ? 'Avoid new purchases. Existing charges may continue.' :
    'Find email will skip this login for the selected service. Billing stays unchanged.';
  const text = box.querySelector('span');
  const content = box.hidden ? '' : `<strong>${escapeHTML(message)}</strong>${help}`;
  if (text.innerHTML !== content) { text.innerHTML = content; }
  if (focused === $('save') && $('save').disabled && !saving) { $('account').focus(); }
  if (focused === $('clear-login') && $('clear-login').hidden) { $('status').focus(); }
}

function refreshEditor() {
  const only = $('email-only').checked;
  const status = only ? 'inactive' : $('status').value;
  const reporting = status === 'suspended';
  const inactive = status === 'inactive' || reporting;
  const active = status === 'active';
  const ended = status === 'ended';
  const canceled = status === 'canceled';
  const past = ended || canceled;
  const startGroup = $(past ? 'extra-fields' : 'date-fields');
  if ($('start-field').parentNode !== startGroup) { startGroup.prepend($('start-field')); }
  const resumed = active && editing?.start === null && Boolean($('renewal').value) && !restartFrom;
  if (automaticStart) { $('start').value = active && !resumed ? view.day : ''; }
  $('start').required = (active && !resumed) || Boolean(editing?.start || $('claimed').value);
  $('start-field').querySelector('small').hidden = $('start').required;
  $('editor-heading').textContent = !editing && ended ? 'Add past subscription' : form.dataset.heading;
  $('service-choice').disabled = $('service-choice').hidden = only;
  $('plan-fields').hidden = only;
  $('more-fields').hidden = only || reporting;
  $('plan-field').hidden = $('plan').disabled = reporting;
  refreshSuspension();
  $('save').textContent = editing ? 'Save changes' : only ? 'Save email' : reporting ? 'Mark suspended' : ended ? 'Save past subscription' : 'Add subscription';
  const start = $('start').value;
  const track = !inactive && Boolean(start);
  const mode = track ? $('withdrawal').value : 'off';
  toggleField('other-field', !$('services').value);
  toggleField('custom-plan-field', !reporting && $('plan').value === '__custom__');
  $('via-field').hidden = $('via').disabled = inactive;
  $('billing').hidden = $('billing').disabled = inactive;
  $('window-fields').hidden = $('withdrawal').disabled = !track;
  $('buffer-note').hidden = mode !== '14d';
  $('estimate').hidden = mode !== '14d';
  $('estimate-note').hidden = mode === 'off';
  $('withdrawal').querySelector('[value="off"]').disabled = Boolean($('claimed').value);
  $('claim-hint').hidden = !$('claimed').value;
  toggleField('custom-field', mode === 'custom');
  toggleField('until-field', canceled);
  const undated = editing?.status === 'canceled' && !editing.ended && !editing.until;
  $('until').required = !undated;
  $('until-optional').hidden = !undated;
  toggleField('renewal-field', active);
  toggleField('initial-field', track && !editing?.previous?.some(p=>!p.start));
  toggleField('claimed-field', !inactive && mode !== 'off');
  toggleField('ended-field', ended);
  $('start').max = ended ? view.day : '2199-12-31';
  $('extra-label').textContent = inactive ? 'Notes' : active ? 'Earlier dates, renewal and notes' : 'Earlier dates and notes';
  $('initial').max = restartFrom?.start || start;
  $('claimed').max = $('ended').max = view.day;
  $('claimed').min = $('ended').min = start || '1900-01-01';
  $('until').min = $('custom').min = start || '1900-01-01';
  $('renewal').min = start && $('start').validity.valid ? shift(start, 1) : '1900-01-01';
  if (!start || !$('start').validity.valid) {
    $('end-preview').textContent = 'Choose a date';
    $('next-preview').textContent = '';
    return;
  }
  const end = Ledger.withdrawalEnd({start,withdrawal:'14d'});
  $('end-preview').textContent = dateText(end);
  if (mode === 'custom' && !$('custom').value) { $('custom').value = end; }
  if (active && $('renewal').validity.valid) {
    const next = Ledger.nextRenewal({start, status:'active', cycle:$('cycle').value, renewal:$('renewal').value}, view.day);
    $('next-preview').textContent = 'Next renewal on ' + dateText(next) + '. Leave blank to use the signup schedule.';
  } else { $('next-preview').textContent = ''; }
}

function draft() {
  return JSON.stringify([...new FormData(form)]);
}

function edit(record, mode = 'edit') {
  if (record && view.private) {
    $('panel').close();
    showPanel('Show account details?', `<p class="note">The editor shows the login, price and notes. They stay hidden on the dashboard.</p>
      <div class="actions"><button class="button" data-close>Cancel</button>
      <button class="button primary" id="reveal">Open editor</button></div>`);
    $('reveal').onclick = () => openEditor(record, mode);
    return;
  }
  openEditor(record, mode);
}

function openEditor(source, mode) {
  $('panel').close();
  const another = mode === 'another';
  const sameEmail = mode === 'service';
  const past = mode === 'past';
  const suggested = mode === 'suggested';
  recommendation = suggested && source.account && !view.demo ? source : null;
  const record = sameEmail || past || suggested ? null : source;
  editing = !view.demo && mode === 'edit' ? record || null : null;
  restartFrom = null;
  form.reset();
  for (const control of form.elements) { control.setCustomValidity?.(''); }
  form.dataset.heading = editing ? (record.service ? 'Edit subscription' : 'Edit email') :
    past || suggested ? 'Add subscription' : another ? 'Add another account' : sameEmail ? 'Add service' : 'Add account';
  $('delete').hidden = !editing;
  $('delete').title = editing && !editing.service ? 'Delete email' : 'Delete subscription';
  $('delete').setAttribute('aria-label',$('delete').title);
  $('sample-hint').hidden = !view.demo;
  $('edit-error').textContent = '';
  $('email-only').checked = Boolean(record && !record.service);
  $('only-label').hidden = Boolean(record?.service || sameEmail || past || suggested);
  const taken = sameEmail ? view.records.filter(r => Ledger.accountKey(r.account) === Ledger.accountKey(source.account)).map(r => Catalog.serviceKey(r.service)) : [];
  const template = past || suggested ? source : record;
  const preset = template?.service || presets.find(name => !taken.includes(Catalog.serviceKey(name))) || 'Codex';
  $('services').innerHTML = serviceChoices() + choiceMarkup('Other…','');
  const known = Catalog.find(preset);
  $('services').value = known?.shared || known?.name === preset ? known.name : '';
  $('service').value = $('services').value ? '' : preset;
  $('account').value = another ? '' : source?.account || '';
  const tier = template?.plan || '';
  planChoices((past || another || suggested) && Catalog.plan(preset,tier)?.free ? '' : tier);
  $('via').value = template?.via || (editing?.service ? '' : 'web');
  $('status').value = another ? 'active' : past || record?.ended ? 'ended' : record?.status || 'active';
  statusBeforeFree = $('status').value === 'inactive' && Catalog.plan(preset,tier)?.free ? 'active' : null;
  const inactiveOption = $('status').querySelector('[value="inactive"]');
  inactiveOption.disabled = inactiveOption.hidden = Boolean(editing && editing.status !== 'inactive');
  const reportOption = $('status').querySelector('[value="suspended"]');
  reportOption.disabled = reportOption.hidden = Boolean(editing);
  automaticStart = another || !record?.start;
  $('start').value = past ? '' : automaticStart ? view.day : record.start;
  $('cycle').value = template?.cycle || 'monthly';
  manualPrice = record?.price !== undefined && record.price !== null;
  $('price').value = manualPrice ? String(record.price / 100) : '';
  $('currency').value = template?.currency || (!view.demo && view.records.find(r=>r.currency)?.currency) || 'USD';
  const withdrawal = another || !record?.start ? '14d' : record.withdrawal;
  $('withdrawal').value = ['14d','off'].includes(withdrawal) ? withdrawal : 'custom';
  $('custom').value = $('withdrawal').value === 'custom' ? withdrawal : '';
  $('until').value = another ? '' : record?.until || '';
  $('renewal').value = another ? '' : record?.renewal || '';
  $('notes').value = another ? '' : record?.notes || '';
  $('initial').value = another ? '' : record?.previous?.[0]?.start || '';
  $('initial').required = Boolean($('initial').value);
  $('initial-field').querySelector('span small').hidden = $('initial').required;
  $('initial-hint').textContent = $('initial').required ? 'Earlier periods stay with this entry.' :
    'Only needed if you subscribed to this service before the current start date.';
  $('claimed').value = another ? '' : record?.claimed || '';
  $('ended').value = another ? '' : record?.ended || '';
  $('more-fields').open = Boolean($('notes').value || $('renewal').value || $('claimed').value || $('initial').value);
  refreshEmailChoices();
  refreshEditor();
  updatePrice(!record);
  initialDraft = draft();
  $('editor').showModal();
  $('editor').scrollTop = 0;
  if (sameEmail) { $('services').focus(); }
  if (suggested && source.account) { $('plan').focus(); }
  if (past && source?.account) { $('ended').focus(); }
}

function hasDraft() {
  return $('editor').open && initialDraft !== draft();
}

window.addEventListener('beforeunload', event => {
  if (importing || quick.busy || hasDraft() || saving || $('accept').disabled) {
    event.preventDefault();
    event.returnValue = true;
  }
});

function requestClose(dialog) {
  if (importing || saving || $('accept').disabled) { return; }
  if (dialog === $('editor') && hasDraft()) {
    ask('Discard changes?', 'Your changes to this account have not been saved.', 'Discard changes', 'Keep editing', () => {
      $('editor').close();
    });
  } else { dialog.close(); }
}

document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('cancel', event => { event.preventDefault(); requestClose(dialog); });
  let outside = false;
  const onBackdrop = event => {
    const rect = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom);
  };
  dialog.addEventListener('pointerdown', event => { outside = onBackdrop(event); });
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-close]') || (outside && onBackdrop(event))) { requestClose(dialog); }
    outside = false;
  });
});

function changePeriod() {
  if ($('status').value === 'active') {
    // Read the canceled period while its fields are still visible, including unsaved corrections.
    $('status').value = $('ended').disabled ? 'canceled' : 'ended';
    const prior = readDraft();
    if (!prior) { return; }
    $('status').value = 'active';
    if (prior.start > view.day || Ledger.describe(prior,view.day).access) { return; }
    restartFrom = prior;
    $('start').value = view.day;
    $('claimed').value = $('custom').value = '';
    $('withdrawal').value = prior.start && prior.withdrawal === 'off' ? 'off' : '14d';
    $('initial').value ||= prior.start || '';
  } else if (restartFrom) {
    const prior = restartFrom;
    restartFrom = null;
    $('start').value = prior.start || '';
    $('claimed').value = prior.claimed || '';
    $('withdrawal').value = ['14d','off'].includes(prior.withdrawal) ? prior.withdrawal : 'custom';
    $('custom').value = $('withdrawal').value === 'custom' ? prior.withdrawal : '';
    if (!prior.previous?.length && $('initial').value === prior.start) { $('initial').value = ''; }
  }
}

form.addEventListener('input', event => {
  event.target.setCustomValidity('');
  $('edit-error').textContent = '';
  const field = event.target.id;
  if (field === 'price') { manualPrice = Boolean($('price').value); }
  if (field === 'services') {
    $('service').value = '';
    planChoices();
  }
  if (field === 'service') { planChoices(planName()); }
  const productChanged = ['plan','custom-plan','services','service'].includes(field);
  if (productChanged && $('status').value !== 'suspended' && (!editing || editing.status === 'inactive')) {
    if (Catalog.plan(serviceName(),planName())?.free) {
      statusBeforeFree ??= $('status').value;
      $('status').value = 'inactive';
    } else if (statusBeforeFree) {
      $('status').value = statusBeforeFree;
      statusBeforeFree = null;
    }
  }
  if (field === 'status' && statusBeforeFree) {
    $('plan').value = '';
    statusBeforeFree = null;
  }
  if (event.target === $('start')) { automaticStart = false; }
  if (event.target === $('email-only') && editing && !editing.service) { $('status').value = 'active'; }
  if (event.target === $('status') && editing && $('status').value === 'active' && Ledger.describe(editing,view.day).state === 'Ending') {
    $('renewal').value = Ledger.apply(editing,'resume',view.day).renewal || '';
  }
  if (event.target === $('status') && editing && Ledger.describe(editing,view.day).state === 'Canceled') {
    changePeriod();
  }
  if (productChanged || field === 'status' || field === 'email-only') { refreshEmailChoices(); }
  refreshEditor();
  if (productChanged || ['cycle','currency','via'].includes(field)) { updatePrice(true); }
  if (field === 'price' || field === 'status') { updatePrice(false); }
});
$('services').onchange = () => { if (!$('services').value) { $('service').focus(); } };
$('plan').onchange = () => { if ($('plan').value === '__custom__') { $('custom-plan').focus(); } };
form.addEventListener('invalid', event => {
  if ($('more-fields').contains(event.target)) { $('more-fields').open = true; }
}, true);

function readDraft() {
  const only = $('email-only').checked;
  const selection = only ? 'inactive' : $('status').value;
  const status = selection === 'ended' ? 'canceled' : selection;
  const inactive = status === 'inactive' || status === 'suspended';
  const keepAlias = editing && Catalog.find(editing.service)?.name === $('services').value;
  const service = only ? '' : keepAlias ? editing.service : serviceName();
  const plan = only ? '' : planName();
  if (!only && !plan && $('plan').value === '__custom__') { $('custom-plan').setCustomValidity('Enter a plan name.'); }
  const account = $('account').value.trim();
  if (!only && !service) { $('service').setCustomValidity('Enter a service name.'); }
  if (!account) { $('account').setCustomValidity('Enter an account name or email.'); }
  let price = null;
  if (!inactive) {
    try { price = Ledger.priceCents($('price').value); }
    catch (error) { $('price').setCustomValidity(error.message); }
  }
  if (!form.reportValidity()) { return null; }
  if (status === 'suspended') { return suspensionReport({account,service}); }
  const updated = {
    id: editing?.id || newRecordId(), service, account, plan, status,
    start: inactive ? null : $('start').value || null, cycle: $('cycle').value, price, currency: $('currency').value,
    withdrawal: $('withdrawal').disabled ? 'off' : $('withdrawal').value === 'custom' ? $('custom').value : $('withdrawal').value,
    renewal: status === 'active' && $('renewal').value || null,
    until: selection === 'canceled' && $('until').value || null,
    notes: only ? '' : $('notes').value.trim()
  };
  if (!inactive) {
    if ($('via').value) { updated.via = $('via').value; }
    const history = restartFrom ? Ledger.apply(restartFrom, 'start', view.day).previous : editing?.previous;
    const previous = history ? [...history] : [];
    const initial = $('initial').disabled ? '' : $('initial').value;
    if (initial && previous.length && (previous[0].withdrawal === undefined || initial >= previous[0].start)) {
      previous[0] = {...previous[0],start:initial};
    } else if (initial && initial < updated.start) { previous.unshift({start:initial,plan:updated.plan}); }
    if (previous.length) { updated.previous = previous; }
    const anchor = $('renewal').value || editing?.pausedRenewal;
    if (updated.until && anchor && (!updated.start || anchor > updated.start)) { updated.pausedRenewal = anchor; }
    if (updated.withdrawal !== 'off' && $('claimed').value) { updated.claimed = $('claimed').value; }
    if (selection === 'ended') { updated.ended = $('ended').value; }
  }
  return updated;
}

function newRecordId() {
  if (crypto.randomUUID) { return crypto.randomUUID(); }
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b => b.toString(16).padStart(2,'0')).join('');
}

form.onsubmit = async event => {
  event.preventDefault();
  if ($('save').disabled) { return; }
  const updated = readDraft();
  if (!updated) { return; }
  saving = $('save').disabled = true;
  const label = $('save').textContent;
  if (StorageBook.shared) {
    form.inert = true;
    $('save').style.minWidth = $('save').offsetWidth + 'px';
    $('save').textContent = 'Saving…';
  }
  try {
    const records = await StorageBook.write(current => {
      const next = Ledger.change(current,editing,updated,view.day);
      if (recommendation && Ledger.currentOrScheduled(updated,view.day) &&
          Ledger.accountKey(recommendation.account) === Ledger.accountKey(updated.account) &&
          Catalog.serviceKey(recommendation.service) === Catalog.serviceKey(updated.service)) {
        const choices = Ledger.recommend(current,updated.service,view.day,recommendation.idleOnly);
        if (!choices.some(c=>c.key === Ledger.accountKey(updated.account) && c.end === recommendation.end)) {
          throw new Error('This account changed. Reopen Find email to check its latest subscription.');
        }
      }
      return next;
    });
    $('editor').close();
    view.folded.delete(Ledger.accountKey(updated.account));
    if (!editing) { clearFilters(); }
    showRecords(records);
    const target = $('rows').querySelector(`[data-id="${updated.id}"] .service,button[data-edit][data-id="${updated.id}"],[data-suspension="${updated.id}"]`);
    const message = editing ? 'Changes saved' : updated.status === 'suspended' ? 'Login marked suspended' :
      updated.service ? 'Subscription added' : 'Email added';
    if (!target || location.hash === '#calendar') { notify(message); }
    else {
      target.focus({preventScroll:true});
      const line = target.closest('tr,article');
      line.scrollIntoView({block:'nearest'});
      line.animate([{opacity:.55},{opacity:1}], {duration:motionOff.matches ? 120 : 360});
    }
    $('announcement').textContent = message;
  } catch (error) {
    $('edit-error').textContent = error.message;
    $('edit-error').scrollIntoView({block:'nearest'});
  } finally {
    saving = $('save').disabled = false;
    form.inert = false;
    $('save').textContent = label;
    $('save').style.minWidth = '';
    if ($('editor').open) {
      refreshSuspension();
      ($('save').disabled ? $('account') : $('save')).focus();
    }
  }
};

function removeRecord(record) {
  const name = view.private ? record.service || 'this email' : record.service ? record.service + ' for ' + record.account : record.account;
  ask(record.service ? 'Delete subscription?' : 'Delete email?', 'Remove ' + name + ' and its history from Daymark? This does not cancel billing with the provider.', 'Delete', 'Cancel', async () => {
    const records = await StorageBook.write(current => Ledger.change(current, record, null));
    $('panel').close();
    $('editor').close();
    showRecords(records);
    notify(record.service ? 'Subscription deleted' : 'Email deleted');
  });
}

function showHistory(source) {
  const account = Ledger.accountKey(source.account);
  const records = view.records.filter(r => Ledger.accountKey(r.account) === account);
  const events = Ledger.timeline(records).reverse();
  const lines = events.map(({record,date,kind,plan,via,deadline,past}) => `<li>
    ${logo(record.service)}<span><strong>${escapeHTML(record.service)}</strong>
    ${plan ? `<small> · ${escapeHTML(plan)}</small>` : ''}
    ${via && kind === 'Subscribed' ? `<small> · ${Catalog.channels[via]}</small>` : ''}<span class="kind ${kindClass(kind)}">${kind}</span>
    ${past && deadline ? `<small>Withdrawal estimate · ${dateText(deadline)}</small>` : ''}</span>
    <time datetime="${date}">${dateText(date)}</time></li>`);
  showPanel('Subscription history', `<p class="history-email">${icon('mail')}${view.private ? 'Email hidden' : escapeHTML(source.account)}</p>
    <button class="button" id="history-add">${icon('plus')}Add past subscription</button>
    ${lines.length ? `<ol class="timeline">${lines.join('')}</ol>` : '<p class="note">No dated subscriptions for this email yet.</p>'}
    <p class="note">These dates come from your records. Automatic renewals are estimates and appear on the calendar.</p>`);
  $('history-add').onclick = () => edit({account:source.account,service:source.service},'past');
}

function suspensionReport({account,service}) {
  return {id:newRecordId(), account, service:Catalog.find(service)?.name || service, status:'suspended', reported:view.day};
}

function confirmSuspension(login, report) {
  const snapshot = view.records;
  const name = view.private ? 'this email' : login.account;
  const service = Catalog.label(Catalog.find(login.service)?.name || login.service);
  const title = report ? 'Clear suspension?' : 'Mark login suspended?';
  const details = report ?
    `Reported ${dateText(report.reported)}. Only clear this warning if ${name} can use ${service} again. Daymark will consider it for new subscriptions.` :
    `Daymark will skip ${name} in Find email for ${service} and block new starts on this login. Existing charges and history stay unchanged.`;
  const flag = report || suspensionReport(login);
  ask(title,details,report ? 'Clear suspension' : 'Mark suspended','Cancel',async () => {
    const records = await StorageBook.write(current => {
      if (!report) { return Ledger.change(current,null,flag); }
      const remaining = Ledger.clearSuspension(current,snapshot,report);
      if (remaining.some(r=>Ledger.accountKey(r.account) === Ledger.accountKey(report.account))) { return remaining; }
      return Ledger.change(remaining,null,{id:newRecordId(),account:report.account,service:'',status:'inactive',
        plan:'',price:null,cycle:'monthly',currency:'USD',start:null,withdrawal:'off',until:null,renewal:null,notes:''});
    });
    $('panel').close();
    showRecords(records,true);
    if ($('editor').open) { return $('status'); }
    notify(report ? 'Suspension cleared' : 'Login marked suspended');
    const owner = records.find(r=>Ledger.accountKey(r.account) === Ledger.accountKey(login.account) && r.status !== 'suspended');
    return $('rows').querySelector(`[data-suspension="${flag.id}"],[data-id="${login.id}"] [data-options]`) ||
      $('rows').querySelector(`[data-owner="${owner?.id}"] [data-add-service]`) || $('scopes').querySelector('[aria-pressed=true]');
  });
}

function suspensionNotice(report) {
  if (!report) { return ''; }
  return `<div class="suspension-note">${icon('ban')}<span><strong>Login suspended</strong>Don’t resubscribe with this email. Existing charges may continue.</span></div>`;
}

function actionsFor(record) {
  const report = Ledger.suspension(view.records,record);
  showPanel('Subscription actions', `<div class="identity">${identity(record)}</div>
    ${suspensionNotice(report)}
    <div class="quick-buttons">${quick.buttons(record,report)}</div>
    <div class="menu-list">
      <button id="manage">${icon('pencil')}${view.demo ? 'Use as a template' : 'Edit subscription'}</button>
      <button id="past-period">${icon('history')}Add past subscription</button>
      <button id="another">${icon('copy')}Add another account</button>
      ${view.demo ? '' : `<button id="suspension" data-record="${record.id}" data-report="${report?.id || ''}">${report ? icon('rotate-ccw') + 'Clear suspension' : icon('ban') + 'Mark suspended'}</button>`}
      ${view.demo ? '' : `<button id="remove" class="danger">${icon('trash')}Delete subscription</button>`}
    </div>
    <p class="note">${view.demo ? 'Changes to samples last until reload.' : 'These actions update your records only. Contact the provider separately.'}</p>`);
  $('manage').onclick = () => edit(record);
  $('past-period').onclick = () => edit(record,'past');
  $('another').onclick = () => edit(record, 'another');
  if (!view.demo) {
    $('suspension').onclick = () => confirmSuspension(record,report);
    $('remove').onclick = () => removeRecord(record);
  }
  const demo = view.demo;
  $('panel').querySelector('.quick-buttons').onclick = event => {
    const button = event.target.closest('[data-quick]');
    if (!button) { return; }
    $('panel').close();
    quick.run(record,button.dataset.quick,demo);
  };
}

$('gesture-help').onclick = () => showPanel('Quick actions', `<p>Drag the six-dot handle up or down to reorder services within one email. Use the default sort. In a collapsed account, drag the service itself.</p>
  <p>Drag sideways for quick actions, or tap the handle or press Enter to choose an action.</p>
  <div class="instructions">
    <p><strong>Start today</strong> keeps earlier dates and starts a new period.</p>
    <p><strong>Stop renewal</strong> keeps access through the date shown. <strong>End now</strong> ends access today.</p>
    <p><strong>Withdrawal claimed</strong> records a claim and closes its countdown. It leaves access and billing unchanged.</p>
  </div>
  <p class="note">${StorageBook.shared ? 'Updates appear on your other devices.' : 'Daymark only updates this browser.'} You still need to contact the provider. Use Undo to reverse the last quick action.</p>`);

$('add').onclick = () => edit();
$('add-past').onclick = () => edit(null,'past');
$('delete').onclick = () => removeRecord(editing);
$('rows').onclick = event => {
  const button = event.target.closest('button');
  const ownerId = event.target.closest('[data-owner]')?.dataset.owner;
  const source = view.records.find(r => r.id === ownerId);
  if (!source) { return; }
  if (button?.dataset.suspension && !button.hasAttribute('data-grab')) {
    const report = view.records.find(r=>r.id === button.dataset.suspension);
    return confirmSuspension(report,report);
  }
  if (button?.hasAttribute('data-add-service')) { return edit(source,'service'); }
  if (button?.hasAttribute('data-history')) { return showHistory(source); }
  if (button?.hasAttribute('data-fold')) {
    const key = Ledger.accountKey(source.account);
    if (view.folded.has(key)) { view.folded.delete(key); }
    else { view.folded.add(key); }
    updateList(true);
    return;
  }
  const id = event.target.closest('[data-id]')?.dataset.id;
  const record = view.records.find(r => r.id === id);
  if (!record || (!button && !window.getSelection().isCollapsed)) { return; }
  if (button?.hasAttribute('data-grab')) { quick.open(record,button); }
  else if (record.status === 'suspended') { confirmSuspension(record,record); }
  else if (button?.hasAttribute('data-options')) { actionsFor(record); }
  else { edit(record); }
};

let preferredService = '';
$('find-email').onclick = () => {
  showPanel('Find an email',`
    <label class="field">Service<select id="find-service">${serviceChoices()}</select></label>
    <label class="pair idle-option"><input id="idle-only" type="checkbox">Only emails with no active plans</label>
    <div id="recommendations" aria-live="polite"></div>`);
  const service = $('find-service');
  const recent = view.records.find(r=>Ledger.lastEnd(r,view.day));
  const preferred = view.service || preferredService || recent?.service;
  if (preferred) { service.value = Catalog.find(preferred)?.name || preferred; }
  if (!service.value) { service.selectedIndex = 0; }
  service.onchange = () => { preferredService = service.value; refreshFinder(); };
  $('idle-only').onchange = refreshFinder;
  refreshFinder();
  service.focus();
};

const candidateName = choice => `<strong class="candidate-email">${escapeHTML(accountTitle(choice))}</strong>`;
function refreshFinder() {
  const panel = $('recommendations');
  if (!panel || !$('panel').open) { return; }
  function displayResults(html) {
    const focused = panel.contains(document.activeElement) ? document.activeElement : null;
    panel.innerHTML = html;
    if (!focused) { return; }
    const id = focused.dataset.candidate;
    const replacement = id ? panel.querySelector(`[data-candidate="${id}"]`) : $(focused.id);
    (replacement || $('find-service')).focus();
  }
  if (StorageBook.shared && !$('sync-warning').hidden) {
    displayResults('<p class="note">Reconnect to the Mac mini to check the latest end dates.</p>');
    return;
  }
  const service = $('find-service').value;
  const idleOnly = $('idle-only').checked;
  const choices = Ledger.recommend(view.records,service,view.day,idleOnly);
  const excluded = Ledger.accounts(view.records,view.day).flatMap((group,index) =>
    group.suspensions.some(r=>Catalog.serviceKey(r.service) === Catalog.serviceKey(service)) ?
      [escapeHTML(accountTitle({...group,index}))] : []);
  const warning = excluded.length ? `<div class="suspension-note">${icon('ban')}<span>
    <strong>Suspended · excluded from suggestions</strong>${excluded.join('<br>')}</span></div>` : '';
  const rule = 'Sorted by last end date. Active and scheduled plans for this service are excluded.';
  if (!choices.length) {
    const hasEnd = view.records.some(r=>Catalog.serviceKey(r.service) === Catalog.serviceKey(service) && Ledger.lastEnd(r,view.day));
    const reason = excluded.length ? 'Try another service or choose a different email.' :
      !hasEnd ? 'No past end dates recorded for this service.' :
      idleOnly ? 'No idle email qualifies. Try including emails with other active plans.' :
      'These emails still have access, a scheduled plan or an unknown last end date.';
    displayResults(`<div class="stack">
      <strong>No matching email</strong>
      ${warning}
      <p class="note">${reason}</p>
      <div class="actions">
        <button id="find-past" class="button">Add past subscription</button>
        <button id="find-new" class="button primary">${icon('plus')}Add subscription</button>
      </div></div>`);
    $('find-new').onclick = () => openEditor({service},'suggested');
    $('find-past').onclick = () => openEditor({service},'past');
    return;
  }
  const [best,...others] = choices;
  function when(choice) {
    const days = distance(choice.end,view.day);
    const elapsed = days === 0 ? 'today' : days === 1 ? '1 day ago' : days + ' days ago';
    const active = choice.active ? `<small>${choice.active} other active ${choice.active === 1 ? 'service' : 'services'}</small>` : '';
    return `<span>Ended <time datetime="${choice.end}">${dateText(choice.end)}</time> · ${elapsed}</span>${active}`;
  }
  const option = choice => `<button type="button" class="alternative" data-candidate="${choice.record.id}">
    <span>${candidateName(choice)}${when(choice)}</span>${icon('arrow-right')}</button>`;
  displayResults(`<div class="pick stack">
      <div class="chosen">
        <span class="pair">${icon('circle-check')}${view.demo ? 'Sample recommendation' : 'Recommended'}</span>
        ${candidateName(best)}${when(best)}
      </div>
      <button id="use-email" class="button primary" data-candidate="${best.record.id}">Use email${icon('arrow-right')}</button>
      ${warning}
      <p class="note">${rule}</p>
      ${others.length ? `<div class="alternatives">${others.map(option).join('')}</div>` : ''}
    </div>`);
  panel.onclick = event => {
    const button = event.target.closest('[data-candidate]');
    if (!button) { return; }
    const choice = choices.find(c=>c.record.id === button.dataset.candidate);
    const {plan,cycle,currency,via} = choice.record;
    edit({account:choice.email,service,plan,cycle,currency,via,idleOnly,end:choice.end},'suggested');
  };
}

$('filters').onclick = () => {
  const options = obj => Object.entries(obj).map(([key,label]) => choiceMarkup(label, key)).join('');
  showPanel('Filter and sort', `<form id="filter-form" class="stack">
    <label class="field">Service<select id="filter-service">${choiceMarkup('All services','')}${serviceChoices()}</select></label>
    <label class="field">Show<select id="show">${options(filters)}</select></label>
    <div class="columns">
      <label class="field">Ended from<input id="end-from" type="date" min="1900-01-01" max="${view.day}"></label>
      <label class="field">Ended through<input id="end-to" type="date" min="1900-01-01" max="${view.day}"></label>
    </div>
    <label class="field">Sort by<select id="sort">${options(orders)}</select></label>
    <label class="field" id="direction-field">Order<select id="direction">
      <option value="1">Ascending</option><option value="-1">Descending</option>
    </select></label>
    <div class="actions">
      <button class="button" type="button" id="clear-filter">Reset</button>
      <button class="button primary">Apply filters</button>
    </div>
  </form>`);
  $('filter-service').value = view.service;
  $('end-from').value = view.from;
  $('end-to').value = view.to;
  const dateRange = () => {
    $('end-to').min = $('end-from').value || '1900-01-01';
    if (($('end-from').value || $('end-to').value) && $('sort').value === 'added') {
      $('sort').value = 'end';
      $('sort').onchange();
    }
  };
  $('end-from').oninput = $('end-to').oninput = dateRange;
  $('end-to').min = view.from || '1900-01-01';
  $('show').value = view.filter;
  $('sort').value = view.order;
  $('direction').value = view.direction;
  $('sort').onchange = () => {
    const sort = $('sort').value;
    $('direction-field').hidden = ['added','priority'].includes(sort);
    $('direction').options[0].text = sort === 'end' ? 'Oldest first' : 'Ascending';
    $('direction').options[1].text = sort === 'end' ? 'Newest first' : 'Descending';
  };
  $('sort').onchange();
  $('clear-filter').onclick = () => { $('panel').close(); resetList(); };
  $('filter-form').onsubmit = event => {
    event.preventDefault();
    view.service = $('filter-service').value;
    view.from = $('end-from').value;
    view.to = $('end-to').value;
    view.filter = $('show').value;
    view.order = $('sort').value;
    view.direction = $('direction-field').hidden ? 1 : Number($('direction').value);
    $('panel').close();
    updateList(true);
  };
};

function showHelp() {
  showPanel('Withdrawal windows', `<p>For a 14-day window, Daymark reminds you on day 13. Signup counts as day 1. The reminder shows “Ends today” on day 13. Renewals don’t restart the countdown.</p>
    <p>These are reminders. Your eligibility depends on the purchase, and a non-working day can extend the legal deadline.</p>
    <p>Choose <strong>Custom date</strong> in the editor to set a confirmed deadline, or <strong>Off</strong> to stop tracking it.</p>
    <a class="button" target="_blank" rel="noopener noreferrer" href="https://europa.eu/youreurope/citizens/consumers/shopping/returns/">Read EU guidance ${icon('arrow-up-right')}</a>`);
}
$('help').onclick = showHelp;

$('spend').onclick = () => {
  const stats = Ledger.summarize(view.records, view.day);
  const items = stats.costs.map(c => `<div class="cost">
    <strong>${c.currency}</strong>
    <span>${money(c.monthly, c.currency, true)}<small> per month</small></span>
    <span>${money(c.annual, c.currency, true)}<small> per year</small></span>
  </div>`).join('');
  const unknown = stats.unknown === 1 ? 'One active plan has no price.' : stats.unknown + ' active plans have no price.';
  showPanel('Estimated spend', `${items || '<p>No recurring prices to total yet.</p>'}
    ${stats.unknown ? `<p class="missing">${unknown} Edit the plan to include it in the total.</p>` : ''}
    <p class="note">Ending plans still have access but no upcoming charge. Only renewing plans count toward spend.</p>
    <p class="note">Annual estimates use 52 weekly, 12 monthly, or 4 quarterly payments. Daymark keeps currencies separate.</p>
    ${view.demo ? '<p class="note">These amounts use sample data.</p>' : ''}
    <button class="button" id="cost-plans">View active plans ${icon('arrow-right')}</button>`);
  $('cost-plans').onclick = () => { $('panel').close(); resetList('active'); };
};

let importing = false;

function settings() {
  const hasData = !view.demo && view.records.length;
  showPanel('Settings and backups', `<label class="field">Appearance
    <select id="appearance"><option value="system">Match system</option><option value="light">Light</option><option value="dark">Dark</option></select>
    </label>
    <div class="data-section stack">
      <p><strong>${StorageBook.shared ? 'Shared on your Mac mini' : 'Local storage'}</strong></p>
      <p class="note">${StorageBook.shared ? 'Your devices use the same list. To bring over records from the original page, export a backup there and import it here.' : 'Daymark saves accounts in this browser. Export a backup before clearing site data, moving the page or switching browsers.'}</p>
      <p class="note">The backup contains account names, prices, suspensions and notes in plain text. Keep it private.</p>
      <div class="cluster">
        <button class="button" id="export" ${hasData ? '' : 'disabled'}>${icon('download')}Export backup</button>
        <button class="button" id="import">${icon('upload')}Import backup</button>
        <input type="file" id="backup-file" accept=".json,application/json" hidden>
      </div>
      <p id="file-result" class="note" role="status">${hasData ? '' : 'Add an account to enable export.'}</p>
      <button class="button primary" id="merge" hidden>Import accounts</button>
    </div>
    <button class="help-link" id="window-help">${icon('info')}How withdrawal estimates work</button>`);
  $('appearance').value = themeMode();
  $('appearance').onchange = event => setMode(event.target.value);
  $('window-help').onclick = () => { $('panel').close(); showHelp(); };
  $('export').onclick = async event => {
    const button = event.currentTarget;
    button.disabled = true;
    $('panel-error').textContent = '';
    try {
      const current = await StorageBook.read();
      if (!button.isConnected || !$('panel').open) { return; }
      if (!current?.length) { throw new Error('There are no saved accounts to export.'); }
      const link = document.createElement('a');
      const data = new Blob([StorageBook.encode(current)], {type:'application/json'});
      link.href = URL.createObjectURL(data);
      link.download = 'daymark-' + today() + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    } catch (error) {
      if (button.isConnected) { $('panel-error').textContent = error.message; }
    } finally {
      button.disabled = false;
    }
  };
  $('import').onclick = () => $('backup-file').click();
  $('backup-file').onchange = selectBackup;
}

async function selectBackup(event) {
  const input = event.target;
  const file = input.files[0];
  if (!file) { return; }
  input.value = '';
  $('import').disabled = true;
  $('merge').hidden = true;
  $('panel-error').textContent = '';
  $('file-result').textContent = 'Checking backup…';
  let timer;
  try {
    if (file.size > 6 * 1024 * 1024) { throw new Error('Choose a Daymark backup smaller than 6 MB.'); }
    const contents = await Promise.race([
      file.text(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Could not read the file. Try again.')), 10_000); })
    ]);
    if (!$('panel').open || !input.isConnected) { return; }
    const incoming = Ledger.parseBackup(contents);
    const current = (await StorageBook.read()) ?? [];
    if (!$('panel').open || !input.isConnected) { return; }
    const combined = Ledger.merge(current,incoming);
    const additions = combined.slice(current.length);
    const count = additions.length;
    const reports = additions.filter(r=>r.status === 'suspended').length;
    const emails = Ledger.accounts(combined,view.day).length - Ledger.accounts(current,view.day).length;
    $('file-result').textContent = emails + (emails === 1 ? ' new account. ' : ' new accounts. ') +
      count + (count === 1 ? ' new entry. ' : ' new entries. ') +
      (incoming.length - count) + ' already listed. Existing entries stay unchanged.';
    if (reports) { $('file-result').textContent += ` This will add ${reports} suspension ${reports === 1 ? 'warning' : 'warnings'}.`; }
    $('merge').hidden = count === 0;
    $('merge').onclick = async () => {
      if (importing) { return; }
      importing = true;
      $('merge').disabled = $('import').disabled = true;
      try {
        const records = await StorageBook.write(list => Ledger.merge(list, additions));
        $('panel').close();
        showRecords(records);
        resetList();
        notify('Backup imported');
      } catch (error) {
        $('panel-error').textContent = error.message;
      } finally {
        importing = false;
        $('merge').disabled = $('import').disabled = false;
      }
    };
  } catch (error) {
    if (!input.isConnected) { return; }
    $('file-result').textContent = '';
    $('panel-error').textContent = error instanceof SyntaxError ? 'Choose a valid Daymark JSON backup.' : error.message;
  } finally {
    clearTimeout(timer);
    if (input.isConnected) { $('import').disabled = false; }
  }
}

$('preferences').onclick = $('backup').onclick = settings;
$('import-start').onclick = () => {
  settings();
  $('backup-file').click();
};

function updateCalendar() {
  const panel = $('calendar-view');
  const first = view.month + '-01';
  const next = addMonths(first, 1);
  const title = new Date(first).toLocaleString('en-US', {month:'long', year:'numeric', timeZone:'UTC'});
  const entries = Ledger.events(view.records, view.month);
  if (view.selectedDay && !entries.some(e => e.date === view.selectedDay)) { view.selectedDay = ''; }
  const listed = view.selectedDay ? entries.filter(e => e.date === view.selectedDay) : entries;
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const dates = Array.from({length:distance(first, next)}, (_, n) => {
    const day = shift(first, n);
    const kinds = new Set(entries.filter(e => e.date === day).map(e => e.kind));
    const dots = [...kinds].map(kind => `<i class="${kindClass(kind)}"></i>`).join('');
    const classes = `class="date${day === view.day ? ' today' : ''}"`;
    const label = dateText(day) + ', ' + [...kinds].join(', ');
    return kinds.size ? `<button ${classes} aria-label="${label}" title="${label}" data-date="${day}"
      aria-pressed="${view.selectedDay === day}">${n+1}<span>${dots}</span></button>` :
      `<span ${classes}>${n+1}</span>`;
  }).join('');
  const agenda = listed.map(({record, date, kind, past, plan}) => `
    <button class="event" data-event="${record.id}" value="${kind}-${date}" ${past ? 'data-past' : ''}>
      <time datetime="${date}">${dateText(date, true)}</time>
      <span class="identity">${identity(past ? {...record,plan} : record)}</span>
      <span class="kind ${kindClass(kind)}">${kind}</span>
      ${icon('chevron-right')}
    </button>`).join('');
  const focused = panel.contains(document.activeElement) ? document.activeElement : null;
  panel.innerHTML = `<div class="title-row month-heading">
      <h2 aria-live="polite">${title}</h2>
      <div class="pair">
        <button class="icon" id="prev" title="Previous month" aria-label="Previous month" ${view.month <= '1900-01' ? 'disabled' : ''}>${icon('chevron-left')}</button>
        <button class="button" id="today">Today</button>
        <button class="icon" id="next" title="Next month" aria-label="Next month" ${view.month >= '2200-12' ? 'disabled' : ''}>${icon('chevron-right')}</button>
      </div>
    </div>
    <div class="calendar-body">
      <div class="month-grid">
        ${['M','T','W','T','F','S','S'].map(c => `<b aria-hidden="true">${c}</b>`).join('')}
        ${offset ? `<span style="grid-column:span ${offset}"></span>` : ''}${dates}
      </div>
      <div class="agenda">
        ${view.selectedDay ? `<button id="whole-month" class="link">${icon('x')}Show the whole month</button>` : ''}
        ${agenda || '<div class="empty"><strong>No dates this month</strong><p>Choose another month or add a subscription.</p></div>'}
      </div>
    </div>`;
  $('result-count').textContent = listed.length + (listed.length === 1 ? ' event' : ' events') + ' · Renewals and withdrawals are estimates.';
  if (focused) {
    const {event, date} = focused.dataset;
    let target = focused.id && $(focused.id);
    if (date) { target = panel.querySelector(`[data-date="${date}"]`); }
    if (event) {
      const matches = Array.from(panel.querySelectorAll(`[data-event="${event}"]`));
      target = matches.find(button => button.value === focused.value) || matches[0];
    }
    (target || $('today')).focus();
  }
}

function kindClass(kind) {
  return ({Withdrawal:'deadline', Renewal:'renewal', Subscribed:'started', 'Access ends':'stopped',
    Ended:'stopped', 'Withdrawal claimed':'withdrawn'})[kind];
}

$('calendar-view').onclick = event => {
  const node = event.target.closest('button');
  if (!node) { return; }
  if (node.dataset.event) {
    const record = view.records.find(record => record.id === node.dataset.event);
    if (node.hasAttribute('data-past')) { showHistory(record); }
    else { edit(record); }
    return;
  }
  if (node.dataset.date) { view.selectedDay = node.dataset.date === view.selectedDay ? '' : node.dataset.date; }
  else {
    view.selectedDay = '';
    if (node.id === 'prev' || node.id === 'next') {
      view.month = addMonths(view.month + '-01', node.id === 'prev' ? -1 : 1).slice(0,7);
    } else if (node.id === 'today') { view.month = view.day.slice(0,7); }
  }
  updateCalendar();
  if (node.id === 'whole-month') { $('today').focus(); }
  document.querySelector('.agenda').animate(motionOff.matches ? [{opacity:.5},{opacity:1}] :
    [{opacity:.5,transform:'translateY(5px)'}, {opacity:1,transform:'none'}], {duration:220});
};

document.querySelector('.summary').append(...scenes.values());
themeButton();
if (StorageBook.shared) { StorageBook.watch(showRecords,showConnection); }
else { load(); }
$('rows').classList.add('arriving');
$('rows').addEventListener('animationend', e => {
  if (e.target === $('rows').lastElementChild || e.target === $('rows').children[6]) { $('rows').classList.remove('arriving'); }
});
