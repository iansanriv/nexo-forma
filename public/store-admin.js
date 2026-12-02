'use strict';
const form = document.getElementById('product');
const status = document.getElementById('status');
const ordersNode = document.getElementById('orders');
const photo = document.getElementById('photo');
const photoNote = document.getElementById('photo-note');
let draftPhotoUrl;
function displayPhoto(key, file) {
  if (draftPhotoUrl) URL.revokeObjectURL(draftPhotoUrl);
  draftPhotoUrl = file ? URL.createObjectURL(file) : undefined;
  photo.hidden = !file && !key;
  photoNote.textContent = file ? 'New photo selected. Save product to upload it.' :
    key ? 'Choose a new photo to replace this one.' : 'No product photo uploaded. Choose a JPEG, PNG or WebP up to 500 KB.';
  if (file || key) photo.src = draftPhotoUrl || '/api/assets/' + encodeURIComponent(key);
  else photo.removeAttribute('src');
}
photo.addEventListener('error', () => {
  photo.hidden = true;
  photoNote.textContent = 'Could not load this photo. Choose a replacement and save.';
});
form.elements.photo.addEventListener('change', () => {
  displayPhoto(catalog.products.find(item => item.id === form.elements.id.value)?.image_key, form.elements.photo.files[0]);
});
const productList = document.getElementById('product-list');
const search = document.getElementById('product-search');
const orderFilter = document.getElementById('order-filter');
let catalog = { products: [], variants: [], orders: [], items: [], shipments: [] };
const usd = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});

function selectProduct(id) {
  form.elements.id.value = id;
  fill();
  renderProducts();
}

function renderProducts() {
  const query = search.value.trim().toLowerCase();
  const matches = catalog.products.filter(product => product.name.toLowerCase().includes(query));
  productList.replaceChildren();
  if (!matches.length) productList.textContent = query ? 'No matching products.' : 'No products yet.';
  for (const product of matches) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'product-row';
    row.setAttribute('aria-pressed', String(form.elements.id.value === product.id));
    if (product.image_key) {
      const thumb = document.createElement('img');
      thumb.alt = '';
      thumb.src = '/api/assets/' + encodeURIComponent(product.image_key);
      row.append(thumb);
    }
    const details = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = product.name;
    const meta = document.createElement('small');
    const variant = catalog.variants.find(item => item.product_id === product.id);
    meta.textContent = [product.status, variant?.price_cents ? usd.format(variant.price_cents / 100) : 'No price', (variant?.stock || 0) + ' available'].join(' · ');
    details.append(title, meta);
    row.append(details);
    row.addEventListener('click', () => selectProduct(product.id));
    productList.append(row);
  }
}

for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    for (const tab of document.querySelectorAll('[data-view]')) {
      const active = tab === button;
      tab.setAttribute('aria-pressed', String(active));
      document.getElementById(tab.dataset.view).hidden = !active;
    }
    document.getElementById('view-title').textContent = button.textContent.trim();
    document.querySelector('.stats').hidden = button.dataset.view === 'waitlist-panel';
  });
}
search.addEventListener('input', renderProducts);
document.getElementById('new-product').addEventListener('click', () => {
  selectProduct('');
  form.elements.name.focus();
});
orderFilter.addEventListener('change', renderOrders);
document.getElementById('refresh-orders').addEventListener('click', async () => {
  try { await load(form.elements.id.value, false); status.textContent = 'Orders refreshed.'; }
  catch (error) { status.textContent = error.message; }
});


function fill() {
  const id = form.elements.id.value;
  const product = catalog.products.find(item => item.id === id);
  const variant = catalog.variants.find(item => item.product_id === id);
  document.getElementById('editor-title').textContent = product ? 'Edit ' + product.name : 'New product';
  form.elements.name.value = product?.name || '';
  form.elements.description.value = product?.description || '';
  form.elements.status.value = product?.status || 'preview';
  form.elements.variant.value = variant?.name || 'Standard';
  form.elements.price.value = ((variant?.price_cents || 0) / 100).toFixed(2);
  form.elements.stockDelta.value = '0';
  form.elements.photo.value = '';
  document.getElementById('stock').textContent = 'Currently available: ' + (variant?.stock || 0) + '. Enter + or − units to adjust.';
  displayPhoto(product?.image_key);
}

async function load(selected, refreshEditor = true) {
  const response = await fetch('/admin?data=1');
  if (!response.ok) throw new Error('Could not load store data.');
  catalog = await response.json();
  document.getElementById('product-count').textContent = catalog.products.length;
  document.getElementById('stock-count').textContent = catalog.variants.reduce((total, item) => total + item.stock, 0);
  document.getElementById('paid-count').textContent = catalog.orders.filter(item => item.status === 'paid').length;
  if (refreshEditor) selectProduct(selected || '');
  else renderProducts();
  renderOrders();
}

function renderOrders() {
  ordersNode.replaceChildren();
  const visible = catalog.orders.filter(order => !orderFilter.value || order.status === orderFilter.value);
  if (!visible.length) ordersNode.textContent = orderFilter.value ? 'No orders with this status.' : 'No orders yet.';
  for (const order of visible) {
    const card = document.createElement('details');
    const summary = document.createElement('summary');
    const amount = new Intl.NumberFormat('en-US', {style:'currency',currency:order.currency || 'USD'}).format(order.amount_total / 100);
    const date = document.createElement('span');
    date.textContent = new Date(order.created_at).toLocaleString();
    const badge = document.createElement('span');
    badge.className = 'order-badge';
    badge.dataset.state = order.status;
    badge.textContent = order.status;
    const total = document.createElement('strong');
    total.textContent = amount;
    summary.append(date, badge, total);
    card.append(summary);
    const lines = [order.id, order.payment_provider, order.customer_email, order.fulfillment_method,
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
