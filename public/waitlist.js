'use strict';
(() => {
  const el = id => document.getElementById(id);
  const params = new URLSearchParams(location.search), form = el('waitlist-form');
  const removalToken = params.get('remove');
  const source = params.get('utm_source') || params.get('source') || 'website';
  const campaign = params.get('utm_campaign') || '';
  const interest = params.get('interest');
  if (removalToken !== null) {
    history.replaceState({}, '', location.pathname);
    document.body.dataset.removal = 'true';
    el('signup-content').hidden = true;
    el('remove-signup').hidden = false;
    if (!/^[a-f0-9]{64}$/.test(removalToken)) {
      el('remove-status').textContent = 'This removal link is incomplete. Please open the full link from your signup or update email.';
      el('remove-button').disabled = true;
    }
  } else {
    fetch('/api/waitlist', { cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      el('interest-options').replaceChildren();
      for (const item of data.interests) {
        const label = document.createElement('label'); label.className = 'interest-choice';
        const input = document.createElement('input'); input.type = 'checkbox'; input.name = 'interest'; input.value = item.id; input.checked = item.id === interest;
        const text = document.createElement('span'); text.textContent = item.name;
        label.append(input, text); el('interest-options').append(label);
      }
    }).catch(() => { el('interest-options').textContent = 'You can join for general updates. Product choices are temporarily unavailable.'; });
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = el('signup-button');
    if (button.disabled) return;
    button.disabled = true; button.textContent = 'Adding you…'; el('signup-error').hidden = true;
    try {
      const response = await fetch('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        email: el('signup-email').value, name: el('signup-name').value, interests: [...form.querySelectorAll('[name="interest"]:checked')].map(input => input.value),
        consent: el('signup-consent').checked, company: el('signup-company').value, source, campaign,
      }) });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Your signup could not be saved. Please try again.');
      el('signup-content').hidden = true; el('signup-success').hidden = false; el('success-title').focus();
      if (data.removalUrl && /^\/waitlist\?remove=[a-f0-9]{64}$/.test(data.removalUrl)) {
        el('removal-link').href = data.removalUrl; el('removal-note').hidden = false;
      }
      form.reset();
    } catch (error) {
      el('signup-error').textContent = error.message === 'Failed to fetch' ? 'We couldn’t connect. Check your connection and try again; your details are still here.' : error.message;
      el('signup-error').hidden = false;
    } finally { button.disabled = false; button.textContent = 'Join the waitlist ↗'; }
  });
  el('remove-button').addEventListener('click', async () => {
    const button = el('remove-button'); button.disabled = true;
    el('remove-status').textContent = 'Removing your signup…';
    try {
      const response = await fetch('/api/waitlist', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: removalToken }) });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Could not remove your signup. Please try again.');
      el('remove-title').textContent = 'You’re off the list.'; el('remove-title').focus();
      el('remove-signup').querySelector('h2 + p').textContent = 'Your signup has been removed. You’re welcome back anytime.';
      button.hidden = true; el('remove-status').textContent = '';
    } catch (error) { el('remove-status').textContent = error.message; button.disabled = false; }
  });
  el('copy-waitlist-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.origin + '/waitlist'); el('share-status').textContent = 'Link copied!'; }
    catch { el('share-status').textContent = 'Share this link: ' + location.origin + '/waitlist'; }
  });
  const canvas = el('waitlist-matrix'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0, last = performance.now(), lastDraw = 0;
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!reduced.matches && !document.hidden) time += dt;
    if (now - lastDraw > 66 && window.NexoMatrix && removalToken === null && !document.hidden) {
      lastDraw = now;
      window.NexoMatrix.draw(canvas, { mode: 'weather', place: 'nyc', condition: 'sun', page: 0, sceneT: 9, t: time, now: new Date() });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
