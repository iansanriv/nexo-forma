'use strict';
// Re-read the removal token when a saved link opens in the current page.
window.addEventListener('hashchange', () => location.reload());
const query = new URLSearchParams(location.search);
const form = document.querySelector('#signup');
const removeForm = document.querySelector('#remove');
const result = document.querySelector('#result');
const removal = document.querySelector('#removal');
const token = new URLSearchParams(location.hash.slice(1)).get('remove');
const products = {
  'weather-display': 'Weather Display', 'park-display': 'Park Day', 'sports-fan': 'Sports',
  'chicago-trains': 'Chicago Trains', 'airport-flight-board': 'Flight Board',
  'coastal-live-cam': 'Coastal Live Cam', 'printed-lamp': 'Printed Lamps', 'controller-holder': 'Controller Holders'
};
for (const [slug, title] of Object.entries(products)) {
  const label = document.createElement('label');
  label.className = 'check';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.name = 'interest';
  input.value = slug;
  input.checked = query.getAll('interest').includes(slug);
  label.append(input, title);
  document.querySelector('#interests').append(label);
}
if (token) {
  document.querySelector('h1').textContent = 'Leave the waitlist';
  document.querySelector('h1 + p').textContent = 'Confirm to remove the signup associated with this link.';
  form.hidden = true;
  removeForm.hidden = false;
}
async function submit(event) {
  event.preventDefault();
  const active = event.currentTarget;
  const button = active.querySelector('button');
  button.disabled = true;
  const fields = new FormData(active);
  const payload = active === removeForm ? { action: 'remove', token } : {
    email: fields.get('email'), firstName: fields.get('firstName'), interests: fields.getAll('interest'),
    consent: fields.has('consent'), source: query.get('utm_source') || query.get('source')
  };
  try {
    const response = await fetch('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!response.ok) throw new Error();
    const data = await response.json();
    active.hidden = true;
    result.textContent = token ? 'Removal request complete.' : 'Thanks for joining! For a new signup, save your personal removal link. Existing signups keep their original link.';
    if (!token) {
      removal.href = '/waitlist#remove=' + encodeURIComponent(data.token);
      removal.hidden = false;
    }
  } catch {
    result.textContent = 'We couldn’t save your request. Please try again.';
  } finally {
    button.disabled = false;
  }
}
form.addEventListener('submit', submit);
removeForm.addEventListener('submit', submit);
const draw = () => window.NexoMatrix.draw(document.querySelector('canvas'), {
  mode: 'weather', place: 'anchorage', condition: 'snow', t: performance.now() / 1000
});
draw();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(draw, 200);
