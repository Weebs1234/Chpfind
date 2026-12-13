const MERCHANTS = ['Amazon', 'eBay', 'Walmart', 'Target', 'Best Buy', 'Etsy', 'Newegg'];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isConfigured() {
  return true;
}

async function search(query) {
  const rand = mulberry32(hash(query.toLowerCase()));
  const base = 5 + rand() * 195;
  const titleCase = query.replace(/\b\w/g, (c) => c.toUpperCase());
  const results = MERCHANTS.map((merchant, i) => {
    const price = Number((base * (0.72 + rand() * 0.6)).toFixed(2));
    const shipping = rand() > 0.5 ? 0 : Number((2 + rand() * 8).toFixed(2));
    return {
      title: `${titleCase} — demo listing ${i + 1}`,
      price,
      shipping,
      total: Number((price + shipping).toFixed(2)),
      currency: 'USD',
      merchant,
      url: 'https://www.google.com/search?q=' + encodeURIComponent(query + ' buy'),
      image: null,
      condition: 'New',
      demo: true
    };
  }).sort((a, b) => a.total - b.total);
  return { provider: 'demo', currency: 'USD', results };
}

module.exports = { isConfigured, search };
