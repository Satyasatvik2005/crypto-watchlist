// ═══════════════════════════════════════════════════════════════════════════
// MARKET PULSE — Client-side Application
// ═══════════════════════════════════════════════════════════════════════════

const socket = io();

// ─── State ──────────────────────────────────────────────────────────────────
let cryptoData = new Map();
let stockData = [];
let stockCategories = [];
let activeStockCategory = 'all';
let watchlist = new Set();
let activeTab = 'crypto';
let searchTimeout = null;

// Load watchlist from localStorage
function loadWatchlist() {
    try {
        const saved = localStorage.getItem('marketPulseWatchlist');
        if (saved) watchlist = new Set(JSON.parse(saved));
    } catch (e) { /* ignore */ }
}

function saveWatchlist() {
    localStorage.setItem('marketPulseWatchlist', JSON.stringify([...watchlist]));
}

loadWatchlist();

// ─── DOM Elements ───────────────────────────────────────────────────────────
const tabBtns = document.querySelectorAll('.tab-btn');
const panels = document.querySelectorAll('.tab-panel');
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');
const cryptoGrid = document.getElementById('cryptoGrid');
const stocksGrid = document.getElementById('stocksGrid');
const watchlistGrid = document.getElementById('watchlistGrid');
const tickerTrack = document.getElementById('tickerTrack');
const cryptoCount = document.getElementById('cryptoCount');
const stocksCount = document.getElementById('stocksCount');
const watchlistCount = document.getElementById('watchlistCount');
const categoryFilters = document.getElementById('categoryFilters');
const stockStatus = document.getElementById('stockStatus');

