const EBAY_OAUTH_URL = 'https://api.ebay.com/identity/v1/oauth2/token';
const EBAY_BROWSE_URL = 'https://api.ebay.com/buy/browse/v1/item_summary/search';
const SCOPES = 'https://api.ebay.com/oauth/api_scope';

let cachedToken = null;

function isConfigured() {
  return Boolean(process.env.EBAY_CLIENT_ID && process.env.EBAY_CLIENT_SECRET);
}

async function getAccessToken() {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60000) {
    return cachedToken.value;
  }
  const basic = Buffer.from(
    `${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`
  ).toString('base64');
  const res = await fetch(EBAY_OAUTH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${basic}`
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: SCOPES
    })
  });
  if (!res.ok) {
    throw new Error(`eBay OAuth failed: ${res.status}`);
  }
  const data = await res.json();
  cachedToken = {
    value: data.access_token,
    expiresAt: now + (data.expires_in || 7200) * 1000
  };
  return cachedToken.value;
}

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function search(query) {
  const token = await getAccessToken();
  const params = new URLSearchParams({
    q: query,
    limit: '24',
    sort: 'price'
  });
  const marketplace = process.env.EBAY_MARKETPLACE || 'EBAY_US';
  if (marketplace === 'EBAY_US') {
    params.set('filter', 'deliveryCountry:US');
  }
  const res = await fetch(`${EBAY_BROWSE_URL}?${params}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-EBAY-C-MARKETPLACE-ID': marketplace
    }
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`eBay search failed: ${res.status} ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  const results = (data.itemSummaries || [])
    .map((item) => {
      const price = toNumber(item.price && item.price.value);
      if (price === null) return null;
      const shipping = toNumber(
        item.shippingOptions &&
        item.shippingOptions[0] &&
        item.shippingOptions[0].shippingCost &&
        item.shippingOptions[0].shippingCost.value
      );
      return {
        title: item.title,
        price,
        shipping: shipping || 0,
        total: price + (shipping || 0),
        currency: (item.price && item.price.currency) || 'USD',
        merchant: item.merchantInfoName || (item.seller && item.seller.username) || 'eBay',
        url: item.itemWebUrl,
        image: (item.image && item.image.imageUrl) || null,
        condition: item.condition || null
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.total - b.total);
  return { provider: 'ebay', currency: results[0] ? results[0].currency : 'USD', results };
}

module.exports = { isConfigured, search };
