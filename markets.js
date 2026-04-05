/* ══════════════════════════════════════════════════════════
   MARKETS HUB — markets.js
   Extends the existing dashboard's app.js data layer.
   Uses the same BACKEND_URL and FALLBACK data.
   ══════════════════════════════════════════════════════════ */

(function() {
'use strict';

// ── Constants ─────────────────────────────────────────────
const BACKEND = typeof BACKEND_URL !== 'undefined' ? BACKEND_URL : 'https://dashboard-backend-1wmo.onrender.com/api';
const WATCH_KEY = 'fm-markets-watchlist';

// ── State ─────────────────────────────────────────────────
let mktQuoteStore = {};         // symbol → { price, changePct }
let mktUserWatchlist = [];      // array of symbol strings
let mktNewsFilter = 'all';
let mktStockGroup = 'megacap';
let mktChatHistory = [];
let mktChatLoading = false;

// ── Stock groups ──────────────────────────────────────────
const STOCK_GROUPS = {
  megacap: [
    { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology' },
    { symbol: 'MSFT', name: 'Microsoft Corp.', sector: 'Technology' },
    { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Technology' },
    { symbol: 'AMZN', name: 'Amazon.com', sector: 'Consumer' },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Technology' },
    { symbol: 'META', name: 'Meta Platforms', sector: 'Technology' },
    { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Automotive' },
    { symbol: 'BRK/B', name: 'Berkshire B', sector: 'Financials' },
  ],
  tech: [
    { symbol: 'NVDA', name: 'NVIDIA Corp.', sector: 'Semiconductors' },
    { symbol: 'AMD', name: 'AMD', sector: 'Semiconductors' },
    { symbol: 'AVGO', name: 'Broadcom', sector: 'Semiconductors' },
    { symbol: 'NFLX', name: 'Netflix', sector: 'Streaming' },
    { symbol: 'CRM', name: 'Salesforce', sector: 'SaaS' },
    { symbol: 'ORCL', name: 'Oracle', sector: 'Enterprise' },
    { symbol: 'PLTR', name: 'Palantir', sector: 'AI/Data' },
    { symbol: 'SNOW', name: 'Snowflake', sector: 'Cloud' },
  ],
  finance: [
    { symbol: 'JPM', name: 'JPMorgan Chase', sector: 'Banking' },
    { symbol: 'GS', name: 'Goldman Sachs', sector: 'Banking' },
    { symbol: 'MS', name: 'Morgan Stanley', sector: 'Banking' },
    { symbol: 'BAC', name: 'Bank of America', sector: 'Banking' },
    { symbol: 'WFC', name: 'Wells Fargo', sector: 'Banking' },
    { symbol: 'BLK', name: 'BlackRock', sector: 'Asset Mgmt' },
    { symbol: 'V', name: 'Visa', sector: 'Payments' },
    { symbol: 'MA', name: 'Mastercard', sector: 'Payments' },
  ],
  energy: [
    { symbol: 'XOM', name: 'Exxon Mobil', sector: 'Oil & Gas' },
    { symbol: 'CVX', name: 'Chevron', sector: 'Oil & Gas' },
    { symbol: 'COP', name: 'ConocoPhillips', sector: 'E&P' },
    { symbol: 'SLB', name: 'SLB', sector: 'Oil Services' },
    { symbol: 'OXY', name: 'Occidental', sector: 'E&P' },
    { symbol: 'MPC', name: 'Marathon Petroleum', sector: 'Refining' },
    { symbol: 'NEE', name: 'NextEra Energy', sector: 'Utilities' },
    { symbol: 'USO', name: 'US Oil ETF', sector: 'ETF' },
  ],
};

// Sector definitions
const SECTOR_DEFS = [
  { etf: 'XLK', name: 'Technology' },
  { etf: 'XLF', name: 'Financials' },
  { etf: 'XLY', name: 'Cons. Disc.' },
  { etf: 'XLV', name: 'Health Care' },
  { etf: 'XLE', name: 'Energy' },
  { etf: 'XLI', name: 'Industrials' },
  { etf: 'XLP', name: 'Cons. Staples' },
  { etf: 'XLB', name: 'Materials' },
  { etf: 'XLU', name: 'Utilities' },
  { etf: 'XLRE', name: 'Real Estate' },
  { etf: 'XLC', name: 'Comm. Svcs' },
];

// Commodity / crypto defs
const COMMODITY_DEFS = [
  { symbol: 'GLD', name: 'Gold', sub: 'GLD ETF proxy', icon: '🟡' },
  { symbol: 'SLV', name: 'Silver', sub: 'SLV ETF proxy', icon: '⬜' },
  { symbol: 'USO', name: 'WTI Crude', sub: 'USO ETF proxy', icon: '🛢️' },
  { symbol: 'UNG', name: 'Natural Gas', sub: 'UNG ETF proxy', icon: '🔥' },
];
const CRYPTO_DEFS = [
  { symbol: 'BTC/USD', name: 'Bitcoin', sub: 'BTC/USD', icon: '₿' },
  { symbol: 'ETH/USD', name: 'Ethereum', sub: 'ETH/USD', icon: 'Ξ' },
  { symbol: 'XRP/USD', name: 'XRP', sub: 'XRP/USD', icon: '✦' },
];

// Index card definitions
const INDEX_DEFS = [
  { id: 'spy', symbol: 'SPY', name: 'S&P 500' },
  { id: 'qqq', symbol: 'QQQ', name: 'Nasdaq 100' },
  { id: 'dia', symbol: 'DIA', name: 'Dow Jones' },
  { id: 'iwm', symbol: 'IWM', name: 'Russell 2000' },
  { id: 'vix', symbol: 'VIX', name: 'VIX' },
];

// ── Helpers ───────────────────────────────────────────────
function fmtPrice(price) {
  const n = Number(price);
  if (!Number.isFinite(n)) return '—';
  if (n >= 1000) return '$' + n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  return '$' + n.toFixed(2);
}
function fmtPct(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return '—';
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
}
function clsOf(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return 'flat';
  return n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
}
function getQuote(symbol) {
  // Check shared app.js stores first, then our local store
  if (typeof watchlistStore !== 'undefined' && watchlistStore[symbol]) return watchlistStore[symbol];
  if (typeof indexStore !== 'undefined') {
    for (const def of INDEX_DEFS) {
      if (def.symbol === symbol && indexStore[def.id]) return indexStore[def.id];
    }
  }
  return mktQuoteStore[symbol] || null;
}

// Sparkline SVG generator (pure SVG, no Chart.js overhead)
function makeSvgSparkline(data, positive, w = 64, h = 24) {
  if (!data || data.length < 2) return '';
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pad = h * 0.1;
  const step = w / (data.length - 1);
  const pts = data.map((v, i) => {
    const x = i * step;
    const y = h - pad - ((v - min) / range) * (h - 2 * pad);
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const color = positive ? '#4db87a' : '#d16262';
  const areaClose = ` L ${w} ${h} L 0 ${h} Z`;
  const uid = 'sg' + Math.random().toString(36).slice(2,7);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="mkt-sparkline">
    <defs>
      <linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="${pts}${areaClose}" fill="url(#${uid})"/>
    <path d="${pts}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

// Generate plausible sparkline from a price + pct change
function fakeSparkline(price, changePct, points = 24) {
  const arr = [];
  let cur = price / (1 + changePct / 100); // start
  for (let i = 0; i < points; i++) {
    cur += (Math.random() - 0.45) * price * 0.003;
    arr.push(cur);
  }
  arr[arr.length - 1] = price; // end at current price
  return arr;
}

// Fetch from backend with fallback
async function mktFetch(endpoint, opts = {}) {
  try {
    const hasBody = opts.body !== undefined;
    const r = await fetch(`${BACKEND}${endpoint}`, {
      method: opts.method || 'GET',
      headers: { ...(hasBody && { 'Content-Type': 'application/json' }), ...opts.headers },
      body: hasBody ? JSON.stringify(opts.body) : undefined
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    return null;
  }
}

// ── Index Cards ───────────────────────────────────────────
function renderIndexCards() {
  const grid = document.getElementById('mktIndexGrid');
  if (!grid) return;

  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK : {};

  grid.innerHTML = INDEX_DEFS.map(def => {
    const storeEntry = (typeof indexStore !== 'undefined' && indexStore[def.id]) || (fb.indices && fb.indices[def.id]);
    const wlEntry = (typeof watchlistStore !== 'undefined' && watchlistStore[def.symbol]) || mktQuoteStore[def.symbol];
    const price = storeEntry?.price || wlEntry?.price || null;
    const changePct = storeEntry?.changePct || wlEntry?.changePct || 0;
    const closes = storeEntry?.closes || fakeSparkline(price || 100, changePct);
    const isPos = changePct >= 0;
    const cls = isPos ? 'up' : 'down';
    const arrow = isPos
      ? `<svg class="mkt-idx-arrow up" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>`
      : `<svg class="mkt-idx-arrow down" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>`;

    return `<div class="mkt-index-card">
      <div class="mkt-idx-header">
        <div class="mkt-idx-name">${def.name} · <span style="color:var(--green-2)">${def.symbol}</span></div>
        ${arrow}
      </div>
      <div class="mkt-idx-value">${price ? fmtPrice(price) : '—'}</div>
      <div class="mkt-idx-footer">
        <div>
          <span class="mkt-idx-change ${cls}">${fmtPct(changePct)}</span>
        </div>
        <div class="mkt-idx-pct ${cls}">${isPos ? '▲' : '▼'} ${Math.abs(changePct).toFixed(2)}%</div>
        <div>${makeSvgSparkline(closes, isPos, 56, 22)}</div>
      </div>
    </div>`;
  }).join('');
}

// ── Stock Table ───────────────────────────────────────────
function renderStockTable() {
  const wrap = document.getElementById('mktStockRows');
  if (!wrap) return;
  const stocks = STOCK_GROUPS[mktStockGroup] || STOCK_GROUPS.megacap;

  wrap.innerHTML = stocks.map(s => {
    const q = getQuote(s.symbol);
    const price = q?.price ?? null;
    const changePct = q?.changePct ?? null;
    const cls = clsOf(changePct);
    const sparkData = (price && changePct !== null) ? fakeSparkline(price, changePct) : null;
    const sparkSvg = sparkData ? makeSvgSparkline(sparkData, changePct >= 0, 56, 20) : '<span style="color:var(--muted-2);font-size:9px">loading</span>';

    return `<div class="mkt-stock-row">
      <div class="mkt-stock-sym">${s.symbol.replace('/B','')}</div>
      <div>
        <div class="mkt-stock-name">${s.name}</div>
        <div class="mkt-stock-sector">${s.sector}</div>
      </div>
      <div class="mkt-sparkline-cell">${sparkSvg}</div>
      <div class="mkt-stock-price">${price !== null ? fmtPrice(price) : '—'}</div>
      <div class="mkt-stock-change ${cls}">${changePct !== null ? fmtPct(changePct) : '—'}</div>
    </div>`;
  }).join('');
}

function initStockTabs() {
  document.querySelectorAll('#stockTabs .mkt-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#stockTabs .mkt-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mktStockGroup = btn.dataset.group;
      renderStockTable();
    });
  });
}

// ── Sectors Heatmap ───────────────────────────────────────
function renderSectors() {
  const grid = document.getElementById('mktSectorGrid');
  if (!grid) return;
  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK.sectors || {} : {};

  grid.innerHTML = SECTOR_DEFS.map(s => {
    const q = getQuote(s.etf);
    const changePct = q?.changePct ?? fb[s.etf]?.changePct ?? 0;
    const cls = changePct > 0 ? 'pos' : changePct < 0 ? 'neg' : 'flat-tile';
    const sign = changePct >= 0 ? '+' : '';
    return `<div class="mkt-sector-tile ${cls}">
      <div class="mkt-sector-etf">${s.etf}</div>
      <div class="mkt-sector-name">${s.name}</div>
      <div class="mkt-sector-pct">${sign}${Number(changePct).toFixed(2)}%</div>
    </div>`;
  }).join('');
}

// ── News Feed ─────────────────────────────────────────────
const NEWS_FALLBACK = [
  { source: 'Reuters', headline: 'Fed Officials Signal Rate Cuts May Come Later Than Expected', time: '2m ago', category: 'Economy' },
  { source: 'Bloomberg', headline: 'NVIDIA Surges as Data Center Revenue Forecasts Hit Record Highs', time: '8m ago', category: 'Tech' },
  { source: 'CNBC', headline: 'Oil Prices Surge Amid Middle East Supply Concerns', time: '15m ago', category: 'Commodities' },
  { source: 'WSJ', headline: 'Gold Approaches All-Time High as Investors Seek Safe Haven', time: '23m ago', category: 'Commodities' },
  { source: 'Bloomberg', headline: 'Treasury Yields Rise Sharply Following Strong Jobs Report', time: '35m ago', category: 'Economy' },
  { source: 'Reuters', headline: 'Tesla Unveils Next-Generation Autonomous Driving System', time: '48m ago', category: 'Tech' },
  { source: 'FT', headline: 'European Markets Rally on Trade Deal Optimism', time: '1h ago', category: 'Markets' },
  { source: 'CNBC', headline: 'Fed Balance Sheet Runoff Continues Amid Inflation Uncertainty', time: '1h ago', category: 'Economy' },
  { source: 'Reuters', headline: 'Bitcoin Crosses $85,000 on ETF Inflow Surge', time: '2h ago', category: 'Crypto' },
  { source: 'Bloomberg', headline: 'Apple Services Revenue Beats Estimates, Stock Climbs', time: '2h ago', category: 'Tech' },
];

let allNewsItems = [...NEWS_FALLBACK];

function renderNews() {
  const list = document.getElementById('mktNewsList');
  if (!list) return;
  const filterLower = mktNewsFilter.toLowerCase();
  const items = filterLower === 'all' ? allNewsItems : allNewsItems.filter(n => n.category.toLowerCase().includes(filterLower));

  list.innerHTML = items.slice(0, 12).map(item => `
    <div class="mkt-news-item">
      <div class="mkt-news-meta">
        <span class="mkt-news-source">${item.source}</span>
        <span class="mkt-news-time">${item.time || item.age || ''}</span>
        <span class="mkt-news-cat">${item.category || item.tag || 'MKT'}</span>
      </div>
      <div class="mkt-news-headline">${item.headline || item.title || ''}</div>
    </div>`).join('');
}

function initNewsTabs() {
  document.querySelectorAll('#newsTabs .mkt-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#newsTabs .mkt-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mktNewsFilter = btn.dataset.filter;
      renderNews();
    });
  });
}

async function loadNews() {
  const data = await mktFetch('/news');
  if (!Array.isArray(data)) return;
  const mapped = data.slice(0, 15).map(item => ({
    source: item.source || 'Newswire',
    headline: item.headline || item.title || '',
    time: relTimeMs(item.datetime),
    category: item.category || 'Markets',
  })).filter(i => i.headline);
  if (mapped.length) {
    allNewsItems = mapped;
    renderNews();
  }
}

function relTimeMs(unix) {
  if (!unix) return '';
  const diff = Math.max(0, Date.now() - unix * 1000);
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// ── Commodities & Crypto ──────────────────────────────────
function renderCommodities() {
  const wrap = document.getElementById('mktCommodityRows');
  if (!wrap) return;
  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK : {};

  wrap.innerHTML = COMMODITY_DEFS.map(c => {
    const q = getQuote(c.symbol);
    const fb2 = fb.commodityProxies && fb.commodityProxies[c.symbol];
    const price = q?.price ?? fb2?.price ?? null;
    const changePct = q?.changePct ?? fb2?.changePct ?? null;
    const cls = clsOf(changePct);
    return `<div class="mkt-comm-row">
      <div class="mkt-comm-icon">${c.icon}</div>
      <div><div class="mkt-comm-name">${c.name}</div><div class="mkt-comm-sym">${c.sub}</div></div>
      <div class="mkt-comm-price">${price !== null ? fmtPrice(price) : '—'}</div>
      <div class="mkt-comm-change ${cls}">${changePct !== null ? fmtPct(changePct) : '—'}</div>
    </div>`;
  }).join('');
}

function renderCryptoPanel() {
  const wrap = document.getElementById('mktCryptoRows');
  if (!wrap) return;
  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK : {};

  wrap.innerHTML = CRYPTO_DEFS.map(c => {
    const q = getQuote(c.symbol);
    const fb2 = fb.crypto && fb.crypto[c.symbol];
    const price = q?.price ?? fb2?.price ?? null;
    const changePct = q?.changePct ?? fb2?.changePct ?? null;
    const cls = clsOf(changePct);
    return `<div class="mkt-comm-row">
      <div class="mkt-comm-icon">${c.icon}</div>
      <div><div class="mkt-comm-name">${c.name}</div><div class="mkt-comm-sym">${c.sub}</div></div>
      <div class="mkt-comm-price">${price !== null ? fmtPrice(price) : '—'}</div>
      <div class="mkt-comm-change ${cls}">${changePct !== null ? fmtPct(changePct) : '—'}</div>
    </div>`;
  }).join('');
}

// ── Watchlist ─────────────────────────────────────────────
function loadWatchlistLS() {
  try { mktUserWatchlist = JSON.parse(localStorage.getItem(WATCH_KEY) || '[]'); } catch { mktUserWatchlist = []; }
}
function saveWatchlistLS() {
  localStorage.setItem(WATCH_KEY, JSON.stringify(mktUserWatchlist));
}

function renderWatchlist() {
  const wrap = document.getElementById('mktWatchlist');
  if (!wrap) return;
  if (!mktUserWatchlist.length) {
    wrap.innerHTML = '<div class="mkt-watch-empty">No symbols added. Type a ticker above and click + Add.</div>';
    return;
  }
  wrap.innerHTML = mktUserWatchlist.map(sym => {
    const q = getQuote(sym);
    const price = q?.price ?? null;
    const changePct = q?.changePct ?? null;
    const cls = clsOf(changePct);
    return `<div class="mkt-watch-row">
      <div class="mkt-watch-sym">${sym.replace('/USD','')}</div>
      <div class="mkt-watch-name">&nbsp;</div>
      <div class="mkt-watch-price">${price !== null ? fmtPrice(price) : '—'}</div>
      <div class="mkt-watch-chg ${cls}">${changePct !== null ? fmtPct(changePct) : '—'}</div>
      <button class="mkt-watch-del" data-sym="${sym}">✕</button>
    </div>`;
  }).join('');

  wrap.querySelectorAll('.mkt-watch-del').forEach(btn => {
    btn.addEventListener('click', () => {
      mktUserWatchlist = mktUserWatchlist.filter(s => s !== btn.dataset.sym);
      saveWatchlistLS();
      renderWatchlist();
    });
  });
}

async function fetchWatchlistQuotes() {
  if (!mktUserWatchlist.length) return;
  const data = await mktFetch('/quotes', { method: 'POST', body: mktUserWatchlist });
  if (data) {
    for (const sym of mktUserWatchlist) {
      const q = data[sym];
      if (q && !q.error) {
        mktQuoteStore[sym] = { symbol: sym, price: Number(q.close || q.price), changePct: Number(q.change_percent || q.percent_change) || 0 };
      }
    }
    renderWatchlist();
  }
}

function initWatchlist() {
  loadWatchlistLS();
  renderWatchlist();

  const input = document.getElementById('mktWatchInput');
  const addBtn = document.getElementById('mktWatchAdd');
  const add = () => {
    const sym = (input.value || '').trim().toUpperCase();
    if (!sym || mktUserWatchlist.includes(sym)) { input.value = ''; return; }
    mktUserWatchlist.push(sym);
    saveWatchlistLS();
    input.value = '';
    renderWatchlist();
    fetchWatchlistQuotes();
  };
  addBtn.addEventListener('click', add);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
}

// ── Search ────────────────────────────────────────────────
const SEARCH_UNIVERSE = [
  { symbol: 'AAPL', name: 'Apple Inc.', type: 'Stock' },
  { symbol: 'MSFT', name: 'Microsoft', type: 'Stock' },
  { symbol: 'NVDA', name: 'NVIDIA', type: 'Stock' },
  { symbol: 'GOOGL', name: 'Alphabet', type: 'Stock' },
  { symbol: 'AMZN', name: 'Amazon', type: 'Stock' },
  { symbol: 'META', name: 'Meta Platforms', type: 'Stock' },
  { symbol: 'TSLA', name: 'Tesla', type: 'Stock' },
  { symbol: 'JPM', name: 'JPMorgan Chase', type: 'Stock' },
  { symbol: 'SPY', name: 'S&P 500 ETF', type: 'ETF' },
  { symbol: 'QQQ', name: 'Nasdaq 100 ETF', type: 'ETF' },
  { symbol: 'GLD', name: 'Gold ETF', type: 'ETF' },
  { symbol: 'BTC/USD', name: 'Bitcoin', type: 'Crypto' },
  { symbol: 'ETH/USD', name: 'Ethereum', type: 'Crypto' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', type: 'Stock' },
  { symbol: 'AVGO', name: 'Broadcom', type: 'Stock' },
  { symbol: 'NFLX', name: 'Netflix', type: 'Stock' },
  { symbol: 'GS', name: 'Goldman Sachs', type: 'Stock' },
  { symbol: 'XOM', name: 'Exxon Mobil', type: 'Stock' },
  { symbol: 'CVX', name: 'Chevron', type: 'Stock' },
  { symbol: 'VIX', name: 'Volatility Index', type: 'Index' },
];

function initSearch() {
  const input = document.getElementById('mktSearch');
  const results = document.getElementById('mktSearchResults');
  if (!input || !results) return;

  input.addEventListener('input', () => {
    const q = input.value.trim().toUpperCase();
    if (!q || q.length < 1) { results.style.display = 'none'; return; }
    const matches = SEARCH_UNIVERSE.filter(s =>
      s.symbol.includes(q) || s.name.toUpperCase().includes(q)
    ).slice(0, 6);
    if (!matches.length) { results.style.display = 'none'; return; }
    results.style.display = 'block';
    results.innerHTML = matches.map(m => {
      const qt = getQuote(m.symbol);
      const priceStr = qt?.price ? fmtPrice(qt.price) : '—';
      return `<div class="mkt-search-result-item" data-sym="${m.symbol}">
        <span class="mkt-search-sym">${m.symbol}</span>
        <span class="mkt-search-name">${m.name}</span>
        <span class="mkt-search-price">${priceStr}</span>
      </div>`;
    }).join('');
    results.querySelectorAll('.mkt-search-result-item').forEach(row => {
      row.addEventListener('click', () => {
        const sym = row.dataset.sym;
        if (!mktUserWatchlist.includes(sym)) {
          mktUserWatchlist.push(sym);
          saveWatchlistLS();
          renderWatchlist();
          fetchWatchlistQuotes();
        }
        input.value = '';
        results.style.display = 'none';
      });
    });
  });

  document.addEventListener('click', e => {
    if (!input.contains(e.target) && !results.contains(e.target)) results.style.display = 'none';
  });
}

// ── AI Chat ───────────────────────────────────────────────
function buildMarketContext() {
  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK : {};
  const spy = getQuote('SPY') || (fb.indices && fb.indices.spy) || {};
  const qqq = getQuote('QQQ') || (fb.indices && fb.indices.qqq) || {};
  const vix = getQuote('VIX') || (fb.indices && fb.indices.vix) || {};
  const gld = getQuote('GLD') || {};
  const uso = getQuote('USO') || {};
  const btc = getQuote('BTC/USD') || {};
  const ylds = typeof yieldStore !== 'undefined' ? yieldStore : {};

  return [
    `Current market data snapshot (use this as context for your response):`,
    `S&P 500 (SPY): ${fmtPrice(spy.price)} ${fmtPct(spy.changePct)}`,
    `Nasdaq (QQQ): ${fmtPrice(qqq.price)} ${fmtPct(qqq.changePct)}`,
    `VIX: ${Number(vix.price || 23.87).toFixed(2)}`,
    `Gold (GLD): ${fmtPrice(gld.price)} ${fmtPct(gld.changePct)}`,
    `Oil (USO): ${fmtPrice(uso.price)} ${fmtPct(uso.changePct)}`,
    `Bitcoin: ${fmtPrice(btc.price)} ${fmtPct(btc.changePct)}`,
    ylds['2Y'] ? `2Y Treasury: ${ylds['2Y'].toFixed(2)}%` : '',
    ylds['10Y'] ? `10Y Treasury: ${ylds['10Y'].toFixed(2)}%` : '',
    `\nPlease provide a concise, professional financial analysis response. Use bullet points where helpful. Be direct and analytical.`
  ].filter(Boolean).join('\n');
}

function appendChatMessage(role, content, isLoading = false) {
  const msgs = document.getElementById('mktChatMessages');
  if (!msgs) return;

  const div = document.createElement('div');
  div.className = `mkt-chat-msg ${role}`;
  div.id = isLoading ? 'mkt-loading-msg' : '';

  const iconLabel = role === 'assistant' ? 'AI' : 'YOU';
  const bubbleHtml = isLoading
    ? `<div class="mkt-chat-typing"><div class="mkt-typing-dot"></div><div class="mkt-typing-dot"></div><div class="mkt-typing-dot"></div></div>`
    : `<div class="mkt-msg-bubble">${formatChatMarkdown(content)}</div>`;

  div.innerHTML = `
    ${role === 'user' ? '' : `<div class="mkt-msg-icon">${iconLabel}</div>`}
    ${bubbleHtml}
    ${role === 'user' ? `<div class="mkt-msg-icon">${iconLabel}</div>` : ''}
  `;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function formatChatMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^• (.+)$/gm, '<li>$1</li>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>')
    .replace(/^(?!<)(.+)$/, '<p>$1</p>');
}

async function sendChatMessage(userText) {
  if (!userText.trim() || mktChatLoading) return;
  mktChatLoading = true;

  const sendBtn = document.getElementById('mktChatSend');
  const chatInput = document.getElementById('mktChatInput');
  if (sendBtn) sendBtn.disabled = true;
  if (chatInput) chatInput.disabled = true;

  // Add user message
  mktChatHistory.push({ role: 'user', content: userText });
  appendChatMessage('user', userText);

  // Show typing indicator
  appendChatMessage('assistant', '', true);

  try {
    const systemContext = buildMarketContext();
    // Call Anthropic API via the artifact system (proxied)
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 600,
        system: `You are a professional financial analyst assistant embedded in a real-time market dashboard. ${systemContext}`,
        messages: mktChatHistory.slice(-8), // keep last 8 for context
      })
    });

    const data = await resp.json();
    const assistantContent = data?.content?.[0]?.text || 'Analysis unavailable. Please check your API configuration.';
    mktChatHistory.push({ role: 'assistant', content: assistantContent });

    // Remove loading
    const loadingMsg = document.getElementById('mkt-loading-msg');
    if (loadingMsg) loadingMsg.remove();
    appendChatMessage('assistant', assistantContent);

  } catch (err) {
    // Fallback to local summarization
    const loadingMsg = document.getElementById('mkt-loading-msg');
    if (loadingMsg) loadingMsg.remove();

    const fallbackReply = generateLocalReply(userText);
    mktChatHistory.push({ role: 'assistant', content: fallbackReply });
    appendChatMessage('assistant', fallbackReply);
  } finally {
    mktChatLoading = false;
    if (sendBtn) sendBtn.disabled = false;
    if (chatInput) { chatInput.disabled = false; chatInput.value = ''; chatInput.focus(); }
  }
}

function generateLocalReply(query) {
  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK : {};
  const q = query.toLowerCase();
  const spy = getQuote('SPY') || (fb.indices && fb.indices.spy) || { price: 655.83, changePct: 0.09 };
  const qqq = getQuote('QQQ') || (fb.indices && fb.indices.qqq) || { price: 584.98, changePct: 0.11 };
  const vix = getQuote('VIX') || { price: 23.87 };
  const gld = getQuote('GLD') || { price: 280, changePct: 0.31 };
  const uso = getQuote('USO') || { price: 73, changePct: -0.42 };
  const twoY = (typeof yieldStore !== 'undefined' && yieldStore['2Y']) || 3.88;
  const tenY = (typeof yieldStore !== 'undefined' && yieldStore['10Y']) || 4.39;
  const vixVal = Number(vix.price || 23.87);
  const avg = [spy.changePct, qqq.changePct].filter(Boolean).reduce((a,b) => a+b, 0) / 2;
  const tone = avg > 0.3 && vixVal < 20 ? 'risk-on' : avg < 0 && vixVal > 25 ? 'risk-off' : 'mixed';

  if (q.includes('oil') || q.includes('energy')) {
    return `**Oil & Energy:** USO is at ${fmtPrice(uso.price)} (${fmtPct(uso.changePct)}). Energy markets are influenced by OPEC+ production decisions, geopolitical risk in the Middle East, and USD strength. Watch XLE sector performance for broader energy equity exposure.`;
  }
  if (q.includes('gold') || q.includes('safe haven')) {
    return `**Safe Haven Assets:** Gold (GLD) is at ${fmtPrice(gld.price)} (${fmtPct(gld.changePct)}). With VIX at ${vixVal.toFixed(1)}, the market is showing ${tone} conditions. Safe havens typically outperform when VIX > 25 and equities are under pressure. Treasury bonds and the USD are also key safe-haven proxies.`;
  }
  if (q.includes('yield') || q.includes('rate') || q.includes('fed')) {
    const spread = (tenY - twoY).toFixed(2);
    const shape = tenY > twoY ? 'normal (upward sloping)' : 'inverted';
    return `**Yield Curve & Rates:** The 2Y/10Y spread is currently ${spread >= 0 ? '+' : ''}${spread}% — curve is ${shape}. 2Y Treasury: ${twoY.toFixed(2)}%, 10Y: ${tenY.toFixed(2)}%. ${tenY < twoY ? 'An inverted curve has historically preceded recessions by 12-18 months.' : 'A steepening curve typically signals growth expectations improving.'}`;
  }
  if (q.includes('sector')) {
    return `**Sector Rotation:** In the current ${tone} environment, check the sector heatmap above for real-time SPDR ETF performance. Technology (XLK) and Financials (XLF) tend to lead in risk-on conditions. Utilities (XLU) and Consumer Staples (XLP) are defensive plays in risk-off environments.`;
  }
  if (q.includes('macro') || q.includes('global')) {
    return `**Macro Overview:** SPY at ${fmtPrice(spy.price)} (${fmtPct(spy.changePct)}), QQQ at ${fmtPrice(qqq.price)} (${fmtPct(qqq.changePct)}). VIX at ${vixVal.toFixed(1)} indicates ${vixVal < 20 ? 'low' : vixVal < 30 ? 'moderate' : 'elevated'} volatility. 2Y/10Y spread: ${(tenY-twoY).toFixed(2)}%. Overall market tone is **${tone}**.`;
  }
  // Default market summary
  return `**Market Overview:** Benchmarks — SPY ${fmtPrice(spy.price)} (${fmtPct(spy.changePct)}), QQQ ${fmtPrice(qqq.price)} (${fmtPct(qqq.changePct)}). VIX: ${vixVal.toFixed(1)}. Rates: 2Y ${twoY.toFixed(2)}% / 10Y ${tenY.toFixed(2)}%. Gold: ${fmtPrice(gld.price)} (${fmtPct(gld.changePct)}). Market tone: **${tone}**. Use the sector heatmap and stock table above for more granular analysis.`;
}

function initChat() {
  const sendBtn = document.getElementById('mktChatSend');
  const chatInput = document.getElementById('mktChatInput');

  if (sendBtn) sendBtn.addEventListener('click', () => sendChatMessage(chatInput?.value?.trim() || ''));
  if (chatInput) {
    chatInput.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(chatInput.value.trim()); }
    });
  }
  document.querySelectorAll('.mkt-prompt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const prompt = chip.dataset.prompt;
      if (chatInput) chatInput.value = prompt;
      sendChatMessage(prompt);
    });
  });
}