// ─── Formatting Helpers ─────────────────────────────────────────────────────
function formatPrice(price, isCrypto = true) {
    if (price == null || isNaN(price)) return '--';
    if (isCrypto) {
        if (price < 0.01) return '$' + price.toFixed(6);
        if (price < 1) return '$' + price.toFixed(4);
        if (price < 100) return '$' + price.toFixed(3);
        return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return '₹' + price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatVolume(vol) {
    if (!vol) return '';
    if (vol >= 1e9) return (vol / 1e9).toFixed(2) + 'B';
    if (vol >= 1e6) return (vol / 1e6).toFixed(2) + 'M';
    if (vol >= 1e3) return (vol / 1e3).toFixed(1) + 'K';
    return vol.toString();
}

// ─── Tab Switching ──────────────────────────────────────────────────────────
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function switchTab(tab) {
    activeTab = tab;
    tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    panels.forEach(p => p.classList.toggle('active', p.id === `panel${capitalize(tab)}`));
    if (tab === 'watchlist') renderWatchlist();
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// ─── Asset Card HTML ────────────────────────────────────────────────────────
function createAssetCard(data) {
    const {
        symbol, name, price, changePercent, volume,
        isCrypto = false, high, low
    } = data;

    const isPositive = (changePercent || 0) >= 0;
    const direction = isPositive ? 'up' : 'down';
    const arrow = isPositive ? '▲' : '▼';
    const sign = isPositive ? '+' : '';
    const inWatchlist = watchlist.has(symbol);
    const formattedPrice = formatPrice(price, isCrypto);
    const displaySymbol = isCrypto ? symbol : symbol.replace('.NS', '').replace('.BO', '');
    const badgeClass = isCrypto ? 'badge-crypto' : 'badge-nse';
    const badgeText = isCrypto ? 'CRYPTO' : 'NSE';
    const volText = volume ? `Vol: ${formatVolume(volume)}` : '';
    const barWidth = Math.min(Math.abs(changePercent || 0) * 10, 100);

    return `
        <div class="asset-card ${isPositive ? 'positive' : 'negative'}" data-symbol="${symbol}" data-type="${isCrypto ? 'crypto' : 'stock'}">
            <button class="card-watchlist-btn ${inWatchlist ? 'in-watchlist' : ''}"
                    onclick="toggleWatchlist('${symbol}')" title="${inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}">
                ${inWatchlist ? '★' : '☆'}
            </button>
            <div class="card-top">
                <div class="card-identity">
                    <span class="card-symbol">${displaySymbol}</span>
                    <span class="card-name">${name || ''}</span>
                </div>
                <span class="card-badge ${badgeClass}">${badgeText}</span>
            </div>
            <div class="card-bottom">
                <span class="card-price">${formattedPrice}</span>
                <div class="card-change-group">
                    <span class="card-change ${direction}">
                        <span class="card-change-arrow">${arrow}</span>
                        ${sign}${(changePercent || 0).toFixed(2)}%
                    </span>
                    <span class="card-volume">${volText}</span>
                </div>
            </div>
            <div class="card-bar">
                <div class="card-bar-fill ${direction}" style="width: ${barWidth}%"></div>
            </div>
        </div>
    `;
}

// ─── Crypto Panel ───────────────────────────────────────────────────────────
async function initCrypto() {
    try {
        const res = await fetch('/api/crypto/popular');
        const symbols = await res.json();
        socket.emit('subscribeCrypto', symbols);

        symbols.forEach(sym => {
            if (!cryptoData.has(sym)) {
                cryptoData.set(sym, {
                    symbol: sym,
                    name: getCryptoName(sym),
                    price: null,
                    changePercent: null,
                    volume: null,
                    isCrypto: true
                });
            }
        });

        renderCrypto();
        cryptoCount.textContent = symbols.length;
    } catch (err) {
        console.error('Failed to init crypto:', err);
        cryptoGrid.innerHTML = '<div class="loading-state"><p>Failed to load crypto data</p></div>';
    }
}

function getCryptoName(symbol) {
    const names = {
        'BTCUSDT': 'Bitcoin', 'ETHUSDT': 'Ethereum', 'BNBUSDT': 'BNB',
        'SOLUSDT': 'Solana', 'XRPUSDT': 'Ripple', 'ADAUSDT': 'Cardano',
        'DOGEUSDT': 'Dogecoin', 'DOTUSDT': 'Polkadot', 'MATICUSDT': 'Polygon',
        'AVAXUSDT': 'Avalanche', 'SHIBUSDT': 'Shiba Inu', 'LTCUSDT': 'Litecoin',
        'LINKUSDT': 'Chainlink', 'UNIUSDT': 'Uniswap', 'ATOMUSDT': 'Cosmos',
        'NEARUSDT': 'NEAR Protocol', 'APTUSDT': 'Aptos', 'OPUSDT': 'Optimism',
        'ARBUSDT': 'Arbitrum', 'FILUSDT': 'Filecoin', 'TRXUSDT': 'TRON',
        'VETUSDT': 'VeChain', 'ICPUSDT': 'Internet Computer', 'ALGOUSDT': 'Algorand',
        'FTMUSDT': 'Fantom', 'SANDUSDT': 'The Sandbox', 'MANAUSDT': 'Decentraland',
        'AXSUSDT': 'Axie Infinity', 'AAVEUSDT': 'Aave', 'GRTUSDT': 'The Graph'
    };
    return names[symbol] || symbol.replace('USDT', '');
}

function renderCrypto() {
    const sorted = [...cryptoData.values()].sort((a, b) => {
        if (a.price === null && b.price === null) return 0;
        if (a.price === null) return 1;
        if (b.price === null) return -1;
        return (b.price || 0) - (a.price || 0);
    });

    if (sorted.length === 0) {
        cryptoGrid.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Loading crypto markets...</p></div>';
        return;
    }

    cryptoGrid.innerHTML = sorted.map(data => createAssetCard({
        symbol: data.symbol,
        name: data.name,
        price: data.price,
        changePercent: data.changePercent,
        volume: data.volume,
        isCrypto: true
    })).join('');
}

// Debounced crypto rendering
let cryptoRenderTimer = null;
socket.on('cryptoUpdate', (data) => {
    const existing = cryptoData.get(data.symbol) || {};
    cryptoData.set(data.symbol, {
        ...existing,
        symbol: data.symbol,
        name: existing.name || getCryptoName(data.symbol),
        price: data.price,
        changePercent: data.changePercent,
        volume: data.volume,
        high24h: data.high24h,
        low24h: data.low24h,
        isCrypto: true
    });

    if (!cryptoRenderTimer) {
        cryptoRenderTimer = setTimeout(() => {
            renderCrypto();
            updateTicker();
            if (activeTab === 'watchlist') renderWatchlist();
            cryptoRenderTimer = null;
        }, 500);
    }
});

// ─── Indian Stocks Panel ────────────────────────────────────────────────────
async function initStocks() {
    // Load categories
    try {
        const res = await fetch('/api/stocks/categories');
        stockCategories = await res.json();
        renderCategoryFilters();
    } catch (err) {
        console.error('Failed to load categories:', err);
    }

    // Start polling for stock data
    await fetchStocks();
    // Poll every 15 seconds until data is loaded, then every 60 seconds
    startStockPolling();
}

let stockPollInterval = null;
function startStockPolling() {
    // Poll aggressively at first (stocks may still be loading on server)
    stockPollInterval = setInterval(async () => {
        await fetchStocks();
    }, 15000);

    // After 2 minutes, slow down to every 60 seconds
    setTimeout(() => {
        clearInterval(stockPollInterval);
        stockPollInterval = setInterval(fetchStocks, 60000);
    }, 120000);
}

async function fetchStocks() {
    try {
        const url = activeStockCategory === 'all'
            ? '/api/stocks/indian'
            : `/api/stocks/indian?category=${encodeURIComponent(activeStockCategory)}`;

        const res = await fetch(url);
        const result = await res.json();

        if (result.stocks && result.stocks.length > 0) {
            stockData = result.stocks;
            renderStocks();
            stocksCount.textContent = result.cached || result.stocks.length;

            // Update status
            if (stockStatus) {
                if (result.loading) {
                    stockStatus.innerHTML = `<div class="status-dot loading"></div><span>${result.cached}/${result.totalAvailable} loaded</span>`;
                } else {
                    stockStatus.innerHTML = `<div class="status-dot ready"></div><span>${result.cached} stocks ready</span>`;
                }
            }
        } else if (result.loading) {
            stocksGrid.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>Fetching stock data from NSE... (${result.cached || 0}/${result.totalAvailable || 0} loaded)</p>
                </div>
            `;
            if (stockStatus) {
                stockStatus.innerHTML = `<div class="status-dot loading"></div><span>Loading ${result.cached || 0}/${result.totalAvailable || 0}</span>`;
            }
        }

        updateTicker();
    } catch (err) {
        console.error('Stock fetch error:', err);
    }
}

function renderCategoryFilters() {
    if (!categoryFilters) return;

    let html = `<button class="filter-chip ${activeStockCategory === 'all' ? 'active' : ''}" data-category="all" onclick="setStockCategory('all')">All</button>`;

    stockCategories.forEach(cat => {
        const isActive = activeStockCategory === cat;
        html += `<button class="filter-chip ${isActive ? 'active' : ''}" data-category="${cat}" onclick="setStockCategory('${cat}')">${cat}</button>`;
    });

    categoryFilters.innerHTML = html;
}

function setStockCategory(category) {
    activeStockCategory = category;
    renderCategoryFilters();
    stocksGrid.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Filtering...</p></div>';
    fetchStocks();
}

function renderStocks() {
    if (stockData.length === 0) {
        stocksGrid.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Fetching stock data from NSE...</p></div>';
        return;
    }

    const sorted = [...stockData].sort((a, b) => (b.marketCap || 0) - (a.marketCap || 0));

    stocksGrid.innerHTML = sorted.map(stock => createAssetCard({
        symbol: stock.symbol,
        name: stock.shortName,
        price: stock.price,
        changePercent: stock.changePercent,
        volume: stock.volume,
        high: stock.high,
        low: stock.low,
        isCrypto: false
    })).join('');
}

// ─── Watchlist ──────────────────────────────────────────────────────────────
function toggleWatchlist(symbol) {
    if (watchlist.has(symbol)) {
        watchlist.delete(symbol);
    } else {
        watchlist.add(symbol);
    }
    saveWatchlist();
    watchlistCount.textContent = watchlist.size;

    document.querySelectorAll('.card-watchlist-btn').forEach(btn => {
        const card = btn.closest('.asset-card');
        if (card && card.dataset.symbol === symbol) {
            const inWL = watchlist.has(symbol);
            btn.classList.toggle('in-watchlist', inWL);
            btn.innerHTML = inWL ? '★' : '☆';
            btn.title = inWL ? 'Remove from watchlist' : 'Add to watchlist';
        }
    });

    if (activeTab === 'watchlist') renderWatchlist();
}

function renderWatchlist() {
    watchlistCount.textContent = watchlist.size;

    if (watchlist.size === 0) {
        watchlistGrid.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
                <h3>No items in watchlist</h3>
                <p>Click the ★ icon on any stock or crypto to add it here</p>
            </div>
        `;
        return;
    }

    let cards = '';
    for (const symbol of watchlist) {
        const crypto = cryptoData.get(symbol);
        if (crypto && crypto.price !== null) {
            cards += createAssetCard({
                symbol: crypto.symbol,
                name: crypto.name,
                price: crypto.price,
                changePercent: crypto.changePercent,
                volume: crypto.volume,
                isCrypto: true
            });
            continue;
        }

        const stock = stockData.find(s => s.symbol === symbol);
        if (stock) {
            cards += createAssetCard({
                symbol: stock.symbol,
                name: stock.shortName,
                price: stock.price,
                changePercent: stock.changePercent,
                volume: stock.volume,
                isCrypto: false
            });
            continue;
        }

        cards += createAssetCard({
            symbol, name: 'Loading...', price: null,
            changePercent: 0, volume: null,
            isCrypto: symbol.endsWith('USDT')
        });
    }

    watchlistGrid.innerHTML = cards;
}

// ─── Market Ticker ──────────────────────────────────────────────────────────
function updateTicker() {
    let items = [];

    const topCrypto = [...cryptoData.values()]
        .filter(c => c.price !== null)
        .sort((a, b) => (b.price || 0) - (a.price || 0))
        .slice(0, 8);

    topCrypto.forEach(c => {
        const dir = (c.changePercent || 0) >= 0 ? 'up' : 'down';
        const sign = dir === 'up' ? '+' : '';
        items.push(`
            <div class="ticker-item">
                <span class="ticker-symbol">${c.symbol.replace('USDT', '')}</span>
                <span class="ticker-price">${formatPrice(c.price, true)}</span>
                <span class="ticker-change ${dir}">${sign}${(c.changePercent || 0).toFixed(2)}%</span>
            </div>
        `);
    });

    const topStocks = [...stockData]
        .sort((a, b) => (b.marketCap || 0) - (a.marketCap || 0))
        .slice(0, 10);

    topStocks.forEach(s => {
        const dir = (s.changePercent || 0) >= 0 ? 'up' : 'down';
        const sign = dir === 'up' ? '+' : '';
        items.push(`
            <div class="ticker-item">
                <span class="ticker-symbol">${s.symbol.replace('.NS', '').replace('.BO', '')}</span>
                <span class="ticker-price">${formatPrice(s.price, false)}</span>
                <span class="ticker-change ${dir}">${sign}${(s.changePercent || 0).toFixed(2)}%</span>
            </div>
        `);
    });

    if (items.length > 0) {
        tickerTrack.innerHTML = items.join('') + items.join('');
    }
}

// ─── Search ─────────────────────────────────────────────────────────────────
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    clearTimeout(searchTimeout);
    if (query.length < 2) {
        searchResults.classList.remove('visible');
        return;
    }
    searchTimeout = setTimeout(() => performSearch(query), 300);
});

searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim().length >= 2) searchResults.classList.add('visible');
});

