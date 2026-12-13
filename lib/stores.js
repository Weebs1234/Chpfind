const OVERPASS_ENDPOINTS = (
  process.env.OVERPASS_URL ||
  [
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter'
  ].join(',')
)
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);
const DEFAULT_RADIUS = Number(process.env.STORE_RADIUS_M) || 3000;

const SHOP_KEYWORDS = [
  {
    match: /\b(milk|bread|cheese|egg|butter|rice|pasta|coffee|tea|sugar|salt|cereal|snack|chocolate|water|juice|flour|yogurt|oil|soup|bean)\b/,
    shops: ['supermarket', 'convenience', 'grocery', 'bakery', 'greengrocer', 'beverages']
  },
  {
    match: /\b(beer|wine|vodka|whisk(e)?y|rum|gin|tequila|liquor)\b/i,
    shops: ['alcohol', 'beverages', 'supermarket']
  },
  {
    match: /\b(phone|smartphone|iphone|android|laptop|computer|pc|tv|television|headphones|earbuds|camera|console|playstation|xbox|nintendo|tablet|monitor|keyboard|mouse|printer|router)\b/i,
    shops: ['electronics', 'computer', 'mobile_phone', 'hifi', 'video_games', 'appliance', 'camera']
  },
  {
    match: /\b(drill|hammer|screw|nail|paint|toolbox|wrench|pliers|saw|ladder)\b/i,
    shops: ['hardware', 'doityourself', 'trade']
  },
  {
    match: /\b(medicine|aspirin|ibuprofen|vitamin|shampoo|soap|toothpaste|toothbrush|deodorant|razor|bandage|cream)\b/i,
    shops: ['pharmacy', 'chemists', 'drugstore', 'beauty']
  },
  {
    match: /\b(shirt|pants|jeans|jacket|dress|skirt|socks|underwear|hoodie|sweater|coat|clothes|clothing|t-?shirt)\b/i,
    shops: ['clothes', 'shoes', 'second_hand']
  },
  {
    match: /\b(shoes|sneakers|boots|sandals|trainers)\b/i,
    shops: ['shoes', 'clothes']
  },
  {
    match: /\b(book|manga|comic|novel)\b/i,
    shops: ['books', 'newsagent', 'second_hand']
  },
  { match: /\b(toy|lego|puzzle|doll)\b/i, shops: ['toys'] },
  { match: /\b(bike|bicycle|helmet|pedal)\b/i, shops: ['bicycle', 'sports'] },
  { match: /\b(dog|cat|pet)\b/i, shops: ['pet'] },
  { match: /\b(plant|flower|seed)\b/i, shops: ['florist', 'garden_centre'] },
  { match: /\b(furniture|sofa|chair|table|bed|desk|shelf)\b/i, shops: ['furniture'] },
  {
    match: /\b(ball|racket|dumbbell|yoga|tent|backpack|camping|fishing)\b/i,
    shops: ['sports', 'outdoor']
  },
  {
    match: /\b(cigarette|vape|lighter|battery|umbrella|gift)\b/i,
    shops: ['supermarket', 'department_store', 'variety_store', 'convenience']
  }
];

const DEFAULT_SHOPS = ['supermarket', 'department_store', 'variety_store', 'convenience'];

const DEFAULT_MARKUP = {
  convenience: 1.3,
  supermarket: 1.05,
  grocery: 1.05,
  bakery: 1.1,
  pharmacy: 1.15,
  chemists: 1.15,
  drugstore: 1.1,
  electronics: 1.0,
  computer: 1.0,
  department_store: 1.05,
  default: 1.1
};

function loadMarkups() {
  try {
    const overrides = JSON.parse(process.env.LOCAL_MARKUP || '{}');
    if (overrides && typeof overrides === 'object' && !Array.isArray(overrides)) {
      return { ...DEFAULT_MARKUP, ...overrides };
    }
  } catch {}
  return DEFAULT_MARKUP;
}

const MARKUP = loadMarkups();

function shopsForQuery(query) {
  for (const entry of SHOP_KEYWORDS) {
    if (entry.match.test(query)) return entry.shops;
  }
  return DEFAULT_SHOPS;
}

function markupFor(shops) {
  for (const shop of shops) {
    if (MARKUP[shop]) return MARKUP[shop];
  }
  return MARKUP.default;
}

function haversineM(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function buildOverpassQuery(lat, lon, shops, radius) {
  const regex = `^(${shops.join('|')})$`;
  const blocks = ['node', 'way']
    .map((kind) => `${kind}["shop"~"${regex}"](around:${radius},${lat},${lon});`)
    .join('\n');
  return `[out:json][timeout:25];\n(\n${blocks}\n);\nout center tags;`;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function queryOverpass(q) {
  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'chpfind/1.0 (price comparison app; https://github.com/Weebs1234/Chpfind)'
        },
        body: 'data=' + encodeURIComponent(q)
      });
      if (!res.ok) {
        lastError = new Error(`Overpass ${endpoint} failed: ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (data.error) {
        lastError = new Error(`Overpass ${endpoint}: ${data.error}`);
        continue;
      }
      return data;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('All Overpass endpoints failed');
}

async function findStores({ lat, lon, query, radius = DEFAULT_RADIUS }) {
  const shops = shopsForQuery(query);
  const q = buildOverpassQuery(lat, lon, shops, radius);
  const data = await queryOverpass(q);
  const elements = (data.elements || [])
    .map((el) => {
      const tags = el.tags || {};
      const center = el.type === 'node' ? { lat: el.lat, lon: el.lon } : el.center;
      if (!center || !center.lat || !center.lon) return null;
      const name = tags.name || tags.brand || tags.operator;
      if (!name) return null;
      const distance = Math.round(haversineM(lat, lon, center.lat, center.lon));
      return {
        name,
        type: tags.shop || 'shop',
        lat: center.lat,
        lon: center.lon,
        distance,
        openingHours: tags.opening_hours || null,
        mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${center.lat},${center.lon}`
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 20);

  return { shops: elements, matchedShopTypes: shops, markup: markupFor(shops) };
}

function estimateLocalPrice(onlineMedian, markup) {
  if (onlineMedian === null) return null;
  return Number((onlineMedian * markup).toFixed(2));
}

module.exports = { findStores, estimateLocalPrice, median, shopsForQuery };
