const productInput = document.getElementById('product');
const searchForm = document.getElementById('search-form');
const searchBtn = document.getElementById('search-btn');

const onlineStatus = document.getElementById('online-status');
const onlineResults = document.getElementById('online-results');
const onlineVerdict = document.getElementById('online-verdict');
const onlineToolbar = document.getElementById('online-toolbar');
const sortSelect = document.getElementById('sort-select');
const freeshipToggle = document.getElementById('freeship-toggle');
const trackBtn = document.getElementById('track-btn');
const shareBtn = document.getElementById('share-btn');

const localStatus = document.getElementById('local-status');
const localResults = document.getElementById('local-results');
const localVerdict = document.getElementById('local-verdict');
const geoBtn = document.getElementById('geo-btn');
const locForm = document.getElementById('loc-form');
const locInput = document.getElementById('loc-input');

const watchStatus = document.getElementById('watch-status');
const watchResults = document.getElementById('watch-results');
const watchCount = document.getElementById('watch-count');

const themeToggle = document.getElementById('theme-toggle');
const topbar = document.querySelector('.topbar');
const scanBtn = document.getElementById('scan-btn');
const photoBtn = document.getElementById('photo-btn');
const photoInput = document.getElementById('photo-input');
const scannerModal = document.getElementById('scanner-modal');
const scannerVideo = document.getElementById('scanner-video');
const scannerStatus = document.getElementById('scanner-status');
const scannerClose = document.getElementById('scanner-close');
const supportLink = document.getElementById('support-link');
const chipsEl = document.getElementById('chips');
const toastEl = document.getElementById('toast');
const bestbar = document.getElementById('bestbar');
const bestbarAmount = document.getElementById('bestbar-amount');
const bestbarMeta = document.getElementById('bestbar-meta');
const bestbarLink = document.getElementById('bestbar-link');

let userLocation = null;
let lastQuery = '';
let zxingReader = null;
let currentOffers = [];
let currentCurrency = 'USD';
let toastTimer = null;

let starred = loadList('chpfind-starred');
let recent = loadList('chpfind-recent');
let watchlist = loadWatchlist();

function loadList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadWatchlist() {
  try {
    const v = JSON.parse(localStorage.getItem('chpfind-watch') || '[]');
    return Array.isArray(v) ? v.filter((e) => e && typeof e.q === 'string') : [];
  } catch {
    return [];
  }
}

function saveUi() {
  localStorage.setItem('chpfind-starred', JSON.stringify(starred.slice(0, 12)));
  localStorage.setItem('chpfind-recent', JSON.stringify(recent.slice(0, 12)));
  localStorage.setItem('chpfind-watch', JSON.stringify(watchlist.slice(0, 24)));
  renderChips();
  renderWatchlist();
}

const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

function applyTheme(pref) {
  const resolved = pref === 'auto' ? (prefersDark.matches ? 'dark' : 'light') : pref;
  document.documentElement.dataset.theme = resolved;
  localStorage.setItem('chpfind-theme-pref', pref);
}

function currentThemePref() {
  return localStorage.getItem('chpfind-theme-pref') || 'auto';
}

applyTheme(currentThemePref());
prefersDark.addEventListener('change', () => {
  if (currentThemePref() === 'auto') applyTheme('auto');
});

themeToggle.addEventListener('click', () => {
  const resolved = document.documentElement.dataset.theme;
  applyTheme(resolved === 'dark' ? 'light' : 'dark');
  toast(document.documentElement.dataset.theme === 'dark' ? 'Dark theme' : 'Light theme');
});

window.addEventListener('scroll', () => {
  topbar.classList.toggle('scrolled', window.scrollY > 8);
}, { passive: true });

document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== productInput && scannerModal.hidden) {
    e.preventDefault();
    productInput.focus();
    productInput.select();
  }
});

if (supportLink && supportLink.dataset.url) {
  supportLink.href = supportLink.dataset.url;
  supportLink.hidden = false;
}

