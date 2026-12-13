# Chpfind

Find the actual cheapest price for a product — **online** (shipped to you) or **nearby** (pick up today). Installable as a phone app (PWA), with barcode scanning and AI photo identification.

## Features

- **Online search** — eBay Browse API and SerpAPI (Google Shopping) queried in parallel; offers merged, deduped, sorted by total cost (item + shipping); cheapest highlighted. Auto-fallback between providers, labeled demo mode when no keys are set.
- **Nearby search** — device location or typed city/postcode; matching stores within ~3 km via OpenStreetMap Overpass (multi-mirror failover), sorted by distance with directions links. Prices are estimates: online median × configurable per-store-type markup.
- **Barcode / QR scan** — point your camera at any product barcode (EAN/UPC) or QR code; the code becomes the search query. Runs in the browser (ZXing); only the decoded text is sent to the server.
- **AI photo identify** — snap the product, a vision model names it and the search runs automatically. Needs a vision API key (see below).
- **Monetization** — outbound offer links can be tagged with your affiliate parameters; optional "support this project" link. Affiliate codes never affect the displayed prices.
- **PWA** — installable on iPhone/Android home screens, dark/light/auto theme, offline-capable shell.
- **Watchlist** — track a search's cheapest price, see ▲▼ changes and new lows every time you re-check. All stored locally in your browser.
- **Results controls** — sort by total/price/merchant, free-shipping-only filter, share a comparison via native share or clipboard, `/` focuses search.
- **Verdict banners** — "best offer is X% below the median" online, and a local-vs-online cheaper verdict with estimated savings.

## Quick start

```bash
npm install
npm start
# open http://localhost:3000
```

## Run it on your iPhone

1. **Deploy it** (the scanner and location need HTTPS):
   - **Render (easiest):** push this repo to GitHub → Render → New Web Service → point at the repo → the included `render.yaml` sets it up. Free plan works.
   - **Docker anywhere:** `docker build -t chpfind . && docker run -p 3000:3000 --env-file .env chpfind`
2. Open the deployed `https://…` URL in Safari on your iPhone.
3. Share → **Add to Home Screen** — it launches fullscreen like a native app, with your icon.

Note: iOS only allows camera (barcode scanning) and geolocation on HTTPS — localhost and plain-HTTP LAN addresses won't work for those two features.

## API keys (all have free tiers)

| Purpose | Provider | Free tier | Env vars |
|---|---|---|---|
| Online prices | [eBay Developers Program](https://developer.ebay.com) | 5,000 calls/day | `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` |
| Online prices | [SerpAPI](https://serpapi.com) | 250 searches/month | `SERPAPI_KEY` |
| Photo identify | [Mistral](https://console.mistral.ai) (Pixtral) | free tier available | `MISTRAL_API_KEY` |
| Photo identify | Any OpenAI-compatible API | varies | `OPENAI_API_KEY`, optional `OPENAI_BASE_URL`, `OPENAI_VISION_MODEL` |

Copy `.env.example` → `.env` and fill in what you have. The app combines whichever providers are configured and falls back gracefully.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Server port |
| `ONLINE_PROVIDER` | `auto` | `auto`, `ebay`, `serpapi`, or `demo` |
| `EBAY_MARKETPLACE` | `EBAY_US` | e.g. `EBAY_DE`, `EBAY_GB` |
| `SERPAPI_COUNTRY` | – | Google country code, e.g. `de`, `gb` |
| `STORE_RADIUS_M` | `3000` | Local search radius in meters |
| `LOCAL_MARKUP` | built-ins | JSON overrides, e.g. `{"convenience":1.4,"pharmacy":1.2}` |
| `AFFILIATE_PARAMS` | – | JSON domain→params, e.g. `{"ebay.com":{"epid":"123"},"amazon.com":{"tag":"you-20"}}` |
| `SUPPORT_URL` / `SUPPORT_LABEL` | – | Optional support/donation link in the footer |
| `OVERPASS_URL` | public mirrors | Comma-separated Overpass endpoints |

### Earning money

1. Join the [eBay Partner Network](https://partnernetwork.ebay.com) and/or [Amazon Associates](https://affiliate-program.amazon.com) — both free.
2. Put your tracking parameters in `AFFILIATE_PARAMS` (see `.env.example`). Offer links leaving the app get tagged automatically.
3. Optionally set `SUPPORT_URL` (Buy Me a Coffee, GitHub Sponsors, …) to show a discreet footer link.

Affiliate disclosure text is built into the footer to keep the app compliant.

## API endpoints

- `GET /api/online?q=<product>` — merged online offers (affiliate-tagged)
- `GET /api/stores?q=<product>&lat=<lat>&lon=<lon>` — nearby stores + estimated prices
- `GET /api/geocode?q=<city or postcode>` — place lookup (Nominatim)
- `POST /api/identify` `{image: <data-url>}` — AI product identification
- `GET /api/meta` — support-link config

## Stack

Node.js + Express, zero-build vanilla JS front-end (PWA: manifest + service worker). External data: eBay, SerpAPI, OpenStreetMap (Overpass + Nominatim), Mistral/OpenAI vision.
