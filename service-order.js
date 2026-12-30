'use strict';

// Only the visible slots of this email move. Other emails and filtered rows stay put.
window.serviceOrder = function (source,record) {
  const row = source.closest('[data-id]');
  const rows = [...row.parentElement.children];
  if (rows.length < 2 || !['added','email','first','latest','count'].includes(view.order)) { return null; }
  const from = rows.indexOf(row);
  const ids = rows.map(r=>r.dataset.id);
  const key = Ledger.accountKey(record.account);
  let highlighted;

  function clear() {
    highlighted?.classList.remove('move-target');
    highlighted = null;
  }

  function target(event) {
    clear();
    const element = document.elementFromPoint(event.clientX,event.clientY);
    const hit = element?.closest('[data-id]');
    const index = rows.indexOf(hit);
    if (index < 0 || index === from) { return null; }
    const rect = hit.getBoundingClientRect();
    const across = row.matches('button') && Math.abs(row.getBoundingClientRect().top-rect.top) < rect.height/2;
    const offset = across ? event.clientX-rect.left-rect.width/2 : event.clientY-rect.top-rect.height/2;
    const after = element.closest('[data-grab].grip') || Math.abs(offset) < 3 ? index > from : offset > 0;
    const to = index + Number(after) - Number(from < index);
    if (to === from) { return null; }
    highlighted = hit;
    hit.classList.add('move-target');
    const name = hit.querySelector('strong') || hit.querySelector('.logo + span');
    return {to,position:after ? 'After' : 'Before',name:name.textContent};
  }

  function move(to) {
    const next = [...ids];
    next.splice(from,1);
    next.splice(to,0,ids[from]);
    return (records,undo)=>{
      const byId = new Map(records.map(r=>[r.id,r]));
      const expected = undo ? next : ids;
      const desired = undo ? ids : next;
      const visible = new Set(ids);
      let slot = 0;
      const result = records.map(record=>{
        if (!visible.has(record.id)) { return record; }
        if (Ledger.accountKey(record.account) !== key || expected[slot] !== record.id) {
          throw new Error('The service order changed. Check the list and try again.');
        }
        return byId.get(desired[slot++]);
      });
      if (slot !== ids.length) { throw new Error('A service was removed. Check the list and try again.'); }
      return result;
    };
  }

  const controls = `<div class="cluster move-controls">
    ${from ? `<button class="button" data-move="${from-1}">Move up</button>` : ''}
    ${from < rows.length-1 ? `<button class="button" data-move="${from+1}">Move down</button>` : ''}
  </div>`;
  return {target,clear,move,controls};
};
