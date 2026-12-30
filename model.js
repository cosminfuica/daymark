'use strict';

const Ledger = (catalog => {
  const day = 86_400_000;
  const cycles = {
    monthly: { label: 'Monthly', unit: 'mo', perYear: 12 },
    yearly: { label: 'Yearly', unit: 'yr', perYear: 1 },
    quarterly: { label: 'Quarterly', unit: 'qtr', perYear: 4 },
    weekly: { label: 'Weekly', unit: 'wk', perYear: 52 }
  };
  const currencies = ['USD', 'EUR', 'RON', 'GBP', 'CAD', 'AUD', 'CHF', 'PLN', 'INR', 'BRL', 'SEK', 'CNY'];

  function today(now = new Date()) {
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  }

  function iso(time) {
    return new Date(time).toISOString().slice(0, 10);
  }

  function shift(date, days) {
    return iso(Date.parse(date) + days * day);
  }

  function distance(start, end) {
    return (Date.parse(end) - Date.parse(start)) / day;
  }

  function addMonths(date, count) {
    const [year, month, d] = date.split('-').map(Number);
    const last = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
    return iso(Date.UTC(year, month - 1 + count, Math.min(d, last)));
  }

  function months(date) { return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)); }
  function nextRenewal(record, from) {
    if (record.status !== 'active') { return null; }
    const anchor = record.renewal || record.start;
    const first = record.renewal ? 0 : 1;
    if (record.cycle === 'weekly') {
      return shift(anchor, 7 * Math.max(first, Math.ceil(distance(anchor, from) / 7)));
    }
    const interval = 12 / cycles[record.cycle].perYear;
    const offset = Math.max(first, Math.floor((months(from) - months(anchor)) / interval)) * interval;
    const date = addMonths(anchor, offset);
    return date < from ? addMonths(anchor, offset + interval) : date;
  }

  function withdrawalEnd(period) {
    if (!period.withdrawal || period.withdrawal === 'off') { return null; }
    return period.withdrawal === '14d' ? shift(period.start, 12) : period.withdrawal;
  }

  function describe(record, on) {
    let state = 'Active';
    if (record.status === 'suspended') { state = 'Suspended'; }
    else if (record.status === 'inactive') { state = 'Inactive'; }
    else if (record.status === 'canceled' && (!record.until || record.until < on)) { state = 'Canceled'; }
    else if (record.start > on) { state = 'Scheduled'; }
    else if (record.status === 'canceled') { state = 'Ending'; }
    const deadline = withdrawalEnd(record);
    const remaining = deadline ? distance(on, deadline) : null;
    const open = !record.claimed && deadline !== null && remaining >= 0 && record.start <= on;
    const earlier = [];
    const pending = open ? [deadline] : [];
    record.previous?.forEach((period,index) => {
      const end = withdrawalEnd(period);
      if (!end || end < on || period.start > on) { return; }
      earlier.push({index,start:period.start,deadline:end,claimed:period.claimed});
      if (!period.claimed) { pending.push(end); }
    });
    return {
      state, deadline, remaining, access: state === 'Active' || state === 'Ending',
      open, earlier, pending:pending.sort((a,b) => a.localeCompare(b)), next: nextRenewal(record, on)
    };
  }

  function summarize(records, on) {
    const totals = new Map();
    let active = 0, open = 0, unknown = 0;
    for (const record of records) {
      const current = describe(record, on);
      open += current.pending.length;
      if (current.access) { active++; }
      if (current.state !== 'Active') { continue; }
      if (record.price === null) { unknown++; }
      else {
        const { currency, price, cycle } = record;
        totals.set(currency, (totals.get(currency) || 0) + price * cycles[cycle].perYear);
      }
    }
    const costs = Array.from(totals, ([currency, annual]) => ({currency, annual, monthly: Math.round(annual / 12)}));
    return { active, open, costs, unknown };
  }

  function accountKey(email) {
    return email.trim().toLowerCase();
  }

  function sameLogin(a,b) {
    return accountKey(a.account) === accountKey(b.account) && catalog.serviceKey(a.service) === catalog.serviceKey(b.service);
  }

  function suspension(records, login) {
    return records.find(r => r.status === 'suspended' && sameLogin(r,login));
  }

  function clearSuspension(records, snapshot, report) {
    // Both names could have a report before their plans were combined.
    let remaining = change(records,report,null);
    for (const other of snapshot) {
      if (other.status === 'suspended' && other.id !== report.id && sameLogin(other,report)) {
        remaining = change(remaining,other,null);
      }
    }
    if (suspension(remaining,report)) { throw new Error('The suspension changed. Reopen it to review the latest report.'); }
    return remaining;
  }

  function startsAccess(original, updated, on) {
    if (!currentOrScheduled(updated,on)) { return false; }
    if (!original || !sameLogin(original,updated) || !currentOrScheduled(original,on)) { return true; }
    if (updated.status === 'active' && original.status !== 'active') { return true; }
    return updated.start !== original.start && (updated.start >= on || original.start > on);
  }

  function accounts(records, on) {
    const groups = new Map();
    for (const record of records) {
      const key = accountKey(record.account);
      if (!groups.has(key)) { groups.set(key, {key, email:record.account.trim(), records:[], suspensions:[]}); }
      const group = groups.get(key);
      if (record.status === 'suspended') { group.suspensions.push(record); }
      else { group.records.push(record); }
    }
    return Array.from(groups.values(), group => {
      const services = new Set(), active = new Set(), dates = [];
      for (const r of group.records) {
        if (!r.service) { continue; }
        const name = catalog.serviceKey(r.service);
        services.add(name);
        if (describe(r, on).access) { active.add(name); }
        for (const period of [...(r.previous || []), r]) {
          if (period.start && period.start <= on) { dates.push(period.start); }
        }
      }
      dates.sort((a,b) => a.localeCompare(b));
      return {...group, active:active.size, total:services.size, stats:summarize(group.records, on),
        first:dates[0] || null, latest:dates.at(-1) || null};
    });
  }

  function endedOn(period, on) {
    if (period.ended && period.ended <= on) { return period.ended; }
    return period.until && period.until < on ? period.until : null;
  }

  function lastEnd(record, on, from, to) {
    let latest = null;
    for (const period of [...(record.previous || []), record]) {
      const end = endedOn(period,on);
      if (!end || (from && end < from) || (to && end > to)) { continue; }
      if (!latest || end > latest) { latest = end; }
    }
    return latest;
  }

  function currentOrScheduled(record, on) {
    return record.status === 'active' || record.start > on || record.until >= on || record.ended > on;
  }

  function recommend(records, service, on, idleOnly = false) {
    const wanted = catalog.serviceKey(service);
    const choices = [];
    accounts(records,on).forEach(({key,email,records,active,suspensions},index) => {
      if ((idleOnly && active) || suspensions.some(r=>catalog.serviceKey(r.service) === wanted)) { return; }
      let latest = null, lastStart = '', unknown = '';
      for (const record of records) {
        if (record.status === 'inactive' || catalog.serviceKey(record.service) !== wanted) { continue; }
        if (currentOrScheduled(record,on)) { return; }
        const end = endedOn(record,on);
        if (!end) {
          if (record.start > unknown) { unknown = record.start; }
          continue;
        }
        if (record.start > lastStart) { lastStart = record.start; }
        if (!latest || end > latest.end) { latest = {key,email,index,record,end,active}; }
      }
      if (latest && (!unknown || unknown < lastStart)) { choices.push(latest); }
    });
    return choices.sort((a,b) => a.end.localeCompare(b.end) || a.key.localeCompare(b.key));
  }

  function timeline(records) {
    const result = [];
    for (const record of records) {
      for (const p of [...(record.previous || []), record]) {
        const add = (date, kind) => {
          if (date) { result.push({record,date,kind,plan:p.plan,via:p.via,past:p !== record,
            deadline:kind === 'Subscribed' && !p.claimed ? withdrawalEnd(p) : null}); }
        };
        add(p.start, 'Subscribed');
        add(p.claimed, 'Withdrawal claimed');
        add(p.ended, 'Ended');
        add(p.until, 'Access ends');
      }
    }
    return result.sort((a, b) => a.date.localeCompare(b.date));
  }

  function events(records, month) {
    const first = month + '-01';
    const result = timeline(records).filter(e => e.date.startsWith(month));
    for (const record of records) {
      const next = nextRenewal(record, first);
      for (const period of [...(record.previous || []), record]) {
        const deadline = withdrawalEnd(period);
        if (!period.claimed && deadline?.startsWith(month)) {
          result.push({record, date:deadline, kind:'Withdrawal', past:period !== record, plan:period.plan});
        }
      }
      for (let date = next; date?.startsWith(month); date = nextRenewal(record, shift(date, 1))) {
        result.push({record, date, kind:'Renewal'});
      }
    }
    return result.sort((a, b) => a.date.localeCompare(b.date));
  }

  function actions(record, on) {
    if (!record.service || record.status === 'suspended') { return []; }
    const {state, deadline, earlier} = describe(record, on);
    const choices = state === 'Active' ? ['stop','end'] : state === 'Ending' ? ['resume','end'] : ['start'];
    if (deadline && record.start <= on) { choices.push(record.claimed ? 'unclaim' : 'claim'); }
    for (const period of earlier) { choices.push((period.claimed ? 'unclaim-' : 'claim-') + period.index); }
    return choices;
  }

  function apply(record, action, on) {
    if (!validDate(on) || !actions(record, on).includes(action)) { throw new Error('This action is no longer available.'); }
    const updated = {...record};
    const [name, index] = action.split('-');
    switch (name) {
      case 'start': {
        if ((record.start && record.start <= on) || endedOn(record,on)) {
          const period = {start:record.start, plan:record.plan, ended:record.ended || null,
            until:record.until, claimed:record.claimed || null, withdrawal:record.withdrawal};
          if (record.via) { period.via = record.via; }
          updated.previous = [...(record.previous || []), period];
        }
        if (record.status === 'inactive' && catalog.plan(record.service,record.plan)?.free) { updated.plan = ''; }
        updated.status = 'active';
        updated.start = on;
        updated.withdrawal = record.start && record.withdrawal === 'off' ? 'off' : '14d';
        updated.renewal = updated.until = null;
        delete updated.pausedRenewal;
        delete updated.ended;
        delete updated.claimed;
        break;
      }
      case 'stop': {
        const last = shift(nextRenewal(record, on), -1);
        updated.status = 'canceled';
        updated.until = last < on ? on : last;
        if (record.renewal) { updated.pausedRenewal = record.renewal; }
        updated.renewal = null;
        break;
      }
      case 'resume': {
        updated.status = 'active';
        updated.until = null;
        const due = shift(record.until, 1);
        updated.renewal = record.pausedRenewal || (record.start ? null : due);
        delete updated.pausedRenewal;
        const scheduled = nextRenewal(updated, on);
        if (scheduled !== due && !(scheduled === on && record.until === on)) { updated.renewal = due; }
        break;
      }
      case 'end':
        updated.status = 'canceled';
        updated.until = updated.renewal = null;
        delete updated.pausedRenewal;
        updated.ended = on;
        break;
      case 'claim':
      case 'unclaim': {
        let period = updated;
        if (index !== undefined) {
          updated.previous = [...record.previous];
          period = updated.previous[index] = {...record.previous[index]};
        }
        if (name === 'claim') { period.claimed = on; }
        else { delete period.claimed; }
        break;
      }
    }
    return updated;
  }

  function priceCents(value) {
    if (value === '') { return null; }
    if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) { throw new Error('Enter a nonnegative amount with up to two decimals.'); }
    const [whole, fraction = ''] = value.split(/[.,]/);
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }

  function validDate(value) {
    return typeof value === 'string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) && iso(value) === value;
  }

  function channel(value) { return value === undefined || typeof value === 'string' && Object.hasOwn(catalog.channels,value); }
  function text(value, limit, required = false) {
    return typeof value === 'string' && value.length <= limit && (!required || value.trim().length > 0);
  }

  function validPeriodStart(period, billingDate = null) {
    if (period.start !== null) { return validDate(period.start); }
    return period.withdrawal === 'off' && !period.claimed &&
      Boolean(period.ended || period.until || billingDate);
  }
  function checkRecord(r) {
    if (!r || typeof r.id !== 'string' || !/^[\w-]{1,64}$/.test(r.id) || !text(r.account,180,true)) {
      throw new Error('Check the entry ID and account.');
    }
    if (r.status === 'suspended') {
      if (!text(r.service,80,true) || !validDate(r.reported) ||
          Object.keys(r).some(key => !['id','account','service','status','reported'].includes(key))) {
        throw new Error('Check the suspended service and report date.');
      }
      return;
    }
    if (!(r.service === '' && r.status === 'inactive' && !r.plan || text(r.service, 80, true)) ||
        !text(r.plan, 80) || !text(r.notes, 1000) || !channel(r.via) ||
        !['active', 'canceled', 'inactive'].includes(r.status) ||
        !Object.hasOwn(cycles, r.cycle) || typeof r.cycle !== 'string' ||
        !currencies.includes(r.currency) ||
        !(r.price === null || (Number.isSafeInteger(r.price) && r.price >= 0 && r.price < 1e9))) {
      throw new Error('Check the service, account, plan and billing details.');
    }
    if (r.previous !== undefined) {
      if (!Array.isArray(r.previous) || !r.start) { throw new Error('Invalid subscription history.'); }
      let next = r.start;
      for (let i = r.previous.length - 1; i >= 0; i--) {
        const period = r.previous[i];
        if (!period || !validPeriodStart(period) || period.start > next || !text(period.plan,80) || !channel(period.via) ||
            (period.ended && period.until) || [period.ended, period.until].some(
              d => d !== null && d !== undefined && (!validDate(d) || d < period.start || d > next))) {
          throw new Error('Check the dates of earlier subscriptions.');
        }
        if (period.withdrawal !== undefined) { checkWindow(period); }
        // Historical claims can fall after the new early reminder.
        const claimLimit = period.withdrawal === '14d' ? shift(period.start,14) : withdrawalEnd(period);
        if (period.claimed !== null && period.claimed !== undefined && (!validDate(period.claimed) || period.claimed < period.start ||
            (period.claimed > next && period.claimed > (claimLimit || next)))) {
          throw new Error('Check the earlier withdrawal claim date.');
        }
        next = period.start || period.ended || period.until;
      }
    }
    if (r.claimed !== null && r.claimed !== undefined && (!validDate(r.claimed) || r.claimed < r.start || r.withdrawal === 'off')) {
      throw new Error('The claim needs a withdrawal window and a date on or after signup.');
    }
    if (r.ended !== null && r.ended !== undefined && (r.status !== 'canceled' || r.until !== null || !validDate(r.ended) || r.ended < r.start)) {
      throw new Error('The end date must be on or after signup.');
    }
    if (r.pausedRenewal !== null && r.pausedRenewal !== undefined && (!r.until || !validDate(r.pausedRenewal) || r.pausedRenewal <= r.start)) {
      throw new Error('Check the billing date saved before renewal stopped.');
    }
    if (r.status === 'inactive') {
      if (r.start !== null || r.price !== null || r.renewal !== null || r.until !== null || r.withdrawal !== 'off') {
        throw new Error('An inactive account has no billing or withdrawal dates.');
      }
      return;
    }
    if (!validPeriodStart(r,r.renewal)) { throw new Error('Enter a valid subscription date or an end date.'); }
    if (r.renewal !== null && (r.status !== 'active' || !validDate(r.renewal) || r.renewal <= r.start)) {
      throw new Error('The renewal must be after the subscription date.');
    }
    if (r.until !== null && (r.status !== 'canceled' || !validDate(r.until) || r.until < r.start)) {
      throw new Error('Access cannot end before the subscription starts.');
    }
    checkWindow(r);
  }

  function checkWindow(r) {
    if (r.claimed && r.withdrawal === 'off') { throw new Error('A claim needs a withdrawal window.'); }
    if (!['14d', 'off'].includes(r.withdrawal) && (!validDate(r.withdrawal) || r.withdrawal < r.start)) {
      throw new Error('The withdrawal date must be on or after the subscription date.');
    }
  }

  function entryKey(record, period = record, service = catalog.serviceKey(record.service)) {
    const fields = [service, accountKey(record.account), period.plan.trim().toLowerCase()];
    if (period.ended) { return JSON.stringify(['ended', ...fields, period.start, period.ended]); }
    if (record.status === 'canceled' && !record.start) { return JSON.stringify(['until', ...fields, record.until]); }
    return JSON.stringify([record.status, ...fields, record.status === 'canceled' ? record.start : null]);
  }

  function savedKey(record) {
    // Older books could save both names of a shared service independently.
    if (record.status === 'suspended') { return JSON.stringify(['suspended',accountKey(record.account),catalog.legacyKey(record.service)]); }
    // Two separately saved plans can start and end on the same day.
    return record.ended ? record.id : entryKey(record,record,record.service.trim().toLowerCase());
  }

  function parseBackup(text) {
    const backup = JSON.parse(text);
    if (backup?.version !== 1 || !Array.isArray(backup.records)) { throw new Error('Choose a Daymark backup.'); }
    const ids = new Set(), keys = new Set();
    for (const r of backup.records) {
      checkRecord(r);
      if (ids.has(r.id) || keys.has(savedKey(r))) { throw new Error('There are duplicate subscriptions in this backup.'); }
      ids.add(r.id);
      keys.add(savedKey(r));
    }
    return backup.records;
  }

  function merge(records, incoming) {
    const ids = new Set(records.map(r => r.id)), keys = new Set(records.map(savedKey));
    return records.concat(incoming.filter(r => !ids.has(r.id) && !keys.has(savedKey(r)) &&
      !(r.status === 'suspended' && suspension(records,r))));
  }

  function change(records, original, updated, on = today(), undoReportId) {
    if (original && JSON.stringify(records.find(r => r.id === original.id)) !== JSON.stringify(original)) {
      throw new Error('This entry changed in another tab or on another device. Reopen it to see the latest version.');
    }
    if (!updated) { return records.filter(r => r.id !== original.id); }
    checkRecord(updated);
    const report = suspension(records,updated);
    if (report) {
      if (updated.status === 'suspended') { throw new Error('This email is already marked suspended for this service.'); }
      if (startsAccess(original,updated,on) && (!original || report.id !== undoReportId)) {
        throw new Error('This email is suspended for this service. Choose another email or clear the suspension once access returns.');
      }
    }
    if (!updated.service && records.some(r => r.id !== original?.id && accountKey(r.account) === accountKey(updated.account))) {
      throw new Error('That email is already listed. Add a service to it from the overview.');
    }
    if (!original && updated.ended) {
      const period = entryKey(updated);
      if (records.some(r => [r, ...(r.previous || [])].some(p => p.ended && entryKey(r,p) === period))) {
        throw new Error('This plan is already listed for that account and date range. Check subscription history or change the dates.');
      }
    }
    const key = savedKey(updated);
    // A restart archives the old period even when both signups fall on the same day.
    const newPeriod = updated.status === 'active' && original?.status !== 'active' &&
      (original?.start !== updated.start || (updated.previous?.length || 0) > (original?.previous?.length || 0));
    const newPlan = !original || !sameLogin(original,updated) ||
      original.plan.trim().toLowerCase() !== updated.plan.trim().toLowerCase() || newPeriod;
    const planKey = newPlan && !updated.ended && updated.status !== 'suspended' ? entryKey(updated) : null;
    if (records.some(r => r.id !== original?.id && (r.id === updated.id || savedKey(r) === key ||
        (planKey && r.status !== 'suspended' && entryKey(r) === planKey)))) {
      throw new Error('This plan is already listed for that account. Change the login or edit the existing entry.');
    }
    if (original) { return records.map(r => r.id === original.id ? updated : r); }
    return updated.status === 'suspended' ? [...records,updated] : [updated, ...records];
  }

  function samples(on) {
    return [
      ['Codex', 'alex@work.example', 'Plus', 11, 2000],
      ['Claude Code', 'alex@personal.example', 'Max', 8, 10_000],
      ['Antigravity', 'studio@example.com', 'Pro', 3, 1999],
      ['Cursor', 'alex@work.example', 'Pro', 24, 2000],
      ['Claude Code', 'lab@example.com', 'Pro', 68, 2000],
      ['Codex', 'personal@example.com', 'Plus', 46, 2000, 'canceled'],
      ['GitHub Copilot', 'studio@example.com', 'Pro', 89, 10_000, 'active', 'yearly']
    ].map(([service, account, plan, days, price, status = 'active', cycle = 'monthly'], i) => ({
      id: 'sample-' + i, service, account, plan, status, cycle, price, currency: 'USD',
      start: shift(on, -Number(days)), withdrawal: '14d', renewal: null, until: null, notes: '',
      ...(status === 'canceled' ? {ended:shift(on,-16)} : null)
    }));
  }

  return { cycles, currencies, today, shift, distance, addMonths, nextRenewal, withdrawalEnd, describe, summarize,
    accountKey, accounts, suspension, clearSuspension, startsAccess, lastEnd, currentOrScheduled, recommend, actions, apply, timeline, events,
    priceCents, parseBackup, merge, change, samples };
})(typeof module === 'undefined' ? Catalog : require('./catalog.js'));

if (typeof module !== 'undefined') { module.exports = Ledger; }