fetch('/api/meta').then((r) => r.json()).then((m) => {
  if (m.supportUrl) {
    supportLink.href = m.supportUrl;
    supportLink.textContent = m.supportLabel || 'Support this project';
    supportLink.hidden = false;
  }
}).catch(() => {});

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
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
    updateBestBar();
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
    return `${currency || 'USD'} ${Number(value).toFixed(2)}`;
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

function animateAmounts(container) {
  container.querySelectorAll('.amount[data-target]').forEach((el) => {
    const target = Number(el.dataset.target);
    if (!Number.isFinite(target) || target <= 0) {
      el.textContent = money(el.dataset.target, el.dataset.currency);
      return;
    }
    const start = performance.now();
    const duration = 450;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = money(target * eased, el.dataset.currency);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function skeletonRows(el, count = 5) {
  el.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const li = document.createElement('li');
    li.className = 'offer skeleton';
    const imageBar = i % 2 === 0 ? '<div class="bar" style="width:52px;height:52px"></div>' : '';
    li.innerHTML = `
      <div class="rank"></div>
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

function emptyRow(el, text, iconPath) {
  el.innerHTML = '';
  const li = document.createElement('li');
  li.className = 'empty';
  li.innerHTML = `
    <svg class="icon" viewBox="0 0 24 24"><path d="${iconPath || 'M21 21H3m18-8v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6l8 8Z'}"/></svg>
    ${escapeHtml(text)}
  `;
  el.appendChild(li);
}

function offerRow({ title, meta, amount, currency, shipping, itemPrice, url, image, best, demo, linkLabel, rank = true }) {
  const li = document.createElement('li');
  li.className = 'offer' + (best ? ' best' : '');
  li.style.setProperty('--i', String(li.parentNode ? li.parentNode.children.length : 0));

  const img = image
    ? `<img src="${escapeHtml(image)}" alt="" loading="lazy" onerror="this.remove()" />`
    : '';

  const pills =
    (best ? '<span class="pill best">Best</span>' : '') +
    (demo ? '<span class="pill demo">Demo</span>' : '');

  const breakdown =
    shipping === undefined
      ? ''
      : shipping > 0
        ? `${itemPrice !== undefined ? `${money(itemPrice, currency)} item · ` : ''}+ ${money(shipping, currency)} shipping`
        : `${itemPrice !== undefined ? `${money(itemPrice, currency)} item · ` : ''}free shipping`;
  const shippingText = breakdown ? `<div class="shipping">${breakdown}</div>` : '';

  li.innerHTML = `
    ${rank ? '<div class="rank"></div>' : ''}
    ${img}
    <div class="info">
      <div class="title">${escapeHtml(title)}${pills}</div>
      <div class="meta">${escapeHtml(meta)}</div>
      ${url ? `<a class="link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkLabel || 'View offer')} →</a>` : ''}
    </div>
    <div class="price">
      <div class="price-label">total</div>
      <div class="amount" data-target="${amount ?? ''}" data-currency="${escapeHtml(currency || 'USD')}"></div>
      ${shippingText}
    </div>
  `;
  return li;
}

function setVerdict(el, html, icon = true) {
  if (!html) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.innerHTML =
    (icon ? '<svg class="icon" viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>' : '') + html;
}

const SUGGESTIONS = ['sony wh-1000xm5', 'dyson v15', 'kindle paperwhite', 'oat milk', 'cordless drill'];

function renderChips() {
  chipsEl.innerHTML = '';
  const items = [
    ...starred.map((q) => ({ q, on: true })),
    ...recent.filter((q) => !starred.includes(q)).slice(0, 8).map((q) => ({ q, on: false }))
  ];
  if (!items.length) {
    chipsEl.hidden = false;
    chipsEl.classList.add('suggestions');
    SUGGESTIONS.forEach((q) => {
      const chip = document.createElement('span');
      chip.className = 'chip suggestion';
      const run = document.createElement('button');
      run.type = 'button';
      run.className = 'chip-run';
      run.textContent = q;
      run.addEventListener('click', () => {
        productInput.value = q;
        runQuery(q);
      });
      chip.append(run);
      chipsEl.appendChild(chip);
    });
    return;
  }
  chipsEl.classList.remove('suggestions');
  chipsEl.hidden = false;
  items.forEach(({ q, on }) => {
    const chip = document.createElement('span');
    chip.className = 'chip' + (on ? ' starred' : '');
    const run = document.createElement('button');
    run.type = 'button';
    run.className = 'chip-run';
    run.textContent = q;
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
      saveUi();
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
    saveUi();
  });
  chipsEl.appendChild(clear);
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
  saveUi();
  searchOnline(q);
  if (userLocation) searchLocal(q);
  updateTrackButton();
}

function visibleOffers() {
  let rows = currentOffers;
  if (freeshipToggle.checked) rows = rows.filter((r) => r.shipping === 0);
  const mode = sortSelect.value;
  rows = [...rows].sort((a, b) => {
    if (mode === 'price') return a.price - b.price;
    if (mode === 'merchant') return String(a.merchant).localeCompare(String(b.merchant));
    return a.total - b.total;
  });
  return rows;
}

function updateBestBar() {
  const top = [...currentOffers].sort((a, b) => a.total - b.total)[0];
  const onlineActive = document.getElementById('panel-online').classList.contains('active');
  const show = Boolean(onlineActive && top && Number.isFinite(top.total) && window.scrollY > 260);
  bestbar.hidden = !show;
  if (!show) return;
  bestbarAmount.textContent = money(top.total, top.currency || currentCurrency);
  bestbarMeta.textContent = top.merchant ? `at ${top.merchant}` : '';
  bestbarLink.href = top.url || '#';
}

window.addEventListener('scroll', () => updateBestBar(), { passive: true });

function renderOnlineResults() {
  const rows = visibleOffers();
  onlineResults.innerHTML = '';
  if (!rows.length) {
    emptyRow(onlineResults, currentOffers.length
      ? 'No offers match the free-shipping filter.'
      : 'No offers found. Try different wording or a shorter product name.');
    return;
  }
  rows.forEach((r, i) => {
    const row = offerRow({
      title: r.title,
      meta: [r.condition, r.merchant].filter(Boolean).join(' · '),
      amount: r.total,
      currency: r.currency,
      shipping: r.shipping,
      itemPrice: r.price,
      url: r.url,
      image: r.image,
      best: i === 0 && sortSelect.value === 'total' && !freeshipToggle.checked,
      demo: r.demo
    });
    row.style.setProperty('--i', String(i));
    onlineResults.appendChild(row);
  });
  animateAmounts(onlineResults);
}

function statsMedian(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

async function searchOnline(q) {
  searchBtn.disabled = true;
  setStatus(onlineStatus, 'Searching eBay and Google Shopping…');
  setVerdict(onlineVerdict, null);
  skeletonRows(onlineResults);
  onlineToolbar.hidden = true;
  try {
    const res = await fetch(`/api/online?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    currentOffers = data.results || [];
    currentCurrency = data.currency || 'USD';
    onlineToolbar.hidden = currentOffers.length === 0;
    if (!currentOffers.length) {
      setStatus(onlineStatus, '');
      emptyRow(onlineResults, 'No offers found. Try different wording or a shorter product name.');
      updateBestBar();
      return;
    }
    const demoMode = data.provider === 'demo';
    setStatus(
      onlineStatus,
      (demoMode ? 'Demo mode — add free API keys for live prices. ' : `Sources: ${data.provider}. `) +
        `${currentOffers.length} offers compared.`
    );
    const totals = currentOffers.map((r) => r.total).filter((t) => Number.isFinite(t));
    const best = Math.min(...totals);
    const median = statsMedian(totals);
    const top = [...currentOffers].sort((a, b) => a.total - b.total)[0];
    const savings =
      median > 0 && top.total < median * 0.97
        ? `That’s <strong>${Math.round(((median - top.total) / median) * 100)}% below the median</strong> — a saving of <strong>${money(median - top.total, currentCurrency)}</strong> versus a typical offer.`
        : 'Prices are tightly clustered right now — no standout deal, so any of the top offers is reasonable.';
    setVerdict(onlineVerdict, `
      <div class="verdict-hero">
        <div class="verdict-price">${money(top.total, currentCurrency)}</div>
        <div class="verdict-where">cheapest total right now · ${escapeHtml(top.merchant || 'unknown merchant')}</div>
      </div>
      <p class="verdict-sub">${savings}</p>
    `, false);
    renderOnlineResults();
    updateBestBar();
    noteWatchResult(q, best, currentCurrency);
    updateTrackButton();
  } catch (err) {
    onlineResults.innerHTML = '';
    onlineToolbar.hidden = true;
    setVerdict(onlineVerdict, null);
    updateBestBar();
    setStatus(onlineStatus, `Something went wrong: ${err.message}`, true);
  } finally {
    searchBtn.disabled = false;
  }
}

sortSelect.addEventListener('change', renderOnlineResults);
freeshipToggle.addEventListener('change', renderOnlineResults);

function setLocalVerdict(bestLocal, bestOnline, currency) {
  if (!Number.isFinite(bestLocal) || !Number.isFinite(bestOnline)) {
    setVerdict(localVerdict, null);
    return;
  }
  if (bestLocal < bestOnline * 0.98) {
    const pct = Math.round(((bestOnline - bestLocal) / bestOnline) * 100);
    setVerdict(localVerdict,
      `Buying locally looks <strong>${pct}% cheaper</strong> than the best online offer — you'd save <strong>${money(bestOnline - bestLocal, currency)}</strong>.`);
  } else if (bestOnline < bestLocal * 0.98) {
    const pct = Math.round(((bestLocal - bestOnline) / bestLocal) * 100);
    setVerdict(localVerdict,
      `Ordering online looks <strong>${pct}% cheaper</strong> than the nearest store estimate — you'd save <strong>${money(bestLocal - bestOnline, currency)}</strong>.`);
  } else {
    setVerdict(localVerdict, 'Local and online prices are about the same — pick whichever is more convenient.');
  }
}

async function searchLocal(q) {
  if (!userLocation) {
    setStatus(localStatus, 'Set your location first — button above, or type your city.', true);
    return;
  }
  setStatus(localStatus, 'Finding stores near you…');
  setVerdict(localVerdict, null);
  skeletonRows(localResults, 4);
  const { lat, lon } = userLocation;
  try {
    const res = await fetch(`/api/stores?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lon}`);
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
    let bestLocal = null;
    data.results.forEach((store) => {
      if (store.estimatedPrice !== null && (bestLocal === null || store.estimatedPrice < bestLocal)) {
        bestLocal = store.estimatedPrice;
      }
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
    const bestOnline = currentOffers.length ? Math.min(...currentOffers.map((r) => r.total)) : null;
    setLocalVerdict(bestLocal, bestOnline, data.currency);
    animateAmounts(localResults);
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

function isTracked(q) {
  return watchlist.some((e) => e.q.toLowerCase() === q.toLowerCase());
}

function updateTrackButton() {
  if (!lastQuery || !currentOffers.length) {
    trackBtn.disabled = true;
    return;
  }
  trackBtn.disabled = false;
}

trackBtn.addEventListener('click', () => {
  if (!lastQuery || !currentOffers.length) return;
  const best = Math.min(...currentOffers.map((r) => r.total));
  const existing = watchlist.find((e) => e.q.toLowerCase() === lastQuery.toLowerCase());
  if (existing) {
    existing.best = Math.min(existing.best, best);
    existing.last = best;
    existing.currency = currentCurrency;
    existing.updated = Date.now();
    toast(`Updated “${lastQuery}” — lowest seen ${money(existing.best, currentCurrency)}`);
  } else {
    watchlist.unshift({ q: lastQuery, best, last: best, currency: currentCurrency, updated: Date.now() });
    toast(`Now tracking “${lastQuery}” from ${money(best, currentCurrency)}`);
  }
  saveUi();
  updateTrackButton();
});

shareBtn.addEventListener('click', async () => {
  if (!currentOffers.length || !lastQuery) return;
  const rows = visibleOffers().slice(0, 5);
  const text = [
    `Cheapest for “${lastQuery}” — chpfind`,
    ...rows.map((r, i) => `${i + 1}. ${money(r.total, r.currency)} — ${r.merchant}: ${r.title}`)
  ].join('\n');
  try {
    if (navigator.share) {
      await navigator.share({ title: 'chpfind', text });
    } else {
      await navigator.clipboard.writeText(text);
      toast('Comparison copied to clipboard');
    }
  } catch {
    toast('Could not share — copying blocked by the browser');
  }
});

function renderWatchlist() {
  watchCount.textContent = watchlist.length
    ? `${watchlist.length} tracked item${watchlist.length === 1 ? '' : 's'}`
    : 'tracked items';
  watchResults.innerHTML = '';
  if (!watchlist.length) {
    setStatus(watchStatus, '');
    emptyRow(watchResults,
      'Nothing tracked yet. Search a product online, then hit “Track price” to watch its cheapest price here.',
      'M12 3v3m0 0c-4 0-7 3-7 7s3 7 7 7 7-3 7-7m-7-7c1.5 0 3 .5 4 1.5');
    return;
  }
  setStatus(watchStatus, 'Lowest price ever seen for each search. Re-check to catch price drops.');
  watchlist.forEach((entry, i) => {
    const li = document.createElement('li');
    li.className = 'offer';
    li.style.setProperty('--i', String(i));
    const change = entry.last - entry.best;
    const delta = Math.abs(change) < 0.005
      ? '<span class="meta">at the lowest seen</span>'
      : change < 0
        ? `<span class="delta-down">▼ ${money(Math.abs(change), entry.currency)} new low</span>`
        : `<span class="delta-up">▲ ${money(change, entry.currency)} above low</span>`;
    li.innerHTML = `
      <div class="info">
        <div class="title">${escapeHtml(entry.q)}</div>
        <div class="meta">${delta} · lowest ${money(entry.best, entry.currency)} · updated ${new Date(entry.updated).toLocaleDateString()}</div>
      </div>
      <div class="price">
        <div class="amount">${money(entry.last, entry.currency)}</div>
      </div>
    `;
    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.flexDirection = 'column';
    actions.style.gap = '6px';
    const re = document.createElement('button');
    re.type = 'button';
    re.className = 'ghost small';
    re.textContent = 'Re-check';
    re.addEventListener('click', () => {
      productInput.value = entry.q;
      runQuery(entry.q);
      document.querySelector('.tab[data-tab="online"]').click();
    });
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'ghost small';
    rm.textContent = 'Remove';
    rm.addEventListener('click', () => {
      watchlist = watchlist.filter((e) => e !== entry);
      saveUi();
      toast(`Stopped tracking “${entry.q}”`);
    });
    actions.append(re, rm);
    li.appendChild(actions);
    watchResults.appendChild(li);
  });
}

function noteWatchResult(q, cheapest, currency) {
  const entry = watchlist.find((e) => e.q.toLowerCase() === q.toLowerCase());
  if (!entry) return;
  const previousBest = entry.best;
  entry.last = cheapest;
  entry.currency = currency;
  entry.updated = Date.now();
  if (cheapest < previousBest - 0.005) {
    entry.best = cheapest;
    toast(`New lowest price for “${q}”: ${money(cheapest, currency)} (was ${money(previousBest, currency)})`);
  }
  saveUi();
}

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
    toast('Scanner library failed to load — check your connection and reload');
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
        toast(`Scanned: ${text}`);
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
    toast(`Identified as “${data.query}”`);
    runQuery(data.query);
  } catch (err) {
    onlineResults.innerHTML = '';
    setStatus(onlineStatus, `Identify failed: ${err.message}`, true);
  }
});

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

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

renderChips();
renderWatchlist();
