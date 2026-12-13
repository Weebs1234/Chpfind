const SERPAPI_URL = 'https://serpapi.com/search.json';

function isConfigured() {
  return Boolean(process.env.SERPAPI_KEY);
}

function parsePrice(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return raw;
  const match = String(raw).replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

async function search(query) {
  const params = new URLSearchParams({
    engine: 'google_shopping',
    q: query,
    api_key: process.env.SERPAPI_KEY
  });
  if (process.env.SERPAPI_COUNTRY) {
    params.set('gl', process.env.SERPAPI_COUNTRY);
  }
  const res = await fetch(`${SERPAPI_URL}?${params}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`SerpAPI search failed: ${res.status} ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  const results = (data.shopping_results || [])
    .map((item) => {
      const price = parsePrice(item.extracted_price ?? item.price);
      if (price === null) return null;
      return {
        title: item.title,
        price,
        shipping: 0,
        total: price,
        currency: data.search_metadata && data.search_metadata.currency || 'USD',
        merchant: item.source || 'Google Shopping',
        url: item.product_link || item.link,
        image: item.thumbnail || null,
        condition: null
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.total - b.total)
    .slice(0, 24);
  return { provider: 'serpapi', currency: results[0] ? results[0].currency : 'USD', results };
}

module.exports = { isConfigured, search };
