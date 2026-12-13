const ebay = require('./ebay');
const serpapi = require('./serpapi');
const demo = require('./demo');

const providers = { ebay, serpapi, demo };

function configuredProviders() {
  const preferred = (process.env.ONLINE_PROVIDER || 'auto').toLowerCase();
  if (preferred === 'demo') return [];
  if (preferred === 'ebay') return ebay.isConfigured() ? [ebay] : [];
  if (preferred === 'serpapi') return serpapi.isConfigured() ? [serpapi] : [];
  const active = [];
  if (ebay.isConfigured()) active.push(ebay);
  if (serpapi.isConfigured()) active.push(serpapi);
  return active;
}

function normalizeTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mergeResults(allResults) {
  const seen = new Map();
  for (const result of allResults.sort((a, b) => a.total - b.total)) {
    const key = `${normalizeTitle(result.title)}|${String(result.merchant).toLowerCase()}`;
    const existing = seen.get(key);
    if (!existing || result.total < existing.total) {
      seen.set(key, result);
    }
  }
  return [...seen.values()].sort((a, b) => a.total - b.total).slice(0, 30);
}

async function search(query) {
  const active = configuredProviders();
  if (!active.length) {
    return demo.search(query);
  }
  const settled = await Promise.allSettled(active.map((p) => p.search(query)));
  const results = [];
  const used = [];
  const errors = [];
  settled.forEach((outcome, i) => {
    const name = active[i] === ebay ? 'ebay' : 'serpapi';
    if (outcome.status === 'fulfilled') {
      used.push(name);
      results.push(...outcome.value.results);
    } else {
      errors.push({ provider: name, message: String(outcome.reason && outcome.reason.message) });
    }
  });
  if (!results.length) {
    const fallback = await demo.search(query);
    fallback.errors = errors;
    return fallback;
  }
  return {
    provider: used.join('+'),
    currency: results[0] ? results[0].currency : 'USD',
    results: mergeResults(results),
    errors: errors.length ? errors : undefined
  };
}

function providerNames() {
  return configuredProviders().map((p) => (p === ebay ? 'ebay' : p === serpapi ? 'serpapi' : 'demo'));
}

module.exports = { search, configuredProviders, providerNames };
