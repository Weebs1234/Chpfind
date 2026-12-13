const path = require('path');
const express = require('express');
const online = require('./lib/online');
const stores = require('./lib/stores');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/online', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.status(400).json({ error: 'Missing "q" query parameter' });
  }
  try {
    const data = await online.search(q);
    res.json({ ...data, query: q });
  } catch (err) {
    res.status(502).json({ error: String(err.message || err) });
  }
});

app.get('/api/geocode', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.status(400).json({ error: 'Missing "q" query parameter' });
  }
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', q);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '1');
    const r = await fetch(url, {
      headers: { 'User-Agent': 'chpfind/1.0 (price comparison demo)' }
    });
    if (!r.ok) throw new Error(`Nominatim failed: ${r.status}`);
    const data = await r.json();
    if (!data.length) return res.status(404).json({ error: 'Location not found' });
    res.json({
      lat: Number(data[0].lat),
      lon: Number(data[0].lon),
      label: data[0].display_name
    });
  } catch (err) {
    res.status(502).json({ error: String(err.message || err) });
  }
});

app.get('/api/stores', async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const q = String(req.query.q || '').trim();
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ error: 'Missing or invalid "lat"/"lon"' });
  }
  if (!q) {
    return res.status(400).json({ error: 'Missing "q" query parameter' });
  }
  try {
    const [onlineData, storeData] = await Promise.all([
      online.search(q),
      stores.findStores({ lat, lon, q })
    ]);
    const totals = onlineData.results.map((r) => r.total);
    const onlineMedian = stores.median(totals);
    res.json({
      query: q,
      provider: onlineData.provider,
      currency: onlineData.currency,
      onlineMedian,
      ...storeData,
      results: storeData.shops.map((shop) => ({
        ...shop,
        estimatedPrice: stores.estimateLocalPrice(onlineMedian, storeData.markup),
        estimated: true
      }))
    });
  } catch (err) {
    res.status(502).json({ error: String(err.message || err) });
  }
});

app.listen(PORT, () => {
  console.log(`chpfind running at http://localhost:${PORT}`);
});
