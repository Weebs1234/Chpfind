let config = null;

function loadConfig() {
  if (config) return config;
  config = { params: {}, supportUrl: process.env.SUPPORT_URL || null };
  try {
    const raw = JSON.parse(process.env.AFFILIATE_PARAMS || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      config.params = raw;
    }
  } catch {}
  return config;
}

function isConfigured() {
  const cfg = loadConfig();
  return Boolean(Object.keys(cfg.params).length || cfg.supportUrl);
}

function decorate(rawUrl) {
  const cfg = loadConfig();
  if (!rawUrl || !Object.keys(cfg.params).length) return rawUrl;
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return rawUrl;
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  for (const [domain, params] of Object.entries(cfg.params)) {
    if (host === domain.toLowerCase() || host.endsWith(`.${domain.toLowerCase()}`)) {
      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, String(value));
      }
      break;
    }
  }
  return url.toString();
}

module.exports = { decorate, isConfigured, loadConfig };
