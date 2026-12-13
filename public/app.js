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

const themeToggle = document.getElementById('theme-toggle');
const scanBtn = document.getElementById('scan-btn');
const photoBtn = document.getElementById('photo-btn');
const photoInput = document.getElementById('photo-input');
const scannerModal = document.getElementById('scanner-modal');
const scannerVideo = document.getElementById('scanner-video');
const scannerStatus = document.getElementById('scanner-status');
const scannerClose = document.getElementById('scanner-close');
const supportLink = document.getElementById('support-link');
const chipsEl = document.getElementById('chips');

let starred = loadList('chpfind-starred');
let recent = loadList('chpfind-recent');

function loadList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveLists() {
  localStorage.setItem('chpfind-starred', JSON.stringify(starred.slice(0, 12)));
  localStorage.setItem('chpfind-recent', JSON.stringify(recent.slice(0, 12)));
  renderChips();
}

function renderChips() {
  chipsEl.innerHTML = '';
  const items = [
    ...starred.map((q) => ({ q, on: true })),
    ...recent.filter((q) => !starred.includes(q)).slice(0, 8).map((q) => ({ q, on: false }))
  ];
  if (!items.length) {
    chipsEl.hidden = true;
    return;
  }
  chipsEl.hidden = false;
  items.forEach(({ q, on }) => {
    const chip = document.createElement('span');
    chip.className = 'chip' + (on ? ' starred' : '');
    const run = document.createElement('button');
    run.type = 'button';
    run.className = 'chip-run';
    run.textContent = q;
    run.title = 'Search again';
    run.addEventListener('click', () => {
      productInput.value = q;
      runQuery(q);
    });
    const star = document.createElement('button');
    star.type = 'button';
    star.className = 'chip-star';
    star.setAttribute('aria-label', on ? 'Remove from favorites' : 'Add to favorites');
    star.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.2L12 17.2 6.4 20.2l1.2-6.2L3 9.6l6.3-.8L12 3z"/></svg>';
    star.addEventListener('click', () => {
      if (starred.includes(q)) starred = starred.filter((x) => x !== q);
      else starred = [q, ...starred];
      saveLists();
    });
    chip.append(run, star);
    chipsEl.appendChild(chip);
  });
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'chip-clear';
  clear.textContent = 'Clear';
  clear.addEventListener('click', () => {
    recent = [];
    starred = [];
    saveLists();
  });
  chipsEl.appendChild(clear);
}

renderChips();

let userLocation = null;
let lastQuery = '';
let zxingReader = null;

setTheme(localStorage.getItem('chpfind-theme') || 'dark');

function setTheme(next) {
  document.documentElement.dataset.theme = next;
  localStorage.setItem('chpfind-theme', next);
}

themeToggle.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

if (supportLink && supportLink.dataset.url) {
  supportLink.href = supportLink.dataset.url;
  supportLink.hidden = false;
}

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
  });
});

function money(value, currency) {
  if (value === null || value === undefined) return '—';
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

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function distanceText(meters) {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function skeletonRows(el, count = 5) {
  el.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const li = document.createElement('li');
    li.className = 'offer skeleton';
    const imageBar = i % 2 === 0 ? '<div class="bar" style="width:52px;height:52px"></div>' : '';
    li.innerHTML = `
      ${imageBar}
      <div class="info">
        <div class="bar" style="height:13px;width:${65 - i * 6}%"></div>
        <div class="bar" style="height:10px;width:32%;margin-top:8px"></div>
      </div>
      <div class="bar" style="height:16px;width:64px"></div>
    `;
    el.appendChild(li);
  }
}

function emptyRow(el, text) {
  el.innerHTML = '';
  const li = document.createElement('li');
  li.className = 'empty';
  li.textContent = text;
  el.appendChild(li);
}

function offerRow({ title, meta, amount, currency, shipping, url, image, best, demo, linkLabel }) {
  const li = document.createElement('li');
  li.className = 'offer' + (best ? ' best' : '');

  const img = image
    ? `<img src="${escapeHtml(image)}" alt="" loading="lazy" onerror="this.remove()" />`
    : '';

  const pills =
    (best ? '<span class="pill best">Best</span>' : '') +
    (demo ? '<span class="pill demo">Demo</span>' : '');

  const shippingText =
    shipping === undefined
      ? ''
      : shipping > 0
        ? `<div class="shipping">+ ${money(shipping, currency)} shipping</div>`
        : '<div class="shipping">free shipping</div>';

  li.innerHTML = `
    ${img}
    <div class="info">
      <div class="title">${escapeHtml(title)}${pills}</div>
      <div class="meta">${escapeHtml(meta)}</div>
      ${url ? `<a class="link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkLabel || 'View offer')} →</a>` : ''}
    </div>
    <div class="price">
      <div class="amount">${money(amount, currency)}</div>
      ${shippingText}
    </div>
  `;
  return li;
}

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = productInput.value.trim();
  if (!q) return;
  runQuery(q);
});

function runQuery(q) {
  lastQuery = q;
  recent = [q, ...recent.filter((x) => x !== q)].slice(0, 12);
  saveLists();
  searchOnline(q);
  if (userLocation) searchLocal(q);
}

async function searchOnline(q) {
  searchBtn.disabled = true;
  setStatus(onlineStatus, 'Searching eBay and Google Shopping…');
  skeletonRows(onlineResults);
  try {
    const res = await fetch(`/api/online?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    if (!data.results.length) {
      setStatus(onlineStatus, '');
      emptyRow(onlineResults, 'No offers found. Try a different wording or a shorter product name.');
      return;
    }
    const demoMode = data.provider === 'demo';
    setStatus(
      onlineStatus,
      (demoMode ? 'Demo mode — add free API keys for live prices. ' : `Sources: ${data.provider}. `) +
        `${data.results.length} offers, cheapest total first.`
    );
    onlineResults.innerHTML = '';
    data.results.forEach((r, i) => {
      onlineResults.appendChild(
        offerRow({
          title: r.title,
          meta: [r.condition, r.merchant].filter(Boolean).join(' · '),
          amount: r.total,
          currency: r.currency,
          shipping: r.shipping,
          url: r.url,
          image: r.image,
          best: i === 0,
          demo: r.demo
        })
      );
    });
  } catch (err) {
    onlineResults.innerHTML = '';
    setStatus(onlineStatus, `Something went wrong: ${err.message}`, true);
  } finally {
    searchBtn.disabled = false;
  }
}

