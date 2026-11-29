'use strict';
const form = document.getElementById('product');
const status = document.getElementById('status');
const ordersNode = document.getElementById('orders');
const photo = document.getElementById('photo');
let catalog = { products: [], variants: [] };

function fill() {
  const id = form.elements.id.value;
  const product = catalog.products.find(item => item.id === id);
  const variant = catalog.variants.find(item => item.product_id === id);
  form.elements.name.value = product?.name || '';
  form.elements.description.value = product?.description || '';
  form.elements.status.value = product?.status || 'preview';
  form.elements.variant.value = variant?.name || 'Standard';
  form.elements.price.value = ((variant?.price_cents || 0) / 100).toFixed(2);
  form.elements.stockDelta.value = '0';
  form.elements.photo.value = '';
  document.getElementById('stock').textContent = 'Currently available: ' + (variant?.stock || 0) + '. Enter + or − units to adjust.';
  photo.hidden = !product?.image_key;
  if (product?.image_key) photo.src = '/api/assets/' + encodeURIComponent(product.image_key);
  else photo.removeAttribute('src');
}

async function load(selected) {
  const response = await fetch('/admin?data=1');
  if (!response.ok) throw new Error('Could not load store data.');
  catalog = await response.json();
  form.elements.id.replaceChildren(new Option('New product', ''), ...catalog.products.map(item => new Option(item.name, item.id)));
  form.elements.id.value = selected || '';
  fill();
  ordersNode.replaceChildren();
  if (!catalog.orders.length) ordersNode.textContent = 'No orders yet.';
  for (const order of catalog.orders) {
    const card = document.createElement('details');
    const summary = document.createElement('summary');
    const amount = new Intl.NumberFormat('en-US', {style:'currency',currency:order.currency || 'USD'}).format(order.amount_total / 100);
    summary.textContent = [new Date(order.created_at).toLocaleString(), order.status, amount].join(' · ');
    card.append(summary);
    const lines = [order.id, order.customer_email, order.fulfillment_method,
      ...catalog.items.filter(item => item.order_id === order.id).map(item => item.quantity + ' × ' + item.product_name + ' · ' + item.variant_name)];
    if (order.shipping_address_json) {
      try {
        const shipping = JSON.parse(order.shipping_address_json);
        const address = shipping.address || {};
        lines.push([shipping.name, address.line1, address.line2, address.city, address.state, address.postal_code, address.country].filter(Boolean).join(', '));
      } catch {}
    }
    for (const line of lines.filter(Boolean)) {
      const p = document.createElement('p');
      p.textContent = line;
      card.append(p);
    }
    ordersNode.append(card);
  }
}

form.elements.id.addEventListener('change', fill);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  status.textContent = 'Saving…';
  try {
    const response = await fetch('/admin', {method:'POST',headers:{'X-Store-Admin':'1'},body:new FormData(form)});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Save failed.');
    await load(result.id);
    status.textContent = 'Product saved.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
load().catch(error => { status.textContent = error.message; });