document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-box')) searchResults.classList.remove('visible');
});

async function performSearch(query) {
    let results = [];
    const upperQuery = query.toUpperCase();

    // Search crypto locally
    for (const [sym, data] of cryptoData) {
        if (sym.includes(upperQuery) || (data.name && data.name.toUpperCase().includes(upperQuery))) {
            results.push({
                symbol: sym, name: data.name || sym,
                type: 'crypto', badge: 'CRYPTO',
                price: data.price, changePercent: data.changePercent
            });
        }
    }

    // Search stocks via API
    try {
        const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(query)}`);
        const stockResults = await res.json();
        const seen = new Set(results.map(r => r.symbol));
        stockResults.forEach(s => {
            if (!seen.has(s.symbol)) {
                results.push({
                    symbol: s.symbol, name: s.name,
                    type: 'stock', badge: s.exchange || 'NSE',
                    price: s.price, changePercent: s.changePercent
                });
            }
        });
    } catch (err) {
        console.error('Search error:', err);
    }

    if (results.length === 0) {
        searchResults.innerHTML = '<div class="search-result-item"><span class="search-result-name">No results found</span></div>';
    } else {
        searchResults.innerHTML = results.slice(0, 12).map(r => {
            const priceStr = r.price ? (r.type === 'crypto' ? formatPrice(r.price, true) : formatPrice(r.price, false)) : '';
            const changeStr = r.changePercent != null ? `${r.changePercent >= 0 ? '+' : ''}${r.changePercent.toFixed(2)}%` : '';
            const changeClass = (r.changePercent || 0) >= 0 ? 'up' : 'down';

            return `
                <div class="search-result-item" onclick="handleSearchSelect('${r.symbol}', '${r.type}')">
                    <div class="search-result-info">
                        <span class="search-result-symbol">${r.symbol.replace('.NS', '').replace('.BO', '')}</span>
                        <span class="search-result-name">${r.name}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:0.5rem;">
                        ${priceStr ? `<span style="font-family:var(--font-mono);font-size:0.8rem;color:var(--text-primary)">${priceStr}</span>` : ''}
                        ${changeStr ? `<span class="ticker-change ${changeClass}" style="font-size:0.7rem">${changeStr}</span>` : ''}
                        <span class="search-result-badge">${r.badge}</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    searchResults.classList.add('visible');
}

async function handleSearchSelect(symbol, type) {
    searchResults.classList.remove('visible');
    searchInput.value = '';

    if (!watchlist.has(symbol)) {
        watchlist.add(symbol);
        saveWatchlist();
        watchlistCount.textContent = watchlist.size;
    }

    if (type === 'stock' && !stockData.find(s => s.symbol === symbol)) {
        try {
            const res = await fetch(`/api/stocks/quote/${encodeURIComponent(symbol)}`);
            const quote = await res.json();
            if (quote && !quote.error) stockData.push(quote);
        } catch (err) {
            console.error('Failed to fetch quote:', err);
        }
    }

    if (type === 'crypto' && !cryptoData.has(symbol)) {
        socket.emit('addCrypto', symbol);
        cryptoData.set(symbol, {
            symbol, name: getCryptoName(symbol),
            price: null, changePercent: null, volume: null, isCrypto: true
        });
        renderCrypto();
    }

    switchTab('watchlist');
    renderWatchlist();
}

// ─── Initialize ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    watchlistCount.textContent = watchlist.size;
    initCrypto();
    initStocks();
    setTimeout(updateTicker, 3000);
});