async function searchLocal(q) {
  if (!userLocation) {
    setStatus(localStatus, 'Set your location first — button above, or type your city.', true);
    return;
  }
  setStatus(localStatus, 'Finding stores near you…');
  skeletonRows(localResults, 4);
  const { lat, lon } = userLocation;
  try {
    const res = await fetch(
      `/api/stores?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lon}`
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    if (!data.results.length) {
      setStatus(localStatus, '');
      emptyRow(localResults, 'No matching stores within 3 km. Try the online tab instead.');
      return;
    }
    setStatus(
      localStatus,
      `${data.results.length} stores near you · estimated from online median ${money(data.onlineMedian, data.currency)}`
    );
    localResults.innerHTML = '';
    data.results.forEach((store) => {
      localResults.appendChild(
        offerRow({
          title: store.name,
          meta: [distanceText(store.distance), store.openingHours].filter(Boolean).join(' · '),
          amount: store.estimatedPrice,
          currency: data.currency,
          url: store.mapsUrl,
          image: null,
          linkLabel: 'Directions'
        })
      );
    });
    const note = document.createElement('li');
    note.className = 'estimate-note';
    note.textContent = 'Estimated prices only — actual shelf prices may differ.';
    localResults.appendChild(note);
  } catch (err) {
    localResults.innerHTML = '';
    setStatus(localStatus, `Something went wrong: ${err.message}`, true);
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
      if (lastQuery) {
        setStatus(localStatus, `Location set (±${Math.round(pos.coords.accuracy)} m) — searching…`);
        searchLocal(lastQuery);
      } else {
        setStatus(localStatus, 'Location set. Search for a product above.');
      }
    },
    () => setStatus(localStatus, 'Could not get your location — type your city instead.', true),
    { timeout: 10000 }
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
    setStatus(localStatus, `Location: ${data.label.split(',').slice(0, 3).join(', ')}`);
    if (lastQuery) searchLocal(lastQuery);
  } catch (err) {
    setStatus(localStatus, `Something went wrong: ${err.message}`, true);
  }
});

function stopScanner() {
  if (zxingReader) {
    zxingReader.reset();
    zxingReader = null;
  }
  scannerModal.hidden = true;
  scannerVideo.srcObject = null;
}

scanBtn.addEventListener('click', () => {
  if (typeof ZXing === 'undefined') {
    setStatus(onlineStatus, 'Scanner library failed to load — check your connection and reload.', true);
    return;
  }
  scannerModal.hidden = false;
  setStatus(scannerStatus, 'Starting camera…');
  zxingReader = new ZXing.BrowserMultiFormatReader();
  zxingReader
    .decodeFromConstraints(
      { video: { facingMode: 'environment' } },
      scannerVideo,
      (result) => {
        if (!result) return;
        const text = result.getText();
        stopScanner();
        productInput.value = text;
        setStatus(onlineStatus, `Scanned: ${text} — searching…`);
        runQuery(text);
      }
    )
    .catch(() => {
      setStatus(scannerStatus, 'Camera unavailable or permission denied.', true);
    });
});

scannerClose.addEventListener('click', stopScanner);
scannerModal.querySelector('.modal-backdrop').addEventListener('click', stopScanner);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !scannerModal.hidden) stopScanner();
});

photoBtn.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', async () => {
  const file = photoInput.files && photoInput.files[0];
  photoInput.value = '';
  if (!file) return;
  setStatus(onlineStatus, 'Identifying product from photo…');
  skeletonRows(onlineResults, 3);
  try {
    const imageDataUrl = await fileToDataUrl(file, 768);
    const res = await fetch('/api/identify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageDataUrl })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    productInput.value = data.query;
    setStatus(onlineStatus, `Identified as “${data.query}” (${data.provider}) — searching…`);
    runQuery(data.query);
  } catch (err) {
    onlineResults.innerHTML = '';
    setStatus(onlineStatus, `Identify failed: ${err.message}`, true);
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

async function fileToDataUrl(file, maxSide = 768) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