// ── Nav date ──────────────────────────────────────────────
function setNavDate() {
  const el = document.getElementById('navDate');
  if (!el) return;
  el.textContent = new Date().toLocaleString(undefined, { weekday:'short', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
}

// ── Ticker ────────────────────────────────────────────────
function initTicker() {
  const inner = document.getElementById('tickerInner');
  if (!inner) return;
  const fb = typeof FALLBACK !== 'undefined' ? FALLBACK : {};
  const items = (fb.wire || []).concat(fb.alerts || []).slice(0, 8);
  if (!items.length) return;
  const html = items.map(item =>
    typeof item === 'string'
      ? `<span class="ticker-item">${item}</span>`
      : `<span class="ticker-item"><span style="color:var(--green-2)">${item.source || ''}:</span> ${item.headline || item.headline || ''}</span>`
  ).join('');
  inner.innerHTML = html + html; // double for seamless loop
}

// ── Batch data load ───────────────────────────────────────
async function loadAllMarketData() {
  const allSymbols = [
    ...INDEX_DEFS.map(d => d.symbol),
    ...COMMODITY_DEFS.map(d => d.symbol),
    ...CRYPTO_DEFS.map(d => d.symbol),
    ...SECTOR_DEFS.map(d => d.etf),
    ...STOCK_GROUPS.megacap.map(s => s.symbol),
  ];

  const data = await mktFetch('/quotes', { method: 'POST', body: allSymbols });
  if (data) {
    for (const sym of allSymbols) {
      const q = data[sym];
      if (q && !q.error) {
        mktQuoteStore[sym] = { symbol: sym, price: Number(q.close || q.price), changePct: Number(q.change_percent || q.percent_change) || 0 };
      }
    }
  }

  // Refresh all panels with loaded data
  renderIndexCards();
  renderStockTable();
  renderSectors();
  renderCommodities();
  renderCryptoPanel();
  renderWatchlist();
}

// ── Boot ──────────────────────────────────────────────────
function mktInit() {
  setNavDate();
  setInterval(setNavDate, 30000);
  initTicker();

  // Render immediately with fallback data
  renderIndexCards();
  renderStockTable();
  renderSectors();
  renderCommodities();
  renderCryptoPanel();
  renderNews();

  // Initialize interactive elements
  initStockTabs();
  initNewsTabs();
  initWatchlist();
  initSearch();
  initChat();

  // Load live data
  loadAllMarketData();
  loadNews();
  fetchWatchlistQuotes();
}

document.addEventListener('DOMContentLoaded', mktInit);

})();
