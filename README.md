# Chpfind

Find the actual cheapest price for a product — **online** (delivered to you) or **locally** (stores near you).

## What it does

- **Online tab** — searches **eBay Browse API** and **SerpAPI (Google Shopping)** in parallel, merges and dedupes the offers, sorts by total cost (item + shipping), and highlights the cheapest.
- **Near me tab** — uses your device location (or a typed city/postcode) to find matching stores within ~3 km via the free OpenStreetMap Overpass API, sorted by distance, with a walking-directions link. Since stores don't publish live shelf prices, each store shows an **estimated price** derived from the online median price × a typical markup for that store type.

## Quick start

```bash
npm install
npm start
# open http://localhost:3000
```

Without any API keys the app runs in **demo mode** (clearly labeled sample prices) so you can try the full flow immediately.

## Free API keys (for real prices)

Both providers have free tiers:

| Provider | Free tier | Get a key |
|---|---|---|
| eBay Developers Program | 5,000 calls/day | https://developer.ebay.com → sign up → Application Keys (Production) → copy Client ID + Client Secret |
| SerpAPI | 250 searches/month | https://serpapi.com → free plan → API key |

Copy `.env.example` to `.env` and fill in what you have:

```
EBAY_CLIENT_ID=...
EBAY_CLIENT_SECRET=...
SERPAPI_KEY=...
```

The app combines whichever providers are configured (both by default); if a provider fails or is missing, the other is used, and if both fail it falls back to demo data.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Server port |
| `ONLINE_PROVIDER` | `auto` | `auto`, `ebay`, `serpapi`, or `demo` |
| `EBAY_MARKETPLACE` | `EBAY_US` | eBay marketplace (e.g. `EBAY_DE`, `EBAY_GB`) |
| `SERPAPI_COUNTRY` | – | Google country code, e.g. `de`, `gb` |
| `STORE_RADIUS_M` | `3000` | Local search radius in meters |
| `OVERPASS_URL` | overpass-api.de | Alternative Overpass instance |

## API endpoints

- `GET /api/online?q=<product>` — merged online offers
- `GET /api/stores?q=<product>&lat=<lat>&lon=<lon>` — nearby stores + estimated prices
- `GET /api/geocode?q=<city or postcode>` — place lookup (Nominatim)

## Stack

Node.js + Express, zero-build vanilla JS front-end. External data: eBay, SerpAPI, OpenStreetMap (Overpass + Nominatim).
