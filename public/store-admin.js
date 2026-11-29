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
    if (order.status === "paid" && order.fulfillment_method === "shipping" && order.is_test) showShipping(card, order.id);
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

function showShipping(card, orderId) {
  const previous = catalog.shipments.find(item => item.order_id === orderId);
  const form = document.createElement('form');
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  function showLabel(url, tracking) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Download test label';
    message.replaceChildren(link, tracking ? ' · Tracking: ' + tracking : '');
  }
  if (previous?.label_url) {
    card.append(message);
    showLabel(previous.label_url, previous.tracking_number);
    return;
  }
  const rateList = document.createElement('select');
  rateList.setAttribute('aria-label', 'Shipping rate');
  rateList.hidden = true;
  const quote = document.createElement('button');
  quote.textContent = 'Get test rates';
  const labelButton = document.createElement('button');
  labelButton.type = 'button';
  labelButton.textContent = 'Create test label';
  labelButton.hidden = true;
  for (const [name, title] of [['length','Length (in)'],['width','Width (in)'],['height','Height (in)'],['weight','Weight (lb)']]) {
    const field = document.createElement('label');
    field.textContent = title;
    const input = document.createElement('input');
    Object.assign(input, { name, type:'number', required:true, min:'0.01', max:'150', step:'0.01' });
    field.append(input);
    form.append(field);
  }
  async function send(payload) {
    quote.disabled = labelButton.disabled = true;
    message.textContent = 'Contacting Shippo…';
    try {
      const result = await fetch('/admin', {method:'POST',headers:{'Content-Type':'application/json','X-Store-Admin':'1'},body:JSON.stringify({ ...payload, orderId })});
      const data = await result.json();
      if (!result.ok) throw new Error(data.error || 'Shipping request failed.');
      message.textContent = '';
      return data;
    } catch (error) {
      message.textContent = error.message;
    } finally {
      quote.disabled = labelButton.disabled = false;
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    rateList.hidden = labelButton.hidden = true;
    const data = await send({ ...Object.fromEntries(new FormData(form)), action:'rates' });
    if (!data) return;
    rateList.replaceChildren(...data.rates.map(rate => new Option([rate.provider,rate.servicelevel?.name,rate.amount,rate.currency].filter(Boolean).join(' · '),rate.object_id)));
    rateList.hidden = labelButton.hidden = !data.rates.length;
    if (!data.rates.length) message.textContent = 'No rates returned for this parcel.';
  });
  labelButton.addEventListener('click', async () => {
    const data = await send({action:'label',rateId:rateList.value});
    if (!data) return;
    if (data.labelUrl) {
      showLabel(data.labelUrl,data.trackingNumber);
      form.hidden = true;
    } else message.textContent = 'Shippo status: ' + data.status + '. Check again to refresh.';
  });
  if (previous && previous.status !== 'draft') {
    quote.hidden = true;
    labelButton.hidden = false;
    labelButton.textContent = 'Check test label';
  }
  form.append(quote,rateList,labelButton);
  card.append(form,message);
}
