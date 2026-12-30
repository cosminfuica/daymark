'use strict';

function setupQuickActions() {
  const dock = $('action-dock');
  const label = $('drag-label');
  const receipt = $('receipt');
  const commands = {
    start: ['circle-play', 'Start today', 'New period', 'Started today'],
    stop: ['calendar-off', 'Stop renewal', '', 'Renewal stopped'],
    resume: ['repeat', 'Resume renewal', 'Keep start date', 'Renewal resumed'],
    end: ['circle-stop', 'End now', 'End access today', 'Ended today'],
    claim: ['shield-check', 'Withdrawal claimed', 'Record only', 'Claim recorded'],
    unclaim: ['rotate-ccw', 'Clear claim', 'Restore reminder', 'Claim cleared']
  };
  let selected, press, lastChange;
  let busy = false;
  let suppressClick = false;

  function buttons(record, report) {
    const options = Ledger.actions(record,view.day).filter(action=>!report || !['start','resume'].includes(action));
    const overlap = options.some(action => action.includes('-'));
    return options.map(action => {
      const [kind,index] = action.split('-');
      const [glyph, name, description] = commands[kind];
      let hint = description;
      if (kind === 'stop') { hint = 'Until ' + dateText(Ledger.apply(record,'stop',view.day).until,true); }
      if (overlap && (kind === 'claim' || kind === 'unclaim')) {
        hint = index === undefined ? 'Current · ' + dateText(record.start,true) :
          'Earlier · ' + dateText(record.previous[index].start,true);
      }
      return `<button data-quick="${action}">${icon(glyph)}<span>${name}</span><small>${hint}</small></button>`;
    }).join('');
  }

  function dismiss() {
    receipt.hidden = true;
    lastChange = null;
  }

  function close(restore = false) {
    const source = selected?.source;
    source?.setAttribute('aria-expanded','false');
    selected = null;
    press = null;
    dock.hidden = label.hidden = true;
    $('rows').classList.remove('dragging');
    if (restore && source?.isConnected) { source.focus({preventScroll:true}); }
  }

  async function save(before, demo, action) {
    if (busy) { return; }
    busy = true;
    close(true);
    if (action) { dismiss(); }
    $('notice').hidden = true;
    try {
      if (view.demo !== demo) { throw new Error('The list changed. Select the service again.'); }
      const after = action ? Ledger.apply(before,action,view.day) : lastChange.before;
      const undoReportId = action ? undefined : lastChange.reportId;
      const reportId = Ledger.suspension(view.records,before)?.id;
      if (demo) {
        view.records = Ledger.change(view.records,before,after,view.day);
        render(true);
      } else {
        const records = await StorageBook.write(current => Ledger.change(current,before,after,view.day,undoReportId));
        showRecords(records,true);
      }
      if (!action) {
        dismiss();
        notify('Change undone');
        const row = $('rows').querySelector(`[data-id="${after.id}"]`);
        const control = row?.matches('[data-grab]') ? row : row?.querySelector('[data-grab]');
        if (control?.getClientRects().length) {
          control.focus({preventScroll:true});
          control.scrollIntoView({block:'nearest'});
        }
        return;
      }
      lastChange = {before, after, demo, reportId};
      const account = view.private ? '' : `<small>${escapeHTML(before.account)}</small>`;
      const [kind,index] = action.split('-');
      const period = index === undefined ? '' : ' for ' + dateText(before.previous[index].start,true);
      $('receipt-text').innerHTML = `<span>${commands[kind][3]}${period} · ${escapeHTML(before.service)}${demo ? ' (sample)' : ''}</span>${account}`;
      $('undo').hidden = false;
    } catch (error) {
      $('receipt-text').textContent = error.message;
      $('undo').hidden = !lastChange;
    } finally {
      busy = false;
    }
    receipt.hidden = false;
    const updated = $('rows').querySelector(`[data-id="${before.id}"]`);
    if (updated && lastChange && updated.getBoundingClientRect().height <= innerHeight - 116) {
      updated.scrollIntoView({block:'nearest'});
    } else if (document.activeElement.matches(':focus-visible')) {
      document.activeElement.scrollIntoView({block:'nearest'});
    }
  }

  function run(record, action, demo) {
    save(record, demo, action).catch(reportError);
  }

  function undo() {
    if (!lastChange) { return; }
    save(lastChange.after,lastChange.demo).catch(reportError);
  }
  $('undo').onclick = undo;
  $('dismiss').onclick = dismiss;

  function show(record, source, dragging) {
    $('notice').hidden = true;
    selected = {record, source, demo:view.demo, scroll:window.scrollY};
    source.setAttribute('aria-expanded','true');
    const report = Ledger.suspension(view.records,record);
    const actions = buttons(record,report);
    dock.innerHTML = `<div class="title-row">
        <div class="identity">${identity(record)}</div>
        <button id="close-quick" class="icon" aria-label="Close quick actions" title="Close quick actions">${icon('x')}</button>
      </div>
      ${suspensionNotice(report)}
      <div class="quick-buttons">${actions}</div>
      ${actions ? `<p class="note">${dragging ? 'Drop on an action. Release elsewhere to cancel.' :
        'Choose an action to update Daymark only.'}</p>` : ''}`;
    dock.classList.toggle('dropping',dragging);
    dock.hidden = false;
    const rect = source.getBoundingClientRect();
    const top = rect.bottom + 10;
    const height = dock.offsetHeight;
    const rightEdge = document.documentElement.clientWidth - dock.offsetWidth - 8;
    let y = top + height <= innerHeight - 10 ? top : rect.top - height - 10;
    let x = Math.min(rect.left, rightEdge);
    if (y < 8 && rect.right + 10 <= rightEdge) {
      x = rect.right + 10;
      y = Math.min(rect.top - height/2,innerHeight-height-8);
    }
    dock.style.top = Math.max(8, y) + 'px';
    dock.style.left = Math.max(8, x) + 'px';
    if (!dragging) { (dock.querySelector('[data-quick]') || $('close-quick')).focus({preventScroll:true}); }
  }

  function open(record, source) {
    if (busy) { return; }
    if (selected?.source === source) { return close(true); }
    close();
    show(record, source, false);
  }

  dock.onclick = event => {
    const button = event.target.closest('button');
    if (!button || !selected) { return; }
    if (button.dataset.quick) { run(selected.record, button.dataset.quick, selected.demo); }
    else { close(true); }
  };

  function targetAt(event) {
    if (selected.origin && Math.hypot(event.clientX-selected.origin.x,event.clientY-selected.origin.y) < 24) { return null; }
    const hit = document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-quick]');
    return hit && dock.contains(hit) ? hit : null;
  }

  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || busy) { return; }
    suppressClick = false;
    const source = event.target.closest('[data-grab], .service[data-edit]');
    if (selected && !dock.contains(event.target) && source !== selected.source) { close(); }
    if (!source || !$('rows').contains(source)) { return; }
    const id = source.closest('[data-id]').dataset.id;
    const record = view.records.find(r => r.id === id);
    if (!record) { return; }
    press = {source, record, pointer:event.pointerId, x:event.clientX, y:event.clientY, dragging:false};
    source.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', event => {
    if (!press || event.pointerId !== press.pointer) { return; }
    if (!press.dragging) {
      if (Math.hypot(event.clientX-press.x, event.clientY-press.y) < 6) { return; }
      press.dragging = true;
      show(press.record,press.source,true);
      selected.origin = press;
      label.textContent = press.record.service;
      label.hidden = false;
      $('rows').classList.add('dragging');
    }
    const hit = targetAt(event);
    for (const button of dock.querySelectorAll('[data-quick]')) { button.classList.toggle('over',button === hit); }
    const x = Math.max(4, Math.min(event.clientX - label.offsetWidth/2,document.documentElement.clientWidth-label.offsetWidth-4));
    label.style.transform = `translate(${x}px, ${Math.max(4,event.clientY - label.offsetHeight - 16)}px)`;
  });

  document.addEventListener('pointerup', event => {
    if (!press || event.pointerId !== press.pointer) { return; }
    const dragging = press.dragging;
    press = null;
    if (!dragging || !selected) { return; }
    suppressClick = true;
    const hit = targetAt(event);
    if (hit) { run(selected.record,hit.dataset.quick,selected.demo); }
    else { close(true); }
  });
  document.addEventListener('click', event => {
    if (!suppressClick || !event.detail) { return; }
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  },true);
  document.addEventListener('pointercancel', () => close());
  document.addEventListener('lostpointercapture', event => { if (press?.pointer === event.pointerId) { close(); } });
  document.addEventListener('focusin', event => {
    if (selected && !press && !dock.contains(event.target) && event.target !== selected.source) { close(); }
  });
  window.addEventListener('blur', () => close());
  window.addEventListener('resize', () => close());
  document.addEventListener('scroll', () => {
    if (!press && selected && selected.scroll !== window.scrollY) { close(); }
  }, {passive:true});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (selected || press)) {
      suppressClick = Boolean(press);
      close(true);
      event.preventDefault();
      return;
    }
    if (!lastChange || document.querySelector('dialog[open]') || event.target.matches('input,textarea,select')) { return; }
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
    } else if (event.key === 'Escape') { dismiss(); }
  });
  return {buttons, open, close, dismiss, run, get busy() { return busy; }};
}
