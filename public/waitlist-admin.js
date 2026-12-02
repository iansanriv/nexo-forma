(() => {
  const status = document.querySelector('#list-status');
  const search = document.querySelector('#find-signup');
  const list = document.querySelector('#signup-list');
  const download = document.querySelector('#export-list');
  let signups = [];
  function render() {
    const term = search.value.trim().toLowerCase();
    const matches = signups.filter(row => Object.values(row).join(' ').toLowerCase().includes(term));
    status.textContent = matches.length + ' of ' + signups.length + ' signups';
    list.replaceChildren();
    for (const row of matches) {
      const entry = document.createElement('p');
      entry.textContent = [row.first_name, row.email, row.interests, row.source, row.consent_at].filter(Boolean).join(' · ');
      list.append(entry);
    }
  }
  document.querySelector('[data-view="waitlist-panel"]').addEventListener('click', async () => {
    status.textContent = 'Loading signups…';
    download.disabled = search.disabled = true;
    try {
      const response = await fetch('/admin?data=waitlist', { cache: 'no-store' });
      if (!response.ok) throw new Error();
      signups = await response.json();
      render();
      download.disabled = search.disabled = false;
    } catch {
      list.replaceChildren();
      status.textContent = 'Could not load signups. Select Waitlist to retry.';
    }
  });
  search.addEventListener('input', render);
  download.addEventListener('click', () => {
    const keys = ['email', 'first_name', 'interests', 'source', 'consent_at'];
    function cell(value) {
      const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
      return '"' + safe.replaceAll('"', '""') + '"';
    }
    const csv = [keys.join(','), ...signups.map(row => keys.map(key => cell(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nexo-forma-waitlist.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
