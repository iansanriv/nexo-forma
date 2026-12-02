'use strict';
(() => {
  const el = id => document.getElementById(id);
  let page = 1, loaded = false, busy = false;
  function query(format = '1') {
    return new URLSearchParams({ waitlist: format, page: String(page), q: el('waitlist-search').value.trim(), interest: el('waitlist-interest').value });
  }
  async function load() {
    if (busy) return;
    busy = true;
    el('waitlist-status').textContent = 'Loading signups…';
    el('waitlist-filters').querySelector('button').disabled = true;
    el('waitlist-prev').disabled = el('waitlist-next').disabled = true;
    try {
      const response = await fetch('/admin?' + query(), { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load the waitlist.');
      loaded = true;
      const names = new Map(data.interests.map(item => [item.id, item.name]));
      if (el('waitlist-interest').options.length === 1) {
        for (const item of data.interests) el('waitlist-interest').add(new Option(item.name, item.id));
      }
      el('waitlist-total').textContent = data.total;
      el('waitlist-recent').textContent = data.recent;
      el('waitlist-interest-counts').replaceChildren();
      for (const item of data.interests) {
        const count = data.counts.find(row => row.interest === item.id)?.count || 0;
        const badge = document.createElement('span');
        badge.textContent = item.name + ' · ' + count;
        el('waitlist-interest-counts').append(badge);
      }
      el('waitlist-rows').replaceChildren();
      for (const entry of data.entries) {
        const row = document.createElement('tr');
        const person = document.createElement('td');
        const email = document.createElement('strong'); email.textContent = entry.email;
        person.append(email);
        if (entry.name) { const name = document.createElement('small'); name.textContent = entry.name; person.append(name); }
        row.append(person);
        for (const value of [JSON.parse(entry.interests_json).map(id => names.get(id) || id).join(', ') || 'General updates', [entry.source, entry.campaign].filter(Boolean).join(' / '), new Date(entry.created_at).toLocaleString()]) {
          const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
        }
        el('waitlist-rows').append(row);
      }
      el('waitlist-status').textContent = data.matched ? data.matched + ' matching signup' + (data.matched === 1 ? '.' : 's.') : 'No signups match these filters yet.';
      el('waitlist-page').textContent = 'Page ' + page + ' of ' + Math.max(1, Math.ceil(data.matched / data.pageSize));
      el('waitlist-prev').disabled = page <= 1;
      el('waitlist-next').disabled = page * data.pageSize >= data.matched;
      el('waitlist-export').href = '/admin?' + query('csv');
    } catch (error) { el('waitlist-status').textContent = error.message || 'Could not load signups.'; }
    finally { busy = false; el('waitlist-filters').querySelector('button').disabled = false; }
  }
  document.querySelector('[data-view="waitlist-panel"]').addEventListener('click', () => { if (!loaded) load(); });
  el('waitlist-filters').addEventListener('submit', event => { event.preventDefault(); if (!busy) { page = 1; load(); } });
  el('waitlist-interest').addEventListener('change', () => { if (!busy) { page = 1; load(); } });
  el('waitlist-prev').addEventListener('click', () => { if (!busy && page > 1) { page--; load(); } });
  el('waitlist-next').addEventListener('click', () => { if (!busy) { page++; load(); } });
})();
