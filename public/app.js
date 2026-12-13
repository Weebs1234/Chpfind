const productInput = document.getElementById('product');
const searchForm = document.getElementById('search-form');
const searchBtn = document.getElementById('search-btn');

const onlineStatus = document.getElementById('online-status');
const onlineResults = document.getElementById('online-results');

const localStatus = document.getElementById('local-status');
const localResults = document.getElementById('local-results');
const geoBtn = document.getElementById('geo-btn');
const locForm = document.getElementById('loc-form');
const locInput = document.getElementById('loc-input');

let userLocation = null;
let lastQuery = '';

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
  });
});

function money(value, currency) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'USD'
    }).format(value);
  } catch {
    return `${currency || 'USD'} ${value.toFixed(2)}`;
  }
}

function setStatus(el, text, isError = false) {
  el.textContent = text || '';
  el.classList.toggle('error', isError);
}

function resultItem({ title, merchant, meta, amount, currency, shipping, url, image, cheapest, demo }) {
  const li = document.createElement('li');
  li.className = 'result';

  const img = image
    ? `<img src="${image}" alt="" loading="lazy" onerror="this.remove()" />`
    : '';

  const badges =
    (cheapest ? '<span class="badge">CHEAPEST</span>' : '') +
    (demo ? '<span class="badge demo">DEMO</span>' : '');

  const shippingText =
    shipping === undefined
      ? ''
      : shipping > 0
        ? `<div class="shipping">+ ${money(shipping, currency)} shipping</div>`
        : '<div class="shipping">free shipping</div>';

  li.innerHTML = `
    ${img}
    <div class="info">
      <div class="title">${escapeHtml(title)}${badges}</div>
      <div class="meta">${escapeHtml(meta)}</div>
      ${url ? `<a class="link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Open at ${escapeHtml(merchant)} →</a>` : ''}
    </div>
    <div class="price">
      <div class="amount">${amount === null || amount === undefined ? '—' : money(amount, currency)}</div>
      ${shippingText}
    </div>
  `;
  return li;
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function distanceText(meters) {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = productInput.value.trim();
  if (!q) return;
  lastQuery = q;
  searchOnline(q);
});

async function searchOnline(q) {
  searchBtn.disabled = true;
  setStatus(onlineStatus, 'Searching eBay + Google Shopping…');
  onlineResults.innerHTML = '';
  try {
    const res = await fetch(`/api/online?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    if (!data.results.length) {
      setStatus(onlineStatus, 'No results found. Try a different search.');
      return;
    }
    const demoMode = data.provider === 'demo';
    setStatus(
      onlineStatus,
      (demoMode
        ? 'Demo mode — add API keys in .env for real prices. '
        : `Sources: ${data.provider}. `) +
        `${data.results.length} offers, cheapest first.`
    );
    data.results.forEach((r, i) => {
      onlineResults.appendChild(
        resultItem({
          title: r.title,
          merchant: r.merchant,
          meta: [r.condition, r.merchant].filter(Boolean).join(' · '),
          amount: r.total,
          currency: r.currency,
          shipping: r.shipping,
          url: r.url,
          image: r.image,
          cheapest: i === 0,
          demo: r.demo
        })
      );
    });
  } catch (err) {
    setStatus(onlineStatus, `Error: ${err.message}`, true);
  } finally {
    searchBtn.disabled = false;
  }
}

geoBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    setStatus(localStatus, 'Geolocation not supported — type your city instead.', true);
    return;
  }
  setStatus(localStatus, 'Getting your location…');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setStatus(localStatus, `Location set (±${Math.round(pos.coords.accuracy)} m). Searching…`);
      if (lastQuery) searchLocal(lastQuery);
      else setStatus(localStatus, 'Location set. Now search for a product above.');
    },
    () => setStatus(localStatus, 'Could not get your location — type your city instead.', true)
  );
});

locForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const place = locInput.value.trim();
  if (!place) return;
  setStatus(localStatus, 'Looking up location…');
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(place)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    userLocation = { lat: data.lat, lon: data.lon };
    setStatus(localStatus, `Location: ${data.label.split(',').slice(0, 3).join(',')}`);
    if (lastQuery) searchLocal(lastQuery);
  } catch (err) {
    setStatus(localStatus, `Error: ${err.message}`, true);
  }
});

async function searchLocal(q) {
  if (!userLocation) {
    setStatus(localStatus, 'Set your location first (button above or type your city).', true);
    return;
  }
  localResults.innerHTML = '';
  setStatus(localStatus, 'Finding nearby stores…');
  const { lat, lon } = userLocation;
  try {
    const res = await fetch(
      `/api/stores?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lon}`
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    if (!data.results.length) {
      setStatus(localStatus, 'No matching stores found within 3 km.');
      return;
    }
    setStatus(
      localStatus,
      `${data.results.length} stores near you · est. local price from online median ${money(data.onlineMedian, data.currency)}`
    );
    data.results.forEach((store) => {
      localResults.appendChild(
        resultItem({
          title: store.name,
          merchant: store.type,
          meta: [distanceText(store.distance), store.openingHours].filter(Boolean).join(' · '),
          amount: store.estimatedPrice,
          currency: data.currency,
          url: store.mapsUrl,
          image: null,
          cheapest: false
        })
      );
      const link = localResults.lastElementChild.querySelector('.link');
      if (link) link.textContent = 'Directions →';
    });
    const note = document.createElement('li');
    note.className = 'estimate-note';
    note.textContent = 'Prices are estimates — actual shelf prices may differ.';
    localResults.appendChild(note);
  } catch (err) {
    setStatus(localStatus, `Error: ${err.message}`, true);
  }
}